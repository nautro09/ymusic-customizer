"""Source APK validation, apktool decode, stage copying and tree diffs."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

from . import config
from .errors import BuildError, ToolError
from .tools import Tools, run_apktool
from .util import atomic_write_bytes, now_iso, sha256_file


def resolve_source(path: Path | None = None) -> Path:
    source = Path(path).expanduser().resolve() if path else config.DEFAULT_SOURCE
    return source


def verify_source(path: Path, allow_other: bool = False) -> dict[str, object]:
    path = Path(path).resolve()
    if not path.is_file():
        raise BuildError(
            f"Source APK not found: {path}\n"
            f"Place the original standalone {config.VERSION_NAME} APK there "
            f"(sha256={config.SOURCE_SHA256}, size={config.SOURCE_SIZE})."
        )
    size = path.stat().st_size
    digest = sha256_file(path)
    if digest != config.SOURCE_SHA256 and not allow_other:
        raise BuildError(
            f"Unexpected source APK checksum.\n"
            f"  file:   {path}\n"
            f"  size:   {size} (expected {config.SOURCE_SIZE})\n"
            f"  sha256: {digest}\n"
            f"  needed: {config.SOURCE_SHA256} ({config.VERSION_NAME})\n"
            "Use the original standalone APK or pass --allow-other-apk for another release."
        )
    return {
        "path": str(path),
        "name": path.name,
        "sha256": digest,
        "size": size,
        "pinned": digest == config.SOURCE_SHA256,
    }


def read_json(path: Path) -> dict | None:
    if not path.is_file():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError, UnicodeDecodeError):
        return None


def write_json(path: Path, data: dict) -> None:
    import json as _json

    text = _json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    atomic_write_bytes(path, text.encode("utf-8"))


def read_base_state() -> dict | None:
    return read_json(config.BASE_STATE_FILE)


def base_is_ready(source_sha256: str | None = None) -> bool:
    if not (config.BASE_DIR / "apktool.yml").is_file():
        return False
    if not (config.BASE_DIR / "smali").is_dir():
        return False
    state = read_base_state()
    if not state:
        return False
    if state.get("apktool_version") != config.APKTOOL_VERSION:
        return False
    if source_sha256 is not None and state.get("source", {}).get("sha256") != source_sha256:
        return False
    return True


def _tree_stats(root: Path) -> tuple[int, int]:
    files = 0
    size = 0
    for dirpath, _dirnames, filenames in os.walk(root):
        for name in filenames:
            files += 1
            try:
                size += (Path(dirpath) / name).stat().st_size
            except OSError:
                pass
    return files, size


def decode_base(
    tools: Tools,
    source: Path,
    *,
    allow_other: bool = False,
    force: bool = False,
    jobs: int = 8,
) -> dict:
    """Decode the source APK into the pristine ``work/base`` tree."""
    source_info = verify_source(source, allow_other=allow_other)
    if not force and base_is_ready(str(source_info["sha256"])):
        state = read_base_state()
        assert state is not None
        return state

    if config.BASE_DIR.exists():
        print(f"Removing old decoded tree: {config.BASE_DIR}", file=sys.stderr)
        shutil.rmtree(config.BASE_DIR)
    config.FRAMEWORK_DIR.mkdir(parents=True, exist_ok=True)
    config.LOG_DIR.mkdir(parents=True, exist_ok=True)
    log_path = config.LOG_DIR / "decode.log"
    print(f"Decoding {source.name} with apktool {config.APKTOOL_VERSION}...", file=sys.stderr)
    run_apktool(
        tools,
        "d",
        "-f",
        "-j",
        str(jobs),
        "-p",
        config.FRAMEWORK_DIR,
        "-o",
        config.BASE_DIR,
        source,
        log_path=log_path,
        timeout=1800,
    )
    if not (config.BASE_DIR / "apktool.yml").is_file():
        raise BuildError(f"apktool did not produce a decoded tree; see {log_path}")
    # apktool 3 can leave a build/ cache if a build was ever run in this tree.
    stale_build = config.BASE_DIR / "build"
    if stale_build.exists():
        shutil.rmtree(stale_build)

    files, size = _tree_stats(config.BASE_DIR)
    smali_dirs = sorted(p.name for p in config.BASE_DIR.glob("smali*") if p.is_dir())
    state = {
        "schema": 1,
        "decoded_at": now_iso(),
        "source": source_info,
        "version_name": config.VERSION_NAME,
        "version_code": config.VERSION_CODE,
        "package": config.PACKAGE_NAME,
        "apktool_version": config.APKTOOL_VERSION,
        "files": files,
        "size_bytes": size,
        "smali_dirs": smali_dirs,
        "log": str(log_path),
    }
    write_json(config.BASE_STATE_FILE, state)
    print(
        f"Decoded to {config.BASE_DIR} ({files} files, {size / 1024 / 1024:.1f} MB, "
        f"smali dirs: {', '.join(smali_dirs)})",
        file=sys.stderr,
    )
    return state


def ensure_base(
    tools: Tools,
    source: Path,
    *,
    allow_other: bool = False,
    force: bool = False,
) -> dict:
    source_info = verify_source(source, allow_other=allow_other)
    if force or not base_is_ready(str(source_info["sha256"])):
        return decode_base(tools, source, allow_other=allow_other, force=True)
    state = read_base_state()
    assert state is not None
    return state


def _robocopy(src: Path, dst: Path) -> None:
    robocopy = shutil.which("robocopy")
    if not robocopy:
        raise ToolError("robocopy not found; cannot copy the decoded tree quickly on Windows")
    args = [
        robocopy,
        str(src),
        str(dst),
        "/MIR",
        "/XD",
        str(src / "build"),
        "/MT:24",
        "/NFL",
        "/NDL",
        "/NJH",
        "/NJS",
        "/NP",
        "/R:1",
        "/W:1",
    ]
    completed = subprocess.run(
        args,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if completed.returncode >= 8:
        raise ToolError(
            f"robocopy failed with exit code {completed.returncode}:\n{completed.stdout[-2000:]}"
        )


def copy_base_to_stage() -> None:
    """Make ``work/stage`` an exact (writable, independent) copy of ``work/base``."""
    if not base_is_ready(read_base_state().get("source", {}).get("sha256") if read_base_state() else None):
        raise BuildError("Decoded base is missing or stale. Run `lab.py decode` first.")
    config.WORK_DIR.mkdir(parents=True, exist_ok=True)
    if os.name == "nt":
        _robocopy(config.BASE_DIR, config.STAGE_DIR)
    else:
        if config.STAGE_DIR.exists():
            shutil.rmtree(config.STAGE_DIR)
        shutil.copytree(
            config.BASE_DIR,
            config.STAGE_DIR,
            ignore=shutil.ignore_patterns("build"),
            copy_function=shutil.copy2,
        )
    stale_build = config.STAGE_DIR / "build"
    if stale_build.exists():
        shutil.rmtree(stale_build)


def stage_is_ready() -> bool:
    return (config.STAGE_DIR / "apktool.yml").is_file() and (config.STAGE_DIR / "smali").is_dir()


def read_stage_meta() -> dict | None:
    return read_json(config.STAGE_META_FILE)


def write_stage_meta(meta: dict) -> None:
    write_json(config.STAGE_META_FILE, meta)


def clear_stage_meta() -> None:
    if config.STAGE_META_FILE.exists():
        config.STAGE_META_FILE.unlink()


def diff_trees(base: Path, stage: Path) -> dict[str, object]:
    """Compare two decoded trees, ignoring apktool's ``build/`` cache."""

    def collect(root: Path) -> dict[str, tuple[int, int]]:
        entries: dict[str, tuple[int, int]] = {}
        for dirpath, dirnames, filenames in os.walk(root):
            rel_dir = Path(dirpath).relative_to(root).as_posix()
            if rel_dir == ".":
                if "build" in dirnames:
                    dirnames.remove("build")
            for name in filenames:
                full = Path(dirpath) / name
                rel = full.relative_to(root).as_posix()
                try:
                    st = full.stat()
                except OSError:
                    continue
                entries[rel] = (st.st_size, st.st_mtime_ns)
        return entries

    base_files = collect(base)
    stage_files = collect(stage)
    added = sorted(set(stage_files) - set(base_files))
    deleted = sorted(set(base_files) - set(stage_files))
    modified: list[str] = []
    for rel in sorted(set(base_files) & set(stage_files)):
        base_size, base_mtime = base_files[rel]
        stage_size, stage_mtime = stage_files[rel]
        if base_size != stage_size:
            modified.append(rel)
            continue
        if base_mtime == stage_mtime:
            # Files copied from base keep their timestamps. Hooks use atomic
            # writes, so an unchanged timestamp means an untouched file.
            continue
        if sha256_file(base / rel) != sha256_file(stage / rel):
            modified.append(rel)
    return {
        "added": added,
        "modified": modified,
        "deleted": deleted,
        "counts": {"added": len(added), "modified": len(modified), "deleted": len(deleted)},
    }


def diff_stage_vs_base() -> dict[str, object]:
    if not stage_is_ready():
        raise BuildError("No active stage. Run `lab.py stage` or `lab.py build --mods ...` first.")
    return diff_trees(config.BASE_DIR, config.STAGE_DIR)
