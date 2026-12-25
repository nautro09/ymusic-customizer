"""Unit tests for the standalone labkit pieces (stdlib only, no APK needed)."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

LAB_ROOT = Path(__file__).resolve().parents[1]
if str(LAB_ROOT) not in sys.path:
    sys.path.insert(0, str(LAB_ROOT))

from labkit import config  # noqa: E402
from labkit.errors import ModError  # noqa: E402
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
        self.assertEqual(
            set(registry),
            {"signature_bypass", "lab_theme", "lab_brand", "lab_equalizer"},
        )
        self.assertTrue(registry["signature_bypass"].core)
        self.assertTrue(registry["lab_theme"].default)
        self.assertEqual(registry["lab_theme"].order, 10)

        defaults = [m.id for m in select_mods(registry)]
        self.assertEqual(defaults, ["signature_bypass", "lab_theme"])

        explicit = [m.id for m in select_mods(registry, ["lab_brand"])]
        self.assertEqual(explicit, ["signature_bypass", "lab_brand"])

        all_mods = [m.id for m in select_mods(registry, all_mods=True)]
        self.assertEqual(
            all_mods,
            ["signature_bypass", "lab_theme", "lab_brand", "lab_equalizer"],
        )

        with self.assertRaises(ModError):
            select_mods(registry, ["does_not_exist"])

    def test_parse_mod_list(self) -> None:
        self.assertEqual(
            parse_mod_list(["lab_theme, lab_brand", "lab_equalizer"]),
            ["lab_theme", "lab_brand", "lab_equalizer"],
        )
        self.assertIsNone(parse_mod_list(None))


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
