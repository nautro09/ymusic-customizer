"""Uncensored stream substitution backed by the v2 catalog."""
from labkit.android_java import compile_views
from labkit.errors import ModError


def apply(stage, ctx):
    compile_views(ctx, target="smali_classes7", required=("com/ymusic/lab/FckCensor.smali",))
    # Remember only catalogue metadata. No changes to the DTO or its return value.
    dto = "com/yandex/music/shared/dto/track/TrackDto"
    head = ".method public final D()Ljava/lang/String;\n    .locals 0"
    ctx.replace("smali/" + dto + ".smali", head, head[:-1] + """4
    iget-object v0, p0, Lcom/yandex/music/shared/dto/track/TrackDto;->a:Ljava/lang/String;
    iget-object v1, p0, Lcom/yandex/music/shared/dto/track/TrackDto;->c:Ljava/lang/String;
    iget-object v2, p0, Lcom/yandex/music/shared/dto/track/TrackDto;->n:Ljava/util/List;
    if-eqz v2, :fc_title
    invoke-interface {v2}, Ljava/util/List;->isEmpty()Z
    move-result v3
    if-nez v3, :fc_title
    const/4 v3, 0x0
    invoke-interface {v2, v3}, Ljava/util/List;->get(I)Ljava/lang/Object;
    move-result-object v2
    instance-of v3, v2, Ldt1;
    if-eqz v3, :fc_title
    check-cast v2, Ldt1;
    invoke-virtual {v2}, Ldt1;->n()Ljava/lang/String;
    move-result-object v2
    iget-object v3, p0, Lcom/yandex/music/shared/dto/track/TrackDto;->j:Ljava/lang/String;
    invoke-static {v0, v1, v2, v3}, Lcom/ymusic/lab/FckCensor;->remember(Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)V
    :fc_title""")
    # Restored queues construct domain tracks without deserializing a TrackDto.
    end = "    iput-object p1, p0, Lru/yandex/music/data/audio/Track;->D0:Ld230;"
    ctx.replace("smali/ru/yandex/music/data/audio/Track.smali", end, end + """
    iget-object v0, p0, Lru/yandex/music/data/audio/Track;->a:Ljava/lang/String;
    iget-object v1, p0, Lru/yandex/music/data/audio/Track;->c:Ljava/lang/String;
    iget-object v2, p0, Lru/yandex/music/data/audio/Track;->f:Ljava/util/List;
    if-eqz v2, :fc_done
    invoke-interface {v2}, Ljava/util/List;->isEmpty()Z
    move-result v3
    if-nez v3, :fc_done
    const/4 v3, 0x0
    invoke-interface {v2, v3}, Ljava/util/List;->get(I)Ljava/lang/Object;
    move-result-object v2
    instance-of v3, v2, Lru/yandex/music/data/audio/BaseArtist;
    if-eqz v3, :fc_done
    check-cast v2, Lru/yandex/music/data/audio/BaseArtist;
    iget-object v2, v2, Lru/yandex/music/data/audio/BaseArtist;->b:Ljava/lang/String;
    const/4 v3, 0x0
    invoke-static {v0, v1, v2, v3}, Lcom/ymusic/lab/FckCensor;->remember(Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)V
    :fc_done""")
    resume = "    invoke-super {p0}, Lr91;->onPostResume()V"
    ctx.replace("smali/nps.smali", resume, resume + """
    invoke-static/range {p0 .. p0}, Lcom/ymusic/lab/FckCensor;->attach(Landroid/app/Activity;)V""")

    # A queue entry may be prepared ahead of time. Only observe its ID.
    src, dst = "smali_classes4/su10.smali", "smali_classes7/su10.smali"
    if ctx.exists(dst):
        raise ModError("Duplicate media source coroutine")
    ctx.write_text(dst, ctx.read_text(src))
    ctx.delete(src)
    block = "    :cond_d\n    iget-object v4, v0, Lgh40;->d:Ltq3;"
    ctx.replace(dst, block, """    :cond_d
    iget-object v4, v0, Lgh40;->a:Lek40;
    iget-object v4, v4, Lek40;->a:Ljava/lang/String;
    invoke-static {v4}, Lcom/ymusic/lab/FckCensor;->prepared(Ljava/lang/String;)V
    iget-object v4, v0, Lgh40;->d:Ltq3;""")
    for name, register in (("j1n", "v0"), ("k1n", "p1")):
        dst = f"smali_classes7/{name}.smali"
        if not ctx.exists(dst):
            src = f"smali_classes2/{name}.smali"
            ctx.write_bytes(dst, ctx.path(src).read_bytes())
            ctx.delete(src)
        call = (f"    invoke-virtual {{p0, {register}}}, Landroid/media/session/MediaSession;"
                "->setMetadata(Landroid/media/MediaMetadata;)V")
        ctx.replace(dst, call, call + f"\n    invoke-static {{{register}}}, "
                    "Lcom/ymusic/lab/FckCensor;->metadata(Landroid/media/MediaMetadata;)V")
    action = "smali_classes7/com/ymusic/lab/SourceAction.smali"
    if ctx.exists(action):
        # Insert ordinary search DTOs before Music maps results to native rows.
        src, dst = "smali_classes4/wcz.smali", "smali_classes7/wcz.smali"
        if ctx.exists(dst):
            raise ModError("Duplicate search mapper")
        ctx.write_bytes(dst, ctx.path(src).read_bytes())
        ctx.delete(src)
        anchor = """    invoke-virtual {v2}, Lzcz;->f()Ljava/util/List;

    .line 336
    .line 337
    .line 338
    move-result-object v5"""
        ctx.replace(dst, anchor, anchor + """
    invoke-static {v5, v1, v2}, Lcom/ymusic/lab/CatalogSearch;->merge(Ljava/util/List;Ljava/lang/Object;Ljava/lang/Object;)Ljava/util/List;
    move-result-object v5""", count=1)
        # Catalog-only album IDs do not resolve on the server. Use the same
        # domain converters as regular album pages, leaving ordinary IDs alone.
        src, dst = "smali/wz.smali", "smali_classes7/wz.smali"
        if ctx.exists(dst):
            raise ModError("Duplicate album repository")
        ctx.write_bytes(dst, ctx.path(src).read_bytes())
        ctx.delete(src)
        for method in "abcd":
            flag, locals_count = ("Z", 11) if method == "c" else ("", 10)
            signature = (f".method public final {method}(Ljava/lang/String;{flag}Lsr8;)Ljava/lang/Object;\n"
                         f"    .locals {locals_count}")
            converter = "a(Lg20;)Lru/yandex/music/data/audio/Album;" if method in "ad" else "b(Lg20;)Lk20;"
            ctx.replace(dst, signature, signature + f"""
    invoke-static {{p1}}, Lcom/ymusic/lab/CatalogSearch;->localAlbum(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    if-eqz v0, :fc_regular
    check-cast v0, Lg20;
    invoke-static {{v0}}, La10;->{converter}
    move-result-object v0
    if-eqz v0, :fc_regular
    new-instance v1, Lkv8;
    invoke-direct {{v1, v0}}, Lkv8;-><init>(Ljava/lang/Object;)V
    return-object v1
    :fc_regular""", count=1)
        row = ctx.read_text(action).replace("SourceAction;", "FcAction;")
        row = row.replace("invoke-static {v0}, Lcom/ymusic/lab/Lyrics;->openSources(Landroid/view/View;)V",
                          "invoke-static {}, Lcom/ymusic/lab/FckCensor;->open()V")
        row = row.replace("invoke-static {}, Lcom/ymusic/lab/Lyrics;->sourceTitle()I",
                          """invoke-static {}, Lcom/ymusic/lab/FckCensor;->menuName()Ljava/lang/String;
    move-result-object v3
    if-eqz v3, :done
    invoke-static {v3}, Lcom/ymusic/lab/Lyrics;->menuTitle(Ljava/lang/String;)I""")
        if "->menuName()" not in row or "->open()" not in row:
            raise ModError("Unexpected player menu action")
        ctx.write_text(action.replace("SourceAction", "FcAction"), row.replace("ymc_lyrics_source","ymc_fc"))
        ctx.write_text("res/values/ymc_fc.xml", """<resources>
    <string name="ymc_fc">F_ckCensor</string>
    <string name="ymc_fc_match">★ F_ckCensor</string>
</resources>""")
        call = "    invoke-static {v14}, Lcom/ymusic/lab/SourceAction;->row(Lio7;)V"
        ctx.replace("smali_classes7/n730.smali",call,call+"\n"+call.replace("SourceAction","FcAction"))

    # Substitute the v2 file-info result before the player requests the URL.
    # On coroutine resume u2h.a receives null arguments, so keep the passthrough.
    head = """.method public final a(Lek40;Lsrw;Ldp2;Lsr8;)Ljava/lang/Object;
    .locals 23

    .line 1"""
    ctx.replace("smali/u2h.smali", head, """.method public final a(Lek40;Lsrw;Ldp2;Lsr8;)Ljava/lang/Object;
    .locals 23

    # [fckcensor] raw MP3 replacement (NoKey) when the catalog has this track.
    move-object/from16 v0, p1
    if-eqz v0, :fc_stream_original
    iget-object v0, v0, Lek40;->a:Ljava/lang/String;
    invoke-static {v0}, Lcom/ymusic/lab/FckCensor;->replacementUrl(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v0
    if-eqz v0, :fc_stream_original

    new-instance v1, Lrvf;
    sget-object v2, Lsrw;->c:Lsrw;
    sget-object v3, Lob6;->e:Lob6;
    const/16 v4, 0x140
    sget-object v5, Lvge;->b:Lvge;
    move-object v6, v0
    const/4 v7, 0x0
    new-instance v8, Ljava/util/ArrayList;
    invoke-direct {v8}, Ljava/util/ArrayList;-><init>()V
    const/4 v9, 0x0
    invoke-direct/range {v1 .. v9}, Lrvf;-><init>(Lsrw;Lob6;ILp1b;Ljava/lang/String;ZLjava/util/List;Ljrl;)V

    new-instance v2, Lkv8;
    invoke-direct {v2, v1}, Lkv8;-><init>(Ljava/lang/Object;)V
    return-object v2

    :fc_stream_original

    .line 1""")

