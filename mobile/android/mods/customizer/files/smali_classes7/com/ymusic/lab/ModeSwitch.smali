.class public final Lcom/ymusic/lab/ModeSwitch;
.super Ljava/lang/Object;
.implements Ljava/util/function/Consumer;

.field private final state:Lu420;

.method public constructor <init>(Lu420;)V
    .locals 0
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    iput-object p1, p0, Lcom/ymusic/lab/ModeSwitch;->state:Lu420;
    return-void
.end method

.method public accept(Ljava/lang/Object;)V
    .locals 2
    check-cast p1, Ljava/lang/String;
    invoke-static {p1}, Lrv30;->valueOf(Ljava/lang/String;)Lrv30;
    move-result-object p1
    const/4 v1, 0x0
    iget-object v0, p0, Lcom/ymusic/lab/ModeSwitch;->state:Lu420;
    invoke-virtual {v0, v1, p1}, Lu420;->m(Ljava/lang/Object;Ljava/lang/Object;)Z
    sget-object v0, Lcom/yandex/music/settings/api/theme/AppTheme;->b:Lu420;
    invoke-virtual {v0, v1, p1}, Lu420;->m(Ljava/lang/Object;Ljava/lang/Object;)Z
    return-void
.end method
