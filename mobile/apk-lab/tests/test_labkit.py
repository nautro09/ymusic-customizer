"""Unit tests for the standalone labkit pieces (stdlib only, no APK needed)."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from xml.etree import ElementTree

LAB_ROOT = Path(__file__).resolve().parents[1]
if str(LAB_ROOT) not in sys.path:
    sys.path.insert(0, str(LAB_ROOT))

from labkit import config  # noqa: E402
from labkit.android_java import compile_views  # noqa: E402
from labkit.errors import ModError  # noqa: E402
from labkit.tools import Tools  # noqa: E402
from labkit.mods import (  # noqa: E402
    ModContext,
    ModSpec,
    apply_mods,
    load_mods,
    parse_mod_list,
    select_mods,
)


def _dummy_mod(directory: Path, mod_id: str = "dummy") -> ModSpec:
    return ModSpec(
        id=mod_id,
        name="Dummy",
        description="",
        core=False,
        default=False,
        order=100,
        directory=directory,
        hook_path=None,
        files_dir=None,
        deletes=(),
        applies_to={},
        docs=None,
    )


class BuiltinModsTest(unittest.TestCase):
    def test_registry_and_selection(self) -> None:
        registry = load_mods()
        expected = ["signature_bypass", "customizer"]
        self.assertEqual(set(registry), set(expected))
        self.assertTrue(registry["signature_bypass"].core)
        self.assertTrue(registry["customizer"].default)
        for selection in (select_mods(registry), select_mods(registry, ["customizer"]),
                          select_mods(registry, all_mods=True)):
            self.assertEqual([mod.id for mod in selection], expected)

        with self.assertRaises(ModError):
            select_mods(registry, ["does_not_exist"])

    def test_parse_mod_list(self) -> None:
        self.assertEqual(
            parse_mod_list(["first, second", "third"]),
            ["first", "second", "third"],
        )
        self.assertIsNone(parse_mod_list(None))


class CustomizerTest(unittest.TestCase):
    fragment = """    "wave-screen"
.method public final onCreateView(Landroid/view/LayoutInflater;Landroid/view/ViewGroup;Landroid/os/Bundle;)Landroid/view/View;
    .locals 6
    invoke-virtual {v0, p0}, Landroidx/compose/ui/platform/ComposeView;->setContent(Lkotlin/jvm/functions/Function2;)V

    .line 39
    return-object v0
.end method
"""

    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.stage = Path(tmp.name)
        self.target = self.stage / "smali_classes3/s170.smali"
        self.destination = self.stage / "smali_classes7/s170.smali"
        self.target.parent.mkdir(parents=True)
        self.mod = load_mods()["customizer"]
        self.provider = self.stage / "smali/a0w.smali"
        self.provider.parent.mkdir()
        self.provider.write_text(
            "    sget-object v0, Lg09;->r:Ln91;\n"
            "    sget-object v0, Lg09;->s:Ln91;\n", encoding="utf-8")
        for name, args in (("il00", "p1, v4, v0"), ("ue90", "v5, v7, v1")):
            (self.stage / f"smali/{name}.smali").write_text(
                f"    invoke-interface {{{args}}}, Landroid/content/SharedPreferences;"
                "->getString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;\n"
                "    iput-object p1, p0, Lil00;->c:Lu420;\n", encoding="utf-8")
        self.resolver = self.stage / "smali/fhg.smali"
        self.resolver.write_text(
            ".method public static final j(ILio7;)J\n    .locals 2\n"
            "    invoke-virtual {p1, p0, v0}, Landroid/content/res/Resources;"
            "->getColor(ILandroid/content/res/Resources$Theme;)I\n"
            "    move-result-wide p0\n    return-wide p0\n.end method\n", encoding="utf-8")
        self.activity = self.stage / "smali/nps.smali"
        self.activity.write_text("    invoke-super {p0}, Lr91;->onPostResume()V\n", encoding="utf-8")
        self.background = self.stage / "smali/s85.smali"
        self.background.write_text(
            ".method public final M0(JJJFLavd;Lmy6;I)V\n    .locals 12\n", encoding="utf-8")
        (self.stage / "smali_classes2").mkdir()
        for name, arg in (("j1n", "v0"), ("k1n", "p1")):
            (self.stage / f"smali_classes2/{name}.smali").write_text(
                f"    invoke-virtual {{p0, {arg}}}, Landroid/media/session/MediaSession;"
                "->setMetadata(Landroid/media/MediaMetadata;)V\n", encoding="utf-8")

    @patch("labkit.android_java.compile_views")
    def test_customizer_wraps_wave_and_observes_metadata_once(self, compile_views) -> None:
        self.target.write_text(self.fragment, encoding="utf-8")
        apply_mods(self.stage, [self.mod])
        self.assertFalse(self.target.exists())
        result = self.destination.read_text(encoding="utf-8")
        self.assertEqual(result.count("Customizer;->wrap("), 1)
        self.assertLess(result.index("->setContent"), result.index("->wrap("))
        self.assertLess(result.index("move-result-object v0"), result.index("return-object v0"))
        provider = self.provider.read_text()
        self.assertEqual(provider.count("PaletteState;->observe()"), 2)
        self.assertEqual(self.resolver.read_text().count("SmartTheme;->resolve(IJ)J"), 1)
        self.assertIn("move v1, p0", self.resolver.read_text())
        for name in ("il00", "ue90"):
            self.assertIn("SYSTEM_DEFAULT", (self.stage / f"smali/{name}.smali").read_text())
        self.assertIn("SmartTheme;->modeSwitch", (self.stage / "smali/il00.smali").read_text())
        self.assertEqual(self.background.read_text().count("SmartTheme;->surface(JJ)J"), 1)
        self.assertEqual(self.activity.read_text().count("SmartTheme;->attach("), 1)
        for name, arg in (("j1n", "v0"), ("k1n", "p1")):
            self.assertFalse((self.stage / f"smali_classes2/{name}.smali").exists())
            body = (self.stage / f"smali_classes7/{name}.smali").read_text()
            self.assertEqual(body.count("->setMetadata("), 1)
            self.assertEqual(body.count(f"invoke-static {{{arg}}}, Lcom/ymusic/lab/SmartTheme;->metadata("), 1)
        frame = ElementTree.parse(self.stage / "res/layout/ymc_customizer.xml").getroot()
        self.assertEqual(frame.tag, "com.ymusic.lab.Customizer")
        launcher, = frame
        self.assertEqual(launcher.tag, "ImageButton")
        android = "{http://schemas.android.com/apk/res/android}"
        self.assertEqual(launcher.get(android + "contentDescription"), "Customizer")
        self.assertEqual(launcher.get(android + "src"), "@drawable/ymc_sliders")
        ElementTree.parse(self.stage / "res/drawable/ymc_sliders.xml")
        compile_views.assert_called_once()
        self.assertEqual(compile_views.call_args.kwargs["target"], "smali_classes7")
        self.assertEqual(set(compile_views.call_args.kwargs["required"]), {
            "com/ymusic/lab/Customizer.smali"
        })
        with self.assertRaises(ModError):
            apply_mods(self.stage, [self.mod])
        self.assertEqual(self.destination.read_text(encoding="utf-8"), result)

    @patch("labkit.android_java.compile_views")
    def test_missing_night_provider_fails_build(self, _compile_views) -> None:
        self.target.write_text(self.fragment, encoding="utf-8")
        self.provider.write_text(self.provider.read_text().replace("->s:Ln91;", "->removed:Ln91;"))
        with self.assertRaises(ModError):
            apply_mods(self.stage, [self.mod])

    def test_overlay_leaves_stock_resources_intact(self) -> None:
        files = {path.relative_to(self.mod.files_dir).as_posix()
                 for path in self.mod.files_dir.rglob("*") if path.is_file()}
        self.assertEqual(files, {"res/layout/ymc_customizer.xml", "res/drawable/ymc_sliders.xml",
                                 "smali_classes7/com/ymusic/lab/PaletteState.smali",
                                 "smali_classes7/com/ymusic/lab/ModeSwitch.smali"})

    @patch("labkit.android_java.compile_views", side_effect=ModError("missing SDK"))
    def test_failed_compilation_keeps_original_fragment(self, compile_views) -> None:
        self.target.write_text(self.fragment, encoding="utf-8")
        with self.assertRaisesRegex(ModError, "missing SDK"):
            apply_mods(self.stage, [self.mod])
        self.assertTrue(self.target.exists())
        self.assertFalse(self.destination.exists())

    def test_existing_destination_is_preserved(self) -> None:
        self.target.write_text(self.fragment, encoding="utf-8")
        self.destination.parent.mkdir()
        self.destination.write_text("existing", encoding="utf-8")
        with self.assertRaises(ModError):
            apply_mods(self.stage, [self.mod])
        self.assertEqual(self.destination.read_text(encoding="utf-8"), "existing")
        self.assertEqual(self.target.read_text(encoding="utf-8"), self.fragment)

    def test_changed_fragment_is_rejected_without_rewriting_smali(self) -> None:
        for source in (
            self.fragment.replace("wave-screen", "other"),
            self.fragment.replace("setContent", "other"),
            self.fragment.replace("return-object v0", "return-object v1"),
            self.fragment * 2,
        ):
            with self.subTest(source=source):
                self.target.write_text(source, encoding="utf-8")
                with self.assertRaises(ModError):
                    apply_mods(self.stage, [self.mod])
                self.assertEqual(self.target.read_text(encoding="utf-8"), source)
                self.assertFalse(self.destination.exists())


class JavaViewsTest(unittest.TestCase):
    @patch("labkit.android_java.run_apktool")
    @patch("labkit.android_java.run_command")
    def test_existing_class_in_another_dex_blocks_all_writes(self, run, decode) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            stage = root / "stage"
            tools = Tools(root / "java", root / "sdk", root / "build-tools")
            for name in ("javac", "sdk/platforms/android-36/android.jar",
                         "build-tools/lib/d8.jar", "stage/smali_classes4/Other.smali"):
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.touch()
            ctx = ModContext(load_mods()["customizer"], stage, tools=tools)

            def fake_compile(args, **kwargs):
                if "--output" in args:
                    (args[args.index("--output") + 1] / "classes.dex").touch()

            def fake_decode(selected, *args, **kwargs):
                self.assertIs(selected, tools)
                folder = args[-1] / "smali"
                folder.mkdir(parents=True)
                (folder / "New.smali").touch()
                (folder / "Other.smali").touch()

            run.side_effect = fake_compile
            decode.side_effect = fake_decode
            with self.assertRaisesRegex(ModError, "class already exists"):
                compile_views(ctx, target="smali_classes7", required=("New.smali",))
            self.assertFalse(ctx.touched)
            self.assertFalse((stage / "smali_classes7").exists())


class ModContextTest(unittest.TestCase):
    def test_exact_replace_preserves_crlf(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            stage = Path(tmp)
            target = stage / "res" / "values" / "colors.xml"
            target.parent.mkdir(parents=True)
            original = (
                '<color name="a">#ff000000</color>\r\n'
                '<color name="b">#ff000000</color>\r\n'
            ).encode("utf-8")
            target.write_bytes(original)
            ctx = ModContext(_dummy_mod(stage), stage)

            self.assertEqual(ctx.read_text("res/values/colors.xml").count("\r"), 0)
            ctx.replace(
                "res/values/colors.xml",
                '<color name="a">#ff000000</color>',
                '<color name="a">#ff62f5d0</color>',
            )

            updated = target.read_bytes()
            self.assertIn(b'<color name="a">#ff62f5d0</color>\r\n', updated)
            self.assertIn(b'<color name="b">#ff000000</color>\r\n', updated)
            self.assertEqual(updated.count(b"\r\n"), 2)
            self.assertIn("res/values/colors.xml", ctx.touched)

    def test_replace_count_and_traversal_fail_loudly(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            stage = Path(tmp)
            (stage / "file.txt").write_text("old old\n", encoding="utf-8")
            ctx = ModContext(_dummy_mod(stage), stage)

            with self.assertRaises(ModError):
                ctx.replace("file.txt", "old", "new", count=1)
            self.assertEqual((stage / "file.txt").read_text(encoding="utf-8"), "old old\n")

            with self.assertRaises(ModError):
                ctx.path("../outside.txt")


class ModApplyTest(unittest.TestCase):
    def test_overlay_delete_and_hook(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            stage = root / "stage"
            (stage / "res" / "values").mkdir(parents=True)
            (stage / "res" / "values" / "strings.xml").write_text(
                '<string name="title">Old</string>\n', encoding="utf-8"
            )
            (stage / "res" / "values" / "delete_me.xml").write_text(
                "<resources/>\n", encoding="utf-8"
            )

            mod_dir = root / "mods" / "sample_mod"
            (mod_dir / "files" / "res" / "values").mkdir(parents=True)
            (mod_dir / "files" / "res" / "values" / "new.xml").write_text(
                "<resources/>\n", encoding="utf-8"
            )
            (mod_dir / "hook.py").write_text(
                "from labkit.errors import ModError\n\n"
                "def apply(stage, ctx):\n"
                "    ctx.replace('res/values/strings.xml', 'Old', 'New')\n"
                "    ctx.log('sample hook applied')\n",
                encoding="utf-8",
            )
            (mod_dir / "mod.json").write_text(
                '{\n'
                '  "id": "sample_mod",\n'
                '  "name": "Sample",\n'
                '  "description": "test",\n'
                '  "order": 50,\n'
                '  "hook": "hook.py",\n'
                '  "files": "files",\n'
                '  "deletes": ["res/values/delete_me.xml"]\n'
                '}\n',
                encoding="utf-8",
            )

            mod = load_mods([root / "mods"])["sample_mod"]
            results = apply_mods(stage, [mod])

            self.assertEqual(len(results), 1)
            result = results[0]
            self.assertEqual(result["id"], "sample_mod")
            self.assertEqual(result["overlay_files"], 1)
            self.assertTrue(result["hook"])
            self.assertEqual(result["deletes"], ["res/values/delete_me.xml"])
            self.assertEqual(len(result["notes"]), 1)

            self.assertTrue((stage / "res" / "values" / "new.xml").is_file())
            self.assertFalse((stage / "res" / "values" / "delete_me.xml").exists())
            self.assertIn(
                "New",
                (stage / "res" / "values" / "strings.xml").read_text(encoding="utf-8"),
            )


if __name__ == "__main__":
    unittest.main()
