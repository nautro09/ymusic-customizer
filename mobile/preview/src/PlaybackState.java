package local.ymusic.customizer.preview;

import org.json.JSONArray;
import org.json.JSONObject;
import android.graphics.Color;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

final class PlaybackState {
    static final class Station {
        final String label, image;
        final int id;
        Station(JSONObject data) {
            label = data.optString("label");
            image = data.optString("image");
            id = data.optInt("id");
        }
    }

    final String title, artist, context, cover, avatar, screen, path;
    final JSONObject library;
    final boolean hasMini;
    final boolean full, playing, liked, repeat, canSeek, motion, byTrack, themed;
    final int duration, background, accent, text;
    final PlayerTheme style;
    final double elapsed;
    final Set<String> actions = new HashSet<>();
    final List<Station> stations = new ArrayList<>();

    PlaybackState(JSONObject data) {
        full = data.optBoolean("full");
        screen = data.optString("screen", full?"player":"home");
        path = data.optString("path", "/");
        library = data.optJSONObject("library");
        hasMini = data.optBoolean("hasMini");
        byTrack = data.optBoolean("byTrack");
        playing = data.optBoolean("playing");
        liked = data.optBoolean("liked");
        repeat = data.optBoolean("repeat");
        canSeek = data.optBoolean("canSeek");
        motion = data.optBoolean("motion");
        title = data.optString("title");
        artist = data.optString("artist");
        context = data.optString("context");
        cover = data.optString("cover");
        avatar = data.optString("avatar");
        duration = Math.max(0, Math.min(86400, data.optInt("duration")));
        elapsed = Math.max(0, Math.min(duration, data.optDouble("elapsed", 0)));
        JSONObject theme = data.optJSONObject("theme");
        themed = theme!=null;
        background = color(theme, "background", full ? 0xff1e1e1e : Color.BLACK);
        accent = color(theme, "accent", Screen.GOLD);
        text = color(theme, "text", 0xfff5f5f5);
        style = themed ? new PlayerTheme(theme, text, accent) : null;
        for (String key : new String[]{"actions", "links"}) {
            JSONArray items = data.optJSONArray(key);
            if (items != null) for (int i=0; i<items.length(); i++) actions.add(items.optString(i));
        }
        JSONArray list = data.optJSONArray("stations");
        if (list != null) for (int i=0; i<Math.min(40, list.length()); i++) {
            if (list.optJSONObject(i) != null) stations.add(new Station(list.optJSONObject(i)));
        }
    }

    static int color(JSONObject theme, String key, int fallback) {
        if (theme == null) return fallback;
        try { return Color.parseColor(theme.optString(key)); }
        catch (IllegalArgumentException ignored) { return fallback; }
    }
}
