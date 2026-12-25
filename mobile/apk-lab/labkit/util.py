"""Small filesystem/text helpers shared by lab modules."""

from __future__ import annotations

import hashlib
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def human_size(size: int) -> str:
    value = float(size)
    for unit in ("B", "KB", "MB", "GB"):
        if value < 1024 or unit == "GB":
            if unit == "B":
                return f"{int(value)} {unit}"
            return f"{value:.1f} {unit}"
        value /= 1024
    return f"{size} B"


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def rel_posix(path: Path, root: Path) -> str:
    return path.relative_to(root).as_posix()


def safe_join(root: Path, rel: str) -> Path:
    """Join ``rel`` below ``root`` while rejecting traversal and absolute paths."""
    rel_path = Path(rel)
    if rel_path.is_absolute() or rel_path.drive:
        raise ValueError(f"Path must be relative: {rel!r}")
    normalized = rel.replace("\\", "/")
    if any(part == ".." for part in normalized.split("/")):
        raise ValueError(f"Path escapes root: {rel!r}")
    candidate = (root / rel_path).resolve()
    root_resolved = root.resolve()
    try:
        candidate.relative_to(root_resolved)
    except ValueError as exc:
        raise ValueError(f"Path escapes root: {rel!r}") from exc
    return candidate


def normalize_text(raw: bytes) -> tuple[str, str]:
    """Decode UTF-8 text, normalize newlines to LF and remember the dominant EOL."""
    newline = "\r\n" if b"\r\n" in raw else "\n"
    text = raw.decode("utf-8").replace("\r\n", "\n").replace("\r", "\n")
    return text, newline


def read_text_lf(path: Path) -> tuple[str, str]:
    return normalize_text(Path(path).read_bytes())


def encode_text(text: str, newline: str = "\n") -> bytes:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    if newline == "\r\n":
        text = text.replace("\n", "\r\n")
    return text.encode("utf-8")


def atomic_write_bytes(path: Path, data: bytes) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    tmp = Path(tmp_name)
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
        os.replace(tmp, path)
    finally:
        if tmp.exists():
            try:
                tmp.unlink()
            except OSError:
                pass


def write_text_lf(path: Path, text: str, newline: str = "\n") -> None:
    atomic_write_bytes(path, encode_text(text, newline))
