package local.ymusic.customizer.preview;

import android.content.Context;
import android.view.*;
import android.widget.*;
import org.json.JSONArray;
import static local.ymusic.customizer.preview.MusicUi.*;

/** Recycle lines even for long lyrics. Scrolling by hand temporarily suspends following. */
final class LyricsPanel extends FrameLayout {
    private final ListView list;
    private final JSONArray rows;
    private final boolean synced;
    private final BaseAdapter adapter;
    private int selected=-1;
    private long manualUntil;

    LyricsPanel(Context c, JSONArray lines, Transport.Commands commands, Runnable expand) {
        super(c);
        rows=lines;
        synced=rows.optJSONArray(0).optDouble(0)>=0;
        setBackground(shape(c,0xfa252529,16));
        list=new ListView(c);
        list.setDivider(null);
        list.setVerticalScrollBarEnabled(false);
        list.setPadding(dp(c,12),dp(c,44),dp(c,12),dp(c,60));
        list.setClipToPadding(false);
        adapter=new BaseAdapter(){
            @Override public int getCount(){return rows.length();}
            @Override public JSONArray getItem(int i){return rows.optJSONArray(i);}
            @Override public long getItemId(int i){return i;}
            @Override public View getView(int i,View recycled,ViewGroup parent){
                TextView line=recycled==null?label(c,"",22,Screen.WHITE,true):(TextView)recycled;
                line.setMaxLines(12);
                line.setPadding(0,dp(c,14),0,dp(c,14));
                line.setText(getItem(i).optString(1));
                line.setAlpha(!synced||selected==i?1f:.46f);
                return line;
            }
        };
        list.setAdapter(adapter);
        if(synced)list.setOnItemClickListener((parent,v,i,id)->{
            manualUntil=0;
            commands.send("seek",rows.optJSONArray(i).optDouble(0));
        });
        addView(list,MATCH,MATCH);
        ImageButton resize=icon(c,R.drawable.ic_expand,"Изменить размер текста песни",
            Screen.WHITE,0xff45454a,expand);
        addView(resize,new LayoutParams(dp(c,46),dp(c,46),Gravity.END|Gravity.TOP));
    }

    @Override public boolean dispatchTouchEvent(MotionEvent event){
        if(event.getActionMasked()==MotionEvent.ACTION_MOVE)manualUntil=android.os.SystemClock.uptimeMillis()+3500;
        return super.dispatchTouchEvent(event);
    }
    void follow(double seconds){
        if(!synced||getHeight()==0)return;
        int i=0;
        while(i+1<rows.length()&&rows.optJSONArray(i+1).optDouble(0)<=seconds)i++;
        if(i==selected)return;
        selected=i;
        adapter.notifyDataSetChanged();
        if(android.os.SystemClock.uptimeMillis()>=manualUntil)
            list.smoothScrollToPositionFromTop(i,Math.max(0,getHeight()/3-dp(getContext(),44)),240);
    }
}
