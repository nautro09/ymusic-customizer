package local.ymusic.customizer.preview;

import android.content.Context;
import android.view.Gravity;
import android.widget.*;
import static local.ymusic.customizer.preview.MusicUi.*;

/** Shared Android navigation. Every tab routes through the service's own links. */
final class BottomNavigation extends LinearLayout {
    private final String[] paths={"/","/landing/main","/search","/concerts","/collection"};
    private final String[] labels={"Волна","Музыка","Поиск","События","Коллекция"};
    private final int[] icons={R.drawable.ic_wave,R.drawable.ic_music,R.drawable.ic_search,R.drawable.ic_ticket,R.drawable.ic_heart};
    private final LinearLayout[] tabs=new LinearLayout[paths.length];
    private final ImageView[] images=new ImageView[paths.length];
    private final TextView[] captions=new TextView[paths.length];

    BottomNavigation(Context c, Transport.Commands commands) {
        super(c);
        setGravity(Gravity.CENTER);
        setPadding(dp(c,4),dp(c,4),dp(c,4),dp(c,3));
        for(int i=0;i<paths.length;i++){
            int index=i;
            LinearLayout tab=stack(c,VERTICAL);
            tabs[i]=tab;
            surface(tab,0,18);
            tab.setContentDescription(labels[i]);
            tab.setOnClickListener(v->commands.send("nav",paths[index]));
            ImageView image=new ImageView(c);
            image.setImageResource(icons[i]);
            images[i]=add(tab,image,23,23,0);
            TextView caption=label(c,labels[i],11,Screen.GREY,true);
            captions[i]=add(tab,caption,MATCH,20,0);
            add(this,tab,0,MATCH,1);
        }
    }

    void bind(PlaybackState state) {
        setBackgroundColor(state.screen.equals("home")?0:state.background);
        int selected=selected(state.path);
        for(int i=0;i<paths.length;i++){
            boolean active=i==selected;
            int color=active?state.accent:state.text;
            images[i].setColorFilter(color);
            captions[i].setTextColor(color);
            tabs[i].setAlpha(active?1f:.62f);
            tabs[i].setSelected(active);
            tabs[i].setEnabled(active||state.actions.contains(paths[i]));
        }
    }
    private int selected(String path){
        if(path.equals("/"))return 0;
        if(path.startsWith("/search"))return 2;
        if(path.startsWith("/concerts"))return 3;
        if(path.startsWith("/collection")||path.startsWith("/playlists/lk."))return 4;
        return 1;
    }
}
