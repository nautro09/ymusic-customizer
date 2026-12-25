"""Template hook for a YMusic APK Lab mod.

Copy the whole ``_template`` directory to ``mods/<your_mod_id>``, then edit
``mod.json``, ``hook.py``, optional ``files/`` overlay and ``README.md``.

The stage is a fresh copy of the decoded APK (apktool output):
    smali/, smali_classes2..7/  human-readable smali (edit bytecode here)
    res/                        decoded XML resources and values XMLs
    AndroidManifest.xml         decoded manifest
    assets/, lib/, unknown/     raw APK files

Use ``ctx.replace()`` for exact validated text edits, ``ctx.write_text()`` for
whole-file edits, ``ctx.write_bytes()`` for binary assets, and ``ctx.delete()``
for removals.  Paths are always relative to the decoded APK root.  Never edit
files in ``work/base``; only the stage / mod files are writable.
"""

from __future__ import annotations


def apply(stage, ctx) -> None:
    # 1. Add or replace any file through the per-mod overlay directory:
    #    mods/my_mod/files/assets/my_mod.txt  ->  copied to assets/my_mod.txt
    #
    # 2. Or write files directly from the hook (atomic, LF/CRLF preserved):
    ctx.write_text("assets/my_mod.txt", "hello from my_mod\n")

    # 3. Validated exact replacement in text files (smali, XML, values):
    # ctx.replace(
    #     "res/values/strings.xml",
    #     '<string name="app_name_full">Yandex Music</string>',
    #     '<string name="app_name_full">My Music</string>',
    #     count=1,
    # )
    #
    # 4. smali editing example (find the class/method with `lab.py search` or
    #    `lab.py methods <class>` first; use exact labels/signatures):
    # ctx.replace(
    #     "smali/example/Foo.smali",
    #     "    const/4 v0, 0x0\n",
    #     "    const/4 v0, 0x1\n",
    #     count=1,
    # )

    ctx.log("added assets/my_mod.txt")
