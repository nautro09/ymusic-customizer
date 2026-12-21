package local.ymusic.customizer;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Not a launcher. The host can bind open() to its own settings row or use row(). */
public final class SettingsActivity extends Activity {
    private CustomizerView panel;
    public static void open(Activity owner) {
        owner.startActivity(new Intent(owner, SettingsActivity.class));
    }
    public static View row(Activity owner) {
        TextView item = label(owner, "Customizer", 17);
        item.setOnClickListener(v -> open(owner));
        item.setFocusable(true);
        return item;
    }
    private static TextView label(Context context, String value, int size) {
        TextView text = new TextView(context);
        int dp = Math.round(context.getResources().getDisplayMetrics().density * 16);
        text.setPadding(dp,dp,dp,dp);
        text.setGravity(Gravity.CENTER_VERTICAL);
        text.setTextSize(size);
        text.setText(value);
        return text;
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setBackgroundColor(0xff101012);
        layout.setOnApplyWindowInsetsListener((v,insets)->{
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        LinearLayout bar = new LinearLayout(this);
        Button back = new Button(this, null, android.R.attr.borderlessButtonStyle);
        back.setText("‹");
        back.setTextSize(30);
        back.setContentDescription("Назад");
        back.setOnClickListener(v -> finish());
        bar.addView(back);
        TextView title = label(this, "Customizer", 21);
        title.setTextColor(Color.WHITE);
        bar.addView(title);
        layout.addView(bar);
        panel = new CustomizerView(this, CustomizerView.Mode.SETTINGS, null);
        layout.addView(panel, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,0,1));
        setContentView(layout);
    }
    @Override public void onDestroy() {
        if (panel != null) panel.close();
        super.onDestroy();
    }
}
