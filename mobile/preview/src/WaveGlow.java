package local.ymusic.customizer.preview;

import android.content.Context;
import android.graphics.*;
import android.os.SystemClock;
import android.view.View;

/** Draw two moving pools of colour without allocating a bitmap per frame. */
final class WaveGlow extends View {
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private Shader blue, rose;
    private boolean running;
    WaveGlow(Context c) { super(c); palette(0xff653bfa,0xffed327a); }
    void palette(int first, int second) {
        blue=new RadialGradient(0,0,1,first,first&0xffffff,Shader.TileMode.CLAMP);
        rose=new RadialGradient(0,0,1,second,second&0xffffff,Shader.TileMode.CLAMP);
        invalidate();
    }
    void animateWave(boolean enabled) {
        if (enabled!=running) { running=enabled; invalidate(); }
    }
    private void pool(Canvas c, Shader shader, float x, float y, float width, float height) {
        c.save();
        c.translate(x,y);
        c.scale(width,height);
        paint.setShader(shader);
        c.drawCircle(0,0,1,paint);
        c.restore();
    }
    @Override protected void onDraw(Canvas c) {
        float w=getWidth(), h=getHeight();
        float t=running?SystemClock.uptimeMillis()*.00075f:0;
        float dx=(float)Math.sin(t)*.12f, dy=(float)Math.cos(t*.8)*.055f;
        pool(c,blue,w*(.36f+dx),h*(.35f+dy),w*.63f,h*.28f);
        pool(c,rose,w*(.66f-dx),h*(.36f-dy),w*.50f,h*.23f);
        if (running&&isShown()&&getWindowVisibility()==VISIBLE) postInvalidateDelayed(33);
    }
}
