package local.ymusic.customizer.preview;

import android.app.*;
import android.content.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import android.text.InputType;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public final class Plugins extends Screen {
    Catalog catalog;
    TextView dbStatus,lyricStatus;
    LinearLayout matches;
    File local;
    int generation=0;
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        local=new File(getFilesDir(),"catalog-v2.json");
        index();
    }
    void index(){
        generation++;
        page.removeAllViews();
        button("‹   Настройки",this::finish);
        heading("Плагины");
        note("Модули встроены в эту сборку. Их можно включать отдельно. Текст текущей песни открывается кнопкой «Текст» в плеере.");
        module("F_ckCensor","fc","При включении база загружается с GitHub. Ищите артистов и альбомы в обычном поиске Музыки.",this::fc);
        module("Mornye","mornye","Поиск текста с таймингами и предпросмотр Word by Word.",this::mornye);
    }
    void module(String name,String key,String text,Runnable show){
        toggle(key,name,false,on->{
            if(on&&key.equals("fc")&&!local.exists()){fc();load(true);}
            else index();
        });
        note(text);
        if(prefs.getBoolean(key,false))button("Открыть "+name+"    ›",show);
        button("О модуле и лицензия",()->{
            try(InputStream in=getAssets().open("licenses/"+name+".txt")){
                ByteArrayOutputStream data=new ByteArrayOutputStream();
                byte[] buf=new byte[2048];
                for(int n;(n=in.read(buf))!=-1;)data.write(buf,0,n);
                String link=key.equals("fc")?"https://github.com/S4YN3X/F_ckCensor":"https://github.com/mornyeapp/Mornye";
                new AlertDialog.Builder(this).setTitle(name).setMessage(text+"\n\n"+link+"\n\n"+data.toString("UTF-8"))
                    .setPositiveButton("Закрыть",null).show();
            }catch(IOException ignored){}
        });
    }
    void fc(){
        generation++;
        page.removeAllViews();
        button("‹   Плагины",this::index);
        heading("F_ckCensor");
        note("База загружается с GitHub. Треки со звёздочкой играют в обычной очереди Музыки. Записи могут загружаться заранее. У части треков в базе есть только ID.");
        toggle("prefer","Предпочитать оригинал",true,on->{});
        dbStatus=note("База не загружена");
        button("Обновить базу замен",()->load(true));
        EditText query=input("Название, артист или ID");
        query.setText(getIntent().getStringExtra("query"));
        button("Найти запись",()->search(query.getText().toString()));
        button("Исключения",this::exceptions);
        matches=new LinearLayout(this);matches.setOrientation(LinearLayout.VERTICAL);add(matches,8);
        if(catalog!=null)count();else if(local.exists())load(false);
    }
    void count(){
        dbStatus.setText(catalog.songs.size()+" замен · "+java.text.DateFormat.getDateTimeInstance().format(new Date(local.lastModified())));
    }
    static synchronized Catalog download(File local)throws Exception{
            byte[] data=Net.get(Catalog.DB,8000000);
            Catalog next=new Catalog(new String(data,StandardCharsets.UTF_8));
            android.util.AtomicFile file=new android.util.AtomicFile(local);
            FileOutputStream out=file.startWrite();
            try{out.write(data);file.finishWrite(out);}catch(IOException e){file.failWrite(out);throw e;}
            return next;
    }
    void load(boolean remote){
        int request=++generation;
        dbStatus.setText("Загружаем базу…");
        task(()->{
            if(!remote)return new Catalog(new String(java.nio.file.Files.readAllBytes(local.toPath()),StandardCharsets.UTF_8));
            return download(local);
        },next->{if(request==generation){catalog=next;count();}},e->{
            if(request==generation)dbStatus.setText("Не удалось загрузить базу. Проверьте подключение и повторите.");
        });
    }
    void search(String q){
        matches.removeAllViews();
        if(catalog==null){dbStatus.setText("Сначала обновите базу замен");return;}
        List<Catalog.Song> list=catalog.search(q);
        dbStatus.setText(list.isEmpty()?"Совпадений нет. Попробуйте числовой ID.":"Найдено записей: "+list.size()+" (до 30)");
        for(Catalog.Song s:list){
            Button b=new Button(this);b.setText(s.display()+"\n"+s.id);b.setAllCaps(false);
            rounded(b,0xff252529);b.setTextColor(WHITE);b.setStateListAnimator(null);
            b.setOnClickListener(v->choose(s));matches.addView(b);
        }
    }
    void exceptions(){
        Map<String,?> all=prefs.getAll();
        List<String> keys=new ArrayList<>(),labels=new ArrayList<>();
        for(String key:all.keySet())if(key.startsWith("except.")){keys.add(key);labels.add(all.get(key).toString());}
        AlertDialog.Builder d=new AlertDialog.Builder(this).setTitle("Исключения");
        if(keys.isEmpty())d.setMessage("Исключений пока нет");
        else d.setTitle("Нажмите для сброса").setItems(labels.toArray(new String[0]),(dialog,i)->prefs.edit().remove(keys.get(i)).apply());
        d.setNegativeButton("Закрыть",null).show();
    }
    void choose(Catalog.Song s){
        String key="except."+s.id;
        boolean excluded=prefs.contains(key);
        boolean prefer=prefs.getBoolean("prefer",true);
        String url=s.resolve(true,prefer,false,false,excluded,true);
        AlertDialog.Builder d=new AlertDialog.Builder(this).setTitle(s.display())
            .setMessage((s.album.isEmpty()?"":s.album+"\n")+(url.isEmpty()?"Выбрана штатная версия. Она доступна только в клиенте Яндекс Музыки.":"В базе есть оригинал. Найдите запись в поиске Музыки для воспроизведения в очереди."))
            .setNeutralButton(excluded?"Сбросить выбор":"Играть штатную версию",(dialog,i)->{
                if(excluded)prefs.edit().remove(key).apply();else prefs.edit().putString(key,s.display()).apply();
            }).setNegativeButton("Закрыть",null);
        d.show();
    }
    void mornye(){
        generation++;
        page.removeAllViews();
        button("‹   Плагины",this::index);
        heading("Mornye");
        note("Название и артист отправляются в LRCLIB. Укажите длительность в секундах, чтобы подключить BiniLyrics и Unison. Текст показывается с тестовым таймером без аудио.");
        EditText title=input("Название"),artist=input("Исполнитель"),length=input("Длительность, с");
        length.setInputType(InputType.TYPE_CLASS_NUMBER);
        button("Найти текст",()->{
            String t=title.getText().toString().trim(),a=artist.getText().toString().trim();
            String sec=length.getText().toString();
            if(t.isEmpty()||a.isEmpty()||!sec.matches("[0-9]{0,5}")){lyricStatus.setText("Проверьте название, исполнителя и длительность");return;}
            int duration=sec.isEmpty()?0:Integer.parseInt(sec);
            int request=++generation;
            lyricStatus.setText("Ищем разметку…");
            task(()->{
                Mornye.Result r=Mornye.find(t,a,duration);
                if(r!=null)try(FileOutputStream file=openFileOutput("lyrics.tmp",MODE_PRIVATE)){
                    file.write(r.text.getBytes(StandardCharsets.UTF_8));
                }
                return r;
            },r->{
                if(request!=generation)return;
                if(r==null){lyricStatus.setText("Источник не ответил или подходящий текст не найден.");return;}
                lyricStatus.setText(r.source+" · "+r.format);
                startActivity(new Intent(this,Preview.class).putExtra("id","preview").putExtra("title",t)
                     .putExtra("seconds",duration).putExtra("source",r.source).putExtra("format",r.format));
            },e->{if(request==generation)lyricStatus.setText("Ошибка поиска текста");});
        });
        lyricStatus=note("");
    }
}
