.class public final Lcom/ymusic/lab/PlayerState;
.super Lmn10;
.implements Ljava/util/function/IntConsumer;

.field private static final instance:Lcom/ymusic/lab/PlayerState;

.method static constructor <clinit>()V
    .locals 1
    new-instance v0, Lcom/ymusic/lab/PlayerState;
    invoke-direct {v0}, Lcom/ymusic/lab/PlayerState;-><init>()V
    sput-object v0, Lcom/ymusic/lab/PlayerState;->instance:Lcom/ymusic/lab/PlayerState;
    invoke-static {v0}, Lcom/ymusic/lab/WaveUi;->connectPlayer(Ljava/util/function/IntConsumer;)V
    return-void
.end method

.method private constructor <init>()V
    .locals 1
    const/4 v0, 0x1
    invoke-direct {p0, v0}, Lmn10;-><init>(I)V
    return-void
.end method

.method public accept(I)V
    .locals 0
    invoke-virtual {p0, p1}, Lmn10;->j(I)V
    return-void
.end method

.method public static clean()Z
    .locals 1
    sget-object v0, Lcom/ymusic/lab/PlayerState;->instance:Lcom/ymusic/lab/PlayerState;
    invoke-virtual {v0}, Lmn10;->i()I
    move-result v0
    return v0
.end method

# The cover and transport are registered separately, before these optional blocks.
.method public static controls(Ljava/util/List;Z)Ljava/util/List;
    .locals 5
    new-instance v0, Ljava/util/ArrayList;
    const/4 v1, 0x2
    invoke-direct {v0, v1}, Ljava/util/ArrayList;-><init>(I)V
    invoke-interface {p0}, Ljava/util/List;->iterator()Ljava/util/Iterator;
    move-result-object v1
    :next
    invoke-interface {v1}, Ljava/util/Iterator;->hasNext()Z
    move-result v2
    if-eqz v2, :done
    invoke-interface {v1}, Ljava/util/Iterator;->next()Ljava/lang/Object;
    move-result-object v2
    check-cast v2, Lwdk;
    invoke-interface {v2}, Lwdk;->getType()Ljava/lang/String;
    move-result-object v3
    const-string v4, "LOCAL_PLAYER_MAIN_SETTINGS_BUTTONS"
    invoke-virtual {v4, v3}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v4
    if-nez v4, :keep
    if-nez p1, :next
    const-string v4, "LOCAL_PLAYER_WAVE_BUTTON"
    invoke-virtual {v4, v3}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v4
    if-eqz v4, :next
    :keep
    invoke-virtual {v0, v2}, Ljava/util/ArrayList;->add(Ljava/lang/Object;)Z
    goto :next
    :done
    return-object v0
.end method
