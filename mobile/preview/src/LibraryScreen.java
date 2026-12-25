package local.ymusic.customizer.preview;

import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.os.Handler;
import android.os.Looper;
import android.text.*;
import android.view.*;
import android.view.inputmethod.InputMethodManager;
import android.widget.*;
import org.json.*;
import java.util.ArrayList;
import java.util.List;
import static local.ymusic.customizer.preview.MusicUi.*;

/** Search and collection share a recyclable list. Results always come from the service. */
final class LibraryScreen extends LinearLayout {
    private static final class Entry {
        final String id,title,subtitle,image,kind;
        final boolean menu;
        Entry(JSONObject value) {
            id=value.optString("id");
            title=value.optString("title");
            subtitle=value.optString("subtitle");
            image=value.optString("image");
            kind=value.optString("kind");
            menu=value.optBoolean("menu");
        }
        Entry(String heading) {
            id="";title=heading;subtitle="";image="";kind="heading";menu=false;
        }
    }

    private final Activity host;
    private final boolean search;
    private final Artwork artwork;
    private final Transport.Commands commands;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final List<Entry> entries=new ArrayList<>();
    private final ListView list;
    private final BaseAdapter adapter;
    private final LinearLayout filters;
    private final EditText input;
    private final LinearLayout header;
    private PlayerTheme theme;
    private final TextView status;
    private String listSignature="",filterSignature="";
    private boolean applying;
    private String pendingQuery;
    private long querySent;
    private final Runnable submit=this::submitQuery;

    LibraryScreen(Activity activity, boolean search, Artwork artwork, Transport.Commands commands){
        super(activity);
        host=activity;
        this.search=search;
        this.artwork=artwork;
        this.commands=commands;
        setOrientation(VERTICAL);
        setPadding(dp(host,16),dp(host,8),dp(host,16),0);
        setFocusableInTouchMode(true);

        header=stack(host,HORIZONTAL);
        TextView heading=label(host,search?"Поиск":"Коллекция",30,Screen.WHITE,true);
        heading.setGravity(Gravity.START);
        add(header,heading,0,54,1);
        if(!search)add(header,icon(host,R.drawable.ic_search,"Найти музыку",Screen.WHITE,0,()->commands.send("nav","/search")),46,48,0);
        add(header,icon(host,R.drawable.ic_tune,"Customizer",Screen.WHITE,0,()->commands.send("settings",null)),46,48,0);
        add(this,header,MATCH,54,0);

        if(search){
            LinearLayout field=stack(host,HORIZONTAL);
            surface(field,0xff23242a,17);
            add(field,icon(host,R.drawable.ic_search,"Выполнить поиск",Screen.GREY,0,this::submitQuery),44,48,0);
            input=new EditText(host);
            input.setSingleLine(true);
            input.setTextColor(Screen.WHITE);
            input.setHintTextColor(Screen.GREY);
            input.setHint("Трек, артист или альбом");
            input.setTextSize(16);
            input.setBackgroundColor(Color.TRANSPARENT);
            input.setPadding(0,0,0,0);
            input.setInputType(android.text.InputType.TYPE_CLASS_TEXT);
            input.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_SEARCH);
            add(field,input,0,50,1);
            TextView clear=label(host,"×",26,Screen.GREY,false);
            clear.setContentDescription("Очистить запрос");
            clear.setOnClickListener(v->input.setText(""));
            add(field,clear,42,50,0);
            add(this,field,MATCH,52,0);
            input.addTextChangedListener(new TextWatcher(){
                public void beforeTextChanged(CharSequence s,int start,int count,int after){}
                public void onTextChanged(CharSequence s,int start,int before,int count){
                    if(applying)return;
                    pendingQuery=s.toString();
                    querySent=android.os.SystemClock.uptimeMillis();
                    status.setText("Поиск…");
                    entries.clear();adapter.notifyDataSetChanged();
                    handler.removeCallbacks(submit);
                    handler.postDelayed(submit,320);
                }
                public void afterTextChanged(Editable s){}
            });
            input.setOnEditorActionListener((v,id,event)->{
                submitQuery();
                dismissKeyboard();
                return true;
            });
            HorizontalScrollView strip=new HorizontalScrollView(host);
            strip.setHorizontalScrollBarEnabled(false);
            filters=stack(host,HORIZONTAL);
            strip.addView(filters);
            add(this,strip,MATCH,46,0);
        } else {input=null;filters=null;}
        status=label(host,"",14,Screen.GREY,false);
        status.setGravity(Gravity.START);
        status.setPadding(0,dp(host,6),0,dp(host,6));
        add(this,status,MATCH,WRAP,0);
        list=new ListView(host);
        list.setDivider(null);
        list.setSelector(new android.graphics.drawable.ColorDrawable(Color.TRANSPARENT));
        list.setClipToPadding(false);
        adapter=new BaseAdapter(){
            @Override public int getCount(){return entries.size();}
            @Override public Entry getItem(int position){return entries.get(position);}
            @Override public long getItemId(int position){return position;}
            @Override public View getView(int position,View recycled,ViewGroup parent){
                Entry entry=getItem(position);
                Row row=recycled instanceof Row?(Row)recycled:new Row(host);
                row.bind(entry);
                return row;
            }
        };
        list.setAdapter(adapter);
        list.setOnItemClickListener((parent,v,position,id)->{
            Entry entry=entries.get(position);
            if(!entry.id.isEmpty()){dismissKeyboard();commands.send("itemOpen",entry.id);}
        });
        add(this,list,MATCH,0,1);
        requestFocus();
    }

    private void submitQuery(){
        if(input==null)return;
        handler.removeCallbacks(submit);
        pendingQuery=input.getText().toString();
        querySent=android.os.SystemClock.uptimeMillis();
        commands.send("query",pendingQuery);
    }
    void dismissKeyboard(){
        if(input!=null&&input.hasFocus()){
            ((InputMethodManager)host.getSystemService(Context.INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(input.getWindowToken(),0);
            requestFocus();
        }
    }
    boolean back(){
        if(input!=null&&input.hasFocus()){dismissKeyboard();return true;}
        return false;
    }

    private String translated(String value){
        switch(value){
            case "My Favorites":return "Мне нравится";
            case "Favorite Artists":return "Любимые исполнители";
            case "My Playlists":return "Мои плейлисты";
            case "Top":return "Все";
            case "Tracks":return "Треки";
            case "Artists":return "Исполнители";
            case "Albums":return "Альбомы";
            case "Playlists":return "Плейлисты";
            case "My Vibe":return "Моя волна";
            case "Podcasts":return "Подкасты";
            case "Audiobooks":return "Аудиокниги";
            case "Concerts":return "Концерты";
            default:return value;
        }
    }
    void applyTheme(PlayerTheme next){
        theme=next;
        theme.foreground(header,theme.text);
        theme.foreground(status,theme.text);
        if(input!=null){
            theme.card((View)input.getParent());
            input.setHintTextColor((theme.panelText&0xffffff)|0x99000000);
            filterSignature="";
        }
        adapter.notifyDataSetChanged();
    }

    private void bindFilters(JSONArray tabs){
        if(tabs==null)return;
        String signature=tabs.toString();
        if(signature.equals(filterSignature))return;
        filterSignature=signature;
        filters.removeAllViews();
        for(int i=0;i<tabs.length();i++){
            JSONObject tab=tabs.optJSONObject(i);
            if(tab==null)continue;
            String name=tab.optString("label");
            boolean active=tab.optBoolean("selected");
            TextView chip=label(host,translated(name),14,active?Color.BLACK:Screen.WHITE,true);
            chip.setPadding(dp(host,16),0,dp(host,16),0);
            if(theme==null)surface(chip,active?Screen.GOLD:0xff23242a,20);
            else{
                theme.foreground(chip,active?theme.onAccent:theme.panelText);
                surface(chip,active?theme.accent:theme.panel,theme.radius);
            }
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(WRAP,dp(host,36));
            lp.rightMargin=dp(host,6);
            filters.addView(chip,lp);
            chip.setOnClickListener(v->commands.send("filter",name));
        }
    }

    void bind(PlaybackState state){
        JSONObject data=state.library;
        if(data==null)return;
        String query=data.optString("query");
        if(search){
            if(pendingQuery!=null){
                if(!query.equals(pendingQuery)||android.os.SystemClock.uptimeMillis()-querySent<420)return;
                pendingQuery=null;
            }
            if(!input.getText().toString().equals(query)){
                applying=true;input.setText(query);input.setSelection(query.length());applying=false;
            }
            bindFilters(data.optJSONArray("tabs"));
        }
        JSONArray items=data.optJSONArray("items"),sections=data.optJSONArray("sections");
        String signature=(items==null?"":items.toString())+(sections==null?"":sections.toString());
        if(signature.equals(listSignature))return;
        listSignature=signature;
        int first=list.getFirstVisiblePosition();
        View firstView=list.getChildAt(0);
        int offset=firstView==null?0:firstView.getTop();
        entries.clear();
        List<Entry> cards=new ArrayList<>(),headers=new ArrayList<>();
        if(items!=null)for(int i=0;i<items.length();i++)if(items.optJSONObject(i)!=null)cards.add(new Entry(items.optJSONObject(i)));
        if(sections!=null)for(int i=0;i<sections.length();i++)if(sections.optJSONObject(i)!=null)headers.add(new Entry(sections.optJSONObject(i)));
        if(search){
            entries.addAll(cards);
        }else{
            for(Entry header:headers){
                entries.add(header);
                String title=header.title.toLowerCase(java.util.Locale.ROOT);
                String kind=title.contains("favorite")&&title.contains("artist")||title.contains("исполнител")?"artist":
                    title.contains("favorite")||title.contains("нравится")?"track":
                    title.contains("playlist")||title.contains("плейлист")?"playlist":"";
                int count=0;
                for(Entry card:cards)if(card.kind.equals(kind)&&count++<6)entries.add(card);
            }
            if(headers.isEmpty())entries.addAll(cards);
        }
        status.setText(entries.isEmpty()?search?(query.isEmpty()?"Введите название или исполнителя":"Результаты пока не найдены"):"Коллекция загружается…":search&&query.isEmpty()?"Популярное сейчас":"");
        status.setVisibility(status.length()>0?VISIBLE:GONE);
        adapter.notifyDataSetChanged();
        if(!entries.isEmpty())list.setSelectionFromTop(Math.min(first,entries.size()-1),offset);
    }

    @Override protected void onDetachedFromWindow(){
        handler.removeCallbacks(submit);
        super.onDetachedFromWindow();
    }

    private final class Row extends LinearLayout {
        final ImageView image;
        final TextView title,subtitle;
        final ImageButton more;
        Row(Context c){
            super(c);
            setGravity(Gravity.CENTER_VERTICAL);
            setPadding(0,dp(c,6),0,dp(c,6));
            image=add(this,image(c,12),56,56,0);
            LinearLayout words=stack(c,VERTICAL);
            words.setPadding(dp(c,12),0,0,0);
            title=add(words,label(c,"",17,Screen.WHITE,true),MATCH,WRAP,0);
            subtitle=add(words,label(c,"",14,Screen.GREY,false),MATCH,WRAP,0);
            title.setGravity(Gravity.START);subtitle.setGravity(Gravity.START);
            add(this,words,0,WRAP,1);
            more=add(this,icon(c,R.drawable.ic_more,"Меню",Screen.GREY,0,()->{}),44,48,0);
        }
        void bind(Entry entry){
            boolean section=entry.kind.equals("section");
            title.setText(translated(entry.title));
            title.setTextSize(section?22:17);
            subtitle.setText(entry.subtitle.replace(" tracks"," треков"));
            subtitle.setVisibility(entry.subtitle.isEmpty()?GONE:VISIBLE);
            artwork.bind(image,entry.image,section?R.drawable.ic_heart:R.drawable.ic_music);
            more.setVisibility(entry.menu||section?VISIBLE:GONE);
            more.setFocusable(false);
            more.setImageResource(section?R.drawable.ic_next:R.drawable.ic_more);
            more.setContentDescription(section?"Открыть раздел":"Меню трека");
            more.setOnClickListener(v->{dismissKeyboard();commands.send(section?"itemOpen":"itemMenu",entry.id);});
            setOnClickListener(v->{if(!entry.id.isEmpty()){dismissKeyboard();commands.send("itemOpen",entry.id);}});
            setMinimumHeight(dp(host,section?88:70));
            if(theme==null)surface(this,section?0xff191a20:0,14);
            else{
                theme.artwork(image,true);
                theme.foreground(this,section?theme.panelText:theme.text);
                subtitle.setAlpha(.7f);
                surface(this,section?theme.panel:0,theme.radius);
            }
        }
    }
}
