"""APK verification: apksigner, zipalign, aapt2 badging and ZIP integrity."""

from __future__ import annotations

import re
from pathlib import Path
from zipfile import BadZipFile, ZipFile

from . import config
from .errors import VerifyError
from .tools import Tools, run_command
from .util import sha256_file


def _is_v1_signature_entry(name: str) -> bool:
    upper = name.upper()
    if upper == "META-INF/MANIFEST.MF":
        return True
    return upper.startswith("META-INF/") and upper.endswith((".SF", ".RSA", ".DSA", ".EC"))


def parse_apksigner(text: str) -> dict:
    schemes: dict[str, bool] = {}
    for key, label in (
        ("v1", "v1 scheme (JAR signing)"),
        ("v2", "v2 scheme (APK Signature Scheme v2)"),
        ("v3", "v3 scheme (APK Signature Scheme v3)"),
        ("v3.1", "v3.1 scheme (APK Signature Scheme v3.1)"),
        ("v4", "v4 scheme (APK Signature Scheme v4)"),
    ):
        match = re.search(rf"Verified using {re.escape(label)}:\s*(true|false)", text)
        if match:
            schemes[key] = match.group(1) == "true"
    cert_sha256 = re.search(r"Signer #1 certificate SHA-256 digest:\s*([0-9a-fA-F:]+)", text)
    cert_dn = re.search(r"Signer #1 certificate DN:\s*(.+)", text)
    return {
        "schemes": schemes,
        "signers": int(m.group(1)) if (m := re.search(r"Number of signers:\s*(\d+)", text)) else 0,
        "certificate_sha256": cert_sha256.group(1).replace(":", "").lower() if cert_sha256 else None,
        "certificate_dn": cert_dn.group(1).strip() if cert_dn else None,
    }


def parse_badging(text: str) -> dict:
    info: dict = {}
    match = re.search(
        r"^package:\s+name='([^']+)'\s+versionCode='([^']*)'\s+versionName='([^']*)'",
        text,
        re.MULTILINE,
    )
    if match:
        info["package"] = match.group(1)
        info["version_code"] = int(match.group(2)) if match.group(2).isdigit() else match.group(2)
        info["version_name"] = match.group(3)
    label = re.search(r"^application-label:'(.*)'\s*$", text, re.MULTILINE)
    if label:
        info["label"] = label.group(1)
    labels: dict[str, str] = {}
    for lang, value in re.findall(r"^application-label-([a-zA-Z0-9_-]+):'(.*)'\s*$", text, re.MULTILINE):
        labels[lang] = value
    if labels:
        info["labels"] = labels
    for key, pattern in (
        ("min_sdk", r"^(?:minSdkVersion|sdkVersion):'(\d+)'"),
        ("target_sdk", r"^targetSdkVersion:'(\d+)'"),
        ("launchable_activity", r"^launchable-activity:\s+name='([^']+)'"),
    ):
        m = re.search(pattern, text, re.MULTILINE)
        if m:
            value = m.group(1)
            info[key] = int(value) if value.isdigit() else value
    return info


def verify_apk(
    tools: Tools,
    apk: Path,
    *,
    log_prefix: str = "verify",
    raise_on_fail: bool = True,
) -> dict:
    """Run all checks on ``apk`` and return a JSON-serializable report."""
    apk = Path(apk).resolve()
    if not apk.is_file():
        raise VerifyError(f"APK not found: {apk}")
    config.LOG_DIR.mkdir(parents=True, exist_ok=True)
    logs_dir = config.LOG_DIR
    signer_log = logs_dir / f"{log_prefix}-apksigner.log"
    align_log = logs_dir / f"{log_prefix}-zipalign.log"
    badging_log = logs_dir / f"{log_prefix}-badging.log"

    signer = run_command(
        [tools.apksigner, "verify", "--verbose", "--print-certs", apk],
        env=tools.env(),
        log_path=signer_log,
        timeout=120,
        check=False,
    )
    signer_info = parse_apksigner(signer.stdout)
    signer_ok = signer.returncode == 0 and "Verifies" in signer.stdout

    align = run_command(
        [tools.zipalign, "-c", "-P", config.PAGE_ALIGN, "4", apk],
        env=tools.env(),
        log_path=align_log,
        timeout=120,
        check=False,
    )
    align_ok = align.returncode == 0

    badging = run_command(
        [tools.aapt2, "dump", "badging", apk],
        env=tools.env(),
        log_path=badging_log,
        timeout=120,
        check=False,
    )
    badging_info = parse_badging(badging.stdout)

    zip_ok = False
    zip_error: str | None = None
    entries_count = 0
    dex_names: list[str] = []
    has_resource_table = False
    try:
        with ZipFile(apk) as archive:
            bad = archive.testzip()
            if bad is not None:
                zip_error = f"corrupt ZIP entry: {bad}"
            else:
                zip_ok = True
            names = archive.namelist()
            entries_count = len(names)
            dex_names = sorted(
                n for n in names if re.fullmatch(r"classes\d*\.dex", n)
            )
            has_resource_table = "resources.arsc" in names
    except (BadZipFile, OSError) as exc:
        zip_error = str(exc)

    ok = bool(
        signer_ok
        and align_ok
        and zip_ok
        and has_resource_table
        and badging_info.get("package")
        and (signer_info["schemes"].get("v2") or signer_info["schemes"].get("v3"))
    )
    report = {
        "apk": str(apk),
        "size": apk.stat().st_size,
        "sha256": sha256_file(apk),
        "verified": ok,
        "apksigner_ok": signer_ok,
        "zipalign_ok": align_ok,
        "zip_ok": zip_ok,
        "zip_error": zip_error,
        "entries": entries_count,
        "dex_files": dex_names,
        "has_resources_arsc": has_resource_table,
        "badging": badging_info,
        "signature": signer_info,
        "logs": {
            "apksigner": str(signer_log),
            "zipalign": str(align_log),
            "badging": str(badging_log),
        },
    }
    if not ok and raise_on_fail:
        details = []
        if not signer_ok:
            details.append("apksigner verification failed")
        if not align_ok:
            details.append("zipalign -c -P 16 4 failed")
        if not zip_ok:
            details.append(f"ZIP integrity failed: {zip_error}")
        if not badging_info.get("package"):
            details.append("aapt2 could not read package manifest")
        raise VerifyError(
            "APK verification failed: " + "; ".join(details) + f" (logs in {logs_dir})"
        )
    return report


def format_verify_report(report: dict) -> str:
    badging = report["badging"]
    sig = report["signature"]
    schemes = sig.get("schemes", {})
    scheme_text = ", ".join(f"{name}={'yes' if enabled else 'no'}" for name, enabled in schemes.items())
    lines = [
        f"APK:        {report['apk']}",
        f"Size:       {report['size']} bytes",
        f"SHA-256:    {report['sha256']}",
        f"Verified:   {'OK' if report['verified'] else 'FAILED'}",
        f"Package:    {badging.get('package')}  versionName={badging.get('version_name')}  "
        f"versionCode={badging.get('version_code')}",
        f"Label:      {badging.get('label')}",
        f"SDK:        min={badging.get('min_sdk')} target={badging.get('target_sdk')}",
        f"Schemes:    {scheme_text}",
        f"Signer:     {sig.get('certificate_dn')}  cert-sha256={sig.get('certificate_sha256')}",
        f"ZIP:        {report['entries']} entries, dex={', '.join(report['dex_files'])}",
    ]
    if badging.get("labels"):
        lines.append("Labels:     " + ", ".join(f"{k}={v}" for k, v in badging["labels"].items()))
    return "\n".join(lines)
