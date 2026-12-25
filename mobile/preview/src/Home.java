package local.ymusic.customizer.preview;

import android.content.*;
import android.os.*;
import android.widget.*;
import android.view.*;

import local.ymusic.customizer.SettingsActivity;

public final class Home extends Screen {
    TextView status;
    Button check,install;
    Updates candidate;
    boolean verified;
    @Override public void onCreate(Bundle b){
        super.onCreate(b);

        label("Customizer",32,WHITE);
        toggle("nativeUI","Нативная главная и плеер",true,on->{});
        note("Цвета, шрифт и скругления меняются в «Оформлении». Там же можно открыть или сохранить тему JSON.");
        button("‹   К музыке",this::finish);
        Button start=button("Оформление    ›",()->SettingsActivity.open(this));
        rounded(start,GOLD);start.setTextColor(DARK);
        button("Плагины    ›",()->startActivity(new Intent(this,Plugins.class).putExtra("query",getIntent().getStringExtra("query"))));
        button("Что нового",()->Music.showNotes(this));
        heading("Обновления · 0.3.7");
        toggle("auto","Проверять при запуске",true,on->{if(on)refresh();});
        toggle("prefetch","Загружать новую версию",false,on->{});
        status=note("Канал Android Preview · GitHub");
        check=button("Проверить обновления",this::refresh);
        install=button("Скачать и установить",()->{if(verified)openInstaller();else download(true);});
        install.setVisibility(View.GONE);
        note("Проверяем только Android Preview. Установка новой версии потребует подтверждения.");
        if(prefs.getBoolean("auto",true))refresh();
    }
    void refresh(){
        if(!check.isEnabled())return;
        check.setEnabled(false);install.setVisibility(View.GONE);verified=false;install.setText("Скачать и установить");status.setText("Проверяем GitHub…");
        task(()->Updates.check(this),data->{
            check.setEnabled(true);candidate=data;
            status.setText(data==null?"Установлена последняя версия":"Доступна сборка "+data.code);
            if(data!=null){
                install.setVisibility(View.VISIBLE);
                if(prefs.getBoolean("prefetch",false))download(false);
            }
        },e->{check.setEnabled(true);status.setText("GitHub недоступен. Повторите проверку позже.");});
    }
    void openInstaller(){
        try{startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(UpdateFile.URI,UpdateFile.TYPE)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));}
        catch(Exception e){status.setText("Не удалось открыть установщик Android.");}
    }
    void download(boolean userRequested){
        check.setEnabled(false);install.setEnabled(false);status.setText("Загрузка и проверка подписи…");
        task(()->{candidate.fetch(this);return true;},ok->{
            check.setEnabled(true);install.setEnabled(true);
            verified=true;
            install.setText("Установить обновление");
            status.setText("Сборка "+candidate.code+" загружена. Подпись проверена.");
            if(userRequested)openInstaller();
        },e->{check.setEnabled(true);install.setEnabled(true);status.setText("Не удалось скачать или проверить APK. Установка отменена.");});
    }
}
