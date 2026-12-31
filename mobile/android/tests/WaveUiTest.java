package com.ymusic.lab;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.List;

/** Host-side regression cases for content that rotates on the live service. Run with -ea. */
public final class WaveUiTest implements WaveUi.Node {
    String slot, text, desc;
    boolean hidden;
    int width=1080, height=210, top, offset, left, dx;
    String block;
    List<WaveUi.Node> children;

    WaveUiTest(String slot,String text,WaveUiTest... children) {
        this.slot=slot;
        this.text=text;
        this.children=Arrays.asList(children);
    }

    public List<WaveUi.Node> o(){return children;}
    public Object ymcSlot(){return slot;}
    public android.text.Layout ymcTextLayout(){return null;}
    public void ymcStar(int position){}
    public Object ymcLabel(boolean isText){return isText ? text : desc;}
    public int ymcWidth(){return width;}
    public int ymcHeight(){return height;}
    public float ymcRootY(){return top+offset;}
    public boolean ymcDisabled(){return false;}
    public void ymcCompact(boolean value){}
    public void ymcArt(int scale){}
    public void ymcFade(int amount){}
    public int ymcTop(){return top;}
    public int ymcLeft(){return left;}
    public Object ymcBlock(){return block;}
    public void ymcMove(int value){dx=value;}
    public void ymcShift(int value){offset=value;}
    public void ymcHide(boolean value){hidden=value;}
    public void ymcCollapse(boolean value){hidden=value;}

    static void enable(String name,boolean value) throws Exception {
        Field f=WaveUi.class.getDeclaredField(name);
        f.setAccessible(true);
        f.setBoolean(null,value);
    }

    public static void main(String[] args) throws Exception {
        WaveUiTest label=new WaveUiTest(null,null),badge=new WaveUiTest(null,null);
        label.left=315;label.width=229;label.height=49;
        badge.left=544;badge.width=53;badge.height=42;
        WaveUiTest pill=new WaveUiTest(null,null,label,badge);
        pill.width=912;
        WaveUiTest wrapper=new WaveUiTest(null,null,pill);
        wrapper.width=912;
        assert WaveUi.waveContentRight(wrapper,6)==597;
        badge.top=53;
        assert WaveUi.afterBadge(pill,label,544,85,42)>597;
        badge.width=0;
        assert WaveUi.afterBadge(pill,label,544,85,42)==544;
        assert WaveUi.waveContentRight(wrapper,6)==544;
        Method slots=WaveUi.class.getDeclaredMethod("slots",WaveUi.Node.class,int.class,android.view.View.class);
        slots.setAccessible(true);
        WaveUiTest event=new WaveUiTest("WordsInWave",null,
            new WaveUiTest(null,"Концерт 8 января • 18:00 • Москва"),
            new WaveUiTest(null,"Смотреть билеты"));
        WaveUiTest hint=new WaveUiTest("WordsInWave","Кажется, вы знакомы");
        WaveUiTest logo=new WaveUiTest("Header",null);
        WaveUiTest filter=new WaveUiTest("Header",null);
        logo.desc="Yandex Music";
        filter.desc="My Favorites";
        WaveUiTest wheel=new WaveUiTest("Wheel",null);
        WaveUiTest root=new WaveUiTest(null,null,event,hint,logo,filter,wheel);
        slots.invoke(null,root,2190,null);
        assert !event.hidden && !hint.hidden && !logo.hidden && !wheel.hidden;
        enable("tickets",true);
        enable("logo",true);
        slots.invoke(null,root,2190,null);
        assert event.hidden && !hint.hidden && logo.hidden && !filter.hidden;
        enable("tickets",false);
        enable("hints",true);
        enable("wheel",true);
        slots.invoke(null,root,2190,null);
        assert !event.hidden && hint.hidden && wheel.hidden;
        WaveUiTest recap=new WaveUiTest(null,null);
        recap.desc="2026 in rewind";
        WaveUiTest header=new WaveUiTest("Header",null,recap,filter);
        WaveUiTest artist=new WaveUiTest("CarouselLayout",null);
        artist.top=242;
        artist.height=1087;
        hint.top=1403;
        root=new WaveUiTest(null,null,artist,hint,header,wheel);
        enable("rewind",true);
        slots.invoke(null,root,2190,null);
        assert recap.hidden && !filter.hidden && artist.offset==414;
        enable("hints",false);
        slots.invoke(null,root,2190,null);
        assert artist.offset==272 && hint.offset==272;
        enable("wheel",false);
        enable("rewind",false);
        slots.invoke(null,root,2190,null);
        assert artist.offset==0 && hint.offset==0 && !recap.hidden;

        Method concert=WaveUi.class.getDeclaredMethod("concert",WaveUi.Node.class);
        concert.setAccessible(true);
        WaveUiTest message=new WaveUiTest("InformerLayoutId","Concert on 15 January · 19:00 · Москва");
        WaveUiTest glow=new WaveUiTest("InformerGlowLayoutId",null);
        WaveUiTest bg=new WaveUiTest("CommonBackground",null);
        WaveUiTest cap=new WaveUiTest("PlayerScreenBottomSheetCapLayoutId",null,
            new WaveUiTest("Center",null));
        WaveUiTest player=new WaveUiTest(null,null,bg,message,cap,glow);
        enable("tickets",true);
        concert.invoke(null,player);
        assert message.hidden && glow.hidden && bg.hidden && !cap.hidden;
        cap.children=Arrays.asList();
        concert.invoke(null,player);
        assert message.hidden && !glow.hidden && !bg.hidden;
        message.text="Плеер";
        concert.invoke(null,player);
        assert !message.hidden;

        Method banner=WaveUi.class.getDeclaredMethod("banner",WaveUi.Node.class,int.class,float.class,boolean.class);
        banner.setAccessible(true);
        WaveUiTest promo=new WaveUiTest(null,"Больше впечатлений с люменом");
        WaveUiTest ad=new WaveUiTest(null,"Ad");
        WaveUiTest feed=new WaveUiTest(null,null,promo,ad);
        feed.height=2190;
        promo.height=ad.height=698;
        enable("lumen",true);
        banner.invoke(null,feed,1080,2.625f,false);
        assert promo.hidden && !ad.hidden && !feed.hidden;
        enable("lumen",false);
        enable("ads",true);
        banner.invoke(null,feed,1080,2.625f,false);
        assert !promo.hidden && ad.hidden && !feed.hidden;
        Method nav=WaveUi.class.getDeclaredMethod("navigation",WaveUi.Node.class);
        nav.setAccessible(true);
        WaveUiTest[] tabs=new WaveUiTest[4];
        for(int i=0;i<4;i++) {
            tabs[i]=new WaveUiTest(null,null);
            tabs[i].width=85;
            tabs[i].left=93+i*270;
        }
        WaveUiTest bar=new WaveUiTest(null,null,tabs);
        WaveUi.visibleTabs=11;
        WaveUi.order="3012";
        nav.invoke(null,bar);
        assert tabs[2].hidden;
        assert tabs[3].left+tabs[3].dx==138;
        assert tabs[0].left+tabs[0].dx==498;
        assert tabs[1].left+tabs[1].dx==858;
        WaveUi.visibleTabs=15;
        WaveUi.order="0123";
        nav.invoke(null,bar);
        for(WaveUiTest t:tabs) assert !t.hidden && t.dx==0;

        Method rows=WaveUi.class.getDeclaredMethod("layoutActions",android.view.View.class,
                WaveUi.Node.class,WaveUi.Node.class,WaveUi.Node.class,WaveUi.Node.class,WaveUi.Node.class);
        enable("cleanPlayer",true);
        rows.setAccessible(true);
        Field mask=WaveUi.class.getDeclaredField("visibleActions");
        mask.setAccessible(true);
        WaveUiTest track=new WaveUiTest(null,null);
        track.top=189;
        track.height=1561;
        WaveUiTest repeat=new WaveUiTest(null,null);
        WaveUiTest lyrics=new WaveUiTest(null,null);
        WaveUiTest shuffle=new WaveUiTest(null,null);
        repeat.width=lyrics.width=shuffle.width=189;
        lyrics.left=372;
        shuffle.left=744;
        WaveUiTest actions=new WaveUiTest(null,null,new WaveUiTest(null,null,repeat,lyrics,shuffle));
        actions.block="LOCAL_PLAYER_MAIN_SETTINGS_BUTTONS";
        actions.top=1894;
        actions.height=126;
        WaveUiTest vibe=new WaveUiTest(null,null);
        vibe.block="LOCAL_PLAYER_WAVE_BUTTON";
        vibe.top=2104;
        vibe.height=170;
        WaveUiTest full=new WaveUiTest(null,null,track,actions,vibe);
        enable("hideTrackWave",true);
        mask.setInt(null,2);
        rows.invoke(null,null,full,track,null,actions,vibe);
        assert repeat.hidden && shuffle.hidden && !lyrics.hidden && vibe.hidden;
        assert actions.offset==254 && track.offset==127;
        mask.setInt(null,0);
        rows.invoke(null,null,full,track,null,actions,vibe);
        assert actions.hidden && track.offset==262;
        enable("hideTrackWave",false);
        mask.setInt(null,7);
        rows.invoke(null,null,full,track,null,actions,vibe);
        assert !actions.hidden && !vibe.hidden && !shuffle.hidden && !repeat.hidden;
        assert actions.offset==0 && track.offset==0;
        System.out.println("WaveUiTest passed");
    }
}
