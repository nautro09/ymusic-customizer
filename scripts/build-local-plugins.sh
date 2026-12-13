#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
out="$PWD/dist/plugins-local"
export YMC_LOCAL_PLUGINS="$out/catalog"
node scripts/package-plugin.cjs "$YMC_LOCAL_PLUGINS"
mkdir -p "$out/client"
bash macos/macos/build.sh "$out/mac"
python3 - "$out" <<'PY'
from pathlib import Path
import shutil, sys, subprocess, tempfile
out = Path(sys.argv[1])
with tempfile.TemporaryDirectory(dir=out) as stage:
    root = Path(stage) / "windows"
    shutil.copytree("windows", root, ignore=shutil.ignore_patterns("tests", ".DS_Store"))
    subprocess.run([sys.executable, "scripts/embed-update-key.py", root / "scripts/update.cjs"], check=True)
    (root / "catalog").mkdir()
    for name in ("fckcensor.ymcp", "list_v2.json"):
        src = out / "catalog" / name
        if src.exists(): shutil.copyfile(src, root / "catalog" / name)
    shutil.make_archive(str(out / "Windows-local"), "zip", root)
    shutil.copytree(root, out / "windows", dirs_exist_ok=True)
PY
if [[ -d "/Applications/Яндекс Музыка.app" ]]; then
    "$out/mac/YMusic Customizer.app/Contents/MacOS/YMusicCustomizer" --install "/Applications/Яндекс Музыка.app" "$out/client"
fi
