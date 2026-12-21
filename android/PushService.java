package in.societyshield.resident;

import android.content.Context;
import android.content.SharedPreferences;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

public final class PushService extends FirebaseMessagingService {
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("ss-alerts", MODE_PRIVATE);
    }

    static void disable() {
        FirebaseMessaging.getInstance().setAutoInitEnabled(false);
        FirebaseMessaging.getInstance().deleteToken();
    }

    static void refresh(Context context) {
        Context app = context.getApplicationContext();
        if (!prefs(app).contains("token")) return;
        FirebaseMessaging fcm = FirebaseMessaging.getInstance();
        fcm.setAutoInitEnabled(true);
        fcm.getToken().addOnSuccessListener(IO, token -> register(app, token));
    }

    @Override public void onNewToken(String token) {
        register(this, token);
    }

    private static synchronized void register(Context context, String token) {
        SharedPreferences state = prefs(context);
        String device = state.getString("token", null);
        if (device == null || (token.equals(state.getString("sent", null))
            && System.currentTimeMillis()-state.getLong("registered",0)<86400000L)) return;
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(
                "https://ktsquzhndcchdbomywwx.supabase.co/rest/v1/rpc/connect_android_push").openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(5000);
            connection.setDoOutput(true);
            connection.setRequestProperty("apikey", ClientConfig.KEY);
            connection.setRequestProperty("Content-Type","application/json");
            try (OutputStream out = connection.getOutputStream()) {
                out.write(new JSONObject().put("device",device).put("registration",token)
                    .toString().getBytes(StandardCharsets.UTF_8));
            }
            int status = connection.getResponseCode();
            if (status>=200 && status<300 && device.equals(state.getString("token",null))) {
                state.edit().putString("sent",token).putLong("registered", System.currentTimeMillis()).apply();
            }
        } catch (Exception ignored) {
            // Next launch or fallback job retries registration.
        } finally {
            if(connection!=null)connection.disconnect();
        }
    }

    @Override public void onMessageReceived(RemoteMessage message) {
        if ("alerts".equals(message.getData().get("sync"))) sync();
    }

    @Override public void onDeletedMessages() { sync(); }

    private void sync() {
        try { MainActivity.AlertJob.poll(this); }
        catch (Exception ignored) { /* The periodic job retries after network loss. */ }
    }
}
