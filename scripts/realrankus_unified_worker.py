# -*- coding: utf-8 -*-
"""
RealRankus Unified Background Worker Supervisor
- Runs BOTH workers inside a single console window with tagged live logs:
  1. [AUTO] Admin Remote Automation Agent (pc_macro)
  2. [TG]   Telegram Complex Analysis Worker (/shorts, /status)
- Automatically restarts any worker that exits unexpectedly (5s backoff)
- Cleanly terminates child processes on Ctrl+C / exit
"""

import datetime
import os
import signal
import subprocess
import sys
import threading
import time

WORKERS = [
    {
        "tag": "AUTO",
        "name": "Admin Automation Agent (pc_macro)",
        "cmd": [sys.executable, "-u", r"D:\APT-Rank_Git\scripts\admin_automation_agent.py", "--agent", "pc_macro"],
        "cwd": r"D:\real_estate_data",
    },
    {
        "tag": "TG",
        "name": "Telegram Complex Analysis Worker",
        "cmd": [sys.executable, "-u", r"D:\realrankus_AI_team\scripts\telegram_complex_analysis_worker.py"],
        "cwd": r"D:\realrankus_AI_team",
    },
]

RESTART_DELAY_SEC = 5
stop_event = threading.Event()
active_procs = []
procs_lock = threading.Lock()


def log(tag, msg):
    ts = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print(f"[{ts}][{tag}] {msg}", flush=True)


def decode_line(raw_bytes):
    for enc in ("utf-8", "cp949", "euc-kr"):
        try:
            return raw_bytes.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw_bytes.decode("utf-8", errors="replace")


def run_worker_loop(spec):
    tag = spec["tag"]
    env = os.environ.copy()
    env["PYTHONUNBUFFERED"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"

    while not stop_event.is_set():
        script_path = spec["cmd"][2]
        if not os.path.isfile(script_path):
            log(tag, f"Script not found: {script_path} (retrying in 30s)")
            stop_event.wait(30)
            continue

        log(tag, f"Starting {spec['name']}...")
        try:
            proc = subprocess.Popen(
                spec["cmd"],
                cwd=spec["cwd"] if os.path.isdir(spec["cwd"]) else None,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                env=env,
            )
        except Exception as e:
            log(tag, f"Failed to start: {e} (retrying in {RESTART_DELAY_SEC}s)")
            stop_event.wait(RESTART_DELAY_SEC)
            continue

        with procs_lock:
            active_procs.append(proc)

        try:
            assert proc.stdout is not None
            for raw_line in iter(proc.stdout.readline, b""):
                if stop_event.is_set():
                    break
                text = decode_line(raw_line).rstrip("\r\n")
                if text:
                    print(f"[{tag}] {text}", flush=True)
            exit_code = proc.wait()
        finally:
            with procs_lock:
                if proc in active_procs:
                    active_procs.remove(proc)

        if stop_event.is_set():
            break
        log(tag, f"Exited with code {exit_code}. Restarting in {RESTART_DELAY_SEC}s...")
        stop_event.wait(RESTART_DELAY_SEC)


def terminate_all():
    stop_event.set()
    with procs_lock:
        snapshot = list(active_procs)
    for proc in snapshot:
        try:
            if proc.poll() is None:
                proc.terminate()
        except Exception:
            pass
    deadline = time.time() + 4.0
    for proc in snapshot:
        while proc.poll() is None and time.time() < deadline:
            time.sleep(0.1)
        if proc.poll() is None:
            try:
                proc.kill()
            except Exception:
                pass


def handle_signal(signum, frame):
    log("MAIN", "Shutdown signal received. Stopping all workers...")
    terminate_all()


def main():
    signal.signal(signal.SIGINT, handle_signal)
    signal.signal(signal.SIGTERM, handle_signal)

    log("MAIN", "=== RealRankus Unified Worker Started (Automation + Telegram) ===")
    threads = []
    for spec in WORKERS:
        t = threading.Thread(target=run_worker_loop, args=(spec,), daemon=True)
        t.start()
        threads.append(t)

    try:
        while not stop_event.is_set():
            time.sleep(0.5)
    except KeyboardInterrupt:
        log("MAIN", "Interrupted by user. Stopping all workers...")
        terminate_all()
    finally:
        terminate_all()
        log("MAIN", "All workers stopped.")


if __name__ == "__main__":
    main()
