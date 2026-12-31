package com.ymusic.lab;

import android.content.SharedPreferences;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewParent;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.Locale;
import java.util.WeakHashMap;

/** Local display preferences. Inspect only Music UI labels and layout slots. */
public final class WaveUi {
    public interface Node {
        List<Node> o(); // LayoutNode.getChildren
        Object ymcSlot();
        android.text.Layout ymcTextLayout();
        void ymcStar(int position);
        Object ymcLabel(boolean text);
        int ymcWidth();
        int ymcHeight();
        int ymcTop();
        float ymcRootY();
        int ymcLeft();
        Object ymcBlock();
        boolean ymcDisabled();
        void ymcCompact(boolean compact);
        void ymcArt(int scale);
        void ymcFade(int amount);
        void ymcMove(int offset);
        void ymcShift(int offset);
        void ymcCollapse(boolean hidden);
        void ymcHide(boolean hidden);
    }

    private static final WeakHashMap<View,Long> scanned=new WeakHashMap<>();
    private static final WeakHashMap<View,Boolean> playerOwners=new WeakHashMap<>();
    private static boolean wheel,logo,rewind,hints,tickets,ads,lumen,enabled;
    static volatile float waveOffset;
    private static int coverScale,coverLift;
    private static final WeakHashMap<Node,Boolean> scaled=new WeakHashMap<>();
    private static int tabsOpacity=100;
    static String order="0123";
    static int visibleTabs=15;
    private static boolean hideTrackWave,playerControls;
    private static int visibleActions=7;
    private static boolean cleanPlayer=true;
    private static java.util.function.IntConsumer playerState;

    public static void connectPlayer(java.util.function.IntConsumer state) {
        playerState=state;
        state.accept(cleanPlayer ? 1 : 0);
    }

    static void refresh(View root,SharedPreferences p) {
        boolean clean=p.getBoolean("cleanPlayer",true);
        if(clean!=cleanPlayer) {
            cleanPlayer=clean;
            if(playerState!=null) playerState.accept(clean ? 1 : 0);
        }
        String ids=p.getString("tabOrder","0123");
        order=ids.length()==4 && ids.contains("0") && ids.contains("1") &&
            ids.contains("2") && ids.contains("3") ? ids : "0123";
        visibleTabs=p.getInt("visibleTabs",15)&15;
        if(visibleTabs==0) visibleTabs=15;
        hideTrackWave=p.getBoolean("hideTrackWave",false);
        visibleActions=(p.getBoolean("hideRepeat",false) ? 0 : 1)
            | (p.getBoolean("hideLyrics",false) ? 0 : 2)
            | (p.getBoolean("hideShuffle",false) ? 0 : 4);
        playerControls=hideTrackWave || visibleActions!=7;
        wheel=p.getBoolean("hideWheel",false);
        coverScale=p.getBoolean("waveCoverEnabled",false)?p.getInt("waveCoverScale",145):0;
        coverLift=Math.round(p.getInt("waveCoverLift",16)*root.getResources().getDisplayMetrics().density);
        if(!wheel) waveOffset=0;
        rewind=p.getBoolean("hideRewind",false);
        logo=p.getBoolean("hideLogo",false);
        hints=p.getBoolean("hideHints",false);
        tickets=p.getBoolean("hideTickets",false);
        ads=p.getBoolean("hideAds",false);
        lumen=p.getBoolean("hideLumen",false);
        enabled=playerControls || visibleTabs!=15 || !order.equals("0123") || rewind || wheel || logo || hints || tickets || ads || lumen;
        enabled|=coverScale>0 || p.getBoolean("spectrumEnabled",false);
        opacity(root,p);
        for(View v:scanned.keySet()) if(v!=null) v.invalidate();
        scanned.replaceAll((v,t) -> 0L);
        if(enabled) redraw(root.findViewById(0x7f0a01f0));
        Customizer.shortcut(root);
        redraw(root.findViewById(0x7f0a00d5));
        if(tickets || playerControls) redraw(root.findViewById(0x7f0a0724));
    }

    private static void redraw(View v) {
        if(v==null) return;
        v.invalidate();
        if(v instanceof android.view.ViewGroup) {
            android.view.ViewGroup group=(android.view.ViewGroup)v;
            for(int i=0;i<group.getChildCount();i++) redraw(group.getChildAt(i));
        }
    }

    static void opacity(View root,SharedPreferences p) {
        tabsOpacity=p.getInt("tabsOpacity",100);
        applyTabs(root);
    }

    static void applyTabs(View root) {
        View tabs=root.findViewById(0x7f0a00d5);
        if(tabs!=null) tabs.setAlpha(tabsOpacity/100f);
    }

    private static String markedTitle="",markedArtist="";
    private static final class Marker {
        float x,y;
        int scan;
    }
    private static int scan;
    private static final WeakHashMap<Node,Marker> stars=new WeakHashMap<>();
    private static android.graphics.Paint starPaint;
    private static final WeakHashMap<View,Long> inspected=new WeakHashMap<>();

    public static void markTrack(String title,String artist){
        if(markedTitle.equals(title)&&markedArtist.equals(artist))return;
        markedTitle=title;markedArtist=artist;
        for(Node n:stars.keySet())if(n!=null)n.ymcStar(0);
        stars.clear();
        for(View v:inspected.keySet())if(v!=null)v.postInvalidateOnAnimation();
        for(View v:scanned.keySet())if(v!=null)v.postInvalidateOnAnimation();
        scanned.replaceAll((view,time)->0L);
        inspected.clear();
    }
    private static boolean artistIn(Node n,String artist,int depth){
        String text=label(n,true);
        if(!artist.isEmpty()&&(text.equals(artist)||text.startsWith(artist+",")))return true;
        if(depth>0)for(Node child:n.o())if(artistIn(child,artist,depth-1))return true;
        return false;
    }
    static boolean titleMatch(String text,String title,String artist){
        return !title.isEmpty() && (text.equals(title)||text.equals(artist+" — "+title)
                ||text.equals(artist+" - "+title));
    }
    // Wave's merged semantics hide the text layout, but the measured title and
    // explicit badge are still separate children inside full-width wrappers.
    static int waveContentRight(Node n,int depth){
        if(depth<=0)return 0;
        int right=0;
        for(Node child:n.o()){
            int w=child.ymcWidth();
            if(w<=0||child.ymcHeight()<=0)continue;
            int edge=w>=n.ymcWidth()-1?waveContentRight(child,depth-1):w;
            if(edge>0)right=Math.max(right,child.ymcLeft()+edge);
        }
        return right;
    }
    private static Map<String,Set<String>> candidates=java.util.Collections.emptyMap();
    public static void searchMarkers(Map<String,Set<String>> rows){
        candidates=rows;
        for(View v:scanned.keySet())if(v!=null&&isSearch(v)){
            inspected.remove(v);
            scanned.put(v,0L);
            v.postInvalidateOnAnimation();
        }
    }
    private static boolean isSearch(View view){
        android.content.Context c=view.getContext();
        while(c instanceof android.content.ContextWrapper){
            if(c.getClass().getName().equals("ru.yandex.music.search.SearchActivity"))return true;
            c=((android.content.ContextWrapper)c).getBaseContext();
        }
        return false;
    }
    static float afterBadge(Node outer,Node host,float x,float y,float size){
        for(Node other:outer.o()){
            if(other==host||other.ymcWidth()<=0||other.ymcWidth()>size*1.6f
                    ||other.ymcHeight()>size*1.6f||other.ymcHeight()<size*.4f)continue;
            float dx=other.ymcLeft()-x;
            if(dx>=-size*.15f&&dx<size*.55f&&Math.abs(other.ymcTop()+other.ymcHeight()/2f-y+size*.35f)<size*.6f)
                return other.ymcLeft()+other.ymcWidth()+size*.1f;
        }
        return x;
    }
    private static void markRows(Node n,Node parent,Node grand,Node section,boolean player,boolean wave,boolean search,int width){
        String t=label(n,true);
        if(wave&&t.isEmpty())t=label(n,false);
        boolean match=titleMatch(t,markedTitle,markedArtist);
        Set<String> artists=search?candidates.get(t):null;
        if((match||artists!=null)&&!player&&!wave){
            boolean current=match;
            match=false;
            Node row=parent;
            for(int i=0;i<3;i++){
                if(row!=null&&row.ymcHeight()<=width*.32f){
                    if(current&&artistIn(row,markedArtist,3))match=true;
                    if(artists!=null)for(String artist:artists)if(artistIn(row,artist,3)){match=true;break;}
                    if(match)break;
                }
                row=i==0?grand:section;
            }
        }
        if(match&&n.ymcHeight()>0&&n.ymcWidth()>0){
            if(starPaint==null){
                starPaint=new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
                starPaint.setFakeBoldText(true);
            }
            float size=width*.045f,x,y;
            android.text.Layout layout=n.ymcTextLayout();
            if(layout!=null&&layout.getLineCount()>0){
                int last=layout.getLineCount()-1;
                size=layout.getPaint().getTextSize();
                x=layout.getLineRight(last);
                y=layout.getLineBaseline(last);
            }else if(wave){
                size=width*.039f;
                int edge=waveContentRight(n,6);
                if(edge>0){
                    x=edge;
                    y=n.ymcHeight()*.5f+size*.50f;
                }else{
                    starPaint.setTextSize(size);
                    float measured=starPaint.measureText(t);
                    x=(n.ymcWidth()+Math.min(width*.46f,measured*1.14f))/2;
                    y=n.ymcHeight()*.5f+size*.50f;
                }
            }else{
                size=Math.min(n.ymcHeight()*.8f,size);
                x=n.ymcWidth();y=n.ymcHeight()*.8f;
            }
            // A marquee clips to the title width. Paint on the enclosing row instead.
            Node host=n;
            if(!wave && x+size*.6f>n.ymcWidth()){
                for(Node outer:new Node[]{parent,grand,section}){
                    if(outer==null)break;
                    x+=host.ymcLeft(); y+=host.ymcTop();
                    x=afterBadge(outer,host,x,y,size);
                    host=outer;
                    if(x+size*.6f<=host.ymcWidth())break;
                }
            }
            Marker spot=stars.get(host);
            if(spot==null){spot=new Marker();stars.put(host,spot);}
            float left=x+size*(wave?.18f:.09f);
            if(wave&&left+size*.55f>host.ymcWidth()){
                // On narrow pills use a separate corner above a full-width title.
                left=Math.max(0,host.ymcWidth()-size*.65f);
                y=size*.77f;
            }
            if(spot.x!=left||spot.y!=y)host.ymcStar(0);
            spot.x=left;
            spot.y=y;
            spot.scan=scan;
            host.ymcStar(Math.max(1,Math.round(size)));
        }
        for(Node child:n.o())markRows(child,n,parent,grand,player,wave,search,width);
        Marker previous=stars.get(n);
        if(previous!=null&&previous.scan!=scan){
            stars.remove(n);
            n.ymcStar(0);
        }
    }
    public static void drawStar(android.graphics.Canvas c,Node n,int size){
        Marker spot=stars.get(n);
        if(spot==null)return;
        starPaint.setTextSize(size);
        starPaint.setColor(SmartTheme.searchColor());
        c.drawText("*",n.ymcLeft()+spot.x,n.ymcTop()+spot.y,starPaint);
    }

    public static void update(View owner,Node root) {
        Lyrics.startFrame(owner);
        Long previous=scanned.get(owner);

        long now=SystemClock.uptimeMillis();
        if (previous!=null && previous!=0 && now-Math.abs(previous)<180) {
            // LazyColumn can create new controls during any layout pass. Apply
            // their placement before this frame, even during the scan cooldown.
            if(playerOwners.containsKey(owner)) playerFrame(owner,root);
            if(previous>0) {
                owner.postInvalidateDelayed(185-(now-previous));
                scanned.put(owner,-previous);
            }
            return;
        }
        boolean wave=false,content=false,player=false,nav=false;
        for(ViewParent p=owner.getParent();p instanceof View;p=p.getParent()) {
            if(((View)p).getId()==0x7f0a00d5) nav=true;
            if(p instanceof Customizer) wave=true;
            if(((View)p).getId()==0x7f0a0724) player=true;
            if(((View)p).getId()==0x7f0a01f0) content=true;
        }
        boolean search=!player&&!wave&&!nav&&isSearch(owner);
        if(!nav && owner.getWidth()>0 && (search||!markedTitle.isEmpty())){
            Long last=inspected.get(owner);
            if(last==null||now-last>=120){
                inspected.put(owner,now);
                scan++;
                markRows(root,null,null,null,player,wave,search,owner.getWidth());

            }
        }
        if(!content && !wave && !player && !nav) return;
        if(tabsOpacity!=100) applyTabs(owner.getRootView());
        boolean active=nav ? visibleTabs!=15 || !order.equals("0123") :
                wave ? enabled : player || ads || lumen;
        if(!active && previous==null) return;
        scanned.put(owner,now);
        if(nav) navigation(root);
        else if(wave) slots(root,waveBottom(owner),owner);
        else if(player) {
            playerOwners.put(owner,Boolean.TRUE);
            concert(root);
            playerFrame(owner,root);
        }
        else banner(root,owner.getWidth(),owner.getResources().getDisplayMetrics().density,false);
        if(!active) scanned.remove(owner);
    }

    // Both layers fill the wave frame. The player sheet translates the tabs
    // offscreen, but their measured height already includes the system inset.
    static int waveBottom(View layer){
        View tabs=layer.getRootView().findViewById(0x7f0a00d5);
        int reserved=tabs==null?0:tabs.getMeasuredHeight();
        if(reserved<=0){
            android.view.WindowInsets insets=layer.getRootWindowInsets();
            reserved=layer.getResources().getDimensionPixelSize(0x7f07017d)
                +(insets==null?0:insets.getSystemWindowInsetBottom());
        }
        return Math.max(0,layer.getHeight()-reserved);
    }

    private static void navigation(Node parent) {
        List<Node> children=parent.o();
        if(children.size()==4 && parent.ymcWidth()>0) {
            Node[] tabs=new Node[4];
            for(Node child:children) {
                int id=(child.ymcLeft()+child.ymcWidth()/2)*4/parent.ymcWidth();
                if(id<0 || id>=4 || tabs[id]!=null || child.ymcWidth()<=0
                        || child.ymcWidth()>parent.ymcWidth()/4) return;
                tabs[id]=child;
            }
            distribute(tabs,order,visibleTabs,0,parent.ymcWidth());
            return;
        }
        for(Node c:children) navigation(c);
    }

    // Use the original placement as the reference so repeated passes never drift.
    private static void distribute(Node[] items,String ids,int mask,int left,int width) {
        int count=Integer.bitCount(mask),rank=0;
        for(int i=0;i<ids.length();i++) {
            int id=ids.charAt(i)-'0';
            Node item=items[id];
            boolean show=(mask&(1<<id))!=0;
            if(show) {
                int center=left+Math.round(width*(rank++ + .5f)/count);
                item.ymcMove(items.length<4 && count==items.length ? 0 :
                        center-item.ymcWidth()/2-item.ymcLeft());
            }
            item.ymcHide(!show);
        }
    }

    private static int actionMask(List<Node> actions) {
        if(actions.size()==3) return visibleActions;
        // Tracks without lyrics can omit the middle button entirely.
        int mask=0;
        for(int i=0;i<actions.size();i++) {
            String s=label(actions.get(i),false);
            int bit=s.contains("repeat") || s.contains("повтор") ? 1 :
                    s.contains("lyrics") || s.contains("текст") ? 2 :
                    s.contains("shuffle") || s.contains("перемеш") ? 4 : 7;
            if((visibleActions&bit)!=0) mask|=1<<i;
        }
        return mask;
    }

    private static boolean showingLyrics;

    public static void lyricsMode(boolean show) {
        if(showingLyrics==show) return;
        showingLyrics=show;
        Lyrics.mode(show);
        scanned.replaceAll((view,time) -> 0L);
    }
    private static final WeakHashMap<Node,Transport> transports=new WeakHashMap<>();

    private static Node child(Node n,int index) {
        return n!=null && n.o().size()>index ? n.o().get(index) : null;
    }

    // Follow the measured track row, including avatars and variable font sizes.
    // The lyrics action stays a native Compose button with its original hit area.
    private static boolean dock(View owner,Node parent,Node main,Node buttons,List<Node> actions,int mask,int space) {
        Node column=child(main,0),controls=child(column,1),track=child(controls,1);
        Node row=child(track,0);
        Node end=row==null ? null : child(row,row.o().size()-1);
        Node share=child(end,0);
        if(share==null || end.o().size()!=2 || actions.size()!=3 || main.ymcHeight()==0) return false;
        Node toggle=actions.get(1);
        boolean active=parent.ymcHeight()>parent.ymcWidth()
                && (mask&2)!=0 && share.ymcWidth()>0 && toggle.ymcWidth()>0;
        Transport state=transports.get(parent);
        if(state==null) {
            state=new Transport();
            transports.put(parent,state);
        }
        int base=main.ymcTop()+main.ymcHeight();
        boolean fallback=active&&!showingLyrics&&Lyrics.online()&&toggle.ymcDisabled();
        boolean lyrics=showingLyrics||Lyrics.previewing()||(fallback&&Lyrics.externalOpen());
        int remaining=lyrics ? 0 : mask&5;
        int free=Math.max(0,buttons.ymcTop()+buttons.ymcHeight()-base);
        // Only lyrics need the entire height. In cover mode share the
        // released space between artwork, transport and the bottom inset.
        int down=remaining==0 ? (lyrics ? free+space : (free+space)*2/5) : space/2;
        if(lyrics && active){
            android.view.WindowInsets insets=owner.getRootWindowInsets();
            int system=insets==null?0:insets.getSystemWindowInsetBottom();
            int height=Math.min(parent.ymcHeight(),owner.getHeight());
            down=Transport.lyricBottom(height,system,owner.getResources().getDisplayMetrics().density,
                base,base+down,cleanPlayer&&hideTrackWave)-base;
        }
        share.ymcHide(active);
        toggle.ymcCompact(active);
        toggle.ymcHide(fallback);
        // The native lyrics pill is wider than Share. Align its full touch
        // area with the start of the action group and keep More clear of it.
        Node more=child(end,1);
        int gutter=Math.max(0,(parent.ymcWidth()-row.ymcWidth())/2);
        int extra=Math.max(0,toggle.ymcWidth()-share.ymcWidth());
        int shift=Math.min(gutter, (extra+1)/2);
        more.ymcMove(active ? shift : 0);
        if(!active) {
            transports.remove(parent);
            controls.ymcShift(0);
            for(Node action:actions) action.ymcShift(0);
            return false;
        }
        Node strip=child(buttons,0);
        int center=parent.ymcWidth()/2-row.ymcWidth()/2+end.ymcLeft()+share.ymcWidth()/2+shift;
        Node last=actions.get(2);
        int inset=(strip.ymcWidth()-last.ymcLeft()-last.ymcWidth())/2;
        toggle.ymcMove(center-buttons.ymcLeft()-strip.ymcLeft()-inset-toggle.ymcLeft()-toggle.ymcWidth()/2);
        int y=main.ymcTop()+column.ymcTop()+controls.ymcTop()+track.ymcTop()+row.ymcTop()
                +end.ymcTop()+share.ymcTop()+share.ymcHeight()/2-buttons.ymcTop()
                -strip.ymcTop()-toggle.ymcTop()-toggle.ymcHeight()/2;
        buttons.ymcHide(false);
        // Keep the side actions on their own baseline only when requested.
        int rank=0,count=Integer.bitCount(remaining);
        for(int i=0;i<3;i+=2) {
            Node action=actions.get(i);
            boolean visible=(remaining&(1<<i))!=0;
            action.ymcHide(!visible);
            if(visible) {
                int width=strip.ymcWidth()-2*inset;
                int x=Math.round(width*(rank++ + .5f)/count);
                action.ymcMove(x-action.ymcWidth()/2-action.ymcLeft());
            }
            action.ymcShift(visible ? space-y-down : 0);
        }
        // Rebase the current frame against the latest native placement.
        // No animator can retain old nodes after recomposition.
        int dy=state.frame(lyrics,base+down,SystemClock.uptimeMillis())-base;
        position(main,controls,buttons,lyrics,y,dy);
        if(state.moving)owner.postInvalidateOnAnimation();
        if(fallback||lyrics){
            int middle=buttons.ymcTop()+strip.ymcTop()+toggle.ymcTop()+toggle.ymcHeight()/2+y+dy;
            Lyrics.anchor(parent);
            if(fallback)Lyrics.externalButton(owner,center,middle,toggle.ymcHeight());
            int top=main.ymcTop()+column.ymcTop(),gap=parent.ymcWidth()/16;
            int bottom=middle-Math.min(track.ymcHeight()/2,parent.ymcWidth()/10)-gap;
            child(column,0).ymcHide(lyrics&&Lyrics.prepare(owner,top+gap/2,bottom));
        }
        return true;
    }

    private static void position(Node main,Node controls,Node buttons,boolean lyrics,int y,int dy) {
        // Center the artwork in the space above the lowered track row.
        int artwork=lyrics ? dy : dy*2/5;
        main.ymcShift(artwork);
        controls.ymcShift(dy-artwork);
        buttons.ymcShift(y+dy);
    }

    private static void playerFrame(View owner,Node root){
        playerRows(owner,root);
        Lyrics.chrome(owner,root);
    }

    private static void playerRows(View owner,Node parent) {
        List<Node> children=parent.o();
        Node buttons=null,wave=null,main=null;
        if(children.size()>=2) {
            for(Node c:children) {
                Object type=c.ymcBlock();
                if(type!=null) type=type.toString();
                if("LOCAL_PLAYER_MAIN_SETTINGS_BUTTONS".equals(type)) buttons=c;
                if("LOCAL_PLAYER_WAVE_BUTTON".equals(type)) wave=c;
            }
        }
        if(buttons==null && wave==null) {
            for(Node c:children) playerRows(owner,c);
            return;
        }
        if(parent.ymcHeight()<owner.getHeight()/2)return;
        Lyrics.player(owner,parent);
        if(showingLyrics||Lyrics.previewing()||Lyrics.externalOpen())Lyrics.anchor(parent);
        if(!children.isEmpty()) main=children.get(0);
        Node column=child(main,0),cover=child(column,0),controls=child(column,1);
        Lyrics.controls(controls,buttons,wave);
        if(cover!=null && controls!=null && main!=buttons && main!=wave) {
            int top=main.ymcTop()+column.ymcTop();
            int gap=Math.max(1,parent.ymcWidth()/16);
            int extra=buttons!=null && (visibleActions&2)!=0 && child(buttons,0)!=null
                    && child(buttons,0).o().size()==3 ? Math.max(0,buttons.ymcTop()+buttons.ymcHeight()
                    -main.ymcTop()-main.ymcHeight()) : 0;
            if(!Lyrics.externalOpen()||showingLyrics)
                cover.ymcHide((showingLyrics||Lyrics.previewing()) && parent.ymcHeight()>parent.ymcWidth()
                        && Lyrics.prepare(owner,top+gap/2,top+controls.ymcTop()+extra-gap));
        }
        layoutActions(owner,parent,main,controls,buttons,wave);
    }

    private static void layoutActions(View owner,Node parent,Node main,Node controls,Node buttons,Node wave){
        int space=0;
        if(wave!=null) {
            wave.ymcHide(hideTrackWave);
            if(cleanPlayer && hideTrackWave && buttons!=null)
                space=Math.max(0,wave.ymcTop()+wave.ymcHeight()-buttons.ymcTop()-buttons.ymcHeight());
        }
        if(buttons!=null) {
            List<Node> actions=buttons.o().size()==1 ? buttons.o().get(0).o() : null;
            boolean known=actions!=null && !actions.isEmpty() && actions.size()<=3;
            int mask=known ? actionMask(actions) : visibleActions;
            if(known && main!=null && dock(owner,parent,main,buttons,actions,mask,space)) return;
            boolean empty=mask==0;
            buttons.ymcHide(empty);
            buttons.ymcShift(empty ? 0 : space);
            if(!empty && known) {
                Node first=actions.get(0),last=actions.get(actions.size()-1);
                int left=first.ymcLeft();
                int width=last.ymcLeft()+last.ymcWidth()-left;
                if(width>0) distribute(actions.toArray(new Node[0]),"012".substring(0,actions.size()),mask,left,width);
            }
            if(cleanPlayer && empty && main!=null) space+=Math.max(0,buttons.ymcTop()+buttons.ymcHeight()
                    -main.ymcTop()-main.ymcHeight());
        }
        if(main!=null && main!=buttons && main!=wave && main.ymcHeight()>parent.ymcWidth()/2) {
            transports.remove(parent);
            if(controls!=null)controls.ymcShift(0);
            main.ymcShift(space/2);
        }
    }

    // The mini-player and expanded player share this layout. Collapse only
    // the event slot and remove the decorative layers while the cap is compact.
    private static void concert(Node n) {
        Node message=null,glow=null,background=null,cap=null;
        for(Node c:n.o()) {
            Object slot=c.ymcSlot();
            if("InformerLayoutId".equals(slot)) message=c;
            else if("InformerGlowLayoutId".equals(slot)) glow=c;
            else if("CommonBackground".equals(slot)) background=c;
            else if("PlayerScreenBottomSheetCapLayoutId".equals(slot)) cap=c;
            else concert(c);
        }
        if(message==null) return;
        boolean hidden=tickets && (kind(message)&1)!=0;
        message.ymcCollapse(hidden);
        boolean compact=hidden && cap!=null && hasCarousel(cap);
        if(glow!=null) glow.ymcHide(compact);
        if(background!=null) background.ymcHide(compact);
    }

    private static boolean hasCarousel(Node n) {
        if("Center".equals(n.ymcSlot())) return true;
        for(Node c:n.o()) if(hasCarousel(c)) return true;
        return false;
    }

    private static String label(Node n,boolean text) {
        Object value=n.ymcLabel(text);
        if(value instanceof List && !((List<?>)value).isEmpty()) value=((List<?>)value).get(0);
        return value==null ? "" : value.toString().toLowerCase(Locale.ROOT).replace('\u00a0',' ').trim();
    }

    public static void scaleCover(android.graphics.Canvas canvas,Node n,int percent,int offset){
        canvas.save();
        float factor=percent*.01f;
        canvas.scale(factor,factor,n.ymcLeft()+n.ymcWidth()*.5f,n.ymcTop()+offset+n.ymcHeight()*.5f);
    }

    private static final class Artwork {
        Node node;
        int x,y;
        Artwork(Node n,int left,int top){node=n;x=left+n.ymcWidth()/2;y=top;}
    }
    private static final WeakHashMap<Node,Boolean> raised=new WeakHashMap<>();
    private static void collectArt(Node n,int x,int y,List<Artwork> covers,List<Artwork> titles){
        Object tag=n.ymcSlot();
        if(coverScale>0 && "ymcSoloCover".equals(tag) && n.ymcWidth()>0){
            covers.add(new Artwork(n,x,y));
        }else if(scaled.remove(n)!=null){
            n.ymcShift(0);n.ymcArt(0);
        }
        if("ymcWaveTitle".equals(tag))titles.add(new Artwork(n,x,y));
        else if(raised.remove(n)!=null)n.ymcShift(0);
        for(Node c:n.o())collectArt(c,x+c.ymcLeft(),y+c.ymcTop(),covers,titles);
    }

    private static void covers(Node root,int width,int above){
        List<Artwork> covers=new java.util.ArrayList<>(),titles=new java.util.ArrayList<>();
        collectArt(root,0,0,covers,titles);
        for(Artwork art:covers){
            Node n=art.node;
            int scale=Math.max(100,Math.min(coverScale,width*85/n.ymcWidth()));
            int lift=coverLift,margin=width/40;
            // Keep each title on its own carousel page, including during a swipe.
            Artwork title=null;
            for(Artwork t:titles)if(Math.abs(art.x-t.x)<=width/3 &&
                    (title==null||Math.abs(art.x-t.x)<Math.abs(art.x-title.x)))title=t;
            int extra=0;
            if(title!=null){
                extra=Math.max(0,title.y+title.node.ymcHeight()+margin-art.y);
                int free=Math.max(0,above+title.y-margin-extra);
                // On short screens reduce the manual lift first, then limit the scale.
                int height=Math.max(1,n.ymcHeight());
                scale=Math.min(scale,100+free/2*200/height);
                lift=Math.min(lift,Math.max(0,free-2*Math.round(height*(scale-100)*.005f)));
            }
            int half=Math.round(n.ymcHeight()*(scale-100)*.005f);
            n.ymcShift(-lift-half);
            n.ymcArt(scale);
            scaled.put(n,Boolean.TRUE);
            if(title!=null){
                title.node.ymcShift(-lift-2*half-extra);
                raised.put(title.node,Boolean.TRUE);
                titles.remove(title);
            }
        }
        for(Artwork title:titles)if(raised.remove(title.node)!=null)title.node.ymcShift(0);
    }

    private static void slots(Node n,int bottom,View owner) {
        Object id=n.ymcSlot();
        if("Wheel".equals(id)) n.ymcHide(wheel);
        else if("Header".equals(id)) {
            Node row=child(n,0),left=child(row,0);
            // In the native header the first action group holds Plus and
            // Rewind. The middle filter and search are separate siblings.
            boolean badges=left!=null && row.o().size()>=3 && left.ymcLeft()==0
                && left.ymcWidth()<n.ymcWidth()*.36f && left.ymcHeight()>0;
            branding(n,badges?left:null);
        }
        else if("WordsInWave".equals(id)) {
            n.ymcHide(hiddenWords(n));
        } else if(!"CarouselLayout".equals(id)) {
            Node carousel=null,words=null,header=null;
            for(Node child:n.o()) {
                Object slot=child.ymcSlot();
                if("CarouselLayout".equals(slot)) carousel=child;
                if("WordsInWave".equals(slot)) words=child;
                if("Header".equals(slot)) header=child;
                slots(child,bottom,owner);
            }
            if(carousel!=null && header!=null) {
                int top=carousel.ymcTop();
                int end=top+carousel.ymcHeight();
                if(words!=null && !hiddenWords(words))
                    end=Math.max(end,words.ymcTop()+words.ymcHeight());
                int dy=wheel ? Math.max(0,(header.ymcHeight()+bottom-top-end)/2) : 0;
                waveOffset=dy/(float)Math.max(1,n.ymcHeight());
                carousel.ymcShift(dy);
                if(coverScale>0 || !scaled.isEmpty() || !raised.isEmpty())
                    covers(carousel,n.ymcWidth(),top+dy-header.ymcTop()-header.ymcHeight());
                SpectrumView.bounds(owner,end+dy,bottom);
                if(words!=null) words.ymcShift(dy);
            }
        }
    }

    private static boolean hiddenWords(Node n) {
        int type=kind(n);
        return (type==0 && hints) || ((type&1)!=0 && tickets)
                || ((type&2)!=0 && lumen) || ((type&4)!=0 && ads);
    }

    // The Russian accessibility label uses either a short or a full year.
    private static final java.util.regex.Pattern RECAP_RU =
            java.util.regex.Pattern.compile("распаковка[ \u202f]+(?:20)?[0-9]{2}");

    private static void branding(Node n,Node badges) {
        String desc=label(n,false);
        boolean recap=desc.endsWith(" in rewind") || desc.startsWith("итоги года")
                || desc.startsWith("итоги 20") || desc.startsWith("мой 20")
                || (desc.startsWith("распаковка") && RECAP_RU.matcher(desc).matches());
        n.ymcHide((rewind && (n==badges || recap || desc.equals("плюс") || desc.equals("plus") || desc.equals("яндекс плюс")))
                || logo && (desc.equals("yandex music") || desc.equals("яндекс музыка")
                || desc.equals("яндекс.музыка")));
        for(Node child:n.o()) branding(child,badges);
    }

    private static int classify(String s) {
        int type=0;
        if(s.contains("билет") || s.startsWith("концерт ") || s.contains("tickets")
                || s.startsWith("concert on ")) type|=1;
        if(s.contains("люмен") || s.contains("lumen")) type|=2;
        if(s.equals("ad") || s.equals("реклама") || s.equals("advertisement")) type|=4;
        return type;
    }

    private static int kind(Node n) {
        int result=classify(label(n,true))|classify(label(n,false));
        for(Node child:n.o()) result|=kind(child);
        return result;
    }

    // Collapse the outer card, not the label or an image nested inside it.
    private static int banner(Node n,int width,float density,boolean inCard) {
        boolean card=!inCard && width>0 && n.ymcWidth()>=width*.86f
                && n.ymcHeight()>=density*100 && n.ymcHeight()<=density*380;
        int flags=0;
        if(inCard || card) {
            String text=label(n,true);
            if(text.equals("ad") || text.equals("реклама") || text.equals("advertisement")) flags|=4;
            if(text.contains("люменом") || text.equals("lumen") || text.equals("люмен")
                || text.contains("with lumen")) flags|=2;
        }
        for(Node child:n.o()) flags|=banner(child,width,density,inCard || card);
        n.ymcCollapse(card && ((ads && (flags&4)!=0) || (lumen && (flags&2)!=0)));
        return card ? 0 : flags;
    }
}
