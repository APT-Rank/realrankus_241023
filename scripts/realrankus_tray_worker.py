# -*- coding: utf-8 -*-
"""
RealRankus Unified System Tray Worker
- Runs both background workers without console windows (CREATE_NO_WINDOW):
  1. [AUTO] Admin Remote Automation Agent (pc_macro)
  2. [TG]   Telegram Complex Analysis Worker (/shorts, /status)
- Shows a dynamic Windows System Tray icon (Green: both ON, Amber: 1 ON, Gray: both OFF)
- Right-click tray menu to inspect status, toggle each worker ON/OFF, or open Status & Live Log window
- Left-click / default action opens the Status & Live Log window
"""

import collections
import datetime
import os
import re
import subprocess
import sys
import threading
import time
import tkinter as tk
from tkinter import scrolledtext

import pystray
from PIL import Image, ImageDraw, ImageFont

CREATE_NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
PYTHON_EXE = re.sub(r"pythonw(\d+(?:\.\d+)*)?\.exe$", r"python\1.exe", sys.executable, flags=re.IGNORECASE)

WORKER_SPECS = [
    {
        "key": "auto",
        "tag": "AUTO",
        "label": "어드민 자동화 (pc_macro)",
        "cmd": [PYTHON_EXE, "-u", r"D:\APT-Rank_Git\scripts\admin_automation_agent.py", "--agent", "pc_macro"],
        "cwd": r"D:\real_estate_data",
    },
    {
        "key": "tg",
        "tag": "TG",
        "label": "텔레그램 수신 (/shorts)",
        "cmd": [PYTHON_EXE, "-u", r"D:\realrankus_AI_team\scripts\telegram_complex_analysis_worker.py"],
        "cwd": r"D:\realrankus_AI_team",
    },
    {
        "key": "morning",
        "tag": "MORNING",
        "label": "아침 브리핑 재생성 봇 (/morning, /cafe)",
        "cmd": [PYTHON_EXE, "-u", r"D:\realrankus_AI_team\82_AI_Breifing\morning_telegram_bot.py"],
        "cwd": r"D:\realrankus_AI_team\82_AI_Breifing",
    },
]


def decode_line(raw_bytes):
    for enc in ("utf-8", "cp949", "euc-kr"):
        try:
            return raw_bytes.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw_bytes.decode("utf-8", errors="replace")


def make_tray_icon(color_hex):
    size = 64
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.ellipse((3, 3, size - 4, size - 4), fill=color_hex, outline="#ffffff", width=3)
    try:
        font = ImageFont.truetype("arialbd.ttf", 36)
    except Exception:
        font = ImageFont.load_default()
    bbox = draw.textbbox((0, 0), "R", font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    draw.text(((size - tw) / 2 - bbox[0], (size - th) / 2 - bbox[1] - 1), "R", fill="#ffffff", font=font)
    return img


class ManagedWorker:
    def __init__(self, spec, on_log, on_state_change):
        self.key = spec["key"]
        self.tag = spec["tag"]
        self.label = spec["label"]
        self.cmd = spec["cmd"]
        self.cwd = spec["cwd"]
        self.on_log = on_log
        self.on_state_change = on_state_change

        self._lock = threading.Lock()
        self.desired_on = False
        self.proc = None
        self.started_at = ""
        self._stop_all = False
        self._thread = None

    def is_running(self):
        with self._lock:
            return self.proc is not None and self.proc.poll() is None

    def get_pid(self):
        with self._lock:
            if self.proc is not None and self.proc.poll() is None:
                return self.proc.pid
            return None

    def start(self):
        with self._lock:
            if self.desired_on and self._thread and self._thread.is_alive():
                return
            self.desired_on = True
            self._stop_all = False
            self._thread = threading.Thread(target=self._loop, daemon=True)
            self._thread.start()
        self.on_state_change()

    def stop(self):
        with self._lock:
            self.desired_on = False
            proc = self.proc
        self._terminate_proc(proc)
        self.on_log(self.tag, f"{self.label} 중지됨")
        self.on_state_change()

    def toggle(self):
        if self.desired_on:
            self.stop()
        else:
            self.start()

    def restart(self):
        self.stop()
        time.sleep(0.4)
        self.start()

    def shutdown(self):
        with self._lock:
            self._stop_all = True
            self.desired_on = False
            proc = self.proc
        self._terminate_proc(proc)

    def _terminate_proc(self, proc):
        if proc is None:
            return
        try:
            if proc.poll() is None:
                proc.terminate()
                deadline = time.time() + 3.0
                while proc.poll() is None and time.time() < deadline:
                    time.sleep(0.1)
                if proc.poll() is None:
                    proc.kill()
        except Exception:
            pass

    def _loop(self):
        env = os.environ.copy()
        env["PYTHONUNBUFFERED"] = "1"
        env["PYTHONIOENCODING"] = "utf-8"

        while True:
            with self._lock:
                if self._stop_all or not self.desired_on:
                    break

            script_path = self.cmd[2]
            if not os.path.isfile(script_path):
                self.on_log(self.tag, f"스크립트를 찾을 수 없음: {script_path}")
                time.sleep(10)
                continue

            try:
                proc = subprocess.Popen(
                    self.cmd,
                    cwd=self.cwd if os.path.isdir(self.cwd) else None,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    env=env,
                    creationflags=CREATE_NO_WINDOW,
                )
            except Exception as e:
                self.on_log(self.tag, f"실행 실패: {e} (5초 후 재시도)")
                time.sleep(5)
                continue

            with self._lock:
                self.proc = proc
                self.started_at = datetime.datetime.now().strftime("%H:%M:%S")

            self.on_log(self.tag, f"{self.label} 시작 (PID {proc.pid})")
            self.on_state_change()

            try:
                assert proc.stdout is not None
                for raw_line in iter(proc.stdout.readline, b""):
                    text = decode_line(raw_line).rstrip("\r\n")
                    if text:
                        self.on_log(self.tag, text)
                exit_code = proc.wait()
            except Exception as e:
                exit_code = -1
                self.on_log(self.tag, f"출력 읽기 오류: {e}")
            finally:
                with self._lock:
                    if self.proc is proc:
                        self.proc = None
                self.on_state_change()

            with self._lock:
                should_retry = self.desired_on and not self._stop_all
            if not should_retry:
                break
            self.on_log(self.tag, f"비정상 종료 (code={exit_code}). 5초 후 자동 재시작...")
            for _ in range(50):
                with self._lock:
                    if self._stop_all or not self.desired_on:
                        return
                time.sleep(0.1)


class RealRankusTrayApp:
    def __init__(self):
        self.logs = collections.deque(maxlen=400)
        self.log_lock = threading.Lock()
        self.workers = {}
        self.tray_icon = None
        self.icons = {
            "all": make_tray_icon("#e43b46"),
            "partial": make_tray_icon("#f59e0b"),
            "none": make_tray_icon("#64748b"),
        }

        for spec in WORKER_SPECS:
            self.workers[spec["key"]] = ManagedWorker(spec, self.append_log, self.refresh_tray)

        # Tkinter hidden root on main thread for clean status/log popup window
        self.root = tk.Tk()
        self.root.title("리얼랭커스 통합 워커 상태")
        self.root.geometry("680x540")
        self.root.minsize(560, 440)
        self.root.configure(bg="#f8fafc")
        self.root.protocol("WM_DELETE_WINDOW", self.hide_window)
        self._build_ui()
        self.root.withdraw()

        self.exiting = False

    def _build_ui(self):
        header = tk.Frame(self.root, bg="#0f172a", padx=16, pady=12)
        header.pack(fill=tk.X)
        tk.Label(
            header,
            text="리얼랭커스 통합 워커 관제 (자동화 / 텔레그램)",
            font=("Malgun Gothic", 12, "bold"),
            fg="#ffffff",
            bg="#0f172a",
        ).pack(side=tk.LEFT)
        tk.Button(
            header,
            text="모두 켜기",
            command=self.start_all,
            bg="#16a34a",
            fg="#ffffff",
            relief=tk.FLAT,
            padx=10,
            pady=4,
            font=("Malgun Gothic", 9, "bold"),
            cursor="hand2",
        ).pack(side=tk.RIGHT, padx=(6, 0))
        tk.Button(
            header,
            text="모두 끄기",
            command=self.stop_all,
            bg="#475569",
            fg="#ffffff",
            relief=tk.FLAT,
            padx=10,
            pady=4,
            font=("Malgun Gothic", 9, "bold"),
            cursor="hand2",
        ).pack(side=tk.RIGHT)

        cards_frame = tk.Frame(self.root, bg="#f8fafc", padx=14, pady=12)
        cards_frame.pack(fill=tk.X)

        self.row_widgets = {}
        for spec in WORKER_SPECS:
            key = spec["key"]
            card = tk.Frame(cards_frame, bg="#ffffff", highlightbackground="#e2e8f0", highlightthickness=1, padx=12, pady=10)
            card.pack(fill=tk.X, pady=(0, 8))

            left = tk.Frame(card, bg="#ffffff")
            left.pack(side=tk.LEFT, fill=tk.X, expand=True)
            tk.Label(left, text=spec["label"], font=("Malgun Gothic", 10, "bold"), fg="#0f172a", bg="#ffffff", anchor="w").pack(fill=tk.X)
            status_lbl = tk.Label(left, text="상태 확인 중...", font=("Malgun Gothic", 9), fg="#64748b", bg="#ffffff", anchor="w")
            status_lbl.pack(fill=tk.X, pady=(2, 0))

            right = tk.Frame(card, bg="#ffffff")
            right.pack(side=tk.RIGHT)
            toggle_btn = tk.Button(
                right,
                text="끄기",
                width=8,
                command=lambda k=key: self.workers[k].toggle(),
                relief=tk.FLAT,
                font=("Malgun Gothic", 9, "bold"),
                cursor="hand2",
                pady=4,
            )
            toggle_btn.pack(side=tk.LEFT, padx=(0, 6))
            restart_btn = tk.Button(
                right,
                text="재시작",
                width=7,
                command=lambda k=key: threading.Thread(target=self.workers[k].restart, daemon=True).start(),
                bg="#f1f5f9",
                fg="#0f172a",
                relief=tk.FLAT,
                font=("Malgun Gothic", 9, "bold"),
                cursor="hand2",
                pady=4,
            )
            restart_btn.pack(side=tk.LEFT)
            self.row_widgets[key] = {"status": status_lbl, "toggle": toggle_btn}

        log_head = tk.Frame(self.root, bg="#f8fafc", padx=14)
        log_head.pack(fill=tk.X)
        tk.Label(log_head, text="실시간 로그", font=("Malgun Gothic", 9, "bold"), fg="#334155", bg="#f8fafc").pack(side=tk.LEFT)
        tk.Button(
            log_head,
            text="로그 지우기",
            command=self.clear_logs,
            bg="#e2e8f0",
            fg="#334155",
            relief=tk.FLAT,
            padx=8,
            pady=2,
            font=("Malgun Gothic", 8, "bold"),
            cursor="hand2",
        ).pack(side=tk.RIGHT)

        log_wrap = tk.Frame(self.root, bg="#f8fafc", padx=14, pady=0)
        log_wrap.pack(fill=tk.BOTH, expand=True, pady=(6, 14))
        self.log_text = scrolledtext.ScrolledText(
            log_wrap,
            bg="#0f172a",
            fg="#e2e8f0",
            font=("Consolas", 9),
            relief=tk.FLAT,
            state=tk.DISABLED,
            wrap=tk.WORD,
        )
        self.log_text.pack(fill=tk.BOTH, expand=True)

    def append_log(self, tag, msg):
        ts = datetime.datetime.now().strftime("%H:%M:%S")
        line = f"[{ts}][{tag}] {msg}"
        with self.log_lock:
            self.logs.append(line)

    def clear_logs(self):
        with self.log_lock:
            self.logs.clear()
        self.log_text.configure(state=tk.NORMAL)
        self.log_text.delete("1.0", tk.END)
        self.log_text.configure(state=tk.DISABLED)

    def show_window(self, icon=None, item=None):
        def _show():
            self._update_window_widgets()
            self.root.deiconify()
            self.root.lift()
            self.root.focus_force()
        self.root.after(0, _show)

    def hide_window(self):
        self.root.withdraw()

    def start_all(self, icon=None, item=None):
        for w in self.workers.values():
            w.start()

    def stop_all(self, icon=None, item=None):
        for w in self.workers.values():
            threading.Thread(target=w.stop, daemon=True).start()

    def quit_app(self, icon=None, item=None):
        self.exiting = True
        for w in self.workers.values():
            w.shutdown()
        if self.tray_icon:
            try:
                self.tray_icon.stop()
            except Exception:
                pass
        self.root.after(0, self.root.destroy)

    def _compute_status(self):
        auto_on = self.workers["auto"].is_running()
        tg_on = self.workers["tg"].is_running()
        morning_on = self.workers["morning"].is_running()
        running_cnt = sum([auto_on, tg_on, morning_on])
        if running_cnt == len(self.workers):
            icon_img = self.icons["all"]
        elif running_cnt > 0:
            icon_img = self.icons["partial"]
        else:
            icon_img = self.icons["none"]
        title = (
            f"리얼랭커스 워커 | 자동화: {'ON' if auto_on else 'OFF'} / "
            f"텔레그램: {'ON' if tg_on else 'OFF'} / 아침봇: {'ON' if morning_on else 'OFF'}"
        )
        return icon_img, title

    def refresh_tray(self):
        if not self.tray_icon or self.exiting:
            return
        try:
            img, title = self._compute_status()
            self.tray_icon.icon = img
            self.tray_icon.title = title
            self.tray_icon.update_menu()
        except Exception:
            pass

    def _update_window_widgets(self):
        if self.exiting:
            return
        for key, w in self.workers.items():
            rw = self.row_widgets[key]
            running = w.is_running()
            pid = w.get_pid()
            if running:
                rw["status"].configure(text=f"실행 중 (PID {pid} / 시작 {w.started_at})", fg="#047857")
                rw["toggle"].configure(text="끄기", bg="#fee2e2", fg="#b91c1c")
            elif w.desired_on:
                rw["status"].configure(text="시작 또는 재시작 대기 중...", fg="#b45309")
                rw["toggle"].configure(text="끄기", bg="#fee2e2", fg="#b91c1c")
            else:
                rw["status"].configure(text="중지됨", fg="#64748b")
                rw["toggle"].configure(text="켜기", bg="#dcfce7", fg="#15803d")

        if self.root.state() != "withdrawn":
            with self.log_lock:
                full_text = "\n".join(self.logs)
            current = self.log_text.get("1.0", "end-1c")
            if current != full_text:
                self.log_text.configure(state=tk.NORMAL)
                self.log_text.delete("1.0", tk.END)
                self.log_text.insert(tk.END, full_text)
                self.log_text.see(tk.END)
                self.log_text.configure(state=tk.DISABLED)

    def _periodic_ui_tick(self):
        if self.exiting:
            return
        self._update_window_widgets()
        self.refresh_tray()
        self.root.after(1000, self._periodic_ui_tick)

    def _build_tray_menu(self):
        return pystray.Menu(
            pystray.MenuItem("상태 및 로그 창 열기", self.show_window, default=True),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem(
                lambda item: f"어드민 자동화 (pc_macro): {'실행중' if self.workers['auto'].is_running() else '중지됨'}",
                lambda icon, item: self.workers["auto"].toggle(),
                checked=lambda item: self.workers["auto"].desired_on,
            ),
            pystray.MenuItem(
                lambda item: f"텔레그램 수신 (/shorts): {'실행중' if self.workers['tg'].is_running() else '중지됨'}",
                lambda icon, item: self.workers["tg"].toggle(),
                checked=lambda item: self.workers["tg"].desired_on,
            ),
            pystray.MenuItem(
                lambda item: f"아침 브리핑 봇 (/morning, /cafe): {'실행중' if self.workers['morning'].is_running() else '중지됨'}",
                lambda icon, item: self.workers["morning"].toggle(),
                checked=lambda item: self.workers["morning"].desired_on,
            ),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem("모두 켜기", self.start_all),
            pystray.MenuItem("모두 끄기", self.stop_all),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem("트레이 앱 종료", self.quit_app),
        )

    def run(self):
        self.start_all()
        img, title = self._compute_status()
        self.tray_icon = pystray.Icon("RealRankusUnifiedWorker", img, title, self._build_tray_menu())
        threading.Thread(target=self.tray_icon.run, daemon=True).start()
        self.root.after(800, self._periodic_ui_tick)
        self.root.mainloop()


if __name__ == "__main__":
    RealRankusTrayApp().run()
