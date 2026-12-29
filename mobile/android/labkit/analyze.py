"""Code search, class index, jadx single-class decompilation and Ghidra wrapper."""

from __future__ import annotations

import fnmatch
import json
import os
import re
import shutil
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from . import config
from .errors import ToolError
from .tools import Tools, run_command, run_jadx
from .util import now_iso, rel_posix

SKIP_TOP_DIRS = {"build", "lib", "original", "framework", "node_modules", "__pycache__"}
DEFAULT_TOP_FILES = {"AndroidManifest.xml", "apktool.yml"}
DEFAULT_TOP_DIRS = {"assets", "unknown"}
SEARCH_BATCH = 512


def _workers() -> int:
    return max(4, min(16, (os.cpu_count() or 4) * 2))


# --------------------------------------------------------------------- search
def _candidate_files(root: Path, path_filter: str | None = None):
    if path_filter:
        target = (root / path_filter).resolve()
        try:
            target.relative_to(root.resolve())
        except ValueError:
            return
        if not target.exists():
            return
        if target.is_file():
            yield target
            return
        for dirpath, dirnames, filenames in os.walk(target):
            dirnames[:] = sorted(d for d in dirnames if d not in ("__pycache__", "build"))
            for name in sorted(filenames):
                yield Path(dirpath) / name
        return

    for top in sorted(root.iterdir()):
        if top.is_file():
            if top.name in DEFAULT_TOP_FILES:
                yield top
        elif top.is_dir():
            if top.name in SKIP_TOP_DIRS:
                continue
            if top.name.startswith("smali") or top.name in DEFAULT_TOP_DIRS or top.name.startswith("res"):
                for dirpath, dirnames, filenames in os.walk(top):
                    dirnames[:] = sorted(d for d in dirnames if d != "__pycache__")
                    for name in sorted(filenames):
                        yield Path(dirpath) / name


def _search_one(
    file: Path,
    root: Path,
    pattern: re.Pattern[str],
    literal_bytes: bytes | None,
    context: int,
    limit: int,
) -> list[str] | None:
    try:
        raw = file.read_bytes()
    except OSError:
        return None
    if not raw or b"\x00" in raw[:4096]:
        return None
    if literal_bytes is not None and literal_bytes not in raw:
        return []
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        text = raw.decode("utf-8", errors="replace")
    rel = file.relative_to(root).as_posix()
    lines = text.splitlines()
    found: list[str] = []
    for index, line in enumerate(lines):
        if not pattern.search(line):
            continue
        if context:
            start = max(0, index - context)
            end = min(len(lines), index + context + 1)
            for j in range(start, end):
                prefix = f"{rel}:{j + 1}:" if j == index else f"{rel}-{j + 1}-:"
                found.append(f"{prefix} {lines[j]}")
        else:
            found.append(f"{rel}:{index + 1}: {line}")
        if len(found) >= limit:
            break
    return found


def search_code(
    root: Path,
    query: str,
    *,
    regex: bool = False,
    ignore_case: bool = False,
    glob: str | None = None,
    path_filter: str | None = None,
    max_results: int = 200,
    context: int = 0,
) -> dict:
    root = Path(root).resolve()
    if not root.is_dir():
        raise ToolError(f"Search root not found: {root}")
    if not query:
        raise ToolError("Search query must not be empty")
    flags = re.IGNORECASE if ignore_case else 0
    try:
        pattern = re.compile(query if regex else re.escape(query), flags)
    except re.error as exc:
        raise ToolError(f"Invalid regex: {exc}") from exc
    literal_bytes: bytes | None = None
    if not regex and not ignore_case:
        literal_bytes = query.encode("utf-8")

    candidates: list[Path] = []
    for file in _candidate_files(root, path_filter):
        rel = file.relative_to(root).as_posix()
        if glob:
            if "/" in glob:
                if not fnmatch.fnmatch(rel, glob):
                    continue
            elif not fnmatch.fnmatch(file.name, glob):
                continue
        candidates.append(file)

    matches: list[str] = []
    truncated = False
    files_scanned = 0
    with ThreadPoolExecutor(max_workers=_workers()) as pool:
        for start in range(0, len(candidates), SEARCH_BATCH):
            batch = candidates[start : start + SEARCH_BATCH]
            results = list(
                pool.map(
                    lambda path: _search_one(
                        path, root, pattern, literal_bytes, context, max_results
                    ),
                    batch,
                )
            )
            for result in results:
                if result is None:
                    continue
                files_scanned += 1
                if not result:
                    continue
                matches.extend(result)
                if len(matches) >= max_results:
                    matches = matches[:max_results]
                    truncated = True
                    break
            if truncated:
                break
    return {
        "query": query,
        "root": str(root),
        "files_scanned": files_scanned,
        "truncated": truncated,
        "match_lines": len(matches),
        "matches": matches,
    }


# ---------------------------------------------------------------- class index
def smali_roots(root: Path) -> list[Path]:
    return sorted(p for p in Path(root).glob("smali*") if p.is_dir())


def _descriptor_from_smali_path(smali_root: Path, file: Path) -> str:
    rel = file.relative_to(smali_root).with_suffix("").as_posix()
    return f"L{rel};"


def _index_file(root: Path) -> Path:
    if Path(root).resolve() == config.BASE_DIR.resolve():
        return config.INDEX_DIR / "classes-base.tsv"
    if Path(root).resolve() == config.STAGE_DIR.resolve():
        return config.INDEX_DIR / "classes-stage.tsv"
    return config.INDEX_DIR / "classes-custom.tsv"


def _index_one(
    job: tuple[Path, Path, Path],
) -> tuple[str, str, str, int] | None:
    root, smali_root, file = job
    try:
        raw = file.read_bytes()
    except OSError:
        return None
    rel = file.relative_to(root).as_posix()
    descriptor = _descriptor_from_smali_path(smali_root, file)
    head = raw[:4096].decode("utf-8", errors="replace")
    source_match = re.search(r'\.source\s+"([^"]*)"', head)
    source = source_match.group(1) if source_match else ""
    methods = raw.count(b".method ")
    return (descriptor, rel, source, methods)


def build_index(root: Path, *, force: bool = False) -> dict:
    """Scan smali directories and write a TSV class index."""
    root = Path(root).resolve()
    config.INDEX_DIR.mkdir(parents=True, exist_ok=True)
    index_path = _index_file(root)
    if index_path.is_file() and not force:
        return {"path": str(index_path), "count": _index_count(index_path), "cached": True}

    jobs = [
        (root, smali_root, file)
        for smali_root in smali_roots(root)
        for file in smali_root.rglob("*.smali")
    ]
    with ThreadPoolExecutor(max_workers=_workers()) as pool:
        result_rows = list(pool.map(_index_one, jobs))
    rows = [row for row in result_rows if row is not None]
    rows.sort(key=lambda r: (r[0], r[1]))
    tmp = index_path.with_suffix(".tsv.tmp")
    with tmp.open("w", encoding="utf-8", newline="\n") as handle:
        handle.write("# descriptor\tsmali_file\tsource_file\tmethods\n")
        for descriptor, rel, source, methods in rows:
            handle.write(f"{descriptor}\t{rel}\t{source}\t{methods}\n")
    tmp.replace(index_path)
    meta = {
        "root": str(root),
        "generated_at": now_iso(),
        "classes": len(rows),
        "index": str(index_path),
    }
    (config.INDEX_DIR / f"{index_path.stem}.json").write_text(
        json.dumps(meta, indent=2) + "\n", encoding="utf-8"
    )
    return {"path": str(index_path), "count": len(rows), "cached": False}


def _index_count(index_path: Path) -> int:
    with index_path.open("r", encoding="utf-8") as handle:
        return sum(1 for line in handle if line.strip() and not line.startswith("#"))


def read_index(root: Path) -> list[dict]:
    root = Path(root).resolve()
    index_path = _index_file(root)
    if not index_path.is_file():
        build_index(root)
    entries: list[dict] = []
    with index_path.open("r", encoding="utf-8") as handle:
        for line in handle:
            if not line.strip() or line.startswith("#"):
                continue
            parts = line.rstrip("\n").split("\t")
            if len(parts) < 4:
                continue
            entries.append(
                {
                    "descriptor": parts[0],
                    "smali_file": parts[1],
                    "source_file": parts[2],
                    "methods": int(parts[3]) if parts[3].isdigit() else 0,
                }
            )
    return entries


def find_class(root: Path, query: str, limit: int = 50) -> list[dict]:
    query = query.strip()
    if not query:
        return []
    lowered = query.lower()
    plain = lowered.removeprefix("l").removesuffix(";") if lowered.startswith("l") and lowered.endswith(";") else lowered
    results: list[dict] = []
    for entry in read_index(root):
        haystack = " ".join(
            (entry["descriptor"], entry["smali_file"], entry["source_file"])
        ).lower()
        if lowered in haystack or plain in haystack:
            results.append(entry)
            if len(results) >= limit:
                break
    return results


def list_methods(root: Path, query: str) -> dict:
    root = Path(root).resolve()
    candidates = find_class(root, query, limit=20)
    if not candidates:
        raise ToolError(f"No smali class matched: {query}")
    exact = [
        c
        for c in candidates
        if c["descriptor"].lower() == query.lower()
        or c["descriptor"].lower() == f"L{query.lower()};"
        or c["smali_file"].lower().endswith(f"/{query.lower()}.smali")
        or c["smali_file"].lower() == f"{query.lower()}.smali"
    ]
    chosen = exact[0] if len(exact) == 1 else (candidates[0] if len(candidates) == 1 else None)
    if chosen is None:
        listing = "\n".join(f"  {c['descriptor']}  ({c['smali_file']})" for c in candidates[:15])
        raise ToolError(f"Ambiguous class query {query!r}; candidates:\n{listing}")
    file = root / chosen["smali_file"]
    lines = file.read_text(encoding="utf-8", errors="replace").splitlines()
    methods: list[str] = []
    for number, line in enumerate(lines, start=1):
        stripped = line.strip()
        if stripped.startswith(".method "):
            methods.append(f"{number}: {stripped}")
    return {
        "class": chosen,
        "method_count": len(methods),
        "methods": methods,
    }


# ----------------------------------------------------------- jadx decompile
def normalize_class_name(query: str) -> str:
    value = query.strip()
    if value.endswith(".smali"):
        parts = Path(value).with_suffix("").parts
        for index, part in enumerate(parts):
            if part.startswith("smali"):
                return ".".join(parts[index + 1 :])
        return ".".join(parts)
    if value.startswith("L") and value.endswith(";"):
        return value[1:-1].replace("/", ".")
    if "/" in value and "." not in value:
        return value.replace("/", ".")
    return value


def decompile_class(
    tools: Tools,
    class_query: str,
    *,
    output: Path | None = None,
    print_source: bool = False,
) -> dict:
    source = config.DEFAULT_SOURCE
    if not source.is_file():
        raise ToolError(f"Source APK not found for jadx: {source}")
    class_name = normalize_class_name(class_query)
    safe_segments = [re.sub(r"[^A-Za-z0-9_$]", "_", part) for part in class_name.split(".")]
    if output is None:
        out = config.JAVA_DIR / "single" / Path(*safe_segments).with_suffix(".java")
    else:
        out = Path(output)
        if out.is_dir():
            out = out / (safe_segments[-1] + ".java")
    out.parent.mkdir(parents=True, exist_ok=True)
    config.LOG_DIR.mkdir(parents=True, exist_ok=True)
    log_path = config.LOG_DIR / f"jadx-{safe_segments[-1]}.log"
    completed = run_jadx(
        tools,
        "--single-class",
        class_name,
        "--single-class-output",
        str(out),
        str(source),
        log_path=log_path,
        timeout=600,
        check=False,
    )
    if not out.is_file() or out.stat().st_size == 0:
        tail = "\n".join(completed.stdout.splitlines()[-20:])
        raise ToolError(
            f"jadx could not decompile {class_name!r} (exit {completed.returncode}, log: {log_path})\n{tail}"
        )
    text = out.read_text(encoding="utf-8", errors="replace")
    result = {
        "class": class_name,
        "output": str(out),
        "log": str(log_path),
        "exit_code": completed.returncode,
        "bytes": out.stat().st_size,
        "lines": text.count("\n") + 1,
    }
    if print_source:
        result["source"] = text
    return result


# ---------------------------------------------------------------- Ghidra
def find_ghidra_java_home(tools: Tools) -> Path:
    candidates: list[Path] = []
    env_home = (os.environ.get("GHIDRA_JAVA_HOME") or "").strip()
    if env_home:
        candidates.append(Path(env_home))
    for version in ("jdk-21", "jdk-17", "jdk-24"):
        candidates.append(config.TOOLS_DIR / version)
    candidates.append(tools.java_home)
    java_name = "java.exe" if os.name == "nt" else "java"
    for candidate in candidates:
        if (candidate / "bin" / java_name).is_file():
            return candidate
    return tools.java_home


def resolve_library_path(arg: str) -> Path:
    candidate = Path(arg)
    if candidate.is_file():
        return candidate.resolve()
    matches: list[Path] = []
    for root in (config.STAGE_DIR, config.BASE_DIR):
        if not root.is_dir():
            continue
        for lib in root.glob(f"lib/*/{arg}"):
            matches.append(lib.resolve())
    if not matches:
        raise ToolError(
            f"Native library not found: {arg}. Pass a path or a file name such as libsqlite3x.so"
        )
    return matches[0]


def run_ghidra_headless(
    tools: Tools,
    lib_arg: str,
    *,
    project_name: str | None = None,
    timeout: int = 1800,
) -> dict:
    ghidra = tools.ghidra_home
    if ghidra is None:
        raise ToolError(
            "Ghidra not found. Set GHIDRA_HOME or install Ghidra 12.x "
            "(auto-searched under ~/Desktop and ~/Downloads)."
        )
    lib = resolve_library_path(lib_arg)
    config.GHIDRA_WORK_DIR.mkdir(parents=True, exist_ok=True)
    config.LOG_DIR.mkdir(parents=True, exist_ok=True)
    abi = lib.parent.name
    name = project_name or f"{lib.stem}_{abi}".replace("-", "_")
    headless = ghidra / "support" / (
        "analyzeHeadless.bat" if os.name == "nt" else "analyzeHeadless"
    )
    java_home = find_ghidra_java_home(tools)
    env = os.environ.copy()
    env["JAVA_HOME"] = str(java_home)
    log_path = config.LOG_DIR / f"ghidra-{name}.log"
    completed = run_command(
        [headless, str(config.GHIDRA_WORK_DIR), name, "-import", str(lib), "-overwrite"],
        env=env,
        log_path=log_path,
        timeout=timeout,
        check=False,
    )
    if completed.returncode != 0:
        tail = "\n".join(completed.stdout.splitlines()[-20:])
        raise ToolError(
            f"Ghidra headless failed (exit {completed.returncode}, log: {log_path}).\n"
            "Ghidra needs a supported JDK (normally JDK 21). Set GHIDRA_JAVA_HOME to a JDK 21 "
            "home or place it at .tools/jdk-21.\n" + tail
        )
    return {
        "lib": str(lib),
        "project_name": name,
        "project_dir": str(config.GHIDRA_WORK_DIR),
        "java_home": str(java_home),
        "log": str(log_path),
    }
