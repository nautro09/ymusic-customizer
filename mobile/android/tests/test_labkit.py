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
        expected = ["signature_bypass", "customizer", "mornye", "fckcensor"]
        self.assertEqual(set(registry), set(expected))
        self.assertTrue(registry["signature_bypass"].core)
        self.assertTrue(registry["customizer"].default)
        self.assertEqual([m.id for m in select_mods(registry, ["customizer"])], expected[:2])
        for selection in (select_mods(registry),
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


class SignatureBypassTest(unittest.TestCase):
    b03 = """.class public final Lb03;
.super Ljava/lang/Object;

.method private final k(Ljava/lang/Object;)Ljava/lang/Object;
    .locals 2
    if-eqz v2, :cond_10

    .line 403
    .line 404
    goto :goto_7

    :cond_10
    const-string v0, "Internal error, application signature mismatch"
    new-instance v0, Ljava/lang/IllegalStateException;
    throw v0

    :goto_7
    return-object v0
.end method
"""

    def _stage(self, root: Path) -> Path:
        stage = root / "stage"
        (stage / "res/values").mkdir(parents=True)
        (stage / "smali/androidx/core/app").mkdir(parents=True)
        (stage / "res/values/strings.xml").write_text(
            '<resources>\n'
            '    <string name="passport_account_type">com.yandex.passport</string>\n'
            '</resources>\n',
            encoding="utf-8",
        )
        (stage / "smali/androidx/core/app/u.smali").write_text(
            '.class public abstract Landroidx/core/app/u;\n\n'
            '.field public static b:Ljava/lang/String; = "com.yandex.passport"\n',
            encoding="utf-8",
        )
        (stage / "smali/b03.smali").write_text(self.b03, encoding="utf-8")
        v_file = stage / "smali/com/yandex/passport/internal/v.smali"
        v_file.parent.mkdir(parents=True)
        v_file.write_text(
            '    const-string v1, "com.yandex.passport"\n'
            '    invoke-virtual {v0, v1}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z\n',
            encoding="utf-8",
        )
        return stage

    def test_patches_signature_check_and_unique_account_type(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            stage = self._stage(Path(tmp))
            mod = load_mods()["signature_bypass"]

            apply_mods(stage, [mod])
            apply_mods(stage, [mod])  # idempotent

            b03 = (stage / "smali/b03.smali").read_text(encoding="utf-8")
            self.assertIn("# [signature_bypass]", b03)
            self.assertNotIn("\n    if-eqz v2, :cond_10\n", b03)
            strings = (stage / "res/values/strings.xml").read_text(encoding="utf-8")
            self.assertIn(
                '<string name="passport_account_type">com.yandex.passport.music</string>',
                strings,
            )
            self.assertNotIn(">com.yandex.passport<", strings)
            u = (stage / "smali/androidx/core/app/u.smali").read_text(encoding="utf-8")
            self.assertIn(
                '.field public static b:Ljava/lang/String; = "com.yandex.passport.music"',
                u,
            )
            v_file = (stage / "smali/com/yandex/passport/internal/v.smali").read_text(
                encoding="utf-8"
            )
            self.assertIn(
                'const-string v1, "com.yandex.passport.music"', v_file
            )
            self.assertNotIn('const-string v1, "com.yandex.passport"\n', v_file)

    def test_missing_account_type_snippet_fails_loudly(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            stage = self._stage(Path(tmp))
            (stage / "res/values/strings.xml").write_text(
                '<resources><string name="passport_account_type">com.other</string></resources>\n',
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ModError, "passport_account_type"):
                apply_mods(stage, [load_mods()["signature_bypass"]])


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
        (self.stage / "AndroidManifest.xml").write_text(
            '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n'
            '    <uses-permission android:name="com.yandex.permission.READ_CREDENTIALS"/>\n'
            '    <uses-permission android:name="android.permission.INTERNET"/>\n'
            '    <permission android:icon="@drawable/passport_icon_yandex_big" '
            'android:label="@string/passport_permission_read_credentials" '
            'android:name="com.yandex.permission.READ_CREDENTIALS" '
            'android:protectionLevel="signature"/>\n'
            '    <application>\n'
            '        <provider android:authorities="ru.yandex.music.musicfileprovider" '
            'android:exported="false" android:grantUriPermissions="true" '
            'android:name="com.yandex.music.shared.utils.file.SharedFileProvider">\n'
            '            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" '
            'android:resource="@xml/music_file_paths"/>\n'
            '        </provider>\n'
            '    </application>\n'
            '</manifest>')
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
        (self.stage / "smali/gu0.smali").write_text(
            ".method public final dispatchTouchEvent(Landroid/view/MotionEvent;)Z\n    .locals 10\n.end method\n"
            ".method public final dispatchDraw(Landroid/graphics/Canvas;)V\n"
            "    .locals 6\n    invoke-virtual {p0, v0}, Lgu0;->v(Z)V\n    invoke-virtual {v3, v1, v4}, Lnak;->j(Lq85;Ldqh;)V\n    return-void\n.end method\n", encoding="utf-8")
        (self.stage / "smali/nak.smali").write_text(
            ".implements Ltn7;\n.method public final j(Lq85;Ldqh;)V\n    .locals 1\n"
            "    invoke-virtual {v0, p1, p2}, Lofp;->a1(Lq85;Ldqh;)V\n.end method\n", encoding="utf-8")
        (self.stage / "smali/inm.smali").write_text(
            ".method public final p0(JFLkotlin/jvm/functions/Function1;Ldqh;)V\n"
            "    .locals 8\n    return-void\n.end method\n"
            ".method public final F(J)Larr;\n    .locals 5\n"
            "    return-object p0\n    return-object p0\n.end method\n", encoding="utf-8")
        self.background = self.stage / "smali/s85.smali"
        self.background.write_text(
            ".method public final M0(JJJFLavd;Lmy6;I)V\n    .locals 12\n", encoding="utf-8")
        (self.stage / "smali_classes4").mkdir()
        (self.stage / "smali_classes4/ed70.smali").write_text(
            "    invoke-static/range {v7 .. v17}, Lye3;->f(Ld49;")
        (self.stage / "smali_classes3/bg8.smali").write_text(
            "    const v9, 0x3f63d70a    # 0.89f\n", encoding="utf-8")
        (self.stage / "smali_classes4/l40.smali").write_text(
            "    check-cast v14, Luam;\n"
            "    invoke-static {v3, v11}, Lsiv;->A(FF)Lzz20;\n"
            "    invoke-static {v2, v3}, Ll310;->n(Ls1o;F)Ls1o;\n"
            "    invoke-static {v2, v4}, Lg09;->d0(Ls1o;Lkotlin/jvm/functions/Function1;)Ls1o;\n"
            "    .line 238\n    move-result-object v1\n"
            "    iget-wide v2, v2, Lj91;->c:J\n", encoding="utf-8")
        (self.stage / "smali_classes4/jva.smali").write_text(
            "    invoke-static/range {v0 .. v8}, Lew90;->k(Ljava/lang/String;Lnu30;Ljava/util/Map;Ls1o;IILio7;II)V\n"
            "    invoke-static {v0, v9, v2, v6, v1}, Ljva;->h(Ls1o;ZLtdm;Lio7;I)V\n",
            encoding="utf-8")
        for name, reg in (("ckv",0),("gkv",7)):
            (self.stage / f"smali_classes3/{name}.smali").write_text(
                f"    sget-wide v{reg}, Lsv6;->f:J\n", encoding="utf-8")
        for dex, name, rows in (
            (4, "s23", ["v0, p0, Lhq60;->"+f+":J" for f in "acdd"]),
            (4, "ne3", ["v0, p0, Lhq60;->e:J"]),
            (3, "rk70", ["v10, p1, Lhq60;->d:J"]),
            (3, "pn20", ["v7, v4, Lhq60;->d:J"]),
        ):
            (self.stage / f"smali_classes{dex}/{name}.smali").write_text(
                "".join(f"    iget-wide {row}\n" for row in rows), encoding="utf-8")
        (self.stage / "smali_classes4/n730.smali").write_text(
            '    const-string v2, "dialog_action_track_info"\n'
            "    invoke-static/range {v9 .. v16}, Lafv;->i(Lt87;Lkotlin/jvm/functions/Function0;"
            "Ls1o;Ljava/lang/String;Ljava/lang/String;Lio7;II)V\n", encoding="utf-8")
        (self.stage / "smali_classes4/gdf.smali").write_text(
            "    iget-object v5, p0, Lgdf;->a:Ljava/util/List;\n"
            "    invoke-interface {v5}, Ljava/util/List;->size()I\n"
            "    iget-boolean v9, p0, Lgdf;->k:Z\n"
            "    move-object v8, v5\n"
            "    new-instance v1, Lp20;\n", encoding="utf-8")
        for name, end in (("yr10", ":cond_7\n    :goto_4"), ("h9k", ":cond_e")):
            (self.stage / f"smali_classes4/{name}.smali").write_text(
                f".method public h(J)V\n    {end}\n    return-void\n.end method\n"
                "    iget v1, v1, Ll070;->a:I\n"
                + ("uniform vec3 vColor[6]; vec4 blobColor; uv.y += vSceneOffsetY; "
                   "gl_FragColor = vec4(color, 1.0) * vAlpha;\n") * (2 if name == "yr10" else 1),
                encoding="utf-8")
        (self.stage / "smali_classes2").mkdir()
        (self.stage / "smali_classes2/d5a.smali").write_text(
            "    invoke-virtual {p1, p2, v6, v3}, Landroid/media/AudioTrack;->write(Ljava/nio/ByteBuffer;II)I\n"
            "    move-result p1\n    :goto_4\n    invoke-static {}, Landroid/os/SystemClock;->elapsedRealtime()J\n")
        for name, arg in (("j1n", "v0"), ("k1n", "p1")):
            (self.stage / f"smali_classes2/{name}.smali").write_text(
                f"    invoke-virtual {{p0, {arg}}}, Landroid/media/session/MediaSession;"
                "->setMetadata(Landroid/media/MediaMetadata;)V\n", encoding="utf-8")

    @patch("labkit.android_java.compile_views")
    def test_customizer_wraps_wave_and_observes_metadata_once(self, compile_views) -> None:
        self.target.write_text(self.fragment, encoding="utf-8")
        apply_mods(self.stage, [self.mod])
        self.assertFalse(self.target.exists())
        manifest = ElementTree.parse(self.stage / "AndroidManifest.xml")
        self.assertIsNone(manifest.find("permission"))
        self.assertIsNotNone(manifest.find("uses-permission"))
        android_ns = "{http://schemas.android.com/apk/res/android}"
        permissions = [item.get(android_ns + "name")
                       for item in manifest.findall("uses-permission")]
        self.assertIn("android.permission.INTERNET", permissions)
        self.assertIn("android.permission.REQUEST_INSTALL_PACKAGES", permissions)
        update_provider = next(
            item for item in manifest.findall(".//provider")
            if item.get(android_ns + "name") == "com.ymusic.lab.UpdateProvider")
        self.assertEqual(update_provider.get(android_ns + "authorities"),
                         "ru.yandex.music.ymc.update")
        self.assertEqual(update_provider.get(android_ns + "exported"), "false")
        self.assertEqual(update_provider.get(android_ns + "grantUriPermissions"), "true")
        menu = (self.stage / "smali_classes7/n730.smali").read_text()
        audio = (self.stage / "smali_classes7/d5a.smali").read_text()
        self.assertEqual(audio.count("SpectrumView;->audio"), 1)
        self.assertLess(audio.index("move-result p1"), audio.index("SpectrumView;->audio"))
        self.assertEqual(menu.count("SourceAction;->row"), 1)
        self.assertLess(menu.index("SourceAction;->row"), menu.index("Lafv;->i"))
        items = (self.stage / "smali_classes7/gdf.smali").read_text()
        self.assertLess(items.index("PlayerState;->controls("), items.index("List;->size()"))
        self.assertLess(items.index(":ymc_footer"), items.index("new-instance v1, Lp20;"))
        self.assertIn("PlayerState;->clean()", items)
        self.assertFalse((self.stage / "smali_classes4/gdf.smali").exists())
        layout = (self.stage / "smali_classes7/l40.smali").read_text()
        self.assertEqual(layout.count("Lyrics;->captions("), 1)
        self.assertEqual(layout.count("SmartTheme;->lyricsHeight(FFF)F"), 2)
        self.assertIn("0x3f7ae148", (self.stage / "smali_classes3/bg8.smali").read_text())
        self.assertIn("instance-of v9, v9, Luam;", items)
        self.assertIn("ymcWaveTitle", (self.stage / "smali_classes7/jva.smali").read_text())
        self.assertNotIn("Ljva;->h(", (self.stage / "smali_classes7/jva.smali").read_text())
        for name, count in (("s23",3),("ne3",1),("rk70",1),("pn20",1),("ckv",1),("gkv",1)):
            consumer = (self.stage / f"smali_classes7/{name}.smali").read_text()
            self.assertEqual(consumer.count("SmartTheme;->waveInk(J)J"), count)
            self.assertEqual(consumer.count("PaletteState;->observe()V"), count)
        for name in ("yr10", "h9k"):
            renderer = (self.stage / f"smali_classes7/{name}.smali").read_text()
            self.assertEqual(renderer.count("SmartTheme;->wave(I[F)V"), 1)
            variants = 2 if name == "yr10" else 1
            self.assertEqual(renderer.count("uniform vec3 vColor[10];"), variants)
            self.assertEqual(renderer.count("vSceneOffsetY + vColor[7].x"), variants)
            self.assertEqual(renderer.count("if (vColor[7].z > 0.0)"), 2*variants)
            self.assertEqual(renderer.count("dot(color, vec3(0.28, 0.48, 0.24))"), variants)
            self.assertEqual(renderer.count("vec2 px = floor(gl_FragCoord.xy)"), variants)
            self.assertEqual(renderer.count("float noise = (fine - 0.5) / 255.0;"), variants)
            self.assertEqual(renderer.count("color += vec3(noise * smoothstep"), variants)
            self.assertLess(renderer.index("color += vec3(noise"), renderer.index("gl_FragColor ="))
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
        owner = (self.stage / "smali/gu0.smali").read_text()
        self.assertEqual(owner.count("WaveUi;->update("), 1)
        self.assertEqual(owner.count("Lyrics;->touch("), 1)
        self.assertEqual(owner.count("Lyrics;->draw("), 1)
        self.assertLess(owner.index("Lnak;->j("), owner.index("Lyrics;->draw("))
        before, after = owner.split("WaveUi;->update(")
        self.assertIn("Lgu0;->v(Z)V", before)
        self.assertIn("Lgu0;->v(Z)V", after)
        self.assertEqual((self.stage / "smali/nak.smali").read_text().count("final ymcHide(Z)V"), 1)
        node = (self.stage / "smali/nak.smali").read_text()
        self.assertEqual(node.count("final ymcCompact(Z)V"), 1)
        self.assertIn("final ymcArt(I)V", node)
        self.assertIn("ymcSoloCover", (self.stage / "smali_classes4/ed70.smali").read_text())
        self.assertEqual(node.count("Lq85;->r()V"), 1)
        self.assertEqual(node.count("Lq85;->k()V"), 1)
        self.assertEqual(items.count("WaveUi;->lyricsMode(Z)V"), 1)
        self.assertEqual(node.count("final ymcLeft()I"), 1)
        self.assertEqual(node.count("final ymcMove(I)V"), 1)
        place = (self.stage / "smali/inm.smali").read_text()
        self.assertLess(place.index("->ymcNativeTop:I"), place.index("->ymcHidden:Z"))
        self.assertLess(place.index("->ymcNativeTop:I"), place.index("->ymcOffset:I"))
        top = node.split("final ymcTop()I")[1].split(".end method")[0]
        self.assertIn("->ymcNativeTop:I", top)
        self.assertNotIn("->ymcOffset:I", top)
        self.assertEqual(node.count("final ymcBlock()Ljava/lang/Object;"), 1)
        self.assertEqual((self.stage / "smali/inm.smali").read_text().count("->ymcDx:I"), 1)
        self.assertEqual((self.stage / "smali/inm.smali").read_text().count("->ymcHidden:Z"), 1)
        self.assertEqual((self.stage / "smali/inm.smali").read_text().count("->ymcCollapsed:Z"), 1)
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
            "com/ymusic/lab/Customizer.smali",
            "com/ymusic/lab/Updates.smali",
            "com/ymusic/lab/UpdateProvider.smali",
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
                                 "res/values/ymc_lyrics.xml", "res/values/ymc_update.xml",
                                 "smali_classes7/com/ymusic/lab/SourceAction.smali",
                                 "smali_classes7/com/ymusic/lab/PaletteState.smali",
                                 "smali_classes7/com/ymusic/lab/PlayerState.smali",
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
