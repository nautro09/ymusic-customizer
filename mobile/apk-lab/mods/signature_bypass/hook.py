"""Core mod: make PassportRuntime's release signature check take the success path.

In 2026.12.2 #177rur the check lives in ``smali/b03.smali`` (method ``k``).
The smali contains this pattern right before the crash block::

    :goto_5
    if-eqz v2, :cond_10

    .line 403
    .line 404
    goto :goto_7
    ...
    :cond_10
    ... crash block with "Internal error, application signature mismatch" ...
    :goto_7
    return

Removing the conditional branch makes execution fall through to the existing
unconditional ``goto :goto_7``.  In the old binary patch this was equivalent to
replacing ``if-eqz v2, 0194; goto 01f2`` with ``goto/16 01f2; nop``.

The mod also gives Music its own Passport account type
(``com.yandex.passport.music``).  The stock type ``com.yandex.passport`` is
owned by ``ru.yandex.yandexmaps`` on phones with Maps installed, so Android
rejects the re-signed Music app's ``addAccountExplicitly`` call during login.
PassportRuntime's runtime validation in ``smali/com/yandex/passport/internal/v.smali``
must treat the new type as a production one as well.
"""

from __future__ import annotations

import re
from pathlib import Path

from labkit.errors import ModError

MISMATCH = "Internal error, application signature mismatch"
MARKER = "# [signature_bypass]"
PREFERRED_FILES = ("smali/b03.smali",)

# Passport normally uses "com.yandex.passport".  Yandex Maps owns that
# authenticator on devices where both apps are installed, and Android rejects
# addAccountExplicitly() from a differently signed package.  A unique type that
# still starts with "com.yandex.passport" satisfies Passport's own validation
# and lets Music own its authenticator (Kinopoisk uses the same convention).
ACCOUNT_TYPE_BASE = "com.yandex.passport"
ACCOUNT_TYPE = "com.yandex.passport.music"
ACCOUNT_TYPE_PATCHES = (
    (
        "res/values/strings.xml",
        f'<string name="passport_account_type">{ACCOUNT_TYPE_BASE}</string>',
        f'<string name="passport_account_type">{ACCOUNT_TYPE}</string>',
    ),
    (
        "smali/androidx/core/app/u.smali",
        f'.field public static b:Ljava/lang/String; = "{ACCOUNT_TYPE_BASE}"',
        f'.field public static b:Ljava/lang/String; = "{ACCOUNT_TYPE}"',
    ),
    (
        # PassportRuntime allows only the production type without extra checks;
        # other prefixes are treated as debug types and kill the process.
        "smali/com/yandex/passport/internal/v.smali",
        f'const-string v1, "{ACCOUNT_TYPE_BASE}"',
        f'const-string v1, "{ACCOUNT_TYPE}"',
    ),
)

IF_RE = re.compile(
    r"^\s*if-(?:eqz|nez|eq|ne|lt|ge|gt|le)\s+[vp]\d+(?:\s*,\s*[vp]\d+)?\s*,\s*(:\w+)\s*$"
)
GOTO_RE = re.compile(r"^\s*goto(?:/16|/32)?\s+(:\w+)\s*$")
LABEL_RE = re.compile(r"^\s*(:\w+)\s*$")


def _find_target_file(stage: Path) -> Path:
    for rel in PREFERRED_FILES:
        candidate = stage / rel
        if candidate.is_file() and MISMATCH in candidate.read_text(encoding="utf-8", errors="replace"):
            return candidate
    hits = [
        path
        for path in sorted(stage.glob("smali*/**/*.smali"))
        if MISMATCH in path.read_text(encoding="utf-8", errors="replace")
    ]
    if len(hits) == 1:
        return hits[0]
    if not hits:
        raise ModError(f"signature_bypass: no smali file contains {MISMATCH!r}")
    raise ModError(
        "signature_bypass: multiple smali files contain the mismatch string: "
        + ", ".join(str(p.relative_to(stage)) for p in hits[:5])
    )


def _skip_directives(lines: list[str], index: int, limit: int) -> int:
    while index < limit:
        stripped = lines[index].strip()
        if stripped and not stripped.startswith(".") and not stripped.startswith("#"):
            break
        index += 1
    return index


def patch_signature_check(stage: Path, ctx=None) -> dict:
    target = _find_target_file(stage)
    rel = target.relative_to(stage).as_posix()
    text, _newline = _read_normalized(target)
    if MARKER in text:
        if ctx:
            ctx.log(f"already applied in {rel}; skipping")
        return {"file": rel, "skipped": True}

    lines = text.split("\n")
    mismatch_indexes = [i for i, line in enumerate(lines) if MISMATCH in line]
    if len(mismatch_indexes) != 1:
        raise ModError(
            f"signature_bypass: expected one mismatch string in {rel}, found {len(mismatch_indexes)}"
        )
    mismatch_index = mismatch_indexes[0]

    method_start = 0
    for k in range(mismatch_index, -1, -1):
        if lines[k].lstrip().startswith(".method "):
            method_start = k
            break
    method_end = len(lines)
    for k in range(mismatch_index + 1, len(lines)):
        if lines[k].strip() == ".end method":
            method_end = k
            break

    candidates: list[tuple[int, int, str, str, str]] = []
    start = max(method_start, mismatch_index - 300)
    for i in range(mismatch_index - 1, start - 1, -1):
        if_match = IF_RE.match(lines[i])
        if not if_match:
            continue
        branch_label = if_match.group(1)
        goto_index = _skip_directives(lines, i + 1, mismatch_index)
        if goto_index >= mismatch_index:
            continue
        goto_match = GOTO_RE.match(lines[goto_index])
        if not goto_match:
            continue
        ok_label = goto_match.group(1)
        branch_label_index = None
        for k in range(goto_index + 1, mismatch_index):
            label_match = LABEL_RE.match(lines[k])
            if label_match and label_match.group(1) == branch_label:
                branch_label_index = k
                break
        if branch_label_index is None:
            continue
        # The success label must be defined later in this same method (after
        # the crash block), not in a following method.
        ok_label_found = any(
            (label_match := LABEL_RE.match(lines[k])) and label_match.group(1) == ok_label
            for k in range(mismatch_index + 1, method_end)
        )
        if not ok_label_found:
            continue
        candidates.append((i, goto_index, branch_label, ok_label, lines[i].strip()))

    if len(candidates) != 1:
        raise ModError(
            f"signature_bypass: expected exactly one branch before mismatch in {rel}, "
            f"found {len(candidates)}"
        )
    if_index, goto_index, branch_label, ok_label, old_if = candidates[0]
    method_line = ""
    for k in range(if_index, -1, -1):
        if lines[k].lstrip().startswith(".method "):
            method_line = lines[k].strip()
            break

    lines[if_index] = (
        f"    {MARKER} forced success branch {ok_label} "
        f"(removed `{old_if}` -> crash label {branch_label})"
    )
    new_text = "\n".join(lines)
    if ctx is not None:
        ctx.write_text(rel, new_text)
        ctx.log(
            f"patched {rel} ({method_line or 'unknown method'}) line {if_index + 1}: "
            f"`{old_if}` disabled; now always falls through to `goto {ok_label}`"
        )
    else:
        target.write_text(new_text, encoding="utf-8", newline="")

    return {
        "file": rel,
        "method": method_line,
        "line": if_index + 1,
        "removed": old_if,
        "branch_label": branch_label,
        "success_label": ok_label,
        "goto_line": goto_index + 1,
        "skipped": False,
    }


def _read_normalized(path: Path) -> tuple[str, str]:
    raw = path.read_bytes()
    newline = "\r\n" if b"\r\n" in raw else "\n"
    return raw.decode("utf-8").replace("\r\n", "\n").replace("\r", "\n"), newline


def patch_account_type(stage: Path, ctx=None) -> list[dict]:
    stage = Path(stage)
    results: list[dict] = []
    for rel, old, new in ACCOUNT_TYPE_PATCHES:
        path = stage / rel
        if ctx is not None:
            text = ctx.read_text(rel)
            newline = None
        else:
            if not path.is_file():
                raise ModError(f"signature_bypass: file not found in stage: {rel}")
            text, newline = _read_normalized(path)
        if new in text:
            if old in text:
                raise ModError(
                    f"signature_bypass: {rel} contains both account types "
                    f"{ACCOUNT_TYPE_BASE!r} and {ACCOUNT_TYPE!r}"
                )
            if ctx is not None:
                ctx.log(f"{rel}: account type is already {ACCOUNT_TYPE}; skipping")
            results.append({"file": rel, "skipped": True})
            continue
        if ctx is not None:
            ctx.replace(rel, old, new, count=1)
            ctx.log(f"{rel}: account type {ACCOUNT_TYPE_BASE} -> {ACCOUNT_TYPE}")
        else:
            matches = text.count(old)
            if matches != 1:
                raise ModError(
                    f"signature_bypass: expected one account type snippet in {rel}, "
                    f"found {matches}"
                )
            path.write_text(text.replace(old, new), encoding="utf-8", newline=newline)
        results.append({"file": rel, "value": ACCOUNT_TYPE, "skipped": False})
    return results


def apply(stage: Path, ctx) -> None:
    patch_signature_check(Path(stage), ctx)
    patch_account_type(Path(stage), ctx)
