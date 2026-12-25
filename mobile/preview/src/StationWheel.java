package local.ymusic.customizer.preview;

import android.content.Context;
import android.animation.ValueAnimator;
import android.graphics.Color;
import android.view.*;
import android.widget.*;
import java.util.List;
import java.util.function.IntConsumer;
import static local.ymusic.customizer.preview.MusicUi.*;

/** Three turns of the same stations. Rebase at an identical card before hitting either end. */
final class StationWheel extends HorizontalScrollView {
    private final LinearLayout strip;
    private final int step;
    private final Runnable snap = this::snapToCard;
    private int count, last;
    private boolean touching;
    private ValueAnimator momentum;
    private String signature = "";

    StationWheel(Context context) {
        super(context);
        step = dp(context,128);
        strip = stack(context, LinearLayout.HORIZONTAL);
        addView(strip);
        setHorizontalScrollBarEnabled(false);
        setOverScrollMode(OVER_SCROLL_NEVER);
    }
    private void snapToCard() { if (momentum==null) fling(0); }
    @Override public void fling(int velocity) {
        if (count<5) { super.fling(velocity); return; }
        if (momentum!=null) momentum.cancel();
        int x=getScrollX();
        int distance=Math.max(-4*step,Math.min(4*step,Math.round(velocity*.14f)));
        int end=Math.round((x+distance)/(float)step)*step;
        if (x==end) return;
        int turn=count*step;
        momentum=ValueAnimator.ofInt(x,end);
        momentum.setDuration(170+Math.abs(end-x)*80L/step);
        momentum.setInterpolator(new android.view.animation.DecelerateInterpolator(1.6f));
        momentum.addUpdateListener(a->scrollTo(turn+Math.floorMod((int)a.getAnimatedValue(),turn),0));
        momentum.addListener(new android.animation.AnimatorListenerAdapter(){
            @Override public void onAnimationEnd(android.animation.Animator a){momentum=null;}
        });
        momentum.start();
    }
    private int nearest() { return Math.round(getScrollX()/(float)step); }
    void bind(List<PlaybackState.Station> stations, Artwork art, IntConsumer choose, PlayerTheme theme, boolean restyle) {
        StringBuilder key = new StringBuilder();
        for (PlaybackState.Station s : stations) key.append(s.label).append(s.image);
        if (signature.contentEquals(key)) {
            if(restyle)theme.foreground(strip,theme.text);
            return;
        }
        signature = key.toString();
        strip.removeAllViews();
        count = stations.size();
        if (count==0) return;
        for (int i=0; i<count*3; i++) {
            PlaybackState.Station s = stations.get(i%count);
            LinearLayout cell = stack(getContext(),LinearLayout.VERTICAL);
            ImageView image = image(getContext(),40);
            add(cell,image,62,62,0);
            TextView title = label(getContext(),s.label,14,Color.WHITE,true);
            if(theme!=null)theme.foreground(title,theme.text);
            title.setMaxLines(2);
            int pad = dp(getContext(),6);
            title.setPadding(pad,pad,pad,0);
            add(cell,title,MATCH,44,0);
            cell.setOnClickListener(v -> choose.accept(s.id));
            cell.setContentDescription(s.label);
            surface(cell,0,24);
            add(strip,cell,128,MATCH,0);
            cell.setTag(s.image);
        }
        strip.setTag(art);
        post(() -> {scrollTo(count*step,0); update();});
    }
    private void update() {
        int first = Math.max(0,getScrollX()/step-1);
        for (int i=first;i<Math.min(strip.getChildCount(),first+getWidth()/step+4);i++) {
            LinearLayout cell=(LinearLayout)strip.getChildAt(i);
            ImageView image=(ImageView)cell.getChildAt(0);
            ((Artwork)strip.getTag()).bind(image,(String)cell.getTag(),R.drawable.ic_wave);
            float d=(cell.getLeft()+step*.5f-getScrollX()-getWidth()*.5f)/step;
            cell.setTranslationY(Math.min(dp(getContext(),32),dp(getContext(),9)*d*d));
            cell.setAlpha(Math.max(.45f,1-.10f*d*d));
        }
    }
    @Override public boolean dispatchTouchEvent(MotionEvent event) {
        int action = event.getActionMasked();
        if (action==MotionEvent.ACTION_DOWN) {
            if(momentum!=null)momentum.cancel();
            touching=true;
            removeCallbacks(snap);
        } else if (action==MotionEvent.ACTION_UP || action==MotionEvent.ACTION_CANCEL) {
            touching=false;
            postDelayed(snap,110);
        }
        return super.dispatchTouchEvent(event);
    }
    @Override protected void onScrollChanged(int x,int y,int oldX,int oldY) {
        super.onScrollChanged(x,y,oldX,oldY);
        if (count==0) return;
        int n=nearest();
        if (last%count!=n%count) performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
        last=n;
        if (count>=5 && (x<step || x>step*(count*2))) {
            scrollTo(x+(x<step?1:-1)*count*step,0);
            return;
        }
        update();
        if (!touching&&momentum==null) {
            removeCallbacks(snap);
            if (x%step!=0) postDelayed(snap,100);
        }
    }
    @Override protected void onDetachedFromWindow() {
        if(momentum!=null)momentum.cancel();
        removeCallbacks(snap);
        super.onDetachedFromWindow();
    }
}
