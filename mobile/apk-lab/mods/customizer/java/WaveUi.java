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
        void ymcMove(int offset);
        void ymcShift(int offset);
        void ymcCollapse(boolean hidden);
        void ymcHide(boolean hidden);
    }

    private static final WeakHashMap<View,Long> scanned=new WeakHashMap<>();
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
        if (!enabled && previous==null && tabsOpacity==100) return;
        long now=SystemClock.uptimeMillis();
        if (previous!=null && previous!=0 && now-Math.abs(previous)<180) {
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
                wave ? enabled : player ? tickets || playerControls : ads || lumen;
        if(!active && previous==null) return;
        scanned.put(owner,now);
        if(nav) navigation(root);
        else if(wave) {
            View tabs=owner.getRootView().findViewById(0x7f0a00d5);
            slots(root,owner.getHeight()-(tabs==null ? 0 : tabs.getHeight()));
        }
        else if(player) { concert(root); playerRows(root); }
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

    private static void playerRows(Node parent) {
        List<Node> children=parent.o();
        Node buttons=null,wave=null,main=null;
        if(children.size()>=3) {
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
        if(main!=null && main!=buttons && main!=wave && main.ymcHeight()>parent.ymcWidth()/2)
            main.ymcShift(space/2);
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

    private static void branding(Node n) {
        String desc=label(n,false);
        boolean recap=desc.endsWith(" in rewind") || desc.startsWith("итоги года")
                || desc.startsWith("итоги 20") || desc.startsWith("мой 20");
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
