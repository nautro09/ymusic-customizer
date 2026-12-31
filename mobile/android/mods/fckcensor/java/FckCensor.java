package com.ymusic.lab;

import android.app.*;
import android.content.*;
import android.media.MediaMetadata;
import android.net.Uri;
import android.os.*;
import android.util.AtomicFile;
import android.widget.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.view.*;
import java.io.*;
import java.lang.ref.WeakReference;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;

public final class FckCensor {
    private static final Handler ui=new Handler(Looper.getMainLooper());
    private static final ExecutorService worker=Executors.newSingleThreadExecutor();
    private static final long TTL=600000;
    private static final Map<String,Catalog.Entry> known=new LinkedHashMap<String,Catalog.Entry>(256,.75f,true){
        protected boolean removeEldestEntry(Map.Entry<String,Catalog.Entry> item){return size()>8192;}
    };
    private static final Set<String> recent=new LinkedHashSet<>();
    private static WeakReference<Activity> screen=new WeakReference<>(null);
    private static WeakReference<TextView> status=new WeakReference<>(null);
    private static WeakReference<TrackPanel> panel=new WeakReference<>(null);
    private static String displayedId;
    private static SharedPreferences prefs;
    private static AtomicFile cache;
    private static volatile Catalog db=new Catalog();
    private static volatile int epoch;
    private static volatile boolean enabled;
    private static boolean loading,error;
    private static String song="",by="";
    // UI state only. The queue may ask for the next track before its metadata arrives.
    private static final Set<String> selectedSources=new LinkedHashSet<>();
    private static String playingId,metadataId;
    static boolean marked(String id){
        return enabled&&id!=null&&id.equals(playingId)&&selectedSources.contains(id)
                &&!prefs.getBoolean("except."+id,false);
    }
    private static final Runnable timer=()->{
        Activity a=screen.get();
        if(a!=null&&!a.isFinishing()&&a.getWindow().getDecorView().isShown())refresh(false);
    };
    public static void attach(Activity a){
        screen=new WeakReference<>(a);
        if(prefs==null){
            prefs=a.getSharedPreferences("ymc.fckcensor",0);
            cache=new AtomicFile(new File(a.getNoBackupFilesDir(),"fc-catalog-v2"));
            SharedPreferences.Editor edit=prefs.edit();
            for(String key:prefs.getAll().keySet()){
                if(key.startsWith("grant.")){
                    try{a.getContentResolver().releasePersistableUriPermission(Uri.parse(key.substring(6)),Intent.FLAG_GRANT_READ_URI_PERMISSION);}
                    catch(RuntimeException ignored){}
                }
                if(key.startsWith("grant.")||key.startsWith("track.")||key.startsWith("name.")||key.equals("pending")||key.equals("folder"))edit.remove(key);
            }
            edit.apply();
        }
        active(prefs.getBoolean("enabled",true)&&!prefs.getBoolean("removed",false));
    }
    public static void active(boolean on){
        if(prefs==null)return;
        if(enabled!=on){enabled=on;epoch++;loading=false;}
        if(on)refresh(false);
        else{selectedSources.clear();playingId=null;ui.removeCallbacks(timer);update();}
    }
    public static void clear(){
        active(false);
        db=new Catalog();
        synchronized(known){known.clear();recent.clear();}
        worker.execute(()->cache.delete());
    }
    private static Catalog download()throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(Catalog.DB).openConnection();
        c.setConnectTimeout(7000);c.setReadTimeout(12000);
        c.setInstanceFollowRedirects(false);c.setUseCaches(false);
        try{
            if(c.getResponseCode()!=200)throw new IOException();
            try(InputStream input=c.getInputStream();ByteArrayOutputStream buf=new ByteArrayOutputStream()){
                byte[] chunk=new byte[16384];
                for(int n;(n=input.read(chunk))!=-1;){
                    if(buf.size()+n>8*1024*1024)throw new IOException();
                    buf.write(chunk,0,n);
                }
                return Catalog.parse(buf.toString("UTF-8"));
            }
        }finally{c.disconnect();}
    }
    private static void refresh(boolean force){
        if(!enabled||loading)return;
        long age=System.currentTimeMillis()-prefs.getLong("updated",0);
        ui.removeCallbacks(timer);
        if(!force&&!db.entries.isEmpty()&&age>=0&&age<TTL){
            ui.postDelayed(timer,TTL-age);update();return;
        }
        int request=epoch;
        loading=true;error=false;update();
        worker.execute(()->{
            boolean failed=false,updated=false;
            Catalog next=db;
            if(next.entries.isEmpty())try(DataInputStream in=new DataInputStream(new BufferedInputStream(cache.openRead()))){
                next=Catalog.read(in);
                Catalog saved=next;
                ui.post(()->{if(request==epoch){db=saved;update();}});
            }catch(IOException ignored){}
            if(request!=epoch)return;
            if(force||next.legacy||next.entries.isEmpty()||age<0||age>=TTL){
                try{
                    next=download();
                    if(request!=epoch)return;
                    FileOutputStream stream=cache.startWrite();
                    try{
                        DataOutputStream out=new DataOutputStream(new BufferedOutputStream(stream));
                        next.write(out);out.flush();cache.finishWrite(stream);updated=true;
                    }catch(IOException failure){cache.failWrite(stream);throw failure;}
                }catch(Exception failure){failed=true;}
            }
            Catalog result=next;boolean problem=failed,written=updated;
            ui.post(()->{
                if(request!=epoch)return;
                db=result;loading=false;error=problem;
                if(written)prefs.edit().putLong("updated",System.currentTimeMillis()).apply();
                update();ui.postDelayed(timer,TTL);
            });
        });
    }
    public static void remember(String id,String title,String artist,String version){
        if(id==null||title==null||artist==null||prefs!=null&&!enabled)return;
        synchronized(known){
            Catalog.Entry previous=known.get(id);
            if(previous!=null&&title.equals(previous.title)&&artist.equals(previous.artist))return;
            Catalog.Entry e=new Catalog.Entry(id);
            e.title=title;e.artist=artist;
            known.put(id,e);
            if(db.entries.containsKey(id))scheduleMarkers();
        }
    }
    // A prepared item can belong to the next position in the queue.
    public static void prepared(String raw){
        if(!enabled)return;
        String id=EditionId.parse(raw);
        if(id==null)return;
        synchronized(known){
            recent.remove(id);recent.add(id);
            if(recent.size()>6)recent.remove(recent.iterator().next());
        }
        ui.post(FckCensor::update);
    }
    public static void metadata(MediaMetadata data){
        if(data==null)return;
        String title=data.getString(MediaMetadata.METADATA_KEY_TITLE);
        String artist=data.getString(MediaMetadata.METADATA_KEY_ARTIST);
        ui.post(()->{
            song=title==null?"":title;by=artist==null?"":artist;
            metadataId=EditionId.parse(data.getString(MediaMetadata.METADATA_KEY_MEDIA_ID));
            String next=current();
            if(playingId!=null&&!playingId.equals(next))selectedSources.remove(playingId);
            playingId=next;
            update();
        });
    }
    private static boolean hasReplacement(Catalog.Entry e){
        return e!=null&&e.url!=null&&!e.url.isEmpty();
    }
    // Yandex catalogue availability and our own playback source are separate.
    // A synthetic track can only be played when its replacement stream exists
    // and is allowed by the local mod state.
    static boolean sourceAvailable(Catalog.Entry e){
        return hasReplacement(e)&&(prefs==null||!prefs.getBoolean("except."+e.id,false));
    }
    // Called from the player's file-info path before the network request.
    public static String replacementUrl(String raw){
        if(!enabled||prefs==null)return null;
        String id=EditionId.parse(raw);
        if(id==null||prefs.getBoolean("except."+id,false))return null;
        Catalog.Entry e=db.entries.get(id);
        if(!hasReplacement(e))return null;
        ui.post(()->{
            if(!enabled)return;
            selectedSources.add(id);
            if(playingId==null)playingId=current();
            if(selectedSources.size()>8)selectedSources.remove(selectedSources.iterator().next());
            update();
        });
        android.util.Log.i("FckCensor","stream replacement "+id);
        return e.url;
    }
    private static boolean matches(Catalog.Entry e,String t,String a){
        return e!=null&&e.titleKey().equals(t)&&Catalog.key(e.artist.split(", ",2)[0]).equals(a);
    }
    static String current(){
        String t=Catalog.key(song),a=Catalog.key(by.split(", ",2)[0]);
        if(t.isEmpty()||a.isEmpty())return null;
        synchronized(known){
            if(metadataId!=null&&(matches(known.get(metadataId),t,a)||matches(db.entries.get(metadataId),t,a)))
                return metadataId;
            String match=null;
            for(String id:recent){
                if(!matches(known.get(id),t,a)&&!matches(db.entries.get(id),t,a))continue;
                if(match!=null)return null;
                match=id;
            }
            if(match!=null)return match;
            for(Catalog.Entry e:known.values()){
                if(!matches(e,t,a))continue;
                if(match!=null)return null;
                match=e.id;
            }
            return match;
        }
    }
    private static String label(){
        if(!enabled)return "Мод выключен";
        if(db.entries.isEmpty())return error?"База недоступна":"Загрузка базы…";
        String id=current();
        Catalog.Entry entry=id==null?null:db.entries.get(id);
        String state=id==null?"":prefs.getBoolean("except."+id,false)?" · Исключение":
            entry!=null?(hasReplacement(entry)?" · Замена доступна":" · Замена не найдена"):" · Вне базы";
        return db.entries.size()+" записей"+(error?" · Кэш":"")+state;
    }
    public static void bind(TextView text){status=new WeakReference<>(text);text.setText(label());}
    static Catalog catalog(){return enabled?db:null;}
    private static String publishedTitle="",publishedArtist="";
    private static Catalog indexed;
    private static final Runnable publishMarkers=()->{
        Map<String,Set<String>> rows=new HashMap<>();
        if(enabled)synchronized(known){
            for(Catalog.Entry e:known.values()){
                if(!sourceAvailable(db.entries.get(e.id)))continue;
                String artist=e.artist.split(", ",2)[0].toLowerCase(Locale.ROOT).trim();
                rows.computeIfAbsent(e.title.toLowerCase(Locale.ROOT).trim(),k->new HashSet<>()).add(artist);
            }
        }
        try{
            Class.forName("com.ymusic.lab.WaveUi").getMethod("searchMarkers",Map.class).invoke(null,rows);
        }catch(ReflectiveOperationException ignored){}
    };
    private static void scheduleMarkers(){
        ui.removeCallbacks(publishMarkers);
        ui.postDelayed(publishMarkers,50);
    }
    private static void update(){
        if(indexed!=catalog()){indexed=catalog();scheduleMarkers();}
        boolean show=marked(playingId);
        String t=show?song.toLowerCase(Locale.ROOT).trim():"";
        String a=show?by.split(", ",2)[0].toLowerCase(Locale.ROOT).trim():"";
        if(!t.equals(publishedTitle)||!a.equals(publishedArtist)){
            try{
                Class.forName("com.ymusic.lab.WaveUi").getMethod("markTrack",String.class,String.class).invoke(null,t,a);
                publishedTitle=t;publishedArtist=a;
            }catch(ReflectiveOperationException ignored){}
        }
        TextView text=status.get();
        if(text!=null&&text.isAttachedToWindow())text.setText(label());
        TrackPanel d=panel.get();
        if(d!=null&&d.isShowing()){
            if(!Objects.equals(displayedId,current()))d.dismiss();
            else d.render();
        }
    }
    private static class Sheet extends Dialog {
        final Context c;
        final int bg,surface,ink,muted,accent,onAccent,link;
        final LinearLayout body;
        final boolean dark;
        Sheet(Context context,boolean night,int color,boolean catalog){
            super(context,night?android.R.style.Theme_Material_Dialog:android.R.style.Theme_Material_Light_Dialog);
            requestWindowFeature(Window.FEATURE_NO_TITLE);
            c=getContext();
            dark=night;
            bg=dark?0xff1d1d20:0xffffffff;
            surface=dark?0xff2b2b30:0xfff1f1f5;
            ink=dark?0xfffafafa:0xff19191c;
            muted=dark?0xffb6b6bf:0xff626269;
            accent=color;
            onAccent=Color.luminance(color)>.2f?0xff101011:Color.WHITE;
            boolean readable=dark?Color.luminance(color)>.32f:Color.luminance(color)<.18f;
            link=readable?color:ink;
            body=group(true);
            body.setPadding(dp(20),dp(20),dp(20),dp(20));
            if(catalog)setContentView(body);
            else{
                ScrollView scroll=new ScrollView(c);
                scroll.addView(body);
                setContentView(scroll);
            }
            Window w=getWindow();
            w.setBackgroundDrawable(round(bg,28));
            w.getDecorView().setClipToOutline(true);
            w.setDimAmount(.56f);
            w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
            setCanceledOnTouchOutside(true);
            int width=c.getResources().getDisplayMetrics().widthPixels;
            w.setLayout(Math.min(width-dp(28),dp(460)),catalog?
                (int)(c.getResources().getDisplayMetrics().heightPixels*.77f):-2);
        }
        int dp(float v){return Math.round(v*c.getResources().getDisplayMetrics().density);}
        GradientDrawable round(int fill,int radius){
            GradientDrawable d=new GradientDrawable();
            d.setColor(fill);d.setCornerRadius(dp(radius));return d;
        }
        LinearLayout group(boolean vertical){
            LinearLayout b=new LinearLayout(c);
            b.setOrientation(vertical?LinearLayout.VERTICAL:LinearLayout.HORIZONTAL);
            if(!vertical)b.setGravity(Gravity.CENTER_VERTICAL);
            return b;
        }
        TextView text(String value,int size,int color,boolean bold){
            TextView t=new TextView(c);
            t.setText(value);t.setTextColor(color);t.setTextSize(size);
            if(bold)t.setTypeface(Typeface.DEFAULT_BOLD);
            return t;
        }
        void add(LinearLayout parent,View child,int gap){
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);
            lp.topMargin=dp(gap);parent.addView(child,lp);
        }
        void expand(LinearLayout parent,View child,int gap){
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,1);
            lp.setMarginStart(dp(gap));parent.addView(child,lp);
        }
        TextView action(String label,boolean primary,View.OnClickListener click){
            TextView t=text(label,15,primary?onAccent:ink,true);
            t.setGravity(Gravity.CENTER);
            t.setMinHeight(dp(48));t.setPadding(dp(8),dp(6),dp(8),dp(6));
            t.setBackground(new RippleDrawable(android.content.res.ColorStateList.valueOf(0x30888888),
                round(primary?accent:surface,25),null));
            t.setOnClickListener(click);
            return t;
        }
    }

    private static final class TrackPanel extends Sheet {
        final TextView info,title,artist,trackId,state;
        final ImageButton refreshButton;
        final Switch exclude;
        TrackPanel(Activity a,boolean night,int color,String selected){
            super(a,night,color,false);
            LinearLayout header=group(false);
            ImageView logo=new ImageView(c);
            try(InputStream stream=c.getAssets().open("fckcensor-badge.png")){
                logo.setImageBitmap(BitmapFactory.decodeStream(stream));
                header.addView(logo,dp(46),dp(46));
            }catch(IOException ignored){}
            LinearLayout meta=group(true);
            add(meta,text("F_ckCensor",21,ink,true),0);
            info=text("",13,muted,false);
            add(meta,info,3);
            expand(header,meta,12);
            refreshButton=new ImageButton(c){
                final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
                protected void onDraw(Canvas canvas){
                    super.onDraw(canvas);
                    canvas.translate(getWidth()/2f,getHeight()/2f);
                    p.setColor(link);p.setStyle(Paint.Style.STROKE);
                    p.setStrokeCap(Paint.Cap.ROUND);p.setStrokeWidth(dp(2));
                    int r=dp(8);
                    canvas.drawArc(-r,-r,r,r,0,315,false,p);
                    float x=r*.71f;
                    canvas.drawLine(x,-x,x,-x-dp(5),p);
                    canvas.drawLine(x,-x,x-dp(5),-x,p);
                }
            };
            refreshButton.setContentDescription("Обновить каталог");
            refreshButton.setBackground(new RippleDrawable(android.content.res.ColorStateList.valueOf(0x30888888),
                round(surface,24),null));
            refreshButton.setOnClickListener(v->refresh(true));
            header.addView(refreshButton,dp(48),dp(48));
            add(body,header,0);
            LinearLayout card=group(true);
            card.setBackground(round(surface,20));int pad=dp(16);
            card.setPadding(pad,pad,pad,pad);
            title=text("",19,ink,true);artist=text("",15,muted,false);
            trackId=text("",13,muted,false);state=text("",14,link,true);
            add(card,title,0);add(card,artist,2);add(card,trackId,5);add(card,state,12);
            exclude=new Switch(c);
            exclude.setText("Исключить этот трек");exclude.setTextSize(15);
            exclude.setSwitchPadding(dp(10));exclude.setTextColor(ink);exclude.setMinHeight(dp(52));
            int[][] states={{android.R.attr.state_checked},{}};
            exclude.setThumbTintList(new android.content.res.ColorStateList(states,new int[]{accent,muted}));
            exclude.setTrackTintList(new android.content.res.ColorStateList(states,new int[]{(accent&0xffffff)|0x66000000,0x55888888}));
            if(selected!=null){
                String key="except."+selected;
                exclude.setChecked(prefs.getBoolean(key,false));
                exclude.setOnCheckedChangeListener((v,on)->{
                    if(on)prefs.edit().putBoolean(key,true).apply();else prefs.edit().remove(key).apply();
                    scheduleMarkers();update();
                });
            }
            add(card,exclude,4);
            add(body,card,18);
            LinearLayout actions=group(false);
            expand(actions,action("Каталог",false,v->browse(c,dark,accent)),0);
            expand(actions,action("Готово",true,v->dismiss()),10);
            add(body,actions,16);
            render();
        }
        void render(){
            String id=current();
            Catalog.Entry entry=id==null?null:db.entries.get(id);
            long stamp=prefs.getLong("updated",0);
            String count=java.text.NumberFormat.getIntegerInstance(new Locale("ru")).format(db.entries.size());
            info.setText("В каталоге "+count+(loading?"\nОбновление…":error?"\nОшибка обновления":
                stamp==0?"":"\n"+android.text.format.DateFormat.format("dd.MM · HH:mm",stamp)));
            refreshButton.setEnabled(enabled&&!loading);
            refreshButton.setAlpha(refreshButton.isEnabled()?1f:.42f);
            title.setText(song.isEmpty()?"Нет данных о треке":song+(marked(id)?"*":""));
            artist.setText(by);artist.setVisibility(by.isEmpty()?View.GONE:View.VISIBLE);
            trackId.setText(id==null?"ID пока не определён":"ID "+id);
            boolean skipped=id!=null&&prefs.getBoolean("except."+id,false);
            boolean available=entry!=null&&hasReplacement(entry);
            state.setText(!enabled?"Мод выключен":id==null?"Ожидание данных":skipped?"Трек исключён":
                marked(id)?"Выбрана замена":available?"Замена доступна":loading?"Проверяем каталог…":error&&db.entries.isEmpty()?
                "Каталог недоступен":"Замена не найдена");
            state.setTextColor(enabled&&!skipped&&available?link:muted);
            exclude.setVisibility(entry!=null?View.VISIBLE:View.GONE);
            if(exclude.isChecked()!=skipped)exclude.setChecked(skipped);
        }
    }

    public static String menuName(){
        if(!enabled)return null;
        String id=current();
        return id!=null&&hasReplacement(db.entries.get(id))&&!prefs.getBoolean("except."+id,false)?"ymc_fc_match":"ymc_fc";
    }
    public static void open(){
        ui.post(()->{
            Activity a=screen.get();
            if(a==null||a.isFinishing())return;
            boolean night=(a.getResources().getConfiguration().uiMode&48)==32;
            int color=0xffffd633;
            try{
                int[] theme=(int[])Class.forName("com.ymusic.lab.Customizer")
                    .getMethod("moduleTheme",Context.class).invoke(null,a);
                night=theme[0]!=0;color=theme[1];
            }catch(ReflectiveOperationException ignored){}
            manage(night,color);
        });
    }
    public static void manage(boolean dark,int color){
        Activity a=screen.get();
        if(a==null||a.isFinishing())return;
        displayedId=current();
        TrackPanel d=new TrackPanel(a,dark,color,displayedId);
        panel=new WeakReference<>(d);
        d.show();
    }
    private static Catalog.Entry describe(Catalog.Entry e){
        synchronized(known){
            Catalog.Entry observed=known.get(e.id);
            return observed==null?e:observed;
        }
    }
    private static void browse(Context context,boolean dark,int color){
        browse(context,dark,color,"",0);
    }
    static void browse(Context context,boolean dark,int color,String term,int initialField){
        if(!enabled)return;
        Sheet sheet=new Sheet(context,dark,color,true);
        Context c=sheet.c;
        LinearLayout box=sheet.body;
        sheet.add(box,sheet.text("Каталог",23,sheet.ink,true),0);
        EditText query=new EditText(c);
        query.setHint("ID, трек, артист или альбом");query.setSingleLine(true);
        query.setTextSize(15);query.setTextColor(sheet.ink);query.setHintTextColor(sheet.muted);
        query.setBackground(sheet.round(sheet.surface,24));
        query.setPadding(sheet.dp(16),0,sheet.dp(16),0);query.setMinHeight(sheet.dp(48));
        sheet.add(box,query,14);
        Spinner mode=new Spinner(c);
        mode.setAdapter(new ArrayAdapter<>(c,android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Все записи","Избранное на устройстве","У текущего исполнителя","Исключения","По исполнителю","По альбому","По названию трека"}));
        box.addView(mode);
        ListView list=new ListView(c);box.addView(list,new LinearLayout.LayoutParams(-1,0,1));
        ArrayList<String> ids=new ArrayList<>();
        ArrayAdapter<String> rows=new ArrayAdapter<>(c,android.R.layout.simple_list_item_1);
        list.setAdapter(rows);
        String now=current();
        String lead=Catalog.key(by.split(", ",2)[0]);
        List<Catalog.Entry> ordered=new ArrayList<>(db.entries.values());
        if(now!=null&&db.entries.containsKey(now)){Catalog.Entry e=db.entries.get(now);ordered.remove(e);ordered.add(0,e);}
        Map<String,String> labels=new HashMap<>();
        Map<String,String[]> keys=new HashMap<>();
        for(Catalog.Entry e:ordered){
            Catalog.Entry seen=describe(e);
            String name=seen.title.isEmpty()?e.title:seen.title;
            String artist=seen.artist.isEmpty()?e.artist:seen.artist;
            String label=(name.isEmpty()?"ID "+e.id:name)+(marked(e.id)?"*":"")
                    +(artist.isEmpty()?"":" · "+artist);
            labels.put(e.id,label);
            keys.put(e.id,new String[]{Catalog.key(label+" "+e.display()+" "+e.album+" "+e.id),
                    Catalog.key(artist+" "+e.artist),Catalog.key(e.album),Catalog.key(name+" "+e.title)});
        }
        ordered.sort(Comparator.comparingInt(e->e.id.equals(now)?0:labels.get(e.id).startsWith("ID ")?2:1));
        Runnable filter=()->{
            String[] parts=query.getText().toString().trim().split("\\s+");
            for(int i=0;i<parts.length;i++)parts[i]=Catalog.key(parts[i]);
            ids.clear();rows.setNotifyOnChange(false);rows.clear();
            int choice=mode.getSelectedItemPosition();
            outer:for(Catalog.Entry e:ordered){
                String field=keys.get(e.id)[choice<4?0:choice-3];
                if(field.isEmpty())continue;
                for(String part:parts)if(!field.contains(part))continue outer;
                boolean excluded=prefs.getBoolean("except."+e.id,false);
                if(choice==1&&!prefs.getBoolean("saved."+e.id,false))continue;
                if(choice==2&&(lead.isEmpty()||!Catalog.key(describe(e).artist.split(", ",2)[0]).equals(lead)))continue;
                if(choice==3&&!excluded)continue;
                ids.add(e.id);
                rows.add((excluded?"− ":e.id.equals(now)?"★ ":"")+labels.get(e.id)
                        +(e.album.isEmpty()?"":"\n"+e.album));
            }
            rows.notifyDataSetChanged();
        };
        mode.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener(){
            public void onItemSelected(AdapterView<?> v,android.view.View row,int pos,long id){filter.run();}
            public void onNothingSelected(AdapterView<?> v){}
        });
        query.addTextChangedListener(new android.text.TextWatcher(){
            public void beforeTextChanged(CharSequence s,int a,int b,int n){}
            public void onTextChanged(CharSequence s,int a,int b,int n){}
            public void afterTextChanged(android.text.Editable s){filter.run();}
        });
        list.setOnItemClickListener((v,row,i,n)->{
            String id=ids.get(i),key="except."+id;
            Catalog.Entry e=db.entries.get(id);
            boolean excluded=prefs.getBoolean(key,false);
            String savedKey="saved."+id;
            boolean saved=prefs.getBoolean(savedKey,false);
            Sheet item=new Sheet(c,dark,color,false);
            item.add(item.body,item.text(labels.get(id),20,item.ink,true),0);
            item.add(item.body,item.text("ID "+id+(e==null||e.album.isEmpty()?"":"\n"+e.album)
                +(e==null||e.ms<=0?"":" · "+e.ms/1000+" с"),14,item.muted,false),6);
            item.add(item.body,item.action(excluded?"Убрать исключение":"Исключить",true,button->{
                    if(excluded)prefs.edit().remove(key).apply();else prefs.edit().putBoolean(key,true).apply();
                    item.dismiss();
                    filter.run();scheduleMarkers();update();
                }),18);
            item.add(item.body,item.action(saved?"Из избранного":"В избранное",false,button->{
                    if(saved)prefs.edit().remove(savedKey).apply();else prefs.edit().putBoolean(savedKey,true).apply();
                    filter.run();item.dismiss();
                }),8);
            item.add(item.body,item.action("Закрыть",false,button->item.dismiss()),8);
            item.show();
        });
        mode.setSelection(initialField);
        query.setText(term);
        filter.run();
        sheet.add(box,sheet.action("Назад",true,button->sheet.dismiss()),10);
        sheet.show();
    }
}
