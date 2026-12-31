.class public final Lcom/ymusic/lab/SourceAction;
.super Ljava/lang/Object;
.implements Lkotlin/jvm/functions/Function0;

.field private final menu:Landroid/view/View;

.method private constructor <init>(Landroid/view/View;)V
    .locals 0
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    iput-object p1, p0, Lcom/ymusic/lab/SourceAction;->menu:Landroid/view/View;
    return-void
.end method

.method public final invoke()Ljava/lang/Object;
    .locals 1
    iget-object v0, p0, Lcom/ymusic/lab/SourceAction;->menu:Landroid/view/View;
    invoke-static {v0}, Lcom/ymusic/lab/Lyrics;->openSources(Landroid/view/View;)V
    sget-object v0, Lkotlin/Unit;->a:Lkotlin/Unit;
    return-object v0
.end method

.method public static row(Lio7;)V
    .locals 8
    invoke-static {}, Lcom/ymusic/lab/Lyrics;->sourceTitle()I
    move-result v3
    if-eqz v3, :done
    # LocalView belongs to the track sheet's own Compose window.
    move-object v2, p0
    check-cast v2, Loo7;
    sget-object v0, Landroidx/compose/ui/platform/AndroidCompositionLocals_androidKt;->f:Lq5e;
    invoke-virtual {v2, v0}, Loo7;->j(Landroidx/compose/runtime/e;)Ljava/lang/Object;
    move-result-object v0
    check-cast v0, Landroid/view/View;
    new-instance v1, Lcom/ymusic/lab/SourceAction;
    invoke-direct {v1, v0}, Lcom/ymusic/lab/SourceAction;-><init>(Landroid/view/View;)V
    new-instance v0, Ligz;
    const v2, 0x7f08042c
    const-string v4, "ymc_lyrics_source"
    invoke-direct {v0, v1, v2, v3, v4}, Ligz;-><init>(Lkotlin/jvm/functions/Function0;IILjava/lang/String;)V
    sget-object v2, Lp1o;->a:Lp1o;
    const/4 v3, 0x0
    const/4 v4, 0x0
    move-object v5, p0
    const/16 v6, 0x180
    const/16 v7, 0x18
    invoke-static/range {v0 .. v7}, Lafv;->i(Lt87;Lkotlin/jvm/functions/Function0;Ls1o;Ljava/lang/String;Ljava/lang/String;Lio7;II)V
    :done
    return-void
.end method
