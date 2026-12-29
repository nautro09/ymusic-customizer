.class public final Lcom/ymusic/lab/PaletteState;
.super Lmn10;
.implements Ljava/util/function/IntConsumer;

.field private static final instance:Lcom/ymusic/lab/PaletteState;

.method static constructor <clinit>()V
    .locals 1
    new-instance v0, Lcom/ymusic/lab/PaletteState;
    invoke-direct {v0}, Lcom/ymusic/lab/PaletteState;-><init>()V
    sput-object v0, Lcom/ymusic/lab/PaletteState;->instance:Lcom/ymusic/lab/PaletteState;
    invoke-static {v0}, Lcom/ymusic/lab/SmartTheme;->connect(Ljava/util/function/IntConsumer;)V
    return-void
.end method

.method private constructor <init>()V
    .locals 1
    const/4 v0, 0x0
    invoke-direct {p0, v0}, Lmn10;-><init>(I)V
    return-void
.end method

# Read inside the app's theme provider so Compose subscribes to palette updates.
.method public static observe()V
    .locals 1
    sget-object v0, Lcom/ymusic/lab/PaletteState;->instance:Lcom/ymusic/lab/PaletteState;
    invoke-virtual {v0}, Lmn10;->i()I
    return-void
.end method

.method public accept(I)V
    .locals 1
    const/4 v0, 0x0
    sput-object v0, Lg09;->r:Ln91;
    sput-object v0, Lg09;->s:Ln91;
    sput-object v0, Lp77;->q:Lo17;
    sput-object v0, Lp77;->r:Lo17;
    invoke-virtual {p0, p1}, Lmn10;->j(I)V
    return-void
.end method
