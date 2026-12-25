"""Android emulator/device helpers: install, launch, probe and logcat."""

from __future__ import annotations

import os
import re
import subprocess
import sys
import time
from pathlib import Path

from . import config
from .errors import DeviceError, ToolError
from .tools import Tools, run_command
from .util import now_iso

DEFAULT_LOG_FILTER = (
    r"ru\.yandex\.music|PassportRuntime|application signature mismatch|"
    r"FATAL EXCEPTION|AndroidRuntime|System\.exit"
)

PROBE_FORBIDDEN = (
    ("signature mismatch", re.compile(r"application signature mismatch", re.IGNORECASE)),
    ("PassportRuntime initial error", re.compile(r"Passport initial error", re.IGNORECASE)),
    ("FATAL EXCEPTION", re.compile(r"FATAL EXCEPTION")),
    ("AndroidRuntime crash", re.compile(r"E/AndroidRuntime")),
    ("app System.exit", re.compile(r"[IWE]/\s*ru\.yandex\.music.*System\.exit called")),
)


def _adb(tools: Tools) -> Path:
    adb = tools.adb
    if adb is None or not adb.is_file():
        raise DeviceError("adb not found in Android SDK platform-tools")
    return adb


def list_adb_devices(tools: Tools) -> list[dict[str, str]]:
    adb = _adb(tools)
    completed = run_command([adb, "devices", "-l"], env=tools.env(), timeout=30, check=False)
    devices: list[dict[str, str]] = []
    for line in completed.stdout.splitlines():
        line = line.strip()
        if not line or line.startswith("List of devices") or line.startswith("*"):
            continue
        parts = line.split()
        if len(parts) >= 2:
            devices.append(
                {
                    "serial": parts[0],
                    "state": parts[1],
                    "details": " ".join(parts[2:]),
                }
            )
    return devices


def resolve_serial(tools: Tools, serial: str | None = None) -> str:
    if serial:
        return serial
    env_serial = os.environ.get("ANDROID_SERIAL")
    if env_serial:
        return env_serial
    devices = [d for d in list_adb_devices(tools) if d["state"] == "device"]
    if not devices:
        raise DeviceError(
            "No online Android device/emulator found (`adb devices -l`). "
            "Start an emulator first; lab.py never starts or kills emulators itself."
        )
    if len(devices) > 1:
        serials = ", ".join(d["serial"] for d in devices)
        raise DeviceError(
            f"Multiple devices connected ({serials}). Pass --serial <id> or set ANDROID_SERIAL."
        )
    return devices[0]["serial"]


def adb_run(
    tools: Tools,
    serial: str,
    args: list[str],
    *,
    timeout: int = 120,
    check: bool = True,
    log_path: Path | None = None,
) -> subprocess.CompletedProcess[str]:
    adb = _adb(tools)
    return run_command(
        [adb, "-s", serial, *args],
        env=tools.env(),
        log_path=log_path,
        timeout=timeout,
        check=check,
    )


def install_apk(
    tools: Tools,
    apk: Path,
    *,
    serial: str | None = None,
    fresh: bool = False,
    timeout: int = 300,
) -> dict:
    apk = Path(apk).resolve()
    if not apk.is_file():
        raise DeviceError(f"APK not found: {apk}")
    serial = resolve_serial(tools, serial)
    config.LOG_DIR.mkdir(parents=True, exist_ok=True)
    log_path = config.LOG_DIR / "adb-install.log"
    lines: list[str] = []
    if fresh:
        uninstall = adb_run(
            tools, serial, ["uninstall", config.PACKAGE_NAME], timeout=60, check=False
        )
        lines.append(f"$ adb -s {serial} uninstall {config.PACKAGE_NAME}\n{uninstall.stdout.strip()}")
    completed = adb_run(
        tools,
        serial,
        ["install", "-r", str(apk)],
        timeout=timeout,
        check=False,
    )
    lines.append(f"$ adb -s {serial} install -r {apk}\n{completed.stdout.strip()}")
    log_path.write_text("\n\n".join(lines) + "\n", encoding="utf-8")
    if completed.returncode != 0 or "Success" not in completed.stdout:
        output = completed.stdout.strip()
        if "INSTALL_FAILED_UPDATE_INCOMPATIBLE" in output or "signatures do not match" in output:
            raise DeviceError(
                "Install failed: the installed app is signed with another key.\n"
                "Use `lab.py deploy --fresh` / `lab.py install --fresh` to uninstall it first "
                "(this wipes app data on that device).\n" + output[-1000:]
            )
        raise DeviceError(f"adb install failed:\n{output[-1500:]}\nLog: {log_path}")
    return {"serial": serial, "apk": str(apk), "fresh": fresh, "log": str(log_path)}


def launch_app(tools: Tools, *, serial: str | None = None, clear_log: bool = True) -> dict:
    serial = resolve_serial(tools, serial)
    adb_run(tools, serial, ["shell", "am", "force-stop", config.PACKAGE_NAME], timeout=30)
    if clear_log:
        adb_run(tools, serial, ["logcat", "-c"], timeout=30, check=False)
    monkey = adb_run(
        tools,
        serial,
        [
            "shell",
            "monkey",
            "-p",
            config.PACKAGE_NAME,
            "-c",
            "android.intent.category.LAUNCHER",
            "1",
        ],
        timeout=30,
        check=False,
    )
    if monkey.returncode != 0:
        raise DeviceError(f"Failed to launch {config.PACKAGE_NAME}:\n{monkey.stdout[-1000:]}")
    return {"serial": serial, "launched": True, "monkey_output": monkey.stdout.strip()}


def _top_activity(dump: str) -> str | None:
    for line in dump.splitlines():
        if "topResumedActivity" in line or "mResumedActivity" in line:
            match = re.search(r"([A-Za-z0-9_.]+/[A-Za-z0-9_.$]+)", line)
            if match:
                return match.group(1)
    return None


def _first_app_activity(dump: str, package: str) -> str | None:
    match = re.search(rf"({re.escape(package)}/[A-Za-z0-9_.$]+)", dump)
    return match.group(1) if match else None


def _is_permission_dialog(activity: str | None) -> bool:
    if not activity:
        return False
    return activity.startswith(
        ("com.google.android.permissioncontroller/", "com.android.permissioncontroller/")
    )


def probe_app(
    tools: Tools,
    *,
    serial: str | None = None,
    wait: int = 8,
    screenshot: bool = True,
) -> dict:
    serial = resolve_serial(tools, serial)
    config.LOG_DIR.mkdir(parents=True, exist_ok=True)
    time.sleep(max(0, wait))
    pid1 = adb_run(tools, serial, ["shell", "pidof", config.PACKAGE_NAME], timeout=20, check=False).stdout.strip()
    activity_dump = adb_run(
        tools, serial, ["shell", "dumpsys", "activity", "activities"], timeout=40, check=False
    ).stdout
    top = _top_activity(activity_dump)
    time.sleep(2)
    pid2 = adb_run(tools, serial, ["shell", "pidof", config.PACKAGE_NAME], timeout=20, check=False).stdout.strip()
    logcat = adb_run(tools, serial, ["logcat", "-d", "-v", "brief"], timeout=60, check=False).stdout
    log_path = config.LOG_DIR / "device-logcat.txt"
    log_path.write_text(logcat, encoding="utf-8")

    forbidden: list[dict[str, str]] = []
    for line in logcat.splitlines():
        for label, pattern in PROBE_FORBIDDEN:
            if pattern.search(line):
                forbidden.append({"reason": label, "line": line.strip()[:500]})

    screenshot_path: str | None = None
    if screenshot:
        adb = _adb(tools)
        try:
            shot = subprocess.run(
                [str(adb), "-s", serial, "exec-out", "screencap", "-p"],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                timeout=30,
            )
            if shot.returncode == 0 and shot.stdout.startswith(b"\x89PNG"):
                config.SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
                target = config.SCREENSHOT_DIR / "last-screen.png"
                target.write_bytes(shot.stdout)
                screenshot_path = str(target)
        except (OSError, subprocess.TimeoutExpired):
            pass

    app_activity = _first_app_activity(activity_dump, config.PACKAGE_NAME)
    permission_prompt = bool(
        pid1 and pid2 and _is_permission_dialog(top) and app_activity
    )
    app_visible = bool(top and config.PACKAGE_NAME in top) or permission_prompt
    passed = bool(pid1 and pid2 and app_visible and not forbidden)
    return {
        "serial": serial,
        "checked_at": now_iso(),
        "passed": passed,
        "pid": pid1,
        "pid_after_2s": pid2,
        "top_activity": top,
        "app_activity": app_activity,
        "permission_prompt": permission_prompt,
        "waited_seconds": wait,
        "forbidden": forbidden[:30],
        "logcat_path": str(log_path),
        "screenshot_path": screenshot_path,
        "logcat_lines": len(logcat.splitlines()),
    }


def deploy_apk(
    tools: Tools,
    apk: Path,
    *,
    serial: str | None = None,
    fresh: bool = False,
    wait: int = 8,
    screenshot: bool = True,
) -> dict:
    install = install_apk(tools, apk, serial=serial, fresh=fresh)
    serial = install["serial"]
    launch_app(tools, serial=serial, clear_log=True)
    print(f"Installed {Path(apk).name}; launched; waiting {wait}s...", file=sys.stderr)
    probe = probe_app(tools, serial=serial, wait=wait, screenshot=screenshot)
    probe["install"] = install
    return probe


def format_probe(probe: dict) -> str:
    lines = [
        f"Device:       {probe['serial']}",
        f"Result:       {'PASS' if probe['passed'] else 'FAIL'}",
        f"PID:          {probe['pid'] or '(not running)'} (after 2s: {probe['pid_after_2s'] or '(not running)'})",
        f"Top activity: {probe['top_activity'] or '(unknown)'}",
    ]
    if probe.get("permission_prompt"):
        lines.append(
            f"Note:         system permission dialog is on top; app activity "
            f"{probe.get('app_activity')} is alive behind it"
        )
    lines += [
        f"Logcat:       {probe['logcat_path']}",
    ]
    if probe.get("screenshot_path"):
        lines.append(f"Screenshot:   {probe['screenshot_path']}")
    if probe["forbidden"]:
        lines.append("Forbidden log lines:")
        for item in probe["forbidden"][:10]:
            lines.append(f"  [{item['reason']}] {item['line']}")
    return "\n".join(lines)


def fetch_logs(
    tools: Tools,
    *,
    serial: str | None = None,
    lines: int = 120,
    pattern: str | None = None,
    full: bool = False,
) -> str:
    serial = resolve_serial(tools, serial)
    logcat = adb_run(tools, serial, ["logcat", "-d", "-v", "brief"], timeout=60, check=False).stdout
    all_lines = logcat.splitlines()
    if full:
        selected = all_lines
    else:
        regex = re.compile(pattern or DEFAULT_LOG_FILTER, re.IGNORECASE)
        selected = [
            line
            for line in all_lines
            if regex.search(line) and not line.startswith("I/adbd")
        ]
    return "\n".join(selected[-lines:]) if selected else "(no matching log lines)"
