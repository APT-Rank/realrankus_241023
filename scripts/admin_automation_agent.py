# -*- coding: utf-8 -*-
"""
RealRankus Admin Remote Automation Agent (Zero-dependency Python stdlib)
- Polls Firebase Firestore `automation_jobs` (single-field query: status == 'queued')
- Executes ONLY whitelisted local scripts assigned to this PC (`pc_macro` or `pc_price`)
- Sends heartbeat every 20s to `automation_agents/<agentId>`
- Streams tail output logs back to Firestore so Admin UI shows real-time progress

Usage:
  Macro PC (KakaoTalk price & briefing):
    python admin_automation_agent.py --agent pc_macro
  Real-Price PC (00_real_price_RUN_V3.py):
    python admin_automation_agent.py --agent pc_price
"""

import argparse
import collections
import datetime
import json
import os
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

PROJECT_ID = "aptrank-cc61b"
FIRESTORE_BASE = (
    f"https://firestore.googleapis.com/v1/projects/{PROJECT_ID}/databases/(default)/documents"
)

POLL_INTERVAL_SEC = 3
HEARTBEAT_INTERVAL_SEC = 20
LOG_FLUSH_INTERVAL_SEC = 4
MAX_OUTPUT_CHARS = 4500

# Strictly whitelisted jobs per PC agent
JOB_REGISTRY = {
    "pc_macro": {
        "kakao_price": {
            "script": r"D:\real_estate_data\82_Macro\Generate_Macro_Text.py",
            "cwd": r"D:\real_estate_data\82_Macro",
            "allowed_args": {"--holiday", "--no-send"},
        },
        "kakao_briefing": {
            "script": r"D:\real_estate_data\82_Macro\python_kakaoTalk_breifing.py",
            "cwd": r"D:\real_estate_data\82_Macro",
            "allowed_args": {"--no-footer"},
        },
        "imjang_shorts": {
            "script": r"D:\realrankus_AI_team\scripts\telegram_complex_analysis_worker.py",
            "cwd": r"D:\realrankus_AI_team",
            "allowed_args": set(),
        },
    },
    "pc_price": {
        "real_price_collect": {
            "script": r"C:\Real_Estate\02_01_Complex_sales_price\00_real_price_RUN_V3.py",
            "cwd": r"C:\Real_Estate\02_01_Complex_sales_price",
            "allowed_args": set(),
        },
    },
}


def now_ms():
    return int(time.time() * 1000)


def log(msg):
    ts = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def to_fs_value(val):
    if val is None:
        return {"nullValue": None}
    if isinstance(val, bool):
        return {"booleanValue": val}
    if isinstance(val, int):
        return {"integerValue": str(val)}
    if isinstance(val, float):
        return {"doubleValue": val}
    if isinstance(val, str):
        return {"stringValue": val}
    if isinstance(val, list):
        return {"arrayValue": {"values": [to_fs_value(v) for v in val]}}
    if isinstance(val, dict):
        return {"mapValue": {"fields": {k: to_fs_value(v) for k, v in val.items()}}}
    return {"stringValue": str(val)}


def from_fs_value(v):
    if not isinstance(v, dict):
        return None
    if "stringValue" in v:
        return v["stringValue"]
    if "integerValue" in v:
        try:
            return int(v["integerValue"])
        except ValueError:
            return 0
    if "doubleValue" in v:
        return float(v["doubleValue"])
    if "booleanValue" in v:
        return bool(v["booleanValue"])
    if "nullValue" in v:
        return None
    if "arrayValue" in v:
        return [from_fs_value(x) for x in v["arrayValue"].get("values", [])]
    if "mapValue" in v:
        return {k: from_fs_value(val) for k, val in v["mapValue"].get("fields", {}).items()}
    return None


def from_fs_doc(doc):
    name = doc.get("name", "")
    doc_id = name.rsplit("/", 1)[-1] if "/" in name else name
    fields = doc.get("fields", {})
    out = {k: from_fs_value(v) for k, v in fields.items()}
    out["_id"] = doc_id
    return out


def fs_request(method, url, body=None, timeout=15):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json; charset=utf-8"}
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw) if raw else {}


def fs_patch_doc(collection, doc_id, fields_dict):
    mask_params = "&".join(
        f"updateMask.fieldPaths={urllib.parse.quote(k)}" for k in fields_dict.keys()
    )
    url = f"{FIRESTORE_BASE}/{collection}/{urllib.parse.quote(doc_id)}?{mask_params}"
    payload = {"fields": {k: to_fs_value(v) for k, v in fields_dict.items()}}
    return fs_request("PATCH", url, payload)


def fs_get_doc(collection, doc_id):
    url = f"{FIRESTORE_BASE}/{collection}/{urllib.parse.quote(doc_id)}"
    doc = fs_request("GET", url)
    return from_fs_doc(doc) if doc else {}


def kill_process_tree(pid):
    try:
        if os.name == "nt":
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(pid)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=10,
            )
            return True
    except Exception:
        pass
    return False


def fs_query_queued_jobs():
    url = f"{FIRESTORE_BASE}:runQuery"
    payload = {
        "structuredQuery": {
            "from": [{"collectionId": "automation_jobs"}],
            "where": {
                "fieldFilter": {
                    "field": {"fieldPath": "status"},
                    "op": "EQUAL",
                    "value": {"stringValue": "queued"},
                }
            },
            "limit": 20,
        }
    }
    rows = fs_request("POST", url, payload)
    jobs = []
    for row in rows:
        doc = row.get("document")
        if doc:
            jobs.append(from_fs_doc(doc))
    return jobs


def send_heartbeat(agent_id, status="idle", current_job_id=""):
    try:
        fs_patch_doc(
            "automation_agents",
            agent_id,
            {
                "agentId": agent_id,
                "hostname": socket.gethostname(),
                "status": status,
                "currentJobId": current_job_id,
                "lastHeartbeatMs": now_ms(),
            },
        )
    except Exception as e:
        log(f"[WARN] Heartbeat failed: {e}")


def decode_line(raw_bytes):
    for enc in ("utf-8", "cp949", "euc-kr"):
        try:
            return raw_bytes.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw_bytes.decode("utf-8", errors="replace")


def execute_job(agent_id, job):
    job_id = job["_id"]
    job_type = str(job.get("jobType") or "").strip()
    raw_args = job.get("args") or []
    agent_jobs = JOB_REGISTRY.get(agent_id, {})
    spec = agent_jobs.get(job_type)

    if not spec:
        err = f"Agent '{agent_id}' does not allow jobType '{job_type}'"
        log(f"[ERROR] {err}")
        fs_patch_doc(
            "automation_jobs",
            job_id,
            {
                "status": "failed",
                "finishedAtMs": now_ms(),
                "errorMessage": err,
                "outputTail": err,
            },
        )
        return

    script_path = spec["script"]
    cwd = spec["cwd"]
    allowed_args = spec["allowed_args"]
    safe_args = [str(a) for a in raw_args if str(a) in allowed_args]
    temp_text_file = None

    if job_type == "kakao_briefing":
        custom_text = str(job.get("customText") or "").strip()
        if custom_text:
            safe_job_id = "".join(ch for ch in job_id if ch.isalnum() or ch in ("_", "-"))[:32] or "job"
            temp_text_file = os.path.join(cwd, f"_tmp_briefing_{safe_job_id}.txt")
            with open(temp_text_file, "w", encoding="utf-8") as tf:
                tf.write(custom_text)
            safe_args.extend(["--text-file", temp_text_file])
    elif job_type == "imjang_shorts":
        target_complex = str(job.get("customText") or "").strip()
        if not target_complex:
            err = "Target complex name is empty for imjang_shorts."
            log(f"[ERROR] {err}")
            fs_patch_doc(
                "automation_jobs",
                job_id,
                {
                    "status": "failed",
                    "startedAtMs": now_ms(),
                    "finishedAtMs": now_ms(),
                    "errorMessage": err,
                    "outputTail": err,
                },
            )
            return
        safe_args.extend(["--once", target_complex])

    if not os.path.isfile(script_path):
        err = f"Script not found: {script_path}"
        log(f"[ERROR] {err}")
        fs_patch_doc(
            "automation_jobs",
            job_id,
            {
                "status": "failed",
                "startedAtMs": now_ms(),
                "finishedAtMs": now_ms(),
                "errorMessage": err,
                "outputTail": err,
            },
        )
        return

    cmd = [sys.executable, "-u", script_path] + safe_args
    log(f"[RUN] job={job_id} type={job_type} cmd={' '.join(cmd)}")

    start_ms = now_ms()
    send_heartbeat(agent_id, status="running", current_job_id=job_id)
    fs_patch_doc(
        "automation_jobs",
        job_id,
        {
            "status": "running",
            "startedAtMs": start_ms,
            "outputTail": f"[Agent: {agent_id} / {socket.gethostname()}] 실행 시작: {' '.join(cmd)}\n",
            "errorMessage": "",
        },
    )

    lines = collections.deque(maxlen=250)
    lines.append(f"[Agent: {agent_id} / {socket.gethostname()}] 실행 시작: {' '.join(cmd)}")
    last_flush = time.time()
    last_hb = time.time()
    env = os.environ.copy()
    env["PYTHONUNBUFFERED"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"

    try:
        proc = subprocess.Popen(
            cmd,
            cwd=cwd if os.path.isdir(cwd) else None,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            env=env,
        )
        stop_flag = {"stopped": False}
        watch_done = threading.Event()

        def watch_stop_request():
            while not watch_done.is_set() and proc.poll() is None:
                try:
                    latest = fs_get_doc("automation_jobs", job_id)
                    if latest.get("stopRequested") is True or latest.get("status") == "stopped":
                        stop_flag["stopped"] = True
                        log(f"[STOP] Force stop requested for job={job_id} (PID {proc.pid})")
                        lines.append(f"[STOP] 관리자 요청으로 프로세스(PID {proc.pid})를 강제 종료합니다...")
                        if not kill_process_tree(proc.pid):
                            try:
                                proc.kill()
                            except Exception:
                                pass
                        return
                except Exception:
                    pass
                watch_done.wait(2.0)

        watcher = threading.Thread(target=watch_stop_request, daemon=True)
        watcher.start()

        assert proc.stdout is not None
        for raw_line in iter(proc.stdout.readline, b""):
            text = decode_line(raw_line).rstrip("\r\n")
            if text:
                print(f"  | {text}", flush=True)
                lines.append(text)
            now_t = time.time()
            if now_t - last_flush >= LOG_FLUSH_INTERVAL_SEC:
                tail_text = "\n".join(lines)[-MAX_OUTPUT_CHARS:]
                try:
                    fs_patch_doc("automation_jobs", job_id, {"outputTail": tail_text})
                except Exception:
                    pass
                last_flush = now_t
            if now_t - last_hb >= HEARTBEAT_INTERVAL_SEC:
                send_heartbeat(agent_id, status="running", current_job_id=job_id)
                last_hb = now_t

        exit_code = proc.wait()
        watch_done.set()
        if stop_flag["stopped"]:
            lines.append("[STOP] 프로세스 강제 종료 완료.")
            tail_text = "\n".join(lines)[-MAX_OUTPUT_CHARS:]
            fs_patch_doc(
                "automation_jobs",
                job_id,
                {
                    "status": "stopped",
                    "exitCode": exit_code,
                    "finishedAtMs": now_ms(),
                    "outputTail": tail_text,
                    "errorMessage": "관리자 요청으로 강제 종료됨",
                },
            )
            log(f"[DONE] job={job_id} status=stopped exitCode={exit_code}")
            return

        tail_text = "\n".join(lines)[-MAX_OUTPUT_CHARS:]
        final_status = "success" if exit_code == 0 else "failed"
        err_msg = "" if exit_code == 0 else f"Process exited with code {exit_code}"
        fs_patch_doc(
            "automation_jobs",
            job_id,
            {
                "status": final_status,
                "exitCode": exit_code,
                "finishedAtMs": now_ms(),
                "outputTail": tail_text,
                "errorMessage": err_msg,
            },
        )
        log(f"[DONE] job={job_id} status={final_status} exitCode={exit_code}")
    except Exception as e:
        err_msg = f"Execution error: {e}"
        log(f"[ERROR] {err_msg}")
        lines.append(err_msg)
        fs_patch_doc(
            "automation_jobs",
            job_id,
            {
                "status": "failed",
                "exitCode": -1,
                "finishedAtMs": now_ms(),
                "outputTail": "\n".join(lines)[-MAX_OUTPUT_CHARS:],
                "errorMessage": err_msg,
            },
        )
    finally:
        if temp_text_file and os.path.isfile(temp_text_file):
            try:
                os.remove(temp_text_file)
            except Exception:
                pass
        send_heartbeat(agent_id, status="idle", current_job_id="")


def main():
    parser = argparse.ArgumentParser(description="RealRankus Local Automation Agent")
    parser.add_argument(
        "--agent",
        required=True,
        choices=list(JOB_REGISTRY.keys()),
        help="Agent ID for this PC (pc_macro or pc_price)",
    )
    args = parser.parse_args()
    agent_id = args.agent

    log(f"=== RealRankus Automation Agent Started (agent={agent_id}, host={socket.gethostname()}) ===")
    for jt, spec in JOB_REGISTRY[agent_id].items():
        exists = "OK" if os.path.isfile(spec["script"]) else "MISSING"
        log(f"  - {jt}: {spec['script']} [{exists}]")

    last_hb = 0.0
    while True:
        try:
            now_t = time.time()
            if now_t - last_hb >= HEARTBEAT_INTERVAL_SEC:
                send_heartbeat(agent_id, status="idle", current_job_id="")
                last_hb = now_t

            queued = fs_query_queued_jobs()
            my_jobs = [j for j in queued if str(j.get("targetAgent") or "") == agent_id]
            my_jobs.sort(key=lambda x: int(x.get("createdAtMs") or 0))
            if my_jobs:
                execute_job(agent_id, my_jobs[0])
                last_hb = time.time()
        except urllib.error.URLError as e:
            log(f"[NET] Firestore connection error: {e}")
        except KeyboardInterrupt:
            log("Stopping agent by user interrupt.")
            break
        except Exception as e:
            log(f"[WARN] Poll loop error: {e}")

        time.sleep(POLL_INTERVAL_SEC)


if __name__ == "__main__":
    main()
