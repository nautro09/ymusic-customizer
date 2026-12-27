package com.ymusic.lab;

import android.content.SharedPreferences;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewParent;
import java.util.List;
import java.util.Locale;
import java.util.WeakHashMap;

/** Local display preferences. Inspect only Music UI labels and layout slots. */
public final class WaveUi {
    public interface Node {
        List<Node> o(); // LayoutNode.getChildren
        Object ymcSlot();
        Object ymcLabel(boolean text);
        int ymcWidth();
        int ymcHeight();
        int ymcTop();
        int ymcLeft();
        Object ymcBlock();
        void ymcCompact(boolean compact);
        void ymcMove(int offset);
        void ymcShift(int offset);
        void ymcCollapse(boolean hidden);
        void ymcHide(boolean hidden);
    }

    private static final WeakHashMap<View,Long> scanned=new WeakHashMap<>();
    private static final WeakHashMap<View,Boolean> playerOwners=new WeakHashMap<>();
    private static boolean wheel,logo,rewind,hints,tickets,ads,lumen,enabled;
    static volatile float waveOffset;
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
        if(!wheel) waveOffset=0;
        rewind=p.getBoolean("hideRewind",false);
        logo=p.getBoolean("hideLogo",false);
        hints=p.getBoolean("hideHints",false);
        tickets=p.getBoolean("hideTickets",false);
        ads=p.getBoolean("hideAds",false);
        lumen=p.getBoolean("hideLumen",false);
        enabled=playerControls || visibleTabs!=15 || !order.equals("0123") || rewind || wheel || logo || hints || tickets || ads || lumen;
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

    public static void update(View owner,Node root) {
        Long previous=scanned.get(owner);

        long now=SystemClock.uptimeMillis();
        if (previous!=null && previous!=0 && now-Math.abs(previous)<180) {
            // LazyColumn can create new controls during any layout pass. Apply
            // their placement before this frame, even during the scan cooldown.
            if(playerOwners.containsKey(owner)) playerRows(root);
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
        if(!content && !wave && !player && !nav) return;
        if(tabsOpacity!=100) applyTabs(owner.getRootView());
        boolean active=nav ? visibleTabs!=15 || !order.equals("0123") :
                wave ? enabled : player || ads || lumen;
        if(!active && previous==null) return;
        scanned.put(owner,now);
        if(nav) navigation(root);
        else if(wave) {
            View tabs=owner.getRootView().findViewById(0x7f0a00d5);
            slots(root,owner.getHeight()-(tabs==null ? 0 : tabs.getHeight()));
        }
        else if(player) {
            playerOwners.put(owner,Boolean.TRUE);
            concert(root);
            playerRows(root);
        }
        else banner(root,owner.getWidth(),owner.getResources().getDisplayMetrics().density,false);
        if(!active) scanned.remove(owner);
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
        scanned.replaceAll((view,time) -> 0L);
    }
    private static final WeakHashMap<Node,Transport> transports=new WeakHashMap<>();

    private static final class Transport {
        boolean lyrics;
        int bottom;
        android.animation.ValueAnimator animation;
    }

    private static Node child(Node n,int index) {
        return n!=null && n.o().size()>index ? n.o().get(index) : null;
    }

    // Follow the measured track row, including avatars and variable font sizes.
    // The lyrics action stays a native Compose button with its original hit area.
    private static boolean dock(Node parent,Node main,Node buttons,List<Node> actions,int mask,int space) {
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
        int remaining=showingLyrics ? 0 : mask&5;
        int free=Math.max(0,buttons.ymcTop()+buttons.ymcHeight()-base);
        // Only lyrics need the entire height. In cover mode share the
        // released space between artwork, transport and the bottom inset.
        int down=remaining==0 ? (showingLyrics ? free+space : (free+space)*2/5) : space/2;
        boolean lyrics=showingLyrics;
        int target=base+down;
        share.ymcHide(active);
        toggle.ymcCompact(active);
        // The native lyrics pill is wider than Share. Align its full touch
        // area with the start of the action group and keep More clear of it.
        Node more=child(end,1);
        int gutter=Math.max(0,(parent.ymcWidth()-row.ymcWidth())/2);
        int extra=Math.max(0,toggle.ymcWidth()-share.ymcWidth());
        int shift=Math.min(gutter, (extra+1)/2);
        more.ymcMove(active ? shift : 0);
        if(!active) {
            if(state.animation!=null) state.animation.cancel();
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
        toggle.ymcHide(false);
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
        if(state.lyrics!=lyrics && state.bottom!=0 && state.bottom!=target) {
            int from=state.bottom-base;
            if(state.animation!=null && state.animation.isRunning()) {
                from=(Integer)state.animation.getAnimatedValue();
                state.animation.cancel();
            }

            android.animation.ValueAnimator motion=android.animation.ValueAnimator.ofInt(from,down);
            motion.setDuration(330);
            motion.setInterpolator(new android.view.animation.PathInterpolator(.2f,0f,0f,1f));
            motion.addUpdateListener(a -> {
                int dy=(Integer)a.getAnimatedValue();
                position(main,controls,buttons,lyrics,y,dy);
            });
            motion.addListener(new android.animation.AnimatorListenerAdapter() {
                public void onAnimationEnd(android.animation.Animator a) {
                    motion.removeAllUpdateListeners();
                    motion.removeAllListeners();
                }
            });
            state.animation=motion;
            motion.start();
        }
        state.bottom=target;
        state.lyrics=lyrics;
        if(state.animation==null || !state.animation.isRunning())
            position(main,controls,buttons,lyrics,y,down);
        return true;
    }

    private static void position(Node main,Node controls,Node buttons,boolean lyrics,int y,int dy) {
        // Center the artwork in the space above the lowered track row.
        int artwork=lyrics ? dy : dy*2/5;
        main.ymcShift(artwork);
        controls.ymcShift(dy-artwork);
        buttons.ymcShift(y+dy);
    }

    private static void playerRows(Node parent) {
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
            for(Node c:children) playerRows(c);
            return;
        }
        if(!children.isEmpty()) main=children.get(0);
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
            if(known && main!=null && dock(parent,main,buttons,actions,mask,space)) return;
            boolean empty=mask==0;
            buttons.ymcHide(empty);
            Transport motion=transports.get(parent);
            if(motion==null || motion.animation==null || !motion.animation.isRunning())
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
            Transport state=transports.get(parent);
            if(state==null || state.animation==null || !state.animation.isRunning()) main.ymcShift(space/2);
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

    private static void slots(Node n,int bottom) {
        Object id=n.ymcSlot();
        if("Wheel".equals(id)) n.ymcHide(wheel);
        else if("Header".equals(id)) branding(n);
        else if("WordsInWave".equals(id)) {
            n.ymcHide(hiddenWords(n));
        } else if(!"CarouselLayout".equals(id)) {
            Node carousel=null,words=null,header=null;
            for(Node child:n.o()) {
                Object slot=child.ymcSlot();
                if("CarouselLayout".equals(slot)) carousel=child;
                if("WordsInWave".equals(slot)) words=child;
                if("Header".equals(slot)) header=child;
                slots(child,bottom);
            }
            if(carousel!=null && header!=null) {
                int top=carousel.ymcTop();
                int end=top+carousel.ymcHeight();
                if(words!=null && !hiddenWords(words))
                    end=Math.max(end,words.ymcTop()+words.ymcHeight());
                int dy=wheel ? Math.max(0,(header.ymcHeight()+bottom-top-end)/2) : 0;
                waveOffset=dy/(float)Math.max(1,n.ymcHeight());
                carousel.ymcShift(dy);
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

    private static void branding(Node n) {
        String desc=label(n,false);
        boolean recap=desc.endsWith(" in rewind") || desc.startsWith("итоги года")
                || desc.startsWith("итоги 20") || desc.startsWith("мой 20")
                || (desc.startsWith("распаковка") && RECAP_RU.matcher(desc).matches());
        n.ymcHide((rewind && recap) || logo && (desc.equals("yandex music") || desc.equals("яндекс музыка")
                || desc.equals("яндекс.музыка")));
        for(Node child:n.o()) branding(child);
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
