package local.ymusic.customizer.preview;

import android.content.*;
import android.content.pm.*;
import java.io.*;
import java.security.MessageDigest;
import java.util.*;
import org.json.*;

final class Updates {
    static final String REPO="nautro09/ymusic-customizer";
    static final String PREFIX="android-preview-";
    static final String NAME="Customizer-Android-Preview.apk";
    final int code;
    final String digest, url;
    Updates(int n,String hash){code=n;digest=hash;url="https://github.com/"+REPO+"/releases/download/"+PREFIX+code+"/"+NAME;}
    static Updates select(JSONArray list,int current) throws JSONException{
        Updates best=null;
        for(int i=0;i<list.length();i++){
            JSONObject r=list.getJSONObject(i);
            String tag=r.optString("tag_name");
            if(r.optBoolean("draft")||!tag.matches(PREFIX+"[1-9][0-9]{0,8}"))continue;
            int n=Integer.parseInt(tag.substring(PREFIX.length()));
            if(n<=current||best!=null&&n<=best.code)continue;
            JSONArray files=r.getJSONArray("assets");
            for(int j=0;j<files.length();j++){
                JSONObject a=files.getJSONObject(j);
                if(NAME.equals(a.optString("name"))&&a.optString("digest").matches("sha256:[a-f0-9]{64}"))
                    best=new Updates(n,a.getString("digest").substring(7));
            }
        }
        return best;
    }
    static Updates check(Context c) throws Exception {
        JSONArray releases=new JSONArray(Net.text("https://api.github.com/repos/"+REPO+"/releases?per_page=50",5000000));
        return select(releases,c.getPackageManager().getPackageInfo(c.getPackageName(),0).versionCode);
    }
    synchronized void fetch(Context c) throws Exception{
        File prior=UpdateFile.file(c);
        boolean cached=prior.isFile()&&prior.length()<16000000&&matches(java.nio.file.Files.readAllBytes(prior.toPath()));
        byte[] bytes=cached?java.nio.file.Files.readAllBytes(prior.toPath()):Net.get(url,16000000);
        if(!matches(bytes))throw new SecurityException();
        verifyAndSave(c,bytes);
    }
    boolean matches(byte[] bytes) throws Exception {
        StringBuilder hash=new StringBuilder();
        for(byte b:MessageDigest.getInstance("SHA-256").digest(bytes))hash.append(String.format(Locale.ROOT,"%02x",b&255));
        return digest.contentEquals(hash);
    }
    void verifyAndSave(Context c,byte[] bytes) throws Exception {
        File tmp=File.createTempFile("candidate",".apk",c.getCacheDir());
        try{
            try(FileOutputStream s=new FileOutputStream(tmp)){s.write(bytes);}
            PackageManager pm=c.getPackageManager();
            PackageInfo old=pm.getPackageInfo(c.getPackageName(),PackageManager.GET_SIGNATURES);
            PackageInfo apk=pm.getPackageArchiveInfo(tmp.getPath(),PackageManager.GET_SIGNATURES);
            if(apk==null||!old.packageName.equals(apk.packageName)||apk.versionCode!=code||code<=old.versionCode||
                old.signatures==null||old.signatures.length!=1||!Arrays.equals(old.signatures,apk.signatures))
                throw new SecurityException();
            if(!tmp.renameTo(UpdateFile.file(c)))throw new IOException();
        }finally{tmp.delete();}
    }
}
