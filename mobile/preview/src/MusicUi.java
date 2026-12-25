package local.ymusic.customizer.preview;

import android.app.Activity;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.widget.*;

final class MusicUi {
    static final int MATCH = -1, WRAP = -2;
    static int dp(Context c, int value) {
        return Math.round(c.getResources().getDisplayMetrics().density * value);
    }
    static GradientDrawable shape(Context c, int color, int radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(c,radius));
        return g;
    }
    static void surface(View v, int color, int radius) {
        Context c = v.getContext();
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33ffffff),
            shape(c,color,radius),shape(c,Color.WHITE,radius)));
    }
    static LinearLayout stack(Context c, int orientation) {
        LinearLayout row = new LinearLayout(c);
        row.setOrientation(orientation);
        row.setGravity(Gravity.CENTER);
        return row;
    }
    static <T extends View> T add(LinearLayout parent, T child, int width, int height, float weight) {
        Context c = parent.getContext();
        parent.addView(child,new LinearLayout.LayoutParams(width>0?dp(c,width):width,
            height>0?dp(c,height):height,weight));
        return child;
    }
    static TextView label(Context c, String text, int size, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(text);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        t.setMaxLines(1);
        t.setEllipsize(TextUtils.TruncateAt.END);
        t.setIncludeFontPadding(false);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }
    static ImageView image(Context c, int radius) {
        ImageView v = new ImageView(c);
        v.setScaleType(ImageView.ScaleType.CENTER_CROP);
        v.setBackground(shape(c,0xff29292d,radius));
        v.setClipToOutline(true);
        return v;
    }
    static ImageButton icon(Context c, int res, String name, int tint, int fill, Runnable click) {
        ImageButton v = new ImageButton(c);
        v.setImageResource(res);
        v.setColorFilter(tint);
        v.setContentDescription(name);
        v.setScaleType(ImageView.ScaleType.FIT_CENTER);
        int p = dp(c,11);
        v.setPadding(p,p,p,p);
        surface(v,fill,64);
        v.setOnClickListener(ignored -> click.run());
        return v;
    }
    static void notice(Activity host, String message) {
        FrameLayout root = host.findViewById(android.R.id.content);
        TextView old = root.findViewWithTag("ymc-notice");
        if (old!=null) root.removeView(old);
        TextView t = label(host,message,15,Screen.WHITE,false);
        t.setTag("ymc-notice");
        t.setMaxLines(4);
        t.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        t.setBackground(shape(host,0xff343438,22));
        int p = dp(host,16);
        t.setPadding(p,p,p,p);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(WRAP,WRAP,Gravity.BOTTOM|Gravity.CENTER_HORIZONTAL);
        lp.setMargins(p,0,p,dp(host,86));
        root.addView(t,lp);
        t.setTranslationY(p);
        t.animate().translationY(0).setDuration(160);
        t.postDelayed(() -> t.animate().alpha(0).setDuration(180).withEndAction(() -> root.removeView(t)),3000);
    }
}
