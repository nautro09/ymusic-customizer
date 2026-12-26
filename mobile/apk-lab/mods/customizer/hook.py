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


def apply(stage, ctx) -> None:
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
    ))
    # classes3.dex already uses all 65,536 method references in build 24026621.
    ctx.write_bytes(DESTINATION, ctx.path(FRAGMENT).read_bytes())
    ctx.replace(DESTINATION, body, body.replace(SET_CONTENT, SET_CONTENT + WRAP), count=1)
    ctx.delete(FRAGMENT)
    ctx.log(f"moved wave-screen to {DESTINATION} and wrapped its ComposeView with ymc_customizer")

    activity = "smali/nps.smali"
    resume = "    invoke-super {p0}, Lr91;->onPostResume()V"
    ctx.replace(activity, resume, resume + "\n    invoke-static/range {p0 .. p0}, "
                "Lcom/ymusic/lab/SmartTheme;->attach(Landroid/app/Activity;)V", count=1)
    # classes2 is also full. Keep the metadata call and mirror its argument.
    for name, register in (("j1n", "v0"), ("k1n", "p1")):
        src = f"smali_classes2/{name}.smali"
        dst = f"smali_classes7/{name}.smali"
        call = (f"    invoke-virtual {{p0, {register}}}, Landroid/media/session/MediaSession;"
                "->setMetadata(Landroid/media/MediaMetadata;)V")
        if ctx.exists(dst) or ctx.read_text(src).count(call) != 1:
            raise ModError(f"{src}: expected a single media session update and free destination")
        ctx.write_bytes(dst, ctx.path(src).read_bytes())
        ctx.replace(dst, call, call + f"\n    invoke-static {{{register}}}, "
                    "Lcom/ymusic/lab/SmartTheme;->metadata(Landroid/media/MediaMetadata;)V", count=1)
        ctx.delete(src)

    # Observe the snapshot in both branches of the Compose theme provider.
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
