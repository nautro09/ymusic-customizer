#!/usr/bin/env python3
"""YMusic APK Lab - unified CLI for decoding, modding, building and testing APKs.

Run ``python mobile/apk-lab/lab.py --help`` or read ``mobile/apk-lab/README.md``.
All paths can be passed from any working directory.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

from labkit import analyze, config, device, pipeline, verify, workspace
from labkit.errors import BuildError, DeviceError, LabError, ModError, ToolError, VerifyError
from labkit.mods import load_mods, mod_summary_line, parse_mod_list, select_mods
from labkit.tools import ensure_apktool, ensure_jadx, make_tools, tool_status
from labkit.util import human_size, sha256_file


def _tools(args):
    return make_tools(getattr(args, "sdk", None))


def _print_json(data) -> None:
    print(json.dumps(data, ensure_ascii=False, indent=2))


def _select_root(base: bool) -> Path:
    if base:
        root = config.BASE_DIR
    else:
        root = config.STAGE_DIR if workspace.stage_is_ready() else config.BASE_DIR
    if not root.is_dir():
        raise BuildError(
            f"Decoded tree not found: {root}. Run `python mobile/apk-lab/lab.py decode` first."
        )
    return root


def cmd_doctor(args) -> int:
    try:
        tools = _tools(args)
    except ToolError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    status = tool_status(tools)
    source = config.DEFAULT_SOURCE
    source_ok = False
    if source.is_file():
        digest = sha256_file(source)
        source_ok = digest == config.SOURCE_SHA256
        status["source"].update({"exists": True, "sha256": digest, "checksum_ok": source_ok})
    base_state = workspace.read_base_state()
    status["base"] = {
        "path": str(config.BASE_DIR),
        "ready": workspace.base_is_ready(
            base_state.get("source", {}).get("sha256") if base_state else None
        ),
        "decoded_at": base_state.get("decoded_at") if base_state else None,
    }
    stage_meta = workspace.read_stage_meta()
    status["stage"] = {
        "path": str(config.STAGE_DIR),
        "ready": workspace.stage_is_ready(),
        "mode": stage_meta.get("mode") if stage_meta else None,
        "applied_mods": stage_meta.get("applied_mods") if stage_meta else None,
        "created_at": stage_meta.get("created_at") if stage_meta else None,
    }
    try:
        status["mods"] = [m.to_dict() for m in sorted(load_mods().values(), key=lambda m: (m.order, m.id))]
    except ModError as exc:
        status["mods"] = []
        status["mods_error"] = str(exc)
    output = config.DEFAULT_OUTPUT
    status["output"] = {
        "path": str(output),
        "exists": output.is_file(),
        "size": output.stat().st_size if output.is_file() else None,
        "sha256": sha256_file(output) if output.is_file() else None,
    }
    try:
        status["devices"] = device.list_adb_devices(tools) if tools.adb else []
    except (ToolError, DeviceError) as exc:
        status["devices"] = []
        status["devices_error"] = str(exc)

    required_ok = all(
        [
            status["aapt2"]["exists"],
            status["zipalign"]["exists"],
            status["apksigner"]["exists"],
            status["adb"]["exists"],
            status["apktool"]["checksum_ok"],
            status["keystore"]["exists"],
            source_ok,
        ]
    )
    status["ok"] = bool(required_ok)
    if args.json:
        _print_json(status)
        return 0 if required_ok else 1

    print(f"Java:        {status['java']['path']} ({status['java']['version']})")
    print(f"SDK:         {status['sdk']}")
    print(f"Build-tools: {status['build_tools']}")
    print(f"aapt2:       {'OK' if status['aapt2']['exists'] else 'MISSING'} {status['aapt2']['path']}")
    print(f"zipalign:    {'OK' if status['zipalign']['exists'] else 'MISSING'} {status['zipalign']['path']}")
    print(f"apksigner:   {'OK' if status['apksigner']['exists'] else 'MISSING'} {status['apksigner']['path']}")
    print(f"adb:         {'OK' if status['adb']['exists'] else 'MISSING'} {status['adb']['path']}")
    apk_status = status["apktool"]
    print(
        f"apktool:     {'OK' if apk_status['checksum_ok'] else 'MISSING/WRONG HASH'} "
        f"{apk_status['version']} {apk_status['path']}"
    )
    jadx_status = status["jadx"]
    print(
        f"jadx:        {'OK' if jadx_status['exists'] else 'not downloaded (optional, auto on use)'} "
        f"{jadx_status['version']}"
    )
    gh = status["ghidra"]
    print(f"ghidra:      {'OK' if gh['exists'] else 'not found (optional)'} {gh['path'] or ''}")
    ks = status["keystore"]
    print(f"keystore:    {'OK' if ks['exists'] else 'MISSING'} {ks['path']}")
    src = status["source"]
    if src["exists"]:
        print(
            f"source APK:  {'OK' if src['checksum_ok'] else 'CHECKSUM MISMATCH'} "
            f"{src['path']} sha256={src['sha256']}"
        )
    else:
        print(f"source APK:  MISSING {src['path']}")
    base = status["base"]
    print(f"base:        {'READY' if base['ready'] else 'not decoded'} {base['path']}")
    st = status["stage"]
    applied = ", ".join(st["applied_mods"]) if st.get("applied_mods") else "-"
    print(
        f"stage:       {'READY' if st['ready'] else 'not created'} {st['path']} "
        f"(mode={st['mode']}, mods={applied})"
    )
    mods = status.get("mods", [])
    print("mods:        " + (", ".join(m["id"] for m in mods) if mods else "(none)"))
    if status.get("mods_error"):
        print(f"  mods error: {status['mods_error']}")
    out = status["output"]
    if out["exists"]:
        print(f"output APK:  {out['path']} ({human_size(out['size'])}) sha256={out['sha256']}")
    else:
        print(f"output APK:  not built yet ({out['path']})")
    if status["devices"]:
        for dev in status["devices"]:
            print(f"device:      {dev['serial']} [{dev['state']}] {dev['details']}")
    else:
        print("device:      none / adb unavailable")
    print(f"doctor:      {'OK' if required_ok else 'PROBLEMS FOUND'}")
    return 0 if required_ok else 1


def cmd_decode(args) -> int:
    tools = _tools(args)
    source = workspace.resolve_source(args.source)
    state = workspace.decode_base(
        tools,
        source,
        allow_other=args.allow_other_apk,
        force=args.force,
        jobs=args.jobs,
    )
    if args.json:
        _print_json(state)
    else:
        print(json.dumps(state, ensure_ascii=False, indent=2))
    return 0


def cmd_mods(args) -> int:
    registry = load_mods([Path(p) for p in args.mod_dir])
    mods = sorted(registry.values(), key=lambda m: (m.order, m.id))
    if args.json:
        _print_json([m.to_dict() for m in mods])
        return 0
    if not mods:
        print("No mods found.")
        return 0
    for mod in mods:
        print(mod_summary_line(mod))
        if mod.docs:
            print(f"    docs: {mod.directory / mod.docs}")
    return 0


def _resolve_mods(args):
    registry = load_mods([Path(p) for p in getattr(args, "mod_dir", [])])
    requested = parse_mod_list(getattr(args, "mods", None))
    return select_mods(registry, requested, bool(getattr(args, "all_mods", False)))


def cmd_stage(args) -> int:
    if workspace.stage_is_ready() and not args.force:
        raise BuildError(
            "work/stage already exists and may contain manual edits. "
            "Use `--force` to recreate it from base + mods."
        )
    tools = _tools(args)
    source = workspace.resolve_source(args.source)
    mods = _resolve_mods(args)
    meta = pipeline.prepare_stage_from_mods(
        tools, source, mods, allow_other=args.allow_other_apk
    )
    diff = workspace.diff_trees(config.BASE_DIR, config.STAGE_DIR)
    summary = {
        "stage": str(config.STAGE_DIR),
        "meta": meta,
        "diff": diff,
    }
    if args.json:
        _print_json(summary)
        return 0
    print(f"Stage ready: {config.STAGE_DIR}")
    print("Applied mods: " + ", ".join(meta["applied_mods"]))
    print(
        "Changed vs base: {modified} modified, {added} added, {deleted} deleted".format(
            **diff["counts"]
        )
    )
    print("Edit files under work/stage, then run `python mobile/apk-lab/lab.py build`.")
    return 0


def cmd_diff(args) -> int:
    diff = workspace.diff_stage_vs_base()
    if args.json:
        _print_json(diff)
        return 0
    counts = diff["counts"]
    print(
        f"Stage vs base: {counts['modified']} modified, {counts['added']} added, "
        f"{counts['deleted']} deleted"
    )
    for label, key, marker in (
        ("modified", "modified", "M"),
        ("added", "added", "A"),
        ("deleted", "deleted", "D"),
    ):
        for rel in diff[key]:
            print(f"  {marker} {rel}")
    return 0


def cmd_build(args) -> int:
    tools = _tools(args)
    source = workspace.resolve_source(args.source)
    reset_stage = args.mods is not None or args.all_mods
    if reset_stage:
        selected = _resolve_mods(args)
        pipeline.prepare_stage_from_mods(
            tools, source, selected, allow_other=args.allow_other_apk
        )
    else:
        if not workspace.stage_is_ready():
            registry = load_mods([Path(p) for p in args.mod_dir])
            selected = select_mods(registry, None, False)
            print("No stage yet; preparing default stage from base + default mods...")
            pipeline.prepare_stage_from_mods(
                tools, source, selected, allow_other=args.allow_other_apk
            )
        else:
            pipeline.ensure_no_stale_stage()

    result = pipeline.build_from_stage(
        tools,
        source,
        config.STAGE_DIR,
        args.output,
        keystore=args.keystore,
        ks_alias=args.ks_alias,
        ks_pass=args.ks_pass,
        key_pass=args.key_pass,
        allow_other=args.allow_other_apk,
    )
    manifest = result["manifest"]
    diff = result["diff"]
    probe = None
    install = None
    if args.deploy:
        probe = device.deploy_apk(
            tools,
            args.output,
            serial=args.serial,
            fresh=args.fresh,
            wait=args.wait,
            screenshot=not args.no_screenshot,
        )
    elif args.install:
        install = device.install_apk(
            tools, args.output, serial=args.serial, fresh=args.fresh
        )

    if args.json:
        if probe is not None:
            manifest["deploy"] = probe
        if install is not None:
            manifest["install"] = install
        _print_json(manifest)
    else:
        if diff:
            c = diff["counts"]
            print(
                f"Stage changes vs base: {c['modified']} modified, "
                f"{c['added']} added, {c['deleted']} deleted"
            )
            for kind in ("modified", "added", "deleted"):
                for rel in diff[kind]:
                    print(f"  {kind[0].upper()} {rel}")
        print(verify.format_verify_report(result["verify"]))
        print(f"Manifest: {config.BUILD_MANIFEST_FILE}")
        if probe is not None:
            print(device.format_probe(probe))
        elif install is not None:
            print(
                f"Installed {install['apk']} on {install['serial']} "
                f"(log: {install['log']})"
            )
    if probe is not None and not probe["passed"]:
        return 1
    return 0


def cmd_verify(args) -> int:
    tools = _tools(args)
    report = verify.verify_apk(tools, args.apk, log_prefix="verify-cli", raise_on_fail=False)
    if args.json:
        _print_json(report)
    else:
        print(verify.format_verify_report(report))
    return 0 if report["verified"] else 1


def cmd_install(args) -> int:
    tools = _tools(args)
    result = device.install_apk(tools, args.apk, serial=args.serial, fresh=args.fresh)
    print(f"Installed {result['apk']} on {result['serial']} (fresh={result['fresh']})")
    print(f"Log: {result['log']}")
    return 0


def cmd_launch(args) -> int:
    tools = _tools(args)
    result = device.launch_app(tools, serial=args.serial, clear_log=not args.keep_log)
    print(f"Launched {config.PACKAGE_NAME} on {result['serial']}")
    return 0


def cmd_deploy(args) -> int:
    tools = _tools(args)
    probe = device.deploy_apk(
        tools,
        args.apk,
        serial=args.serial,
        fresh=args.fresh,
        wait=args.wait,
        screenshot=not args.no_screenshot,
    )
    if args.json:
        _print_json(probe)
    else:
        print(device.format_probe(probe))
    return 0 if probe["passed"] else 1


def cmd_logs(args) -> int:
    tools = _tools(args)
    print(
        device.fetch_logs(
            tools,
            serial=args.serial,
            lines=args.lines,
            pattern=args.grep,
            full=args.full,
        )
    )
    return 0


def cmd_search(args) -> int:
    root = _select_root(args.base)
    result = analyze.search_code(
        root,
        args.query,
        regex=args.regex,
        ignore_case=args.ignore_case,
        glob=args.glob,
        path_filter=args.path,
        max_results=args.max,
        context=args.context,
    )
    if args.json:
        _print_json(result)
    else:
        for line in result["matches"]:
            print(line)
        if result["truncated"]:
            print(f"... truncated at {args.max} lines", file=sys.stderr)
        if not result["matches"]:
            print("(no matches)")
    return 0 if result["matches"] else 1


def cmd_find_class(args) -> int:
    root = _select_root(args.base)
    analyze.build_index(root)
    results = analyze.find_class(root, args.query, limit=args.limit)
    if args.json:
        _print_json(results)
    else:
        for item in results:
            source = f", source={item['source_file']}" if item["source_file"] else ""
            print(f"{item['descriptor']}  ({item['smali_file']}{source}, methods={item['methods']})")
        if not results:
            print("(no classes found; run `lab.py index --force` if stage changed)")
    return 0 if results else 1


def cmd_methods(args) -> int:
    root = _select_root(args.base)
    analyze.build_index(root)
    result = analyze.list_methods(root, args.class_name)
    if args.json:
        _print_json(result)
    else:
        cls = result["class"]
        print(f"Class: {cls['descriptor']}")
        print(f"File:  {root / cls['smali_file']}")
        if cls["source_file"]:
            print(f"Source: {cls['source_file']}")
        print(f"Methods ({result['method_count']}):")
        for line in result["methods"]:
            print(f"  {line}")
    return 0


def cmd_index(args) -> int:
    root = _select_root(args.base)
    result = analyze.build_index(root, force=args.force)
    if args.json:
        _print_json(result)
    else:
        cached = " (cached)" if result["cached"] else ""
        print(f"Indexed {result['count']} classes{cached}: {result['path']}")
    return 0


def cmd_java(args) -> int:
    tools = _tools(args)
    result = analyze.decompile_class(
        tools,
        args.class_name,
        output=args.output,
        print_source=args.print or args.json,
    )
    if args.json:
        _print_json(result)
    else:
        print(f"Decompiled {result['class']} -> {result['output']} ({result['lines']} lines)")
        print(f"Log: {result['log']} (jadx exit {result['exit_code']}; non-zero often means partial classpath)")
        if args.print:
            print(result.get("source", ""))
    return 0


def cmd_ghidra(args) -> int:
    tools = _tools(args)
    result = analyze.run_ghidra_headless(tools, args.library, project_name=args.name, timeout=args.timeout)
    if args.json:
        _print_json(result)
    else:
        print(f"Ghidra project: {result['project_dir']} / {result['project_name']}")
        print(f"Imported: {result['lib']}")
        print(f"Java home: {result['java_home']}")
        print(f"Log: {result['log']}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="lab.py",
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    sub = parser.add_subparsers(dest="command")

    def add_sdk(p):
        p.add_argument("--sdk", type=Path, default=None, help="Android SDK root override")
        return p

    # doctor
    p = add_sdk(sub.add_parser("doctor", help="check tools, source APK, workspace and emulator"))
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_doctor)

    # decode
    p = add_sdk(sub.add_parser("decode", help="decode source APK into pristine work/base with apktool"))
    p.add_argument("--source", type=Path, default=None)
    p.add_argument("--force", action="store_true")
    p.add_argument("--allow-other-apk", action="store_true")
    p.add_argument("--jobs", type=int, default=8)
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_decode)

    # mods
    p = sub.add_parser("mods", help="list available mods")
    p.add_argument("--mod-dir", action="append", default=[])
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_mods)

    # stage
    p = add_sdk(sub.add_parser("stage", help="create/reset work/stage = base + selected mods"))
    p.add_argument("--force", action="store_true", help="overwrite existing work/stage")
    p.add_argument("--mods", action="append", default=None, help="comma-separated optional mod ids")
    p.add_argument("--all-mods", action="store_true")
    p.add_argument("--mod-dir", action="append", default=[])
    p.add_argument("--source", type=Path, default=None)
    p.add_argument("--allow-other-apk", action="store_true")
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_stage)

    # diff
    p = sub.add_parser("diff", help="show files changed in work/stage vs work/base")
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_diff)

    # build
    p = add_sdk(sub.add_parser("build", help="build APK from work/stage (or reset stage with --mods)"))
    p.add_argument("--mods", action="append", default=None, help="reset stage with these mod ids")
    p.add_argument("--all-mods", action="store_true", help="reset stage with all discovered mods")
    p.add_argument("--mod-dir", action="append", default=[])
    p.add_argument("--output", "-o", type=Path, default=config.DEFAULT_OUTPUT)
    p.add_argument("--source", type=Path, default=None)
    p.add_argument("--allow-other-apk", action="store_true")
    p.add_argument("--keystore", type=Path, default=config.DEFAULT_KEYSTORE)
    p.add_argument("--ks-alias", default=config.DEFAULT_KS_ALIAS)
    p.add_argument("--ks-pass", default=config.DEFAULT_KS_PASS)
    p.add_argument("--key-pass", default=None)
    p.add_argument("--install", action="store_true", help="install via adb after build")
    p.add_argument("--deploy", action="store_true", help="install, launch and probe after build")
    p.add_argument("--fresh", action="store_true", help="uninstall app before install/deploy")
    p.add_argument("--wait", type=int, default=8, help="seconds to wait during --deploy probe")
    p.add_argument("--serial", default=None)
    p.add_argument("--no-screenshot", action="store_true")
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_build)

    # verify
    p = add_sdk(sub.add_parser("verify", help="verify APK signature, alignment, ZIP and metadata"))
    p.add_argument("apk", nargs="?", type=Path, default=config.DEFAULT_OUTPUT)
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_verify)

    # install
    p = add_sdk(sub.add_parser("install", help="install APK via adb"))
    p.add_argument("apk", nargs="?", type=Path, default=config.DEFAULT_OUTPUT)
    p.add_argument("--fresh", action="store_true", help="uninstall package first (wipes app data)")
    p.add_argument("--serial", default=None)
    p.set_defaults(func=cmd_install)

    # launch
    p = add_sdk(sub.add_parser("launch", help="force-stop, clear logcat and launch the app"))
    p.add_argument("--serial", default=None)
    p.add_argument("--keep-log", action="store_true")
    p.set_defaults(func=cmd_launch)

    # deploy
    p = add_sdk(sub.add_parser("deploy", help="install, launch and probe the app on emulator/device"))
    p.add_argument("apk", nargs="?", type=Path, default=config.DEFAULT_OUTPUT)
    p.add_argument("--fresh", action="store_true")
    p.add_argument("--wait", type=int, default=8)
    p.add_argument("--serial", default=None)
    p.add_argument("--no-screenshot", action="store_true")
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_deploy)

    # logs
    p = add_sdk(sub.add_parser("logs", help="show filtered app logcat from device"))
    p.add_argument("--lines", type=int, default=120)
    p.add_argument("--grep", default=None)
    p.add_argument("--full", action="store_true")
    p.add_argument("--serial", default=None)
    p.set_defaults(func=cmd_logs)

    # search
    p = sub.add_parser("search", help="search text in decoded smali/resources (stage by default)")
    p.add_argument("query")
    p.add_argument("--regex", action="store_true")
    p.add_argument("--ignore-case", "-i", action="store_true")
    p.add_argument("--glob", default=None)
    p.add_argument("--path", default=None)
    p.add_argument("--max", type=int, default=200)
    p.add_argument("--context", type=int, default=0)
    p.add_argument("--base", action="store_true", help="search work/base instead of work/stage")
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_search)

    # find-class
    p = sub.add_parser("find-class", help="find smali classes by name/source via class index")
    p.add_argument("query")
    p.add_argument("--limit", type=int, default=50)
    p.add_argument("--base", action="store_true")
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_find_class)

    # methods
    p = sub.add_parser("methods", help="list methods of a smali class")
    p.add_argument("class_name")
    p.add_argument("--base", action="store_true")
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_methods)

    # index
    p = sub.add_parser("index", help="build/refresh smali class index")
    p.add_argument("--force", action="store_true")
    p.add_argument("--base", action="store_true")
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_index)

    # java
    p = add_sdk(sub.add_parser("java", help="decompile one class to Java with jadx"))
    p.add_argument("class_name")
    p.add_argument("--output", type=Path, default=None)
    p.add_argument("--print", action="store_true", help="print decompiled source")
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_java)

    # ghidra
    p = add_sdk(sub.add_parser("ghidra", help="analyze a native library with Ghidra headless"))
    p.add_argument("library", help="path or file name under lib/<abi>/")
    p.add_argument("--name", default=None, help="Ghidra project name")
    p.add_argument("--timeout", type=int, default=1800)
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_ghidra)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if not getattr(args, "command", None):
        parser.print_help()
        return 0
    try:
        return int(args.func(args))
    except (LabError, ModError, BuildError, ToolError, VerifyError, DeviceError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print("interrupted", file=sys.stderr)
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
