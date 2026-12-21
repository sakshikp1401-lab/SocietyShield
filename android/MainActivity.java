package in.societyshield.resident;

import android.app.*;
import android.app.job.*;
import android.content.*;
import android.content.pm.PackageManager;
import java.net.*;
import java.io.*;
import java.util.*;
import org.json.*;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.webkit.*;
import android.widget.*;
import java.io.OutputStream;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://sakshikp1401-lab.github.io";
    private static final String BASE = ORIGIN + "/SocietyShield/app/";
    private WebView web;
    private Button retry;
    private ValueCallback<Uri[]> chooser;
    private WebMessagePort port;
    private byte[] pending;

    private boolean internal(Uri u) {
        return "https".equals(u.getScheme()) && "sakshikp1401-lab.github.io".equals(u.getAuthority())
            && "/SocietyShield/app/".equals(u.getEncodedPath());
    }
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout screen = new FrameLayout(this);
        screen.setFitsSystemWindows(true);
        web = new WebView(this);
        screen.addView(web);
        retry = new Button(this);
        retry.setText("Connection failed. Tap to retry");
        retry.setVisibility(View.GONE);
        retry.setOnClickListener(v -> web.reload());
        screen.addView(retry, new FrameLayout.LayoutParams(-1,-2,android.view.Gravity.CENTER));
        setContentView(screen);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setUserAgentString(settings.getUserAgentString()+" SocietyShield/1.4");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req){
                Uri u=req.getUrl();
                if (!req.isForMainFrame() || internal(u)) return false;
                String s=u.getScheme();
                if (req.hasGesture() && ("https".equals(s)||"tel".equals(s)||"mailto".equals(s))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW,u)); }
                    catch(ActivityNotFoundException e){ message("No app available for this link"); }
                }
                return true;
            }
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
                retry.setVisibility(View.GONE);
                if(port!=null){port.close();port=null;}
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(r.isForMainFrame()) retry.setVisibility(View.VISIBLE);
            }
            @Override public void onPageFinished(WebView v,String url){
                if(!internal(Uri.parse(url)) || port!=null || retry.getVisibility()==View.VISIBLE) return;
                WebMessagePort[] pair=v.createWebMessageChannel();
                port=pair[0];
                port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                    @Override public void onMessage(WebMessagePort from, WebMessage msg){
                        String data=msg.getData();
                        if(from==port && data!=null && data.startsWith("alerts:")){configure(data.substring(7));return;}
                        if(from!=port || pending!=null || data==null || data.length()>6990510 || !data.startsWith("JVBERi0"))return;
                        try {
                            pending=Base64.decode(data,Base64.DEFAULT);
                            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf")
                                .putExtra(Intent.EXTRA_TITLE,"SocietyShield.pdf"),2);
                        } catch(Exception e){pending=null;message("Could not save PDF");}
                    }
                });
                v.postWebMessage(new WebMessage("societyshield-pdf",new WebMessagePort[]{pair[1]}),Uri.parse(ORIGIN));
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(chooser!=null || !internal(Uri.parse(v.getUrl())))return false;
                chooser=callback;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf"),1);
                } catch(ActivityNotFoundException e){chooser=null;return false;}
                return true;
            }
        });
        channels(getSystemService(NotificationManager.class));
        PushService.refresh(this);
        String action=getIntent().getAction();
        String page="in.societyshield.ANNOUNCEMENTS".equals(action)?"announcements":
            "in.societyshield.DOCUMENTS".equals(action)?"documents":"home";
        String deep=getIntent().getStringExtra("target");
        if(deep!=null && deep.matches("^(profile|announcements|chat)&sid=[0-9a-f-]{36}&notice=[0-9a-f-]{36}#(rental|agreements|n-[0-9a-f-]{36})$"))page=deep;
        web.loadUrl(BASE+"?page="+page);
    }
    private static final String PREF="ss-alerts";
    private static final String CHANNEL="society_updates_v2";
    private static final String CHAT="community_chat";
    private static void channels(NotificationManager nm) {
        for(String id:new String[]{CHANNEL,CHAT}){
            NotificationChannel c=new NotificationChannel(id,id.equals(CHAT)?"Community chat":"Announcements and agreements",NotificationManager.IMPORTANCE_HIGH);
            c.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            c.enableVibration(true);
            nm.createNotificationChannel(c);
        }
    }
    private String requested;
    private void answer(boolean success){
        if(port!=null)port.postMessage(new WebMessage(success?"ok":"denied"));
    }
    private void configure(String token){
        JobScheduler scheduler=getSystemService(JobScheduler.class);
        NotificationManager nm=getSystemService(NotificationManager.class);
        SharedPreferences prefs=getSharedPreferences(PREF,MODE_PRIVATE);
        if("off".equals(token)){
            requested=null;
            scheduler.cancel(42);
            prefs.edit().clear().commit();
            nm.cancelAll();
            PushService.disable();
            answer(true);
            return;
        }
        if(!token.matches("[a-f0-9-]{36}")){answer(false);return;}
        channels(nm);
        if(android.os.Build.VERSION.SDK_INT>=33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
            requested=token;
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},42);
            return;
        }
        if(!nm.areNotificationsEnabled()||nm.getNotificationChannel(CHANNEL).getImportance()==NotificationManager.IMPORTANCE_NONE){answer(false);return;}
        prefs.edit().clear().putString("token",token).commit();
        int result=scheduler.schedule(new JobInfo.Builder(42,new ComponentName(this,AlertJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).setPeriodic(15*60*1000L).build());
        PushService.refresh(this);
        answer(result==JobScheduler.RESULT_SUCCESS);
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] grants){
        super.onRequestPermissionsResult(code,names,grants);
        if(code==42){
            String token=requested;requested=null;
            if(token!=null && grants.length>0 && grants[0]==PackageManager.PERMISSION_GRANTED)configure(token);
            else answer(false);
        }
    }
    public static final class AlertJob extends JobService{
        private volatile boolean stopped;
        @Override public boolean onStopJob(JobParameters p){stopped=true;return true;}
        @Override public boolean onStartJob(JobParameters p){
            stopped=false;
            new Thread(()->{
                boolean retry=false;
                try{poll(this);}catch(Exception e){retry=true;}
                finally{if(!stopped)jobFinished(p,retry);}
            }).start();
            return true;
        }
        static synchronized void poll(Context context) throws Exception{
            SharedPreferences prefs=context.getSharedPreferences(PREF,MODE_PRIVATE);
            String token=prefs.getString("token",null);
            if(context instanceof AlertJob)PushService.refresh(context);
            if(token==null)return;
            HttpURLConnection con=(HttpURLConnection)new URL("https://ktsquzhndcchdbomywwx.supabase.co/rest/v1/rpc/alert_poll").openConnection();
            con.setInstanceFollowRedirects(false);
            con.setConnectTimeout(3500);con.setReadTimeout(4500);con.setDoOutput(true);
            con.setRequestProperty("apikey",ClientConfig.KEY);
            con.setRequestProperty("Content-Type","application/json");
            JSONArray items;
            try{
                try(OutputStream out=con.getOutputStream()){out.write(new JSONObject().put("token",token).toString().getBytes("UTF-8"));}
                try(Scanner in=new Scanner(con.getInputStream(),"UTF-8")){items=new JSONArray(in.useDelimiter("\\A").next());}
            }finally{con.disconnect();}
            NotificationManager nm=context.getSystemService(NotificationManager.class);
            if(!nm.areNotificationsEnabled())return;
            channels(nm);
            Set<String> seen=prefs.getStringSet("seen",Collections.emptySet()), now=new HashSet<>();
            for(int i=0;i<items.length();i++){
                if(!token.equals(prefs.getString("token",null)))return;
                JSONObject item=items.getJSONObject(i);
                String id=item.getString("notice"),sid=item.getString("sid");
                boolean rental=item.getBoolean("renewal");
                now.add(id);
                if(seen.contains(id))continue;
                JSONObject preview=item.optJSONObject("preview");
                if(preview==null)preview=new JSONObject();
                String kind=preview.optString("kind",rental?"renewal":"announcement");
                boolean chat=kind.equals("chat")||kind.equals("reply")||kind.equals("poll");
                boolean agreement=kind.equals("agreement");
                String heading=chat?(kind.equals("poll")?"New poll":kind.equals("reply")?"Chat reply":"Community chat"):
                    agreement?"Rental agreement":rental?"Agreement renewal":"Announcement";
                String society=preview.optString("society","SocietyShield");
                String sender=preview.isNull("sender")?"":preview.optString("sender")+" · ";
                String summary=preview.isNull("summary")?heading:preview.optString("summary");
                String body=sender+summary;
                if(!chat&&!preview.isNull("snippet"))body+="\n"+preview.optString("snippet");
                String channel=chat?CHAT:CHANNEL;
                String target=(chat?"chat":agreement||rental?"profile":"announcements")+"&sid="+sid+"&notice="+id+(agreement?"#agreements":rental?"#rental":"#n-"+id);
                Intent launch=new Intent(context,MainActivity.class).setAction(id).putExtra("target",target);
                PendingIntent tap=PendingIntent.getActivity(context,0,launch,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
                Notification hidden=new Notification.Builder(context,channel)
                    .setSmallIcon(R.drawable.ic_stat_shield).setContentTitle("SocietyShield")
                    .setContentText("Open the app to view your update").build();
                nm.notify(id,1,new Notification.Builder(context,channel)
                    .setSmallIcon(R.drawable.ic_stat_shield).setColor(0xff007f78)
                    .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(hidden)
                    .setCategory(chat?Notification.CATEGORY_MESSAGE:Notification.CATEGORY_EVENT)
                    .setContentTitle(society+" · "+heading).setContentText(body)
                    .setStyle(new Notification.BigTextStyle().bigText(body))
                    .setContentIntent(tap).setAutoCancel(true).build());
            }
            prefs.edit().putStringSet("seen",now).apply();
        }
    }
    private void message(String msg){Toast.makeText(this,msg,Toast.LENGTH_LONG).show();}
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        Uri uri=result==RESULT_OK && data!=null?data.getData():null;
        if(uri!=null && !"content".equals(uri.getScheme()))uri=null;
        if(code==1 && chooser!=null){
            chooser.onReceiveValue(uri==null?null:new Uri[]{uri});
            chooser=null;
        }
        if(code==2 && pending!=null){
            final byte[] bytes=pending;
            pending=null;
            final Uri dest=uri;
            if(dest!=null)new Thread(()->{
                try(OutputStream out=getContentResolver().openOutputStream(dest,"wt")){out.write(bytes);}
                catch(Exception e){runOnUiThread(()->message("Could not save PDF"));}
            }).start();
        }
    }
    @Override public void onBackPressed(){
        if(web.canGoBack())web.goBack();else finish();
    }
    @Override protected void onDestroy(){
        if(port!=null)port.close();
        if(chooser!=null)chooser.onReceiveValue(null);
        web.destroy();
        super.onDestroy();
    }
}
