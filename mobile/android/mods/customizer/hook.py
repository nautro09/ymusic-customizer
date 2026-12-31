"""Wrap the My Vibe fragment's ComposeView in a frame with the native Customizer."""

from labkit.android_java import compile_views
from labkit.errors import ModError

FRAGMENT = "smali_classes3/s170.smali"
DESTINATION = "smali_classes7/s170.smali"
CREATE_VIEW = (
    ".method public final onCreateView(Landroid/view/LayoutInflater;"
    "Landroid/view/ViewGroup;Landroid/os/Bundle;)Landroid/view/View;"
)
SET_CONTENT = (
    "    invoke-virtual {v0, p0}, Landroidx/compose/ui/platform/ComposeView;"
    "->setContent(Lkotlin/jvm/functions/Function2;)V"
)
WRAP = """
    invoke-static {v0}, Lcom/ymusic/lab/Customizer;->wrap(Landroid/view/View;)Landroid/view/View;
    move-result-object v0"""
INTERNET = '    <uses-permission android:name="android.permission.INTERNET"/>'
INSTALL_PERMISSION = (
    '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES"/>'
)
SHARED_PROVIDER = """        <provider android:authorities="ru.yandex.music.musicfileprovider" android:exported="false" android:grantUriPermissions="true" android:name="com.yandex.music.shared.utils.file.SharedFileProvider">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/music_file_paths"/>
        </provider>"""
UPDATE_PROVIDER = (
    '        <provider android:authorities="ru.yandex.music.ymc.update" '
    'android:exported="false" android:grantUriPermissions="true" '
    'android:name="com.ymusic.lab.UpdateProvider"/>'
)


def apply(stage, ctx) -> None:
    # A separately signed app cannot own Maps' signature permission. Keep the
    # consumer declaration and leave enforcement to the original owner.
    ctx.replace("AndroidManifest.xml",
                '    <permission android:icon="@drawable/passport_icon_yandex_big" '
                'android:label="@string/passport_permission_read_credentials" '
                'android:name="com.yandex.permission.READ_CREDENTIALS" '
                'android:protectionLevel="signature"/>', "", count=1)
    # The in-app updater downloads a verified APK and hands it to the system
    # installer through a private read-only provider. No storage permission is used.
    manifest = ctx.read_text("AndroidManifest.xml")
    if "android:name=\"android.permission.REQUEST_INSTALL_PACKAGES\"" in manifest:
        raise ModError("AndroidManifest.xml: REQUEST_INSTALL_PACKAGES already present")
    if "ru.yandex.music.ymc.update" in manifest:
        raise ModError("AndroidManifest.xml: update provider already present")
    ctx.replace("AndroidManifest.xml", INTERNET,
                INTERNET + "\n" + INSTALL_PERMISSION, count=1)
    ctx.replace("AndroidManifest.xml", SHARED_PROVIDER,
                SHARED_PROVIDER + "\n" + UPDATE_PROVIDER, count=1)
    if ctx.exists(DESTINATION):
        raise ModError(f"{DESTINATION} already exists")
    source = ctx.read_text(FRAGMENT)
    if source.count(CREATE_VIEW) != 1 or '"wave-screen"' not in source:
        raise ModError(f"{FRAGMENT}: expected one wave-screen onCreateView method")
    body, end, _ = source.split(CREATE_VIEW, 1)[1].partition(".end method")
    if not end or body.count(SET_CONTENT) != 1 or "Lcom/ymusic/lab/" in body:
        raise ModError(f"{FRAGMENT}: expected one unmodified ComposeView.setContent call")
    tail = body.split(SET_CONTENT, 1)[1].splitlines()
    instructions = [s.strip() for s in tail if s.strip() and not s.strip().startswith(".line ")]
    if instructions != ["return-object v0"]:
        raise ModError(f"{FRAGMENT}: expected onCreateView to return the ComposeView in v0")
    compile_views(ctx, target="smali_classes7", required=(
        "com/ymusic/lab/Customizer.smali",
        "com/ymusic/lab/Updates.smali",
        "com/ymusic/lab/UpdateProvider.smali",
    ))
    # classes3.dex already uses all 65,536 method references in build 24026621.
    ctx.write_bytes(DESTINATION, ctx.path(FRAGMENT).read_bytes())
    ctx.replace(DESTINATION, body, body.replace(SET_CONTENT, SET_CONTENT + WRAP), count=1)
    ctx.delete(FRAGMENT)
    ctx.log(f"moved wave-screen to {DESTINATION} and wrapped its ComposeView with ymc_customizer")

    # Emit a sibling of the native track-info action inside its Compose column.
    src, dst = "smali_classes4/n730.smali", "smali_classes7/n730.smali"
    info = ("    invoke-static/range {v9 .. v16}, Lafv;->i(Lt87;Lkotlin/jvm/functions/Function0;"
            "Ls1o;Ljava/lang/String;Ljava/lang/String;Lio7;II)V")
    if ctx.exists(dst) or '"dialog_action_track_info"' not in ctx.read_text(src):
        raise ModError("Unexpected track info menu")
    ctx.write_bytes(dst, ctx.path(src).read_bytes())
    ctx.replace(dst, info, "    invoke-static {v14}, Lcom/ymusic/lab/SourceAction;->row(Lio7;)V\n" + info, count=1)
    ctx.delete(src)

    # Keep the transport before the optional LazyColumn items. Filter the UI
    # list before generating item keys, sizes and content, retaining the native
    # nested scroll connection for swipe-down dismissal. classes4.dex is full.
    src = "smali_classes4/gdf.smali"
    dst = "smali_classes7/gdf.smali"
    if ctx.exists(dst) or ctx.read_text(src).count("    move-object v8, v5") != 1:
        raise ModError("Unexpected expanded player item provider")
    ctx.write_bytes(dst, ctx.path(src).read_bytes())
    anchor = "    iget-object v5, p0, Lgdf;->a:Ljava/util/List;"
    ctx.replace(dst, anchor, anchor + """
    iget-object v9, p0, Lgdf;->b:Lp420;
    invoke-interface {v9}, Lp420;->getValue()Ljava/lang/Object;
    move-result-object v9
    instance-of v9, v9, Luam;
    invoke-static {v9}, Lcom/ymusic/lab/WaveUi;->lyricsMode(Z)V
    if-nez v9, :ymc_controls
    invoke-static {}, Lcom/ymusic/lab/PlayerState;->clean()Z
    move-result v1
    if-eqz v1, :ymc_items
    :ymc_controls
    invoke-static {v5, v9}, Lcom/ymusic/lab/PlayerState;->controls(Ljava/util/List;Z)Ljava/util/List;
    move-result-object v5
    :ymc_items""", count=1)
    anchor = "    iget-boolean v9, p0, Lgdf;->k:Z"
    ctx.replace(dst, anchor, anchor + """
    invoke-static {}, Lcom/ymusic/lab/PlayerState;->clean()Z
    move-result v8
    if-eqz v8, :ymc_more
    const/4 v9, 0x0
    :ymc_more""", count=1)
    anchor = "    new-instance v1, Lp20;"
    ctx.replace(dst, anchor, """
    invoke-static {}, Lcom/ymusic/lab/PlayerState;->clean()Z
    move-result v1
    if-eqz v1, :ymc_footer
    sget-object v1, Lkotlin/Unit;->a:Lkotlin/Unit;
    return-object v1
    :ymc_footer
""" + anchor, count=1)
    ctx.delete(src)

    activity = "smali/nps.smali"
    resume = "    invoke-super {p0}, Lr91;->onPostResume()V"
    ctx.replace(activity, resume, resume + "\n    invoke-static/range {p0 .. p0}, "
                "Lcom/ymusic/lab/SmartTheme;->attach(Landroid/app/Activity;)V", count=1)
    # Observe only the bytes successfully submitted to this player's output.
    # v4/v5 are scratch registers overwritten by elapsedRealtime immediately below.
    src, dst = "smali_classes2/d5a.smali", "smali_classes7/d5a.smali"
    written = "    :goto_4\n    invoke-static {}, Landroid/os/SystemClock;->elapsedRealtime()J"
    if ctx.exists(dst) or "Landroid/media/AudioTrack;->write(Ljava/nio/ByteBuffer;II)I" not in ctx.read_text(src):
        raise ModError("Unexpected player PCM output")
    ctx.write_bytes(dst, ctx.path(src).read_bytes())
    ctx.replace(dst, written, """    :goto_4
    if-lez p1, :ymc_written
    iget-object v4, p0, Ld5a;->v:Landroid/media/AudioTrack;
    iget-object v5, p0, Ld5a;->R:Ljava/nio/ByteBuffer;
    invoke-static {v4, v5, p1}, Lcom/ymusic/lab/SpectrumView;->audio(Landroid/media/AudioTrack;Ljava/nio/ByteBuffer;I)V
    :ymc_written
    invoke-static {}, Landroid/os/SystemClock;->elapsedRealtime()J""", count=1)
    ctx.delete(src)
    # classes2 is also full. Keep the metadata call and mirror its argument.
    for name, register in (("j1n", "v0"), ("k1n", "p1")):
        src = f"smali_classes2/{name}.smali"
        dst = f"smali_classes7/{name}.smali"
        call = (f"    invoke-virtual {{p0, {register}}}, Landroid/media/session/MediaSession;"
                "->setMetadata(Landroid/media/MediaMetadata;)V")
        if ctx.exists(dst) or ctx.read_text(src).count(call) != 1:
            raise ModError(f"{src}: expected a single media session update and free destination")
        ctx.write_bytes(dst, ctx.path(src).read_bytes())
        ctx.replace(dst, call, call + f"\n    invoke-static {{p0, {register}}}, Lcom/ymusic/lab/Lyrics;->session(Landroid/media/session/MediaSession;Landroid/media/MediaMetadata;)V" + f"\n    invoke-static {{{register}}}, "
                    "Lcom/ymusic/lab/SmartTheme;->metadata(Landroid/media/MediaMetadata;)V", count=1)
        ctx.delete(src)

    # WaveAnimatedColors and the two player seek thumbs bypass the palette.
    # Observe foreground reads without mutating cached animation objects.
    for dex, name, reads in (
        (4, "s23", ((0,"p0","c",1),(0,"p0","d",2))),
        (4, "ne3", ((0,"p0","e",1),)),
        (3, "rk70", ((10,"p1","d",1),)),
        (3, "pn20", ((7,"v4","d",1),)),
        (3, "ckv", ((0,None,None,1),)),
        (3, "gkv", ((7,None,None,1),)),
    ):
        src = f"smali_classes{dex}/{name}.smali"
        dst = f"smali_classes7/{name}.smali"
        if ctx.exists(dst):
            raise ModError(f"Duplicate wave color consumer {name}")
        ctx.write_bytes(dst, ctx.path(src).read_bytes())
        for reg, owner, field, count in reads:
            read = (f"    iget-wide v{reg}, {owner}, Lhq60;->{field}:J" if owner
                    else f"    sget-wide v{reg}, Lsv6;->f:J")
            ctx.replace(dst, read, read +
                "\n    invoke-static {}, Lcom/ymusic/lab/PaletteState;->observe()V"
                f"\n    invoke-static {{v{reg}, v{reg+1}}}, Lcom/ymusic/lab/SmartTheme;->waveInk(J)J"
                f"\n    move-result-wide v{reg}", count=count)
        ctx.delete(src)

    # Give synchronized lyrics the full height above the playback controls.
    # Keep the native track row, seek bar, transport and lyrics toggle together.
    for name in ("l40", "jva"):
        src = f"smali_classes4/{name}.smali"
        dst = f"smali_classes7/{name}.smali"
        if ctx.exists(dst):
            raise ModError(f"Duplicate player layout {name}")
        ctx.write_bytes(dst, ctx.path(src).read_bytes())
        ctx.delete(src)
    cover = "smali_classes7/l40.smali"
    native = "    check-cast v14, Luam;"
    ctx.replace(cover, native, native + "\n    invoke-static {v14}, Lcom/ymusic/lab/Lyrics;->captions(Ljava/lang/Object;)V", count=1)
    size = "    invoke-static {v3, v11}, Lsiv;->A(FF)Lzz20;"
    ctx.replace(cover, size, """    instance-of v2, v1, Lvcf;
    if-eqz v2, :ymc_text_size
    invoke-interface {v1}, Lxcf;->d()F
    move-result v11
    invoke-static {v10}, Lzcf;->b(Lycf;)F
    move-result v2
    invoke-static {v3, v11, v2}, Lcom/ymusic/lab/SmartTheme;->lyricsHeight(FFF)F
    move-result v11
    :ymc_text_size
""" + size, count=1)
    height = "    invoke-static {v2, v3}, Ll310;->n(Ls1o;F)Ls1o;"
    ctx.replace(cover, height, """    invoke-static {v2, v3}, Ll310;->s(Ls1o;F)Ls1o;
    move-result-object v2
    instance-of v6, v1, Lvcf;
    if-eqz v6, :ymc_text_height
    invoke-interface {v1}, Lxcf;->d()F
    move-result v11
    invoke-static {v10}, Lzcf;->b(Lycf;)F
    move-result v6
    invoke-static {v3, v11, v6}, Lcom/ymusic/lab/SmartTheme;->lyricsHeight(FFF)F
    move-result v3
    :ymc_text_height
    invoke-static {v2, v3}, Ll310;->f(Ls1o;F)Ls1o;""", count=1)
    # Preserve the native spring but keep the paused artwork close to full size.
    ctx.replace("smali_classes3/bg8.smali",
                "    const v9, 0x3f63d70a    # 0.89f",
                "    const v9, 0x3f7ae148    # 0.98f", count=1)
    # Drop the paused-cover scale and card fill only in the lyrics branch.
    scale = "    invoke-static {v2, v4}, Lg09;->d0(Ls1o;Lkotlin/jvm/functions/Function1;)Ls1o;"
    result = "    move-result-object v1"
    source = ctx.read_text(cover)
    if source.count(scale) != 1:
        raise ModError("Unexpected lyrics scale modifier")
    gap, found, _ = source.split(scale, 1)[1].partition(result)
    if not found or any(line.strip() and not line.strip().startswith(".line ")
                        for line in gap.splitlines()):
        raise ModError("Unexpected lyrics scale result")
    ctx.replace(cover, scale + gap + result, "    move-object v1, v2", count=1)
    ctx.replace(cover, "    iget-wide v2, v2, Lj91;->c:J", "    const-wide/16 v2, 0x0", count=1)
    lyrics = "smali_classes7/jva.smali"
    call = "    invoke-static {v0, v9, v2, v6, v1}, Ljva;->h(Ls1o;ZLtdm;Lio7;I)V"
    ctx.replace(lyrics, call, "", count=1)
    # Give the wave title its own layout id, preserving the text and typography.
    title_call = "    invoke-static/range {v0 .. v8}, Lew90;->k(Ljava/lang/String;Lnu30;Ljava/util/Map;Ls1o;IILio7;II)V"
    ctx.replace(lyrics, title_call, """
    const/16 v8, 0x30
    sget-object v3, Lp1o;->a:Lp1o;
    const-string v4, "ymcWaveTitle"
    invoke-static {v3, v4}, Ljp4;->v(Ls1o;Ljava/lang/Object;)Ls1o;
    move-result-object v3
    const/4 v4, 0x0
""" + title_call, count=1)
    provider = "smali/a0w.smali"
    for field in ("r", "s"):
        read = f"    sget-object v0, Lg09;->{field}:Ln91;"
        ctx.replace(provider, read,
                    "    invoke-static {}, Lcom/ymusic/lab/PaletteState;->observe()V\n" + read,
                    count=1)
    # Both the Music and Material palettes use this Compose resource resolver.
    resolver = "smali/fhg.smali"
    method = ".method public static final j(ILio7;)J"
    source = ctx.read_text(resolver)
    if source.count(method) != 1:
        raise ModError("Missing or ambiguous Compose color resolver")
    body = source.split(method, 1)[1].split(".end method", 1)[0]
    lookup = "    invoke-virtual {p1, p0, v0}, Landroid/content/res/Resources;->getColor(ILandroid/content/res/Resources$Theme;)I"
    result = "    move-result-wide p0"
    if any(body.count(token) != 1 for token in (".locals 2", lookup, result, "return-wide p0")):
        raise ModError("Unexpected Compose color lookup")
    patched = body.replace(lookup, "    move v1, p0\n" + lookup)
    patched = patched.replace(result, result +
        "\n    invoke-static {v1, p0, p1}, Lcom/ymusic/lab/SmartTheme;->resolve(IJ)J\n" + result)
    ctx.replace(resolver, method + body, method + patched, count=1)

    # Keep the existing app preference. Only change the fallback for new installs.
    for file, args, register in (("il00", "p1, v4, v0", "v0"), ("ue90", "v5, v7, v1", "v1")):
        read = (f"    invoke-interface {{{args}}}, Landroid/content/SharedPreferences;"
                "->getString(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;")
        ctx.replace(f"smali/{file}.smali", read,
                    f'    const-string {register}, "SYSTEM_DEFAULT"\n' + read, count=1)
    state = "    iput-object p1, p0, Lil00;->c:Lu420;"
    ctx.replace("smali/il00.smali", state, state + """
    new-instance v0, Lcom/ymusic/lab/ModeSwitch;
    invoke-direct {v0, p1}, Lcom/ymusic/lab/ModeSwitch;-><init>(Lu420;)V
    sput-object v0, Lcom/ymusic/lab/SmartTheme;->modeSwitch:Ljava/util/function/Consumer;""", count=1)

    # Solid Compose rectangles include both Modifier.background and the
    # custom-drawn collection bar. Leave image and brush drawing untouched.
    rectangle = ".method public final M0(JJJFLavd;Lmy6;I)V\n    .locals 12"
    ctx.replace("smali/s85.smali", rectangle, rectangle + """
    move-wide/from16 v0, p1
    move-wide/from16 v2, p5
    invoke-static {v0, v1, v2, v3}, Lcom/ymusic/lab/SmartTheme;->surface(JJ)J
    move-result-wide p1
""", count=1)

    # Both GL renderers keep the six original RGB triples in their own array.
    # Submit the active palette after the stock animation updates the frame.
    for name, end, inputs in (
        ("yr10", "    :cond_7\n    :goto_4\n    return-void", """
    iget v1, p0, Lyr10;->G:I
    iget-object v0, p0, Lyr10;->t:[F"""),
        ("h9k", "    :cond_e\n    return-void", """
    iget-object v1, p0, Lh9k;->g:Ljava/lang/Object;
    check-cast v1, Lg9k;
    if-eqz v1, :ymc_done
    iget v1, v1, Lg9k;->k:I
    iget-object v0, p0, Lh9k;->e:Ljava/lang/Object;
    check-cast v0, [F"""),
    ):
        src = f"smali_classes4/{name}.smali"
        dst = f"smali_classes7/{name}.smali"
        source = ctx.read_text(src)
        if ctx.exists(dst) or source.count(" h(J)V") != 1:
            raise ModError(f"Unexpected wave renderer {src}")
        body = source.split(" h(J)V", 1)[1].split(".end method", 1)[0]
        if body.count(end) != 1 or "Ll070;->a:I" not in source:
            raise ModError(f"Missing wave frame or color data in {src}")
        frame = end.removesuffix("    return-void") + inputs + """
    invoke-static {v1, v0}, Lcom/ymusic/lab/SmartTheme;->wave(I[F)V
    :ymc_done
    return-void"""
        ctx.write_bytes(dst, ctx.path(src).read_bytes())
        ctx.replace(dst, body, body.replace(end, frame), count=1)
        # Both Spark variants and the legacy renderer mix the blobs over "color".
        variants = 2 if name == "yr10" else 1
        ctx.replace(dst, "uniform vec3 vColor[6];", "uniform vec3 vColor[10];", count=variants)
        ctx.replace(dst, "uv.y += vSceneOffsetY;", "uv.y += vSceneOffsetY + vColor[7].x;", count=variants)
        # Isolate procedural highlights from the stock colored volume gradient.
        # The mask cutoff stays positive even when visibility is set to zero.
        ctx.replace(dst, "vec4 blobColor;", "if (vColor[7].z > 0.0) color = vec3(0.0); vec4 blobColor;",
                    count=variants)
        # Desktop paintCustomWave uses the native animation as a luminance mask.
        output = "gl_FragColor = vec4(color, 1.0) * vAlpha;"
        # One screen-locked threshold per pixel, shared by RGB. Keep the
        # perturbation within half an 8-bit step to avoid visible grain.
        dither = ("vec2 px = floor(gl_FragCoord.xy); "
                  "float fine = fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715)))); "
                  "float noise = (fine - 0.5) / 255.0; "
                  "color += vec3(noise * smoothstep(0.0, 0.02, max(color.r, max(color.g, color.b)))); ")
        tint = ("if (vColor[7].z > 0.0) { "
                "vec2 screen = gl_FragCoord.xy / vScreenSize.xy; "
                "vec3 base = mix(vColor[6], vColor[8], (screen.x + 1.0 - screen.y) * 0.5); "
                "float mask = clamp((dot(color, vec3(0.28, 0.48, 0.24)) - vColor[7].z) * 2.72, 0.0, 1.0); "
                "color = mix(base, vColor[9], mask * vColor[7].y); " + dither + "} ")
        ctx.replace(dst, output, tint + output, count=variants)
        ctx.delete(src)

    # Identify the Compose root under player_container during solid fill drawing.
    draw = ".method public final dispatchDraw(Landroid/graphics/Canvas;)V"
    owner = "smali/gu0.smali"
    source = ctx.read_text(owner)
    if source.count(draw) != 1:
        raise ModError("Missing Compose owner draw")
    body = source.split(draw, 1)[1].split(".end method", 1)[0]
    if body.count(".locals 6") != 1 or body.count("    return-void") != 1:
        raise ModError("Unexpected Compose owner draw")
    call = "Lcom/ymusic/lab/SmartTheme;->drawing(Landroid/view/View;)V"
    changed = body.replace(".locals 6", ".locals 6\n    invoke-static {p0}, " + call)
    changed = changed.replace("    return-void", "    const/4 v0, 0x0\n    invoke-static {v0}, " + call + "\n    return-void")

    # Compose creates lazy player items inside measureAndLayout. Inspect the
    # resulting tree before drawing, then flush any pending placement changes.
    # v(Z) returns immediately when there is no pending layout work.
    layout = "    invoke-virtual {p0, v0}, Lgu0;->v(Z)V"
    if changed.count(layout) != 1:
        raise ModError("Unexpected Compose dispatchDraw layout pass")
    ready = changed.replace(layout, layout + """
    invoke-virtual {p0}, Lgu0;->getRoot()Lnak;
    move-result-object v1
    invoke-static {p0, v1}, Lcom/ymusic/lab/WaveUi;->update(Landroid/view/View;Lcom/ymusic/lab/WaveUi$Node;)V
    invoke-virtual {p0, v0}, Lgu0;->v(Z)V""")
    root_draw = "    invoke-virtual {v3, v1, v4}, Lnak;->j(Lq85;Ldqh;)V"
    if ready.count(root_draw) != 1:
        raise ModError("Unexpected Compose root draw")
    ready = ready.replace(root_draw, root_draw + "\n    invoke-static {p0, p1}, Lcom/ymusic/lab/Lyrics;->draw(Landroid/view/View;Landroid/graphics/Canvas;)V")
    ctx.replace(owner, draw + body, draw + ready, count=1)
    touch = ".method public final dispatchTouchEvent(Landroid/view/MotionEvent;)Z\n    .locals 10"
    ctx.replace(owner, touch, touch + """
    invoke-static {p0, p1}, Lcom/ymusic/lab/Lyrics;->touch(Landroid/view/View;Landroid/view/MotionEvent;)Z
    move-result v0
    if-eqz v0, :ymc_native_event
    return v0
    :ymc_native_event""", count=1)

    # Tag the native foreground cover only for JustTitle. The pause/play
    # replacement occupies the same square but is a separate composable.
    cover = "    invoke-static/range {v7 .. v17}, Lye3;->f(Ld49;"
    ctx.replace("smali_classes4/ed70.smali", cover, """
    iget-object v10, v1, Ldf70;->a:Llg70;
    instance-of v10, v10, Lkg70;
    if-eqz v10, :ymc_with_photo
    const-string v10, "ymcSoloCover"
    invoke-static {v9, v10}, Ljp4;->v(Ls1o;Ljava/lang/Object;)Ls1o;
    move-result-object v9
    :ymc_with_photo
    const/4 v10, 0x0
""" + cover, count=1)

    # LayoutNode and MeasurePassDelegate in 24026621. Leave measurements
    # intact, skip placement so hidden controls cannot intercept touches.
    node = "smali/nak.smali"
    marker = ".implements Ltn7;"
    ctx.replace(node, marker, marker + """
.implements Lcom/ymusic/lab/WaveUi$Node;

.field public ymcOffset:I
.field public ymcNativeTop:I
.field public ymcDx:I
.field public ymcSmall:Z
.field public ymcArtScale:I
.field private ymcStarValue:I
.field public ymcFadeAmount:I
.field public ymcCollapsed:Z
.field public ymcHidden:Z""", count=1)
    methods = """
.method public final ymcSlot()Ljava/lang/Object;
    .locals 1
    iget-object v0, p0, Lnak;->H:Lrak;
    iget-object v0, v0, Lrak;->p:Linm;
    invoke-static {v0}, Ljp4;->t(Lfnm;)Ljava/lang/Object;
    move-result-object v0
    return-object v0
.end method

.method public final ymcHeight()I
    .locals 2
    iget-object v0, p0, Lnak;->H:Lrak;
    iget-object v0, v0, Lrak;->p:Linm;
    iget-wide v0, v0, Larr;->c:J
    long-to-int v0, v0
    return v0
.end method

.method public final ymcWidth()I
    .locals 1
    iget-object v0, p0, Lnak;->H:Lrak;
    iget-object v0, v0, Lrak;->p:Linm;
    iget v0, v0, Larr;->a:I
    return v0
.end method

.method public final ymcTextLayout()Landroid/text/Layout;
    .locals 2
    invoke-virtual {p0}, Lnak;->x()Lbnz;
    move-result-object v0
    if-eqz v0, :empty
    invoke-static {v0}, Logv;->L(Lbnz;)Lgt30;
    move-result-object v0
    if-eqz v0, :empty
    iget-object v0, v0, Lgt30;->b:Ll5o;
    iget-object v0, v0, Ll5o;->h:Ljava/util/ArrayList;
    invoke-virtual {v0}, Ljava/util/ArrayList;->isEmpty()Z
    move-result v1
    if-nez v1, :empty
    const/4 v1, 0x0
    invoke-virtual {v0, v1}, Ljava/util/ArrayList;->get(I)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Ltuq;
    iget-object v0, v0, Ltuq;->a:Lwx0;
    iget-object v0, v0, Lwx0;->d:Let30;
    iget-object v0, v0, Let30;->f:Landroid/text/Layout;
    return-object v0
    :empty
    const/4 v0, 0x0
    return-object v0
.end method

.method public final ymcLabel(Z)Ljava/lang/Object;
    .locals 2
    invoke-virtual {p0}, Lnak;->x()Lbnz;
    move-result-object v0
    if-eqz v0, :done
    iget-object v0, v0, Lbnz;->a:Lygo;
    sget-object v1, Lonz;->a:Lrnz;
    if-eqz p1, :lookup
    sget-object v1, Lonz;->B:Lrnz;
    :lookup
    invoke-virtual {v0, v1}, Lygo;->g(Ljava/lang/Object;)Ljava/lang/Object;
    move-result-object v0
    :done
    return-object v0
.end method

.method public final ymcDisabled()Z
    .locals 2
    invoke-virtual {p0}, Lnak;->x()Lbnz;
    move-result-object v0
    if-eqz v0, :enabled
    iget-object v0, v0, Lbnz;->a:Lygo;
    sget-object v1, Lonz;->i:Lrnz;
    invoke-virtual {v0, v1}, Lygo;->g(Ljava/lang/Object;)Ljava/lang/Object;
    move-result-object v0
    if-eqz v0, :enabled
    const/4 v0, 0x1
    return v0
    :enabled
    const/4 v0, 0x0
    return v0
.end method

.method public final ymcCollapse(Z)V
    .locals 2
    iget-boolean v0, p0, Lnak;->ymcCollapsed:Z
    if-eq v0, p1, :done
    iput-boolean p1, p0, Lnak;->ymcCollapsed:Z
    iget-object v0, p0, Lnak;->H:Lrak;
    iget-object v0, v0, Lrak;->p:Linm;
    invoke-virtual {v0}, Larr;->T()V
    if-eqz p1, :restore
    const/4 v1, 0x0
    iput v1, v0, Larr;->b:I
    :restore
    invoke-virtual {p0, p1}, Lnak;->ymcHide(Z)V
    :done
    return-void
.end method

.method public final ymcBlock()Ljava/lang/Object;
    .locals 2
    iget-object v0, p0, Lnak;->L:Ls1o;
    :outer
    instance-of v1, v0, Lt27;
    if-eqz v1, :tag
    check-cast v0, Lt27;
    iget-object v0, v0, Lt27;->a:Ls1o;
    goto :outer
    :tag
    instance-of v1, v0, Lwk30;
    if-eqz v1, :absent
    check-cast v0, Lwk30;
    iget-object v0, v0, Lwk30;->a:Ljava/util/Map;
    const-string v1, "player_block_type"
    invoke-interface {v0, v1}, Ljava/util/Map;->get(Ljava/lang/Object;)Ljava/lang/Object;
    move-result-object v0
    return-object v0
    :absent
    const/4 v0, 0x0
    return-object v0
.end method

.method public final ymcLeft()I
    .locals 3
    iget-object v0, p0, Lnak;->H:Lrak;
    iget-object v0, v0, Lrak;->p:Linm;
    iget-wide v0, v0, Linm;->n:J
    const/16 v2, 0x20
    shr-long/2addr v0, v2
    long-to-int v0, v0
    iget v1, p0, Lnak;->ymcDx:I
    sub-int/2addr v0, v1
    return v0
.end method

.method public final ymcFade(I)V
    .locals 1
    iget v0, p0, Lnak;->ymcFadeAmount:I
    if-eq v0, p1, :done
    iput p1, p0, Lnak;->ymcFadeAmount:I
    invoke-virtual {p0}, Lnak;->v()Lnak;
    move-result-object v0
    if-eqz v0, :done
    invoke-virtual {v0}, Lnak;->C()V
    :done
    return-void
.end method

.method public final ymcArt(I)V
    .locals 1
    iget v0, p0, Lnak;->ymcArtScale:I
    if-eq v0, p1, :done
    iput p1, p0, Lnak;->ymcArtScale:I
    invoke-virtual {p0}, Lnak;->v()Lnak;
    move-result-object v0
    if-eqz v0, :done
    invoke-virtual {v0}, Lnak;->C()V
    :done
    return-void
.end method

.method public final ymcStar(I)V
    .locals 1
    iget v0, p0, Lnak;->ymcStarValue:I
    if-eq v0, p1, :done
    iput p1, p0, Lnak;->ymcStarValue:I
    invoke-virtual {p0}, Lnak;->v()Lnak;
    move-result-object v0
    if-eqz v0, :done
    invoke-virtual {v0}, Lnak;->C()V
    :done
    return-void
.end method

.method public final ymcCompact(Z)V
    .locals 0
    iput-boolean p1, p0, Lnak;->ymcSmall:Z
    return-void
.end method

.method public final ymcMove(I)V
    .locals 1
    iget v0, p0, Lnak;->ymcDx:I
    if-eq v0, p1, :done
    iput p1, p0, Lnak;->ymcDx:I
    invoke-direct {p0}, Lnak;->ymcLayout()V
    :done
    return-void
.end method

# Compose layer translations are not reflected in the layout bounds during
# sheet motion. Map the origin through the current layers, bypassing cached rects.
.method public final ymcRootY()F
    .locals 5
    iget-object v0, p0, Lnak;->G:Ls63;
    iget-object v0, v0, Ls63;->e:Ljava/lang/Object;
    check-cast v0, Lofp;
    const-wide/16 v1, 0x0
    :ancestor
    if-eqz v0, :mapped
    iget-object v3, v0, Lofp;->L:Lgmq;
    if-eqz v3, :position
    const/4 v4, 0x0
    invoke-interface {v3, v1, v2, v4}, Lgmq;->d(JZ)J
    move-result-wide v1
    :position
    iget-wide v3, v0, Lofp;->z:J
    invoke-static {v1, v2, v3, v4}, Lur8;->J(JJ)J
    move-result-wide v1
    iget-object v0, v0, Lofp;->q:Lofp;
    goto :ancestor
    :mapped
    long-to-int v0, v1
    invoke-static {v0}, Ljava/lang/Float;->intBitsToFloat(I)F
    move-result v0
    return v0
.end method

.method public final ymcTop()I
    .locals 1
    iget v0, p0, Lnak;->ymcNativeTop:I
    return v0
.end method

.method public final ymcShift(I)V
    .locals 1
    iget v0, p0, Lnak;->ymcOffset:I
    if-eq v0, p1, :done
    iput p1, p0, Lnak;->ymcOffset:I
    invoke-direct {p0}, Lnak;->ymcLayout()V
    :done
    return-void
.end method

.method public final ymcHide(Z)V
    .locals 2
    iget-boolean v0, p0, Lnak;->ymcHidden:Z
    if-eq v0, p1, :done
    iput-boolean p1, p0, Lnak;->ymcHidden:Z
    invoke-direct {p0}, Lnak;->ymcLayout()V
    :done
    return-void
.end method

.method private ymcLayout()V
    .locals 2
    invoke-virtual {p0}, Lnak;->v()Lnak;
    move-result-object p0
    if-eqz p0, :done
    const/4 v0, 0x1
    const/4 v1, 0x6
    invoke-static {p0, v0, v1}, Lnak;->X(Lnak;ZI)V
    :done
    return-void
.end method
"""
    ctx.write_bytes(node, (ctx.read_text(node) + methods).encode())
    # Scale the active glyph and border around their centre, without shrinking touch bounds.
    draw = "    invoke-virtual {v0, p1, p2}, Lofp;->a1(Lq85;Ldqh;)V"
    head = ".method public final j(Lq85;Ldqh;)V\n    .locals 1"
    ctx.replace(node, head, head[:-1]+"5", count=1)
    ctx.replace(node, draw, """
    iget-boolean v1, p0, Lnak;->ymcHidden:Z
    if-nez v1, :ymc_drawn
    iget v2, p0, Lnak;->ymcFadeAmount:I
    const/16 v3, 0xff
    if-eq v2, v3, :ymc_drawn
    iget-boolean v1, p0, Lnak;->ymcSmall:Z
    if-eqz v1, :ymc_render
    invoke-interface {p1}, Lq85;->r()V
    invoke-virtual {p0}, Lnak;->ymcWidth()I
    move-result v2
    invoke-virtual {p0}, Lnak;->ymcHeight()I
    move-result v3
    invoke-virtual {p0}, Lnak;->ymcLeft()I
    move-result v4
    add-int/2addr v2, v4
    add-int/2addr v2, v4
    iget v4, p0, Lnak;->ymcDx:I
    add-int/2addr v2, v4
    add-int/2addr v2, v4
    int-to-float v2, v2
    int-to-float v3, v3
    const/high16 v4, 0x3e000000
    mul-float/2addr v2, v4
    mul-float/2addr v3, v4
    invoke-interface {p1, v2, v3}, Lq85;->i(FF)V
    const/high16 v4, 0x3f400000
    invoke-interface {p1, v4, v4}, Lq85;->a(FF)V
    :ymc_render
    const/4 v3, 0x0
    iget v2, p0, Lnak;->ymcArtScale:I
    if-eqz v2, :ymc_fade
    instance-of v4, p1, Let0;
    if-eqz v4, :ymc_content
    move-object v3, p1
    check-cast v3, Let0;
    iget-object v3, v3, Let0;->a:Landroid/graphics/Canvas;
    iget v4, p0, Lnak;->ymcOffset:I
    invoke-static {v3, p0, v2, v4}, Lcom/ymusic/lab/WaveUi;->scaleCover(Landroid/graphics/Canvas;Lcom/ymusic/lab/WaveUi$Node;II)V
    goto :ymc_content
    :ymc_fade
    iget v2, p0, Lnak;->ymcFadeAmount:I
    if-eqz v2, :ymc_content
    instance-of v4, p1, Let0;
    if-eqz v4, :ymc_content
    move-object v3, p1
    check-cast v3, Let0;
    iget-object v3, v3, Let0;->a:Landroid/graphics/Canvas;
    const/4 v4, 0x0
    rsub-int v2, v2, 0xff
    invoke-virtual {v3, v4, v2}, Landroid/graphics/Canvas;->saveLayerAlpha(Landroid/graphics/RectF;I)I
    :ymc_content
""" + draw + """
    iget v2, p0, Lnak;->ymcStarValue:I
    if-eqz v2, :ymc_no_star
    instance-of v4, p1, Let0;
    if-eqz v4, :ymc_no_star
    move-object v4, p1
    check-cast v4, Let0;
    iget-object v4, v4, Let0;->a:Landroid/graphics/Canvas;
    invoke-static {v4, p0, v2}, Lcom/ymusic/lab/WaveUi;->drawStar(Landroid/graphics/Canvas;Lcom/ymusic/lab/WaveUi$Node;I)V
    :ymc_no_star
    if-eqz v3, :ymc_content_done
    invoke-virtual {v3}, Landroid/graphics/Canvas;->restore()V
    :ymc_content_done
    if-eqz v1, :ymc_drawn
    invoke-interface {p1}, Lq85;->k()V
    :ymc_drawn""", count=1)
    place = ".method public final p0(JFLkotlin/jvm/functions/Function1;Ldqh;)V\n    .locals 8"
    ctx.replace("smali/inm.smali", place, place + """
    iget-object v0, p0, Linm;->f:Lrak;
    iget-object v0, v0, Lrak;->a:Lnak;
    # Keep the unmodified parent placement, even for a hidden row. The
    # requested animation offset may be a frame ahead of the placed offset.
    long-to-int v1, p1
    iput v1, v0, Lnak;->ymcNativeTop:I
    iget-boolean v1, v0, Lnak;->ymcHidden:Z
    if-eqz v1, :ymc_place
    return-void
    :ymc_place
    iget v1, v0, Lnak;->ymcDx:I
    if-eqz v1, :ymc_vertical
    int-to-long v1, v1
    const/16 v3, 0x20
    shl-long/2addr v1, v3
    add-long/2addr p1, v1
    :ymc_vertical
    iget v0, v0, Lnak;->ymcOffset:I
    if-eqz v0, :ymc_original
    long-to-int v1, p1
    add-int/2addr v1, v0
    const/16 v2, 0x20
    ushr-long/2addr p1, v2
    shl-long/2addr p1, v2
    int-to-long v0, v1
    shl-long/2addr v0, v2
    ushr-long/2addr v0, v2
    or-long/2addr p1, v0
    :ymc_original""", count=1)
    # A promo row contributes no height to the lazy list. Keep the measured
    # size (arr.c) available for restoring it and for subsequent classification.
    measure = ".method public final F(J)Larr;"
    delegate = "smali/inm.smali"
    body = ctx.read_text(delegate).split(measure, 1)[-1].split(".end method", 1)[0]
    if body.count("    return-object p0") != 2 or ".locals 5" not in body:
        raise ModError("Unexpected Compose measure pass")
    collapse = """    iget-object v0, p0, Linm;->f:Lrak;
    iget-object v0, v0, Lrak;->a:Lnak;
    iget-boolean v0, v0, Lnak;->ymcCollapsed:Z
    if-eqz v0, :ymc_measured
    const/4 v0, 0x0
    iput v0, p0, Larr;->b:I
    :ymc_measured
    return-object p0"""
    head, _, tail = body.rpartition("    return-object p0")
    ctx.replace(delegate, measure + body, measure + head + collapse + tail, count=1)
