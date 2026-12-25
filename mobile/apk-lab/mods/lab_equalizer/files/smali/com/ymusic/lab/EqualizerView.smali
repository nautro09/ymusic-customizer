.class public final Lcom/ymusic/lab/EqualizerView;
.super Landroid/view/View;
.source "EqualizerView.java"


# instance fields
.field private barPaint:Landroid/graphics/Paint;

.field private borderPaint:Landroid/graphics/Paint;

.field private density:F

.field private panelPaint:Landroid/graphics/Paint;

.field private rect:Landroid/graphics/RectF;

.field private running:Z

.field private startMs:J


# direct methods
.method public constructor <init>(Landroid/content/Context;)V
    .locals 0

    invoke-direct {p0, p1}, Landroid/view/View;-><init>(Landroid/content/Context;)V

    invoke-direct {p0}, Lcom/ymusic/lab/EqualizerView;->b()V

    return-void
.end method

.method public constructor <init>(Landroid/content/Context;Landroid/util/AttributeSet;)V
    .locals 0

    invoke-direct {p0, p1, p2}, Landroid/view/View;-><init>(Landroid/content/Context;Landroid/util/AttributeSet;)V

    invoke-direct {p0}, Lcom/ymusic/lab/EqualizerView;->b()V

    return-void
.end method

.method public constructor <init>(Landroid/content/Context;Landroid/util/AttributeSet;I)V
    .locals 0

    invoke-direct {p0, p1, p2, p3}, Landroid/view/View;-><init>(Landroid/content/Context;Landroid/util/AttributeSet;I)V

    invoke-direct {p0}, Lcom/ymusic/lab/EqualizerView;->b()V

    return-void
.end method

.method private b()V
    .locals 4

    const/4 v0, 0x0

    invoke-virtual {p0, v0}, Landroid/view/View;->setWillNotDraw(Z)V

    const-string v1, "Music equalizer"

    invoke-virtual {p0, v1}, Landroid/view/View;->setContentDescription(Ljava/lang/CharSequence;)V

    invoke-virtual {p0}, Landroid/view/View;->getResources()Landroid/content/res/Resources;
    move-result-object v1

    invoke-virtual {v1}, Landroid/content/res/Resources;->getDisplayMetrics()Landroid/util/DisplayMetrics;
    move-result-object v1

    iget v1, v1, Landroid/util/DisplayMetrics;->density:F

    iput v1, p0, Lcom/ymusic/lab/EqualizerView;->density:F

    new-instance v1, Landroid/graphics/RectF;

    invoke-direct {v1}, Landroid/graphics/RectF;-><init>()V

    iput-object v1, p0, Lcom/ymusic/lab/EqualizerView;->rect:Landroid/graphics/RectF;

    # Panel: dark translucent pill
    new-instance v1, Landroid/graphics/Paint;

    invoke-direct {v1}, Landroid/graphics/Paint;-><init>()V

    const/4 v2, 0x1

    invoke-virtual {v1, v2}, Landroid/graphics/Paint;->setAntiAlias(Z)V

    const v3, -434496981

    invoke-virtual {v1, v3}, Landroid/graphics/Paint;->setColor(I)V

    sget-object v3, Landroid/graphics/Paint$Style;->FILL:Landroid/graphics/Paint$Style;

    invoke-virtual {v1, v3}, Landroid/graphics/Paint;->setStyle(Landroid/graphics/Paint$Style;)V

    iput-object v1, p0, Lcom/ymusic/lab/EqualizerView;->panelPaint:Landroid/graphics/Paint;

    # Border: subtle mint outline, 1dp
    new-instance v1, Landroid/graphics/Paint;

    invoke-direct {v1}, Landroid/graphics/Paint;-><init>()V

    invoke-virtual {v1, v2}, Landroid/graphics/Paint;->setAntiAlias(Z)V

    const v3, 0x4d62f5d0

    invoke-virtual {v1, v3}, Landroid/graphics/Paint;->setColor(I)V

    sget-object v3, Landroid/graphics/Paint$Style;->STROKE:Landroid/graphics/Paint$Style;

    invoke-virtual {v1, v3}, Landroid/graphics/Paint;->setStyle(Landroid/graphics/Paint$Style;)V

    iget v3, p0, Lcom/ymusic/lab/EqualizerView;->density:F

    invoke-virtual {v1, v3}, Landroid/graphics/Paint;->setStrokeWidth(F)V

    iput-object v1, p0, Lcom/ymusic/lab/EqualizerView;->borderPaint:Landroid/graphics/Paint;

    # Bars: solid anti-aliased fill
    new-instance v1, Landroid/graphics/Paint;

    invoke-direct {v1}, Landroid/graphics/Paint;-><init>()V

    invoke-virtual {v1, v2}, Landroid/graphics/Paint;->setAntiAlias(Z)V

    const v3, -10291760

    invoke-virtual {v1, v3}, Landroid/graphics/Paint;->setColor(I)V

    sget-object v3, Landroid/graphics/Paint$Style;->FILL:Landroid/graphics/Paint$Style;

    invoke-virtual {v1, v3}, Landroid/graphics/Paint;->setStyle(Landroid/graphics/Paint$Style;)V

    iput-object v1, p0, Lcom/ymusic/lab/EqualizerView;->barPaint:Landroid/graphics/Paint;

    return-void
.end method


# virtual methods
.method protected onAttachedToWindow()V
    .locals 2

    invoke-super {p0}, Landroid/view/View;->onAttachedToWindow()V

    const/4 v0, 0x1

    iput-boolean v0, p0, Lcom/ymusic/lab/EqualizerView;->running:Z

    invoke-static {}, Landroid/os/SystemClock;->uptimeMillis()J
    move-result-wide v0

    iput-wide v0, p0, Lcom/ymusic/lab/EqualizerView;->startMs:J

    invoke-virtual {p0}, Lcom/ymusic/lab/EqualizerView;->postInvalidateOnAnimation()V

    return-void
.end method

.method protected onDetachedFromWindow()V
    .locals 1

    const/4 v0, 0x0

    iput-boolean v0, p0, Lcom/ymusic/lab/EqualizerView;->running:Z

    invoke-super {p0}, Landroid/view/View;->onDetachedFromWindow()V

    return-void
.end method

.method protected onDraw(Landroid/graphics/Canvas;)V
    .locals 14

    invoke-super {p0, p1}, Landroid/view/View;->onDraw(Landroid/graphics/Canvas;)V

    invoke-virtual {p0}, Lcom/ymusic/lab/EqualizerView;->getWidth()I
    move-result v1

    if-lez v1, :cond_done

    invoke-virtual {p0}, Lcom/ymusic/lab/EqualizerView;->getHeight()I
    move-result v2

    if-lez v2, :cond_done

    int-to-float v1, v1

    int-to-float v2, v2

    const/high16 v4, 0x3f000000

    mul-float v3, v2, v4

    iget-object v0, p0, Lcom/ymusic/lab/EqualizerView;->rect:Landroid/graphics/RectF;

    const/high16 v4, 0x0

    invoke-virtual {v0, v4, v4, v1, v2}, Landroid/graphics/RectF;->set(FFFF)V

    iget-object v5, p0, Lcom/ymusic/lab/EqualizerView;->panelPaint:Landroid/graphics/Paint;

    invoke-virtual {p1, v0, v3, v3, v5}, Landroid/graphics/Canvas;->drawRoundRect(Landroid/graphics/RectF;FFLandroid/graphics/Paint;)V

    # Inset border by 1dp
    iget v4, p0, Lcom/ymusic/lab/EqualizerView;->density:F

    sub-float v5, v1, v4

    sub-float v12, v2, v4

    sub-float v13, v3, v4

    invoke-virtual {v0, v4, v4, v5, v12}, Landroid/graphics/RectF;->set(FFFF)V

    iget-object v5, p0, Lcom/ymusic/lab/EqualizerView;->borderPaint:Landroid/graphics/Paint;

    invoke-virtual {p1, v0, v13, v13, v5}, Landroid/graphics/Canvas;->drawRoundRect(Landroid/graphics/RectF;FFLandroid/graphics/Paint;)V

    iget v12, p0, Lcom/ymusic/lab/EqualizerView;->density:F

    # baseY = height - 10dp
    const v4, 0x41200000

    mul-float v4, v12, v4

    sub-float v7, v2, v4

    # spacing = 13dp, half-span = 4 * spacing
    const v4, 0x41500000

    mul-float v3, v12, v4

    const/high16 v4, 0x40800000

    mul-float v8, v3, v4

    # t = (uptimeMillis - startMs) * 0.001f
    invoke-static {}, Landroid/os/SystemClock;->uptimeMillis()J
    move-result-wide v10

    iget-wide v4, p0, Lcom/ymusic/lab/EqualizerView;->startMs:J

    sub-long v10, v10, v4

    long-to-float v9, v10

    const v4, 0x3a83126f

    mul-float v9, v9, v4

    const/4 v6, 0x0

    :loop
    # x = centerX - halfSpan + i * spacing
    int-to-float v4, v6

    mul-float v4, v4, v3

    const/high16 v5, 0x3f000000

    mul-float v5, v1, v5

    sub-float v5, v5, v8

    add-float v4, v4, v5

    # wave = 0.62*sin(t*3.2 + i*0.83) + 0.38*sin(t*5.7 + i*1.37 + 1.2)
    const v2, 0x404ccccd

    mul-float v2, v9, v2

    int-to-float v13, v6

    const v5, 0x3f547ae1

    mul-float v13, v13, v5

    add-float v2, v2, v13

    float-to-double v10, v2

    invoke-static {v10, v11}, Ljava/lang/Math;->sin(D)D
    move-result-wide v10

    double-to-float v5, v10

    const v2, 0x3f1eb852

    mul-float v5, v5, v2

    const v2, 0x40b66666

    mul-float v2, v9, v2

    int-to-float v13, v6

    const v10, 0x3faf5c29

    mul-float v13, v13, v10

    add-float v2, v2, v13

    const v10, 0x3f99999a

    add-float v2, v2, v10

    float-to-double v10, v2

    invoke-static {v10, v11}, Ljava/lang/Math;->sin(D)D
    move-result-wide v10

    double-to-float v13, v10

    const v2, 0x3ec28f5c

    mul-float v13, v13, v2

    add-float v5, v5, v13

    # wave = (wave + 1) * 0.5
    const/high16 v2, 0x3f800000

    add-float v5, v5, v2

    const/high16 v13, 0x3f000000

    mul-float v5, v5, v13

    # len = 7dp + wave * 22dp
    const v2, 0x40e00000

    mul-float v2, v12, v2

    const v13, 0x41b00000

    mul-float v13, v12, v13

    mul-float v13, v5, v13

    add-float v2, v2, v13

    # alternate mint / lilac
    and-int/lit8 v13, v6, 0x1

    if-eqz v13, :odd

    const v13, -10291760

    goto :color_set

    :odd
    const v13, -4808193

    :color_set
    iget-object v5, p0, Lcom/ymusic/lab/EqualizerView;->barPaint:Landroid/graphics/Paint;

    invoke-virtual {v5, v13}, Landroid/graphics/Paint;->setColor(I)V

    # bar rect: 6dp wide, height len, bottom at baseY
    const v13, 0x40400000

    mul-float v13, v12, v13

    sub-float v10, v4, v13

    add-float v11, v4, v13

    sub-float v13, v7, v2

    invoke-virtual {v0, v10, v13, v11, v7}, Landroid/graphics/RectF;->set(FFFF)V

    const v2, 0x40400000

    mul-float v2, v12, v2

    invoke-virtual {p1, v0, v2, v2, v5}, Landroid/graphics/Canvas;->drawRoundRect(Landroid/graphics/RectF;FFLandroid/graphics/Paint;)V

    add-int/lit8 v6, v6, 0x1

    const/16 v13, 0x9

    if-lt v6, v13, :loop

    iget-boolean v2, p0, Lcom/ymusic/lab/EqualizerView;->running:Z

    if-eqz v2, :cond_done

    invoke-virtual {p0}, Lcom/ymusic/lab/EqualizerView;->postInvalidateOnAnimation()V

    :cond_done
    return-void
.end method

.method protected onWindowVisibilityChanged(I)V
    .locals 1

    invoke-super {p0, p1}, Landroid/view/View;->onWindowVisibilityChanged(I)V

    if-nez p1, :hidden

    const/4 v0, 0x1

    goto :visibility_set

    :hidden
    const/4 v0, 0x0

    :visibility_set
    iput-boolean v0, p0, Lcom/ymusic/lab/EqualizerView;->running:Z

    if-eqz v0, :done

    invoke-virtual {p0}, Lcom/ymusic/lab/EqualizerView;->postInvalidateOnAnimation()V

    :done
    return-void
.end method
