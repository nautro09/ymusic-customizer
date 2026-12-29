"""External tool discovery, pinned downloads and subprocess helpers."""

from __future__ import annotations

import hashlib
import os
import re
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from dataclasses import dataclass
from pathlib import Path

from . import config
from .errors import ToolError
from .util import sha256_file


@dataclass(frozen=True)
class Tools:
    java: Path
    sdk: Path
    build_tools: Path

    @property
    def java_home(self) -> Path:
        return self.java.parent.parent

    @property
    def aapt2(self) -> Path:
        return _exe(self.build_tools, "aapt2")

    @property
    def zipalign(self) -> Path:
        return _exe(self.build_tools, "zipalign")

    @property
    def apksigner(self) -> Path:
        return _exe(self.build_tools, "apksigner")

    @property
    def adb(self) -> Path | None:
        for name in ("adb.exe", "adb"):
            path = self.sdk / "platform-tools" / name
            if path.is_file():
                return path
        return None

    @property
    def android_jar(self) -> Path | None:
        platforms = self.sdk / "platforms"
        preferred = platforms / "android-36" / "android.jar"
        if preferred.is_file():
            return preferred
        if platforms.is_dir():
            jars = sorted(platforms.glob("android-*/android.jar"))
            if jars:
                return jars[-1]
        return None

    @property
    def apktool_jar(self) -> Path:
        return config.APKTOOL_JAR

    @property
    def jadx_jar(self) -> Path | None:
        return config.JADX_ALL_JAR if config.JADX_ALL_JAR.is_file() else None

    @property
    def ghidra_home(self) -> Path | None:
        return find_ghidra()

    def env(self, extra: dict[str, str] | None = None) -> dict[str, str]:
        env = os.environ.copy()
        env["JAVA_HOME"] = str(self.java_home)
        env["ANDROID_HOME"] = str(self.sdk)
        env["ANDROID_SDK_ROOT"] = str(self.sdk)
        if extra:
            env.update(extra)
        return env


def _exe(directory: Path, name: str) -> Path:
    names = [f"{name}.exe", f"{name}.bat", f"{name}.cmd", name] if os.name == "nt" else [name]
    for candidate_name in names:
        candidate = directory / candidate_name
        if candidate.is_file():
            return candidate
    return directory / names[0]


def _version_key(name: str) -> tuple[int, ...]:
    return tuple(int(part) for part in re.findall(r"\d+", name))


def find_java() -> Path:
    candidates: list[Path] = []
    java_home = os.environ.get("JAVA_HOME")
    if java_home:
        candidates.append(Path(java_home) / "bin" / "java.exe")
        candidates.append(Path(java_home) / "bin" / "java")
    candidates += [
        Path(r"C:\Program Files\Android\Android Studio\jbr\bin\java.exe"),
        Path(r"C:\Program Files\Android\Android Studio\jre\bin\java.exe"),
        Path.home() / "AppData" / "Local" / "Android" / "Android Studio" / "jbr" / "bin" / "java.exe",
    ]
    which = shutil.which("java")
    if which:
        candidates.append(Path(which))
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    raise ToolError(
        "Java not found. Install Android Studio (JBR) or set JAVA_HOME to a JDK 17+."
    )


def find_sdk(override: Path | None = None) -> Path:
    local = os.environ.get("LOCALAPPDATA")
    candidates: list[Path] = []
    if override:
        candidates.append(Path(override))
    for env_name in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        value = os.environ.get(env_name)
        if value:
            candidates.append(Path(value))
    if local:
        candidates.append(Path(local) / "Android" / "Sdk")
    candidates += [
        Path.home() / "AppData" / "Local" / "Android" / "Sdk",
        Path.home() / "Library" / "Android" / "sdk",
        Path.home() / "Android" / "Sdk",
    ]
    seen: set[Path] = set()
    for candidate in candidates:
        try:
            resolved = candidate.resolve()
        except OSError:
            resolved = candidate
        if resolved in seen:
            continue
        seen.add(resolved)
        if (resolved / "build-tools").is_dir():
            return resolved
    raise ToolError("Android SDK not found. Set ANDROID_HOME or pass --sdk <path>.")


def find_build_tools(sdk: Path, preferred: str = config.PREFERRED_BUILD_TOOLS) -> Path:
    base = sdk / "build-tools"
    preferred_dir = base / preferred
    if preferred_dir.is_dir():
        return preferred_dir
    dirs = [p for p in base.iterdir() if p.is_dir()] if base.is_dir() else []
    if not dirs:
        raise ToolError(f"No Android build-tools found under {base}")
    return max(dirs, key=lambda p: _version_key(p.name))


def make_tools(sdk: Path | None = None, java: Path | None = None) -> Tools:
    java_path = Path(java) if java else find_java()
    sdk_path = find_sdk(sdk)
    return Tools(java=java_path, sdk=sdk_path, build_tools=find_build_tools(sdk_path))


def _is_ghidra_root(path: Path) -> bool:
    support = path / "support"
    return (support / "analyzeHeadless.bat").is_file() or (
        support / "analyzeHeadless"
    ).is_file()


def find_ghidra() -> Path | None:
    """Locate Ghidra via GHIDRA_HOME or common per-user install locations."""
    candidates: list[Path] = []
    env_home = os.environ.get("GHIDRA_HOME", "").strip()
    if env_home:
        candidates.append(Path(env_home).expanduser())

    home = Path.home()
    for root in (home / "Desktop", home / "Downloads", home):
        if not root.is_dir():
            continue
        for pattern in ("ghidra_*_PUBLIC", "*/ghidra_*_PUBLIC"):
            try:
                candidates.extend(sorted(root.glob(pattern), reverse=True))
            except OSError:
                continue

    seen: set[Path] = set()
    for candidate in candidates:
        try:
            resolved = candidate.resolve()
        except OSError:
            resolved = candidate
        if resolved in seen:
            continue
        seen.add(resolved)
        if _is_ghidra_root(resolved):
            return resolved
    return None


def _download(url: str, destination: Path, expected_sha256: str) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    tmp = destination.with_suffix(destination.suffix + ".part")
    print(f"Downloading {url}", file=sys.stderr)
    request = urllib.request.Request(url, headers={"User-Agent": "ymusic-apk-lab/2.0"})
    try:
        with urllib.request.urlopen(request, timeout=180) as response, tmp.open("wb") as out:
            shutil.copyfileobj(response, out)
        actual = sha256_file(tmp)
        if actual != expected_sha256:
            raise ToolError(
                f"Checksum mismatch for {url}: expected {expected_sha256}, got {actual}"
            )
        os.replace(tmp, destination)
    except ToolError:
        raise
    except Exception as exc:
        raise ToolError(f"Failed to download {url}: {exc}") from exc
    finally:
        if tmp.exists():
            try:
                tmp.unlink()
            except OSError:
                pass


def ensure_apktool(force: bool = False) -> Path:
    jar = config.APKTOOL_JAR
    if not force and jar.is_file() and sha256_file(jar) == config.APKTOOL_SHA256:
        return jar
    _download(config.APKTOOL_URL, jar, config.APKTOOL_SHA256)
    return jar


def ensure_jadx(force: bool = False) -> Path:
    zip_path = config.JADX_ZIP
    jar = config.JADX_ALL_JAR
    if not force and jar.is_file() and config.JADX_DIR.is_dir():
        return jar
    if force or not zip_path.is_file() or sha256_file(zip_path) != config.JADX_SHA256:
        _download(config.JADX_URL, zip_path, config.JADX_SHA256)
    if config.JADX_DIR.exists():
        shutil.rmtree(config.JADX_DIR)
    tmp_dir = config.TOOLS_DIR / "jadx-extract.tmp"
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    with zipfile.ZipFile(zip_path) as archive:
        archive.extractall(tmp_dir)
    if (tmp_dir / "lib").is_dir():
        os.replace(tmp_dir, config.JADX_DIR)
    else:
        candidates = [p for p in tmp_dir.iterdir() if p.is_dir() and (p / "lib").is_dir()]
        if not candidates:
            raise ToolError("Unexpected jadx archive layout")
        os.replace(candidates[0], config.JADX_DIR)
        shutil.rmtree(tmp_dir, ignore_errors=True)
    if not jar.is_file():
        raise ToolError(f"jadx CLI jar not found after extraction: {jar}")
    return jar


def run_command(
    args: list[str | Path],
    *,
    cwd: Path | None = None,
    env: dict[str, str] | None = None,
    log_path: Path | None = None,
    timeout: int | None = None,
    check: bool = True,
) -> subprocess.CompletedProcess[str]:
    cmd = [str(arg) for arg in args]
    if log_path is not None:
        log_path.parent.mkdir(parents=True, exist_ok=True)
    try:
        completed = subprocess.run(
            cmd,
            cwd=str(cwd) if cwd else None,
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
        )
    except OSError as exc:
        raise ToolError(f"Failed to start {cmd[0]}: {exc}") from exc
    except subprocess.TimeoutExpired as exc:
        raise ToolError(f"Command timed out after {timeout}s: {' '.join(cmd[:4])}") from exc
    if log_path is not None:
        log_path.write_text(completed.stdout, encoding="utf-8")
    if check and completed.returncode != 0:
        tail = "\n".join(completed.stdout.splitlines()[-30:])
        location = f" (log: {log_path})" if log_path else ""
        raise ToolError(
            f"Command failed with exit code {completed.returncode}: {' '.join(cmd[:5])}{location}\n{tail}"
        )
    return completed


def run_apktool(
    tools: Tools,
    *args: str | Path,
    log_path: Path | None = None,
    timeout: int | None = None,
    check: bool = True,
) -> subprocess.CompletedProcess[str]:
    jar = ensure_apktool()
    cmd: list[str | Path] = [tools.java, "-Xmx6G", "-jar", jar, *args]
    return run_command(
        cmd,
        env=tools.env(),
        log_path=log_path,
        timeout=timeout,
        check=check,
    )


def run_jadx(
    tools: Tools,
    *args: str | Path,
    log_path: Path | None = None,
    timeout: int | None = None,
    check: bool = True,
) -> subprocess.CompletedProcess[str]:
    jar = ensure_jadx()
    cmd: list[str | Path] = [
        tools.java,
        "-Xmx6G",
        "-cp",
        jar,
        config.JADX_MAIN_CLASS,
        *args,
    ]
    return run_command(
        cmd,
        env=tools.env(),
        log_path=log_path,
        timeout=timeout,
        check=check,
    )


def java_version(tools: Tools) -> str:
    try:
        completed = subprocess.run(
            [str(tools.java), "-version"],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=20,
        )
        for line in completed.stdout.splitlines():
            if "version" in line.lower():
                return line.strip()
        return completed.stdout.strip().splitlines()[0] if completed.stdout.strip() else "unknown"
    except Exception as exc:  # pragma: no cover - diagnostics only
        return f"unavailable ({exc})"


def tool_status(tools: Tools) -> dict[str, object]:
    """Return a JSON-serializable status dictionary (does not download tools)."""
    apktool_ok = tools.apktool_jar.is_file() and sha256_file(tools.apktool_jar) == config.APKTOOL_SHA256
    jadx_ok = tools.jadx_jar is not None
    ghidra = tools.ghidra_home
    return {
        "java": {"path": str(tools.java), "version": java_version(tools)},
        "sdk": str(tools.sdk),
        "build_tools": str(tools.build_tools),
        "aapt2": {"path": str(tools.aapt2), "exists": tools.aapt2.is_file()},
        "zipalign": {"path": str(tools.zipalign), "exists": tools.zipalign.is_file()},
        "apksigner": {"path": str(tools.apksigner), "exists": tools.apksigner.is_file()},
        "adb": {"path": str(tools.adb) if tools.adb else None, "exists": bool(tools.adb)},
        "apktool": {
            "path": str(tools.apktool_jar),
            "exists": tools.apktool_jar.is_file(),
            "checksum_ok": apktool_ok,
            "version": config.APKTOOL_VERSION,
        },
        "jadx": {
            "path": str(tools.jadx_jar) if tools.jadx_jar else None,
            "exists": jadx_ok,
            "version": config.JADX_VERSION,
        },
        "ghidra": {
            "path": str(ghidra) if ghidra else None,
            "exists": bool(ghidra),
        },
        "keystore": {
            "path": str(config.DEFAULT_KEYSTORE),
            "exists": config.DEFAULT_KEYSTORE.is_file(),
        },
        "source": {
            "path": str(config.DEFAULT_SOURCE),
            "exists": config.DEFAULT_SOURCE.is_file(),
        },
    }
