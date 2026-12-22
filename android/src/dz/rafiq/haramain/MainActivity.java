package dz.rafiq.haramain;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Vibrator;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.io.InputStream;

public class MainActivity extends Activity {
  private static final String HOST = "appassets.androidplatform.net";
  private WebView web;
  private GeolocationPermissions.Callback geoCb;
  private String geoOrigin;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().setStatusBarColor(Color.parseColor("#0a4631"));
    web = new WebView(this);
    web.setBackgroundColor(Color.parseColor("#0a4631"));
    setContentView(web);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setGeolocationEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    web.addJavascriptInterface(new Object() {
      @JavascriptInterface public void share(String text) {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_TEXT, text);
        startActivity(Intent.createChooser(i, null));
      }
      @JavascriptInterface public void vibrate(String pattern) {
        try {
          String[] parts = pattern.split(",");
          long[] p = new long[parts.length + 1];
          p[0] = 0;
          for (int k = 0; k < parts.length; k++) p[k + 1] = Math.max(0, Math.min(2000, Long.parseLong(parts[k].trim())));
          Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
          if (v != null) v.vibrate(p, -1);
        } catch (Exception ignored) {}
      }
    }, "AndroidShare");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (!HOST.equals(u.getHost())) return null;
        String path = u.getPath();
        if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
        try {
          InputStream in = getAssets().open("web" + path);
          return new WebResourceResponse(mime(path), "UTF-8", in);
        } catch (IOException e) {
          return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
        }
      }
      @SuppressWarnings("deprecation")
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
        Uri u = Uri.parse(url);
        if (HOST.equals(u.getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
        return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
          geoCb = cb; geoOrigin = origin;
          requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 1);
        } else cb.invoke(origin, true, false);
      }
    });
    web.loadUrl("https://" + HOST + "/index.html");
  }

  @Override public void onRequestPermissionsResult(int code, String[] p, int[] g) {
    if (geoCb != null) {
      boolean granted = false;
      for (int result : g) if (result == PackageManager.PERMISSION_GRANTED) granted = true;
      geoCb.invoke(geoOrigin, granted, false);
      geoCb = null; geoOrigin = null;
    }
  }

  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

  private static String mime(String p) {
    if (p.endsWith(".html")) return "text/html";
    if (p.endsWith(".js")) return "text/javascript";
    if (p.endsWith(".css")) return "text/css";
    if (p.endsWith(".svg")) return "image/svg+xml";
    if (p.endsWith(".webmanifest")) return "application/manifest+json";
    return "application/octet-stream";
  }
}
