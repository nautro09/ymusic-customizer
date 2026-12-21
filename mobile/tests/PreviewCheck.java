package local.ymusic.customizer.preview;
import java.nio.file.*;
import java.util.*;
import org.json.*;
import java.net.URL;

public class PreviewCheck {
    static void require(boolean ok,String tag){if(!ok)throw new AssertionError(tag);}
    public static void main(String[] args)throws Exception{
        Catalog db=new Catalog(new String(Files.readAllBytes(Paths.get(args[0])),"UTF-8"));
        System.out.println("Tracks: "+db.songs.size());
        require(db.songs.size()>=3000,"missing records");
        Catalog.Song face=db.songs.get("600000001000049");
        require(face!=null&&db.search("Спасательный круг").contains(face)&&db.search(face.id).contains(face),"search");
        require(db.search("дрипсэт").contains(db.songs.get("43528294")),"ID-only metadata");
        if(args.length>1){
            Mornye.Result song=Mornye.find("Je sais pas","MattYeux, Videoclub",229);
            require(song!=null&&song.rank>=2,"duet timings");
            System.out.println("Duet: "+song.source+" "+song.format+" rank="+song.rank);
        }
        require(face.audio.endsWith("/"+face.id)&&face.seconds==153&&!face.lyrics.isEmpty(),"source");
        require(face.resolve(true,true,false,false,false,true).equals(face.audio),"replace");
        require(face.resolve(true,true,true,false,false,true).isEmpty(),"downloads");
        require(face.resolve(true,true,false,false,true,true).isEmpty(),"exceptions");
        require(face.resolve(false,true,false,false,false,true).isEmpty(),"disabled");
        require(face.resolve(true,true,false,false,false,false).isEmpty(),"offline");
        require(Catalog.safe("https://example.com/song","tracks").isEmpty(),"foreign track");
        require(Net.trusted(new URL(face.lyrics))&&!Net.trusted(new URL("http://github.com/x")),"hosts");
        require(Mornye.match(153,154)&&!Mornye.match(153,162),"duration");
        require(new Mornye.Result("<tt><p begin='0s'><span begin='0s'>test</span></p></tt>","test").rank==3,"ttml");
        require(new Mornye.Result("[00:00.01]one","test").rank==2,"line");
        require(new Mornye.Result("[00:00.01]<00:01.00>one <00:02.00>two","test").rank==3,"word");
        JSONArray releases=new JSONArray();
        for(String tag:Arrays.asList("v0.15.0","android-preview-3","android-preview-8","android-preview-2")){
            JSONObject asset=new JSONObject().put("name",Updates.NAME).put("digest","sha256:"+String.join("",Collections.nCopies(64,"a")));
            releases.put(new JSONObject().put("tag_name",tag).put("assets",new JSONArray().put(asset)).put("draft",tag.endsWith("8")));
        }
        require(Updates.select(releases,1).code==3&&Updates.select(releases,3)==null,"channel");
        System.out.println("PASS: F_ckCensor, lyrics ranking, update channel");
    }
}
