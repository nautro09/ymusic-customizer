"""Mod manifests, selection, overlay copying and hook execution."""

from __future__ import annotations

import importlib.util
import inspect
import json
import re
import shutil
import sys
import traceback
from dataclasses import dataclass, field
from pathlib import Path
from types import ModuleType

from . import config
from .errors import ModError
from .tools import Tools
from .util import encode_text, normalize_text, read_text_lf, safe_join, write_text_lf


@dataclass(frozen=True)
class ModSpec:
    id: str
    name: str
    description: str
    core: bool
    default: bool
    order: int
    directory: Path
    hook_path: Path | None
    files_dir: Path | None
    deletes: tuple[str, ...]
    applies_to: dict
    docs: str | None
    version: str | None = None
    manifest_path: Path | None = None

    def to_dict(self) -> dict:
        tags = []
        if self.core:
            tags.append("core")
        if self.default:
            tags.append("default")
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "core": self.core,
            "default": self.default,
            "tags": tags,
            "order": self.order,
            "directory": str(self.directory),
            "hook": str(self.hook_path) if self.hook_path else None,
            "files": str(self.files_dir) if self.files_dir else None,
            "deletes": list(self.deletes),
            "applies_to": self.applies_to,
            "docs": self.docs,
            "version": self.version,
        }


def _load_manifest(path: Path) -> ModSpec:
    try:
        # utf-8-sig accepts both plain UTF-8 and UTF-8 with BOM (common on Windows).
        raw = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise ModError(f"Invalid mod manifest {path}: {exc}") from exc
    if not isinstance(raw, dict):
        raise ModError(f"Mod manifest must be a JSON object: {path}")

    mod_id = raw.get("id")
    if not isinstance(mod_id, str) or not re.fullmatch(r"[a-z0-9][a-z0-9_\-]*", mod_id):
        raise ModError(f"Invalid or missing mod id in {path}: {mod_id!r}")
    directory = path.parent
    name = raw.get("name") or mod_id
    description = raw.get("description") or ""
    core = bool(raw.get("core", False))
    default = bool(raw.get("default", False))
    order = raw.get("order", 100)
    if not isinstance(order, int):
        raise ModError(f"Mod {mod_id}: 'order' must be an integer")
    deletes_raw = raw.get("deletes", [])
    if not isinstance(deletes_raw, list) or not all(isinstance(x, str) for x in deletes_raw):
        raise ModError(f"Mod {mod_id}: 'deletes' must be a list of relative paths")
    applies_to = raw.get("applies_to", {}) or {}
    if not isinstance(applies_to, dict):
        raise ModError(f"Mod {mod_id}: 'applies_to' must be an object")
    docs = raw.get("docs")
    if docs is not None and not isinstance(docs, str):
        raise ModError(f"Mod {mod_id}: 'docs' must be a string")
    version = raw.get("version")
    if version is not None and not isinstance(version, str):
        raise ModError(f"Mod {mod_id}: 'version' must be a string")

    hook_rel = raw.get("hook", "hook.py")
    hook_path: Path | None = None
    if hook_rel is not None:
        try:
            candidate = safe_join(directory, hook_rel)
        except ValueError as exc:
            raise ModError(f"Mod {mod_id}: invalid hook path: {exc}") from exc
        if candidate.is_file():
            hook_path = candidate
        elif "hook" in raw:
            raise ModError(f"Mod {mod_id}: declared hook does not exist: {candidate}")

    files_rel = raw.get("files")
    files_dir: Path | None = None
    if files_rel is not None:
        if not isinstance(files_rel, str):
            raise ModError(f"Mod {mod_id}: 'files' must be a string")
        try:
            candidate = safe_join(directory, files_rel)
        except ValueError as exc:
            raise ModError(f"Mod {mod_id}: invalid files path: {exc}") from exc
        if candidate.is_dir():
            files_dir = candidate
        else:
            raise ModError(f"Mod {mod_id}: declared overlay directory does not exist: {candidate}")
    else:
        default_files = directory / "files"
        if default_files.is_dir():
            files_dir = default_files

    for rel in deletes_raw:
        try:
            safe_join(directory, rel)
        except ValueError as exc:
            raise ModError(f"Mod {mod_id}: invalid delete path: {exc}") from exc

    if hook_path is None and files_dir is None and not deletes_raw:
        raise ModError(
            f"Mod {mod_id} has no hook.py, no files/ overlay and no deletes list: {path}"
        )

    return ModSpec(
        id=mod_id,
        name=name,
        description=description,
        core=core,
        default=default,
        order=order,
        directory=directory,
        hook_path=hook_path,
        files_dir=files_dir,
        deletes=tuple(deletes_raw),
        applies_to=applies_to,
        docs=docs,
        version=version,
        manifest_path=path,
    )


def load_mods(extra_dirs: list[Path] | tuple[Path, ...] = ()) -> dict[str, ModSpec]:
    """Discover ``mods/*/mod.json`` in the built-in mods dir and extra dirs."""
    registry: dict[str, ModSpec] = {}
    roots = [config.MODS_DIR, *(Path(p) for p in extra_dirs)]
    for root in roots:
        if not root.is_dir():
            if root != config.MODS_DIR:
                raise ModError(f"Mod directory not found: {root}")
            continue
        for child in sorted(root.iterdir()):
            if not child.is_dir() or child.name.startswith(("_", ".")):
                continue
            manifest = child / "mod.json"
            if not manifest.is_file():
                raise ModError(f"Mod directory has no mod.json: {child}")
            mod = _load_manifest(manifest)
            if mod.id in registry:
                raise ModError(
                    f"Duplicate mod id {mod.id!r}: {registry[mod.id].directory} and {mod.directory}"
                )
            registry[mod.id] = mod
    return registry


def parse_mod_list(values: list[str] | None) -> list[str] | None:
    if values is None:
        return None
    wanted: list[str] = []
    for value in values:
        wanted.extend(part.strip() for part in value.split(",") if part.strip())
    return wanted


def select_mods(
    registry: dict[str, ModSpec],
    requested: list[str] | None = None,
    all_mods: bool = False,
) -> list[ModSpec]:
    """Resolve mod selection; core mods are always included."""
    core = [m for m in registry.values() if m.core]
    if requested is None and not all_mods:
        chosen = list(core) + [m for m in registry.values() if m.default and not m.core]
    else:
        chosen = list(core)
        if all_mods:
            chosen.extend(m for m in registry.values() if not m.core)
        for mod_id in requested or []:
            if mod_id not in registry:
                known = ", ".join(sorted(registry)) or "(none)"
                raise ModError(f"Unknown mod: {mod_id}. Available: {known}")
            chosen.append(registry[mod_id])
    unique: dict[str, ModSpec] = {}
    for mod in chosen:
        unique[mod.id] = mod
    return sorted(unique.values(), key=lambda m: (m.order, m.id))


class ModContext:
    """API passed to mod hook.py: ``apply(stage: Path, ctx: ModContext)``."""

    def __init__(self, mod: ModSpec, stage: Path, *, tools: Tools | None = None):
        self.mod = mod
        self.tools = tools
        self.stage = Path(stage)
        self.mod_dir = mod.directory
        self.notes: list[str] = []
        self.touched: set[str] = set()
        self._newlines: dict[str, str] = {}

    # ------------------------------------------------------------- path utils
    def path(self, rel: str) -> Path:
        try:
            return safe_join(self.stage, rel)
        except ValueError as exc:
            raise ModError(f"Mod {self.mod.id}: {exc}") from exc

    def exists(self, rel: str) -> bool:
        return self.path(rel).exists()

    def log(self, message: str) -> None:
        text = f"[{self.mod.id}] {message}"
        self.notes.append(text)
        print(text, file=sys.stderr)

    def _mark_touched(self, rel: str) -> None:
        self.touched.add(rel.replace("\\", "/"))

    # ---------------------------------------------------------- text editing
    def read_text(self, rel: str) -> str:
        """Read UTF-8 text with newlines normalized to LF."""
        path = self.path(rel)
        if not path.is_file():
            raise ModError(f"Mod {self.mod.id}: file not found in stage: {rel}")
        try:
            text, newline = read_text_lf(path)
        except UnicodeDecodeError as exc:
            raise ModError(f"Mod {self.mod.id}: {rel} is not UTF-8 text: {exc}") from exc
        self._newlines[rel.replace("\\", "/")] = newline
        return text

    def write_text(self, rel: str, text: str, newline: str | None = None) -> None:
        """Atomically write UTF-8 text; existing files keep their CRLF/LF style."""
        path = self.path(rel)
        key = rel.replace("\\", "/")
        if newline is None:
            if key in self._newlines:
                newline = self._newlines[key]
            elif path.is_file():
                raw = path.read_bytes()
                newline = "\r\n" if b"\r\n" in raw else "\n"
            else:
                newline = "\n"
        path.parent.mkdir(parents=True, exist_ok=True)
        write_text_lf(path, text, newline=newline)
        self._mark_touched(rel)

    def write_bytes(self, rel: str, data: bytes) -> None:
        path = self.path(rel)
        path.parent.mkdir(parents=True, exist_ok=True)
        from .util import atomic_write_bytes

        atomic_write_bytes(path, data)
        self._mark_touched(rel)

    def replace(self, rel: str, old: str, new: str, count: int = 1) -> None:
        """Replace an exact LF-normalized snippet and require exactly ``count`` matches."""
        if old == new:
            raise ModError(f"Mod {self.mod.id}: replace old and new text are identical in {rel}")
        old = old.replace("\r\n", "\n")
        new = new.replace("\r\n", "\n")
        text = self.read_text(rel)
        actual = text.count(old)
        if actual != count:
            preview = old.splitlines()[0][:100] if old.splitlines() else old[:100]
            raise ModError(
                f"Mod {self.mod.id}: expected {count} match(es) in {rel}, found {actual}: {preview!r}"
            )
        self.write_text(rel, text.replace(old, new))

    def replace_regex(
        self,
        rel: str,
        pattern: str,
        repl: str,
        count: int = 1,
        flags: int = 0,
    ) -> None:
        """Regex replacement that requires exactly ``count`` matches."""
        text = self.read_text(rel)
        found = list(re.finditer(pattern, text, flags))
        if len(found) != count:
            raise ModError(
                f"Mod {self.mod.id}: expected {count} regex match(es) in {rel}, found {len(found)}: {pattern!r}"
            )
        updated, n = re.subn(pattern, repl, text, count=count, flags=flags)
        if n != count or updated == text:
            raise ModError(f"Mod {self.mod.id}: regex replacement did not change {rel}: {pattern!r}")
        self.write_text(rel, updated)

    def delete(self, rel: str, missing_ok: bool = False) -> None:
        path = self.path(rel)
        if not path.exists():
            if missing_ok:
                return
            raise ModError(f"Mod {self.mod.id}: cannot delete missing path: {rel}")
        if path.is_dir():
            shutil.rmtree(path)
        else:
            path.unlink()
        self._mark_touched(rel)


def _apply_overlay(mod: ModSpec, ctx: ModContext) -> int:
    count = 0
    if mod.files_dir is None:
        return 0
    for src in sorted(p for p in mod.files_dir.rglob("*") if p.is_file()):
        rel = src.relative_to(mod.files_dir).as_posix()
        dst = ctx.path(rel)
        if dst.exists() and dst.is_dir():
            raise ModError(f"Mod {mod.id}: overlay file conflicts with directory: {rel}")
        dst.parent.mkdir(parents=True, exist_ok=True)
        tmp = dst.with_name(dst.name + ".lab-overlay-tmp")
        shutil.copyfile(src, tmp)
        tmp.replace(dst)
        ctx._mark_touched(rel)
        count += 1
    return count


def _load_hook_module(mod: ModSpec) -> ModuleType:
    assert mod.hook_path is not None
    module_name = f"_lab_mod_{mod.id.replace('-', '_')}"
    spec = importlib.util.spec_from_file_location(module_name, mod.hook_path)
    if spec is None or spec.loader is None:
        raise ModError(f"Cannot load hook: {mod.hook_path}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[module_name] = module
    try:
        spec.loader.exec_module(module)
    except Exception as exc:
        raise ModError(f"Mod {mod.id}: failed to import {mod.hook_path}: {exc}") from exc
    return module


def apply_mods(stage: Path, mods: list[ModSpec], *, tools: Tools | None = None) -> list[dict]:
    """Apply overlays, deletes and hooks of selected mods to a fresh stage."""
    results: list[dict] = []
    stage = Path(stage)
    for mod in mods:
        ctx = ModContext(mod, stage, tools=tools)
        overlay_count = _apply_overlay(mod, ctx)
        for rel in mod.deletes:
            ctx.delete(rel)
        hook_ok = False
        if mod.hook_path is not None:
            module = _load_hook_module(mod)
            apply_func = getattr(module, "apply", None)
            if not callable(apply_func):
                raise ModError(f"Mod {mod.id}: {mod.hook_path} must define apply(stage, ctx)")
            try:
                params = [
                    p
                    for p in inspect.signature(apply_func).parameters.values()
                    if p.kind in (p.POSITIONAL_ONLY, p.POSITIONAL_OR_KEYWORD)
                ]
                if len(params) != 2:
                    raise ModError(
                        f"Mod {mod.id}: apply() must accept exactly 2 positional arguments (stage, ctx)"
                    )
                apply_func(stage, ctx)
            except ModError:
                raise
            except Exception as exc:
                tb = traceback.format_exc(limit=6)
                raise ModError(f"Mod {mod.id}: hook failed: {exc}\n{tb}") from exc
            hook_ok = True
        results.append(
            {
                "id": mod.id,
                "name": mod.name,
                "order": mod.order,
                "core": mod.core,
                "default": mod.default,
                "overlay_files": overlay_count,
                "hook": hook_ok,
                "deletes": list(mod.deletes),
                "touched": sorted(ctx.touched),
                "notes": list(ctx.notes),
            }
        )
    return results


def mod_summary_line(mod: ModSpec) -> str:
    tags = []
    if mod.core:
        tags.append("core")
    if mod.default:
        tags.append("default")
    tag_text = f" [{', '.join(tags)}]" if tags else ""
    return f"{mod.id}{tag_text} (order {mod.order}): {mod.description}"
