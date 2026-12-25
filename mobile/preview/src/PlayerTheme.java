package local.ymusic.customizer.preview;

import android.graphics.Color;
import android.graphics.Typeface;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.TextView;
import org.json.JSONObject;

/** Resolved colors may follow artwork. Only restyle views when the palette changes. */
final class PlayerTheme {
    final int panel, panelText, accent, onAccent, liked, text, radius;
    private final String family;
    private final Typeface normal, bold;

    PlayerTheme(JSONObject data, int text, int accent) {
        this.text = text;
        this.accent = accent;
        panel = PlaybackState.color(data, "panel", 0xff25272d);
        liked = PlaybackState.color(data, "likedColor", text);
        radius = Math.max(0, Math.min(36, data.optInt("radius", 20)));
        String font = data.optString("uiFont");
        family = font.equals("serif") || font.equals("monospace") ? font : "sans-serif";
        normal = Typeface.create(family, Typeface.NORMAL);
        bold = Typeface.create(family, Typeface.BOLD);
        onAccent = contrast(accent);
        double a = Color.luminance(panel) + .05, b = Color.luminance(text) + .05;
        panelText = Math.max(a/b,b/a) < 4.5 ? contrast(panel) : text;
    }

    private static int contrast(int background) {
        return Color.luminance(background) > .179 ? Color.BLACK : Color.WHITE;
    }

    boolean matches(PlayerTheme other) {
        return other != null && panel == other.panel && text == other.text &&
            accent == other.accent && liked == other.liked && radius == other.radius &&
            family.equals(other.family);
    }

    void foreground(View view, int ink) {
        if (view instanceof TextView) {
            TextView label = (TextView)view;
            Typeface face = label.getTypeface();
            label.setTypeface(face != null && face.isBold() ? bold : normal);
            label.setTextColor(ink);
        } else if (view instanceof ImageButton) {
            ((ImageButton)view).setColorFilter(ink);
        } else if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup)view;
            for (int i=0; i<group.getChildCount(); i++) foreground(group.getChildAt(i), ink);
        }
    }

    void card(View view) {
        MusicUi.surface(view, panel, radius);
        foreground(view, panelText);
    }

    void artwork(ImageView view, boolean small) {
        view.setBackground(MusicUi.shape(view.getContext(), panel, small ? Math.round(radius*.55f) : radius));
    }
}
