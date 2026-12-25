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
import android.net.Uri;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Not a launcher. The host can bind open() to its own settings row or use row(). */
public final class SettingsActivity extends Activity {
    private CustomizerView panel;
    private static final int OPEN = 1, SAVE = 2, MAX_BYTES = 16384;
    private final ExecutorService files = Executors.newSingleThreadExecutor();
    private TextView status;
    private int noticeId;

    private void notice(String text) {
        if (isDestroyed() || isFinishing()) return;
        int id = ++noticeId;
        status.setText(text);
        status.setVisibility(View.VISIBLE);
        status.postDelayed(() -> { if (noticeId == id) status.setVisibility(View.GONE); }, 3500);
    }

    private Button action(String name, int request) {
        Button button = new Button(this, null, android.R.attr.borderlessButtonStyle);
        button.setText(name);
        button.setTextSize(14);
        button.setAllCaps(false);
        button.setTextColor(0xffffdb45);
        button.setMinWidth(0);
        button.setMinimumWidth(0);
        button.setOnClickListener(v -> {
            Intent intent = new Intent(request == OPEN ? Intent.ACTION_OPEN_DOCUMENT : Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json");
            if (request == SAVE) intent.putExtra(Intent.EXTRA_TITLE, "ymusic-theme.json");
            try { startActivityForResult(intent, request); }
            catch (android.content.ActivityNotFoundException e) { notice("Выбор файлов недоступен"); }
        });
        return button;
    }

    @Override protected void onActivityResult(int request, int code, Intent data) {
        super.onActivityResult(request, code, data);
        if (code != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (!"content".equals(uri.getScheme())) { notice("Файл недоступен"); return; }
        if (request == OPEN) files.execute(() -> readTheme(uri));
        if (request == SAVE) panel.themeFile(null, json -> {
            if (isDestroyed() || isFinishing()) return;
            if (json == null || !json.startsWith("{")) { notice("Редактор ещё загружается"); return; }
            files.execute(() -> writeTheme(uri, json));
        });
    }

    private void readTheme(Uri uri) {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) throw new IOException();
            byte[] bytes = new byte[MAX_BYTES + 1];
            int total = 0;
            while (total < bytes.length) {
                int n = in.read(bytes, total, bytes.length - total);
                if (n < 0) break;
                total += n;
            }
            if (total > MAX_BYTES) { runOnUiThread(() -> notice("Максимум 16 КБ")); return; }
            String raw = new String(bytes, 0, total, StandardCharsets.UTF_8);
            runOnUiThread(() -> {
                if (!isDestroyed() && !isFinishing()) panel.themeFile(raw, result ->
                    notice("true".equals(result) ? "Тема применена" : "Проверьте формат темы и версию JSON"));
            });
        } catch (IOException | RuntimeException e) {
            runOnUiThread(() -> notice("Не удалось открыть тему"));
        }
    }

    private void writeTheme(Uri uri, String json) {
        try {
            byte[] bytes = new JSONObject(json).toString(2).getBytes(StandardCharsets.UTF_8);
            try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new IOException();
                out.write(bytes);
            }
            runOnUiThread(() -> notice("Тема сохранена"));
        } catch (IOException | RuntimeException | org.json.JSONException e) {
            runOnUiThread(() -> notice("Не удалось сохранить тему"));
        }
    }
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
        bar.setGravity(Gravity.CENTER_VERTICAL);
        int touch = Math.round(48 * getResources().getDisplayMetrics().density);
        bar.addView(back, touch, touch);
        TextView title = label(this, "Тема", 20);
        title.setPadding(0,0,0,0);
        title.setTextColor(Color.WHITE);
        bar.addView(title, new LinearLayout.LayoutParams(0,-2,1));
        bar.addView(action("Импорт", OPEN));
        bar.addView(action("Экспорт", SAVE));
        layout.addView(bar);
        status = label(this, "", 14);
        status.setTextColor(Color.WHITE);
        android.graphics.drawable.GradientDrawable bubble = new android.graphics.drawable.GradientDrawable();
        bubble.setColor(0xff35353e);
        bubble.setCornerRadius(touch * .4f);
        status.setBackground(bubble);
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        status.setVisibility(View.GONE);
        android.widget.FrameLayout content = new android.widget.FrameLayout(this);
        panel = new CustomizerView(this, CustomizerView.Mode.SETTINGS, null);
        content.addView(panel);
        android.widget.FrameLayout.LayoutParams toast = new android.widget.FrameLayout.LayoutParams(
            -2,-2,Gravity.BOTTOM|Gravity.CENTER_HORIZONTAL);
        toast.setMargins(touch/3,0,touch/3,touch/3);
        content.addView(status,toast);
        layout.addView(content, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,0,1));
        setContentView(layout);
    }
    @Override public void onDestroy() {
        files.shutdown();
        if (panel != null) panel.close();
        super.onDestroy();
    }
}
