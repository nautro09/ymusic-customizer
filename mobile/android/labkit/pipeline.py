"""Stage preparation, apktool rebuild, alignment, signing and manifest writing."""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
from pathlib import Path

from . import config
from .errors import BuildError, LabError
from .mods import ModSpec, apply_mods
from .tools import Tools, run_apktool, run_command
from .util import now_iso, sha256_file
from .verify import format_verify_report, verify_apk
from .workspace import (
    clear_stage_meta,
    copy_base_to_stage,
    diff_trees,
    ensure_base,
    read_stage_meta,
    read_base_state,
    stage_is_ready,
    verify_source,
    write_json,
    write_stage_meta,
)


def prepare_stage_from_mods(
    tools: Tools,
    source: Path,
    mods: list[ModSpec],
    *,
    allow_other: bool = False,
) -> dict:
    """Reset work/stage from work/base and apply the selected mods."""
    source_info = verify_source(source, allow_other=allow_other)
    ensure_base(tools, source, allow_other=allow_other)
    clear_stage_meta()
    print(f"Copying decoded base to stage: {config.STAGE_DIR}", file=sys.stderr)
    copy_base_to_stage()
    print("Applying mods: " + (", ".join(m.id for m in mods) or "(none)"), file=sys.stderr)
    results = apply_mods(config.STAGE_DIR, mods, tools=tools)
    meta = {
        "schema": 1,
        "created_at": now_iso(),
        "mode": "mods",
        "source_sha256": source_info["sha256"],
        "apktool_version": config.APKTOOL_VERSION,
        "applied_mods": [m.id for m in mods],
        "mod_results": results,
    }
    write_stage_meta(meta)
    return meta


def validate_output_path(output: Path, source: Path) -> Path:
    output = Path(output).expanduser().resolve()
    if output == Path(source).resolve():
        raise BuildError("Output APK path must differ from the source APK")
    for protected in (config.BASE_DIR, config.STAGE_DIR):
        try:
            output.relative_to(protected.resolve())
            raise BuildError(f"Output APK must not be inside {protected}")
        except ValueError:
            pass
    return output


def _sign_args(
    keystore: Path,
    ks_alias: str,
    ks_pass: str,
    key_pass: str,
) -> list[str]:
    return [
        "--ks", str(keystore),
        "--ks-key-alias", ks_alias,
        "--ks-pass", f"pass:{ks_pass}",
        "--key-pass", f"pass:{key_pass}",
        "--v1-signing-enabled", "false",
        "--v2-signing-enabled", "true",
        "--v3-signing-enabled", "true",
        "--v4-signing-enabled", "false",
    ]


def build_from_stage(
    tools: Tools,
    source: Path,
    stage: Path,
    output: Path,
    *,
    keystore: Path,
    ks_alias: str = config.DEFAULT_KS_ALIAS,
    ks_pass: str = config.DEFAULT_KS_PASS,
    key_pass: str | None = None,
    allow_other: bool = False,
) -> dict:
    """Build the decoded, already-modified stage into a signed APK."""
    source = Path(source).resolve()
    source_info = verify_source(source, allow_other=allow_other)
    stage = Path(stage).resolve()
    if stage == config.STAGE_DIR.resolve() and not stage_is_ready():
        raise BuildError("Work stage is not ready. Run `lab.py stage` or pass `--mods ...`.")
    if not (stage / "apktool.yml").is_file():
        raise BuildError(f"Not a decoded apktool tree: {stage}")
    output = validate_output_path(output, source)
    if not keystore.is_file():
        raise BuildError(
            f"Keystore not found: {keystore}\n"
            "Create ~/.android/debug.keystore or pass --keystore."
        )
    key_pass = ks_pass if key_pass is None else key_pass
    output.parent.mkdir(parents=True, exist_ok=True)
    config.LOG_DIR.mkdir(parents=True, exist_ok=True)
    config.WORK_DIR.mkdir(parents=True, exist_ok=True)

    diff = diff_trees(config.BASE_DIR, stage) if stage == config.STAGE_DIR.resolve() else None
    meta = read_stage_meta() if stage == config.STAGE_DIR.resolve() else None

    # apktool writes intermediate res/ files here; never reuse stale output.
    stale_build = stage / "build"
    if stale_build.exists():
        shutil.rmtree(stale_build)

    with tempfile.TemporaryDirectory(prefix=".apktool-build-", dir=config.WORK_DIR) as tmp_name:
        tmp = Path(tmp_name)
        raw = tmp / "raw.apk"
        aligned = tmp / "aligned.apk"
        signed = tmp / "signed.apk"

        print("Building resources and smali with apktool...", file=sys.stderr)
        run_apktool(
            tools,
            "b",
            stage,
            "-p",
            config.FRAMEWORK_DIR,
            "-o",
            raw,
            log_path=config.LOG_DIR / "apktool-build.log",
            timeout=1800,
        )
        if not raw.is_file():
            raise BuildError(f"apktool did not produce an APK; see {config.LOG_DIR / 'apktool-build.log'}")

        print("Aligning with zipalign (16 KB page alignment)...", file=sys.stderr)
        run_command(
            [tools.zipalign, "-P", config.PAGE_ALIGN, "-f", "4", raw, aligned],
            env=tools.env(),
            log_path=config.LOG_DIR / "zipalign.log",
            timeout=300,
        )

        print("Signing with apksigner (v2+v3, local debug key)...", file=sys.stderr)
        sign_cmd = [
            tools.apksigner,
            "sign",
            *_sign_args(keystore, ks_alias, ks_pass, key_pass),
            "--out",
            signed,
            aligned,
        ]
        run_command(
            sign_cmd,
            env=tools.env(),
            log_path=config.LOG_DIR / "sign.log",
            timeout=600,
        )
        if not signed.is_file():
            raise BuildError("apksigner did not produce a signed APK")

        # Publish atomically, then verify the exact file that the user receives.
        tmp_out = output.with_name(output.name + ".tmp")
        shutil.copyfile(signed, tmp_out)
        os.replace(tmp_out, output)

    report = verify_apk(tools, output, log_prefix="verify", raise_on_fail=True)
    if diff is not None and not (diff["added"] or diff["modified"] or diff["deleted"]):
        print(
            "Warning: stage has no changes relative to work/base.",
            file=sys.stderr,
            flush=True,
        )

    manifest = {
        "schema": 1,
        "created_at": now_iso(),
        "source": source_info,
        "base": read_base_state(),
        "stage": {
            "path": str(stage),
            "meta": meta,
            "changed_vs_base": diff,
        },
        "apktool": {
            "version": config.APKTOOL_VERSION,
            "log": str(config.LOG_DIR / "apktool-build.log"),
        },
        "logs": {
            "decode": str(config.LOG_DIR / "decode.log"),
            "apktool_build": str(config.LOG_DIR / "apktool-build.log"),
            "zipalign_build": str(config.LOG_DIR / "zipalign.log"),
            "sign": str(config.LOG_DIR / "sign.log"),
            "apksigner_verify": report["logs"]["apksigner"],
            "zipalign_verify": report["logs"]["zipalign"],
            "badging_verify": report["logs"]["badging"],
        },
        "output": {
            "path": str(output),
            "size": report["size"],
            "sha256": report["sha256"],
            "verified": report["verified"],
            "badging": report["badging"],
            "signature": report["signature"],
            "entries": report["entries"],
            "dex_files": report["dex_files"],
        },
    }
    config.BUILD_DIR.mkdir(parents=True, exist_ok=True)
    write_json(config.BUILD_MANIFEST_FILE, manifest)
    return {"manifest": manifest, "verify": report, "diff": diff}


def ensure_no_stale_stage() -> None:
    """Raise a helpful error if work/stage exists without initialization meta."""
    if stage_is_ready() and read_stage_meta() is None:
        raise LabError(
            "work/stage exists but has no stage metadata (a previous mod run may have failed).\n"
            "Recreate it with `lab.py stage --force` or `lab.py build --mods ...`."
        )
