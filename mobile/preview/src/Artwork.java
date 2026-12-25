package local.ymusic.customizer.preview;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.LruCache;
import android.widget.ImageView;
import java.io.InputStream;
import java.io.IOException;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;

/** Anonymous CDN requests only. Never transfer WebView cookies or follow redirects. */
final class Artwork {
    private final ExecutorService pool = Executors.newFixedThreadPool(3);
    private final LruCache<String,Bitmap> cache = new LruCache<String,Bitmap>(12*1024*1024) {
        @Override protected int sizeOf(String key, Bitmap value) { return value.getByteCount(); }
    };

    void bind(ImageView view, String url, int fallback) {
        bind(view,url,fallback,null);
    }

    void bind(ImageView view, String url, int fallback, java.util.function.IntConsumer tint) {
        if (url.equals(view.getTag())) return;
        view.setTag(url);
        view.setImageResource(fallback);
        if (url.isEmpty() || pool.isShutdown()) return;
        Bitmap cached = cache.get(url);
        if (cached != null) {
            view.setImageBitmap(cached);
            if(tint!=null)tint.accept(background(cached));
            return;
        }
        pool.execute(() -> {
            try {
                Bitmap result = cache.get(url);
                if (result == null) result = fetch(url);
                if (result == null || pool.isShutdown()) return;
                cache.put(url, result);
                Bitmap image = result;
                view.post(() -> {
                    if (!pool.isShutdown() && url.equals(view.getTag())) {
                        view.setImageBitmap(image);
                        if(tint!=null)tint.accept(background(image));
                    }
                });
            } catch (IOException | RuntimeException ignored) { /* Keep the fallback icon. */ }
        });
    }

    private static int background(Bitmap b) {
        int r=0,g=0,blue=0;
        for(int x=1;x<16;x+=2)for(int y=1;y<16;y+=2){
            int pixel=b.getPixel(b.getWidth()*x/16,b.getHeight()*y/16);
            r+=android.graphics.Color.red(pixel);
            g+=android.graphics.Color.green(pixel);
            blue+=android.graphics.Color.blue(pixel);
        }
        return android.graphics.Color.rgb(24+r/160,24+g/160,24+blue/160);
    }

    private static Bitmap fetch(String address) throws IOException {
        URL url = new URL(address);
        if (!"https".equals(url.getProtocol()) || url.getPort()!=-1 || url.getUserInfo()!=null ||
            !url.getHost().matches("avatars([.]mds)?[.]yandex[.](net|ru)")) return null;
        HttpsURLConnection c = (HttpsURLConnection)url.openConnection();
        try {
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(4000);
            c.setReadTimeout(6000);
            if (c.getResponseCode()!=200 || c.getContentLengthLong()>4000000) return null;
            try (InputStream in = c.getInputStream()) {
                java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                for (int n; (n=in.read(buf))!=-1;) {
                    if (bytes.size()+n>4000000 || Thread.currentThread().isInterrupted()) return null;
                    bytes.write(buf,0,n);
                }
                byte[] data = bytes.toByteArray();
                BitmapFactory.Options opts = new BitmapFactory.Options();
                opts.inJustDecodeBounds = true;
                opts.inSampleSize = 1;
                BitmapFactory.decodeByteArray(data,0,data.length,opts);
                if (opts.outWidth<=0 || opts.outHeight<=0) return null;
                while (Math.max(opts.outWidth,opts.outHeight)/opts.inSampleSize>900) opts.inSampleSize*=2;
                opts.inJustDecodeBounds = false;
                return BitmapFactory.decodeByteArray(data,0,data.length,opts);
            }
        } finally { c.disconnect(); }
    }

    void close() { pool.shutdownNow(); cache.evictAll(); }
}
