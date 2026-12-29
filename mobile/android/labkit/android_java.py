"""Compile a mod's Android Java sources using the selected SDK and apktool."""

import tempfile
from pathlib import Path
from zipfile import ZipFile

from .errors import ModError
from .mods import ModContext
from .tools import make_tools, run_apktool, run_command


def compile_views(ctx: ModContext, *, target: str, required: tuple[str, ...]) -> None:
    tools = ctx.tools or make_tools()
    javac = tools.java.with_name("javac" + tools.java.suffix)
    android = tools.android_jar
    d8 = tools.build_tools / "lib/d8.jar"
    sources = sorted((ctx.mod_dir / "java").rglob("*.java"))
    if not sources or not android or not javac.is_file() or not d8.is_file():
        raise ModError(f"{ctx.mod.id}: need Java sources, javac, SDK android.jar and build-tools/lib/d8.jar")

    with tempfile.TemporaryDirectory(prefix="lab-views-") as tmp:
        root = Path(tmp)
        classes = root / "classes"
        classes.mkdir()
        run_command(
            [javac, "-encoding", "UTF-8", "--release", "8", "-classpath",
             android, "-g:none", "-d", classes, *sources], timeout=120,
        )
        run_command(
            [tools.java, "-cp", d8, "com.android.tools.r8.D8", "--min-api", "24",
             "--lib", android, "--output", root, *sorted(classes.rglob("*.class"))],
            timeout=120,
        )
        # Decode only our own classes. Let the normal apktool build merge them into the target dex.
        with ZipFile(root / "views.apk", "w") as archive:
            archive.write(root / "classes.dex", "classes.dex")
        out = root / "out"
        run_apktool(tools, "d", "-r", root / "views.apk", "-o", out, timeout=120)
        smali = out / "smali"
        files = {path.relative_to(smali).as_posix(): path for path in smali.rglob("*.smali")}
        for name in required:
            if name not in files:
                raise ModError(f"{ctx.mod.id}: missing compiled view {name}")
        for name in files:
            if any(ctx.stage.glob(f"smali*/{name}")):
                raise ModError(f"{ctx.mod.id}: class already exists: {name}")
        for name, path in files.items():
            ctx.write_bytes(f"{target}/{name}", path.read_bytes())
        ctx.log(f"compiled {len(sources)} Java sources into {len(files)} classes in {target}")
