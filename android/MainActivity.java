package in.societyshield.resident;

import android.app.Activity;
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
        settings.setUserAgentString(settings.getUserAgentString()+" SocietyShield/1.1");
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
        String action=getIntent().getAction();
        String page="in.societyshield.ANNOUNCEMENTS".equals(action)?"announcements":
            "in.societyshield.DOCUMENTS".equals(action)?"documents":"home";
        web.loadUrl(BASE+"?page="+page);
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
