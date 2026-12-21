package local.ymusic.customizer.preview;

import java.io.*;
import java.net.*;
import java.util.*;
import javax.net.ssl.HttpsURLConnection;
import java.nio.charset.StandardCharsets;

final class Net {
    static boolean trusted(URL u) {
        if(!"https".equals(u.getProtocol()) || u.getUserInfo()!=null || u.getPort()!=-1) return false;
        String h=u.getHost();
        return Arrays.asList("api.github.com","github.com","release-assets.githubusercontent.com",
            "objects.githubusercontent.com","lrclib.net","lyrics-api.binimum.org",
            "unison.boidu.dev","lrc.red","binimum.org").contains(h)
            || h.endsWith(".binimum.org") || (h.equals("raw.githubusercontent.com") &&
                u.getPath().startsWith("/fcensor-data/") && !u.getPath().contains(".."));
    }
    static String text(String address,int limit) throws IOException {
        return new String(get(address,limit),StandardCharsets.UTF_8);
    }
    static byte[] get(String address,int limit) throws IOException {
        URL url=new URL(address);
        String first=url.getHost();
        for(int i=0;i<4;i++){
            if(!trusted(url))throw new IOException("Недопустимый адрес");
            String h=url.getHost();
            if(!first.equals(h)&&!(first.equals("github.com")&&
                    (h.equals("release-assets.githubusercontent.com")||h.equals("objects.githubusercontent.com")))
                 && !(first.endsWith(".binimum.org")&&(h.equals("lrc.red")||h.endsWith(".binimum.org"))))
                throw new IOException("Неизвестный адрес перенаправления");
            HttpsURLConnection c=(HttpsURLConnection)url.openConnection();
            try {
                c.setConnectTimeout(7000);c.setReadTimeout(10000);c.setInstanceFollowRedirects(false);
                c.setRequestProperty("User-Agent","YMusic-Customizer-Android-Preview/0.3.7");
                int code=c.getResponseCode();
                if (code>=300&&code<400&&c.getHeaderField("Location")!=null) {
                    url=new URL(url,c.getHeaderField("Location")); continue;
                }
                if(code!=200)throw new IOException("HTTP "+code);
                if(c.getContentLengthLong()>limit)throw new IOException("Превышен размер файла");
                try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    byte[] b=new byte[16384];
                    for(int n;(n=in.read(b))!=-1;){
                        if(Thread.currentThread().isInterrupted()||out.size()+n>limit)throw new IOException();
                        out.write(b,0,n);
                    }
                    return out.toByteArray();
                }
            }finally{c.disconnect();}
        }
        throw new IOException();
    }
}
