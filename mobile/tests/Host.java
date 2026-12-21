package local.ymusic.test;
import android.app.Activity;
import android.os.Bundle;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.view.View;
import android.graphics.Color;
import org.json.JSONObject;
import local.ymusic.customizer.SettingsActivity;
import local.ymusic.customizer.Bindings;

// Integration fixture only. No audio, account, player or internet permission.
public class Host extends Activity {
    public void onCreate(Bundle b){
        super.onCreate(b);
        setTitle("Настройки");
        LinearLayout parent=new LinearLayout(this);
        parent.setOrientation(LinearLayout.VERTICAL);
        parent.setPadding(0,200,0,0);
        parent.addView(SettingsActivity.row(this));
        setContentView(parent);
        TextView probe=new TextView(this);
        probe.setTextColor(Color.RED);
        Bindings bindings=new Bindings(null).visibility(probe,Bindings.Item.ARTIST).text(probe);
        try {
            bindings.apply(new JSONObject().put("enabled",true).put("show_artist",false).put("text","#00FF00"));
        } catch(Exception e){throw new AssertionError(e);}
        if(probe.getVisibility()!=View.GONE || probe.getCurrentTextColor()!=Color.GREEN)throw new AssertionError();
        bindings.close();
        if(probe.getVisibility()!=View.VISIBLE || probe.getCurrentTextColor()!=Color.RED)throw new AssertionError();
    }
}
