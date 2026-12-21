package local.ymusic.customizer;

import android.content.res.ColorStateList;
import android.graphics.Color;
import android.view.View;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;
import java.util.function.BiConsumer;
import java.util.function.Consumer;
import org.json.JSONObject;

/** One instance per native screen. Bind after the screen has applied its stock appearance. */
public final class Bindings implements CustomizerView.Host, AutoCloseable {
    private final List<Consumer<JSONObject>> setters = new ArrayList<>();
    private final BiConsumer<String,Double> seek;
    private JSONObject last;

    public Bindings(BiConsumer<String,Double> seek) { this.seek=seek; }

    private Bindings bind(Consumer<JSONObject> change) {
        setters.add(change);
        if(last!=null)change.accept(last);
        return this;
    }

    /** Active only on home and playlist views. Never force a hidden host control visible. */
    public enum Item {
        PORTRAIT("portrait"), COVER("show_cover"), ARTIST("show_artist"), TITLE("show_title"),
        PREVIOUS("show_previous"), NEXT("show_next"), LIKE("show_like"), DISLIKE("show_dislike"),
        MORE("show_more"), HINTS("hints"), BADGE("notifications"), FILTERS("filters"), SEARCH("search");
        final String key;
        Item(String key){this.key=key;}
    }

    public Bindings visibility(View item, Item role) {
        int original=item.getVisibility();
        return bind(p -> item.setVisibility(p==null||p.optBoolean(role.key,true)?original:View.GONE));
    }

    public Bindings text(TextView text) {
        ColorStateList original=text.getTextColors();
        float px=text.getTextSize();
        return bind(p -> {
            text.setTextColor(p==null?original:ColorStateList.valueOf(Color.parseColor(p.optString("text","#FFFFFF"))));
            text.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX,px*(p==null?1:p.optInt("scale",100)/100f));
        });
    }

    /** Provide a dedicated background view, not the interactive button or its icon. */
    public enum Surface {
        PANEL("panel","opacity"), NAVIGATION("panel","navOpacity"), BUTTON("panel","buttonOpacity"),
        PLAYER("panel","controls"), PLAYLIST("panel","playlistButtons"),
        PROGRESS("progress",null), LIKE("likedColor",null);
        final String color,opacity;
        Surface(String color,String opacity){this.color=color;this.opacity=opacity;}
    }

    public Bindings background(View layer, Surface role) {
        android.graphics.drawable.Drawable original=layer.getBackground();
        return bind(p -> {
            if(p==null){layer.setBackground(original);return;}
            int rgb=Color.parseColor(p.optString(role.color,"#14151F"));
            int alpha=role.opacity==null?255:Math.round(p.optInt(role.opacity,100)*2.55f);
            android.graphics.drawable.GradientDrawable fill=new android.graphics.drawable.GradientDrawable();
            fill.setColor((rgb&0xffffff)|(alpha<<24));
            float dp=layer.getResources().getDisplayMetrics().density;
            fill.setCornerRadius(dp*p.optInt("radius",0));
            layer.setBackground(fill);
        });
    }

    @Override public void apply(JSONObject resolved) {
        last=resolved!=null&&resolved.optBoolean("enabled")?resolved:null;
        for(Consumer<JSONObject> setter:setters)setter.accept(last);
    }
    @Override public void seek(String trackId,double seconds) {
        if(seek!=null)seek.accept(trackId,seconds);
    }
    @Override public void close(){apply(null);setters.clear();}
}
