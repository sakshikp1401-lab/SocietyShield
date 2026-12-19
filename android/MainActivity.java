package in.societyshield.resident;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

public final class MainActivity extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        String action = getIntent().getAction();
        String page = "in.societyshield.ANNOUNCEMENTS".equals(action) ? "announcements"
                    : "in.societyshield.DOCUMENTS".equals(action) ? "documents" : "home";
        Uri uri = Uri.parse("https://sakshikp1401-lab.github.io/SocietyShield/app/?page=" + page);
        Intent tab = new Intent(Intent.ACTION_VIEW, uri);
        Bundle options = new Bundle();
        options.putBinder("android.support.customtabs.extra.SESSION", null);
        options.putInt("android.support.customtabs.extra.TOOLBAR_COLOR", 0xff082540);
        options.putBoolean("android.support.customtabs.extra.ENABLE_URLBAR_HIDING", true);
        tab.putExtras(options);
        try {
            startActivity(tab);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "A web browser is required to open SocietyShield.", Toast.LENGTH_LONG).show();
        }
        finish();
    }
}
