# -*- coding: utf-8 -*-
r"""
RealRankus Real-Price PC System Tray Worker (pc_price)
- Runs C:\Real_Estate\admin_automation_agent.py --agent pc_price without console window
- Dynamic Windows System Tray icon:
  - Brand Red (#E43B46): Running
  - Gray (#64748B): Stopped
- Click / Right-click to view status, live logs, and toggle ON/OFF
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

AGENT_SCRIPT = r"C:\Real_Estate\admin_automation_agent.py"
AGENT_CWD = r"C:\Real_Estate"
WORKER_LABEL = "실거래가 에이전트 (pc_price)"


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


class PriceAgentWorker:
    def __init__(self, on_log, on_state_change):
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
        self.on_log(f"{WORKER_LABEL} 중지됨")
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
        cmd = [PYTHON_EXE, "-u", AGENT_SCRIPT, "--agent", "pc_price"]

        while True:
            with self._lock:
                if self._stop_all or not self.desired_on:
                    break

            if not os.path.isfile(AGENT_SCRIPT):
                self.on_log(f"스크립트를 찾을 수 없음: {AGENT_SCRIPT}")
                time.sleep(10)
                continue

            try:
                proc = subprocess.Popen(
                    cmd,
                    cwd=AGENT_CWD if os.path.isdir(AGENT_CWD) else None,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    env=env,
                    creationflags=CREATE_NO_WINDOW,
                )
            except Exception as e:
                self.on_log(f"실행 실패: {e} (5초 후 재시도)")
                time.sleep(5)
                continue

            with self._lock:
                self.proc = proc
                self.started_at = datetime.datetime.now().strftime("%H:%M:%S")

            self.on_log(f"{WORKER_LABEL} 시작 (PID {proc.pid})")
            self.on_state_change()

            try:
                assert proc.stdout is not None
                for raw_line in iter(proc.stdout.readline, b""):
                    text = decode_line(raw_line).rstrip("\r\n")
                    if text:
                        self.on_log(text)
                exit_code = proc.wait()
            except Exception as e:
                exit_code = -1
                self.on_log(f"출력 읽기 오류: {e}")
            finally:
                with self._lock:
                    if self.proc is proc:
                        self.proc = None
                self.on_state_change()

            with self._lock:
                should_retry = self.desired_on and not self._stop_all
            if not should_retry:
                break
            self.on_log(f"비정상 종료 (code={exit_code}). 5초 후 자동 재시작...")
            for _ in range(50):
                with self._lock:
                    if self._stop_all or not self.desired_on:
                        return
                time.sleep(0.1)


class RealRankusPriceTrayApp:
    def __init__(self):
        self.logs = collections.deque(maxlen=400)
        self.log_lock = threading.Lock()
        self.tray_icon = None
        self.exiting = False
        self.icons = {
            "on": make_tray_icon("#e43b46"),
            "off": make_tray_icon("#64748b"),
        }
        self.worker = PriceAgentWorker(self.append_log, self.refresh_tray)

        self.root = tk.Tk()
        self.root.title("리얼랭커스 실거래가 PC 에이전트 (pc_price)")
        self.root.geometry("640x430")
        self.root.minsize(520, 340)
        self.root.configure(bg="#f8fafc")
        self.root.protocol("WM_DELETE_WINDOW", self.hide_window)
        self._build_ui()
        self.root.withdraw()

    def _build_ui(self):
        header = tk.Frame(self.root, bg="#0f172a", padx=16, pady=12)
        header.pack(fill=tk.X)
        tk.Label(
            header,
            text="리얼랭커스 실거래가 PC 에이전트 (pc_price)",
            font=("Malgun Gothic", 11, "bold"),
            fg="#ffffff",
            bg="#0f172a",
        ).pack(side=tk.LEFT)

        card_wrap = tk.Frame(self.root, bg="#f8fafc", padx=14, pady=12)
        card_wrap.pack(fill=tk.X)

        card = tk.Frame(card_wrap, bg="#ffffff", highlightbackground="#e2e8f0", highlightthickness=1, padx=12, pady=10)
        card.pack(fill=tk.X)

        left = tk.Frame(card, bg="#ffffff")
        left.pack(side=tk.LEFT, fill=tk.X, expand=True)
        tk.Label(left, text=WORKER_LABEL, font=("Malgun Gothic", 10, "bold"), fg="#0f172a", bg="#ffffff", anchor="w").pack(fill=tk.X)
        self.status_lbl = tk.Label(left, text="상태 확인 중...", font=("Malgun Gothic", 9), fg="#64748b", bg="#ffffff", anchor="w")
        self.status_lbl.pack(fill=tk.X, pady=(2, 0))

        right = tk.Frame(card, bg="#ffffff")
        right.pack(side=tk.RIGHT)
        self.toggle_btn = tk.Button(
            right,
            text="끄기",
            width=8,
            command=self.worker.toggle,
            relief=tk.FLAT,
            font=("Malgun Gothic", 9, "bold"),
            cursor="hand2",
            pady=4,
        )
        self.toggle_btn.pack(side=tk.LEFT, padx=(0, 6))
        tk.Button(
            right,
            text="재시작",
            width=7,
            command=lambda: threading.Thread(target=self.worker.restart, daemon=True).start(),
            bg="#f1f5f9",
            fg="#0f172a",
            relief=tk.FLAT,
            font=("Malgun Gothic", 9, "bold"),
            cursor="hand2",
            pady=4,
        ).pack(side=tk.LEFT)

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

    def append_log(self, msg):
        ts = datetime.datetime.now().strftime("%H:%M:%S")
        with self.log_lock:
            self.logs.append(f"[{ts}][PRICE] {msg}")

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

    def quit_app(self, icon=None, item=None):
        self.exiting = True
        self.worker.shutdown()
        if self.tray_icon:
            try:
                self.tray_icon.stop()
            except Exception:
                pass
        self.root.after(0, self.root.destroy)

    def _compute_status(self):
        on = self.worker.is_running()
        return (
            self.icons["on" if on else "off"],
            f"리얼랭커스 실거래가 PC | {'실행중' if on else '중지됨'}",
        )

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
        running = self.worker.is_running()
        pid = self.worker.get_pid()
        if running:
            self.status_lbl.configure(text=f"실행 중 (PID {pid} / 시작 {self.worker.started_at})", fg="#047857")
            self.toggle_btn.configure(text="끄기", bg="#fee2e2", fg="#b91c1c")
        elif self.worker.desired_on:
            self.status_lbl.configure(text="시작 또는 재시작 대기 중...", fg="#b45309")
            self.toggle_btn.configure(text="끄기", bg="#fee2e2", fg="#b91c1c")
        else:
            self.status_lbl.configure(text="중지됨", fg="#64748b")
            self.toggle_btn.configure(text="켜기", bg="#dcfce7", fg="#15803d")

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
                lambda item: f"실거래가 에이전트 (pc_price): {'실행중' if self.worker.is_running() else '중지됨'}",
                lambda icon, item: self.worker.toggle(),
                checked=lambda item: self.worker.desired_on,
            ),
            pystray.MenuItem(
                "재시작",
                lambda icon, item: threading.Thread(target=self.worker.restart, daemon=True).start(),
            ),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem("트레이 앱 종료", self.quit_app),
        )

    def run(self):
        self.worker.start()
        img, title = self._compute_status()
        self.tray_icon = pystray.Icon("RealRankusPriceTrayWorker", img, title, self._build_tray_menu())
        threading.Thread(target=self.tray_icon.run, daemon=True).start()
        self.root.after(800, self._periodic_ui_tick)
        self.root.mainloop()


if __name__ == "__main__":
    RealRankusPriceTrayApp().run()
