package pt.cartadigital.app;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.admin.DevicePolicyManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Shows the menu (assets/www/index.html) full screen and applies the kiosk options chosen in the settings. */
public class MainActivity extends Activity {

    static final String PREFS = "kiosk";
    static final String KEY_CFG = "cfg";
    private static final int FILE_REQUEST = 42;
    private static final int SAVE_REQUEST = 43;
    private String pendingSave;

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private boolean lockNav = false;
    private boolean hideBars = true; // the menu always uses the whole screen

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().getDecorView().setBackgroundColor(0xFF15130F);
        web = new WebView(this);
        web.setBackgroundColor(0xFF15130F);
        if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(false);
        if (Build.VERSION.SDK_INT >= 23) s.setOffscreenPreRaster(true); // smoother scrolling
        s.setCacheMode(WebSettings.LOAD_NO_CACHE); // everything is local: skip the HTTP cache
        s.setUseWideViewPort(true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Stay inside the menu: never open other pages.
                return !request.getUrl().toString().startsWith("file:///android_asset/");
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                boolean images = false;
                for (String t : params.getAcceptTypes()) if (t != null && t.startsWith("image")) images = true;
                pick.setType(images ? "image/*" : "*/*");
                try {
                    startActivityForResult(Intent.createChooser(pick, images ? "Escolher imagem" : "Escolher ficheiro"), FILE_REQUEST);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });

        web.addJavascriptInterface(new KioskBridge(), "AndroidKiosk");
        web.addJavascriptInterface(new FilesBridge(), "AndroidFiles");
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        setContentView(web);
        setSystemBarsHidden(true);
        web.loadUrl("file:///android_asset/www/index.html");

        String saved = getSharedPreferences(PREFS, MODE_PRIVATE).getString(KEY_CFG, null);
        if (saved != null) applyKiosk(saved, false);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == SAVE_REQUEST) {
            boolean ok = false;
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingSave != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
                    out.write(pendingSave.getBytes(StandardCharsets.UTF_8));
                    ok = true;
                } catch (Exception ignored) {
                }
            }
            pendingSave = null;
            web.evaluateJavascript("window.CartaFileSaved && window.CartaFileSaved(" + ok + ")", null);
            return;
        }
        if (requestCode != FILE_REQUEST || fileCallback == null) return;
        Uri[] result = null;
        if (resultCode == RESULT_OK && data != null && data.getData() != null) result = new Uri[]{data.getData()};
        fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

    /** Called from the page (shell.js) whenever the kiosk settings change. */
    private class KioskBridge {
        @JavascriptInterface
        public void apply(final String json) {
            runOnUiThread(() -> applyKiosk(json, true));
        }
    }

    /** Export of the configuration: "save as" (Downloads, Drive, USB…) or share (Bluetooth, e-mail…). */
    private class FilesBridge {
        @JavascriptInterface
        public void save(final String name, final String content) {
            runOnUiThread(() -> {
                pendingSave = content;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");
                i.putExtra(Intent.EXTRA_TITLE, name);
                try {
                    startActivityForResult(i, SAVE_REQUEST);
                } catch (ActivityNotFoundException e) {
                    pendingSave = null;
                    web.evaluateJavascript("window.CartaFileSaved && window.CartaFileSaved(false)", null);
                }
            });
        }

        @JavascriptInterface
        public void share(final String name, final String content) {
            runOnUiThread(() -> {
                try {
                    String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
                    File dir = ShareProvider.dir(MainActivity.this);
                    File[] old = dir.listFiles();
                    if (old != null) for (File f : old) f.delete();
                    File f = new File(dir, safe);
                    try (FileOutputStream out = new FileOutputStream(f)) {
                        out.write(content.getBytes(StandardCharsets.UTF_8));
                    }
                    Uri uri = Uri.parse("content://" + ShareProvider.AUTHORITY + "/" + safe);
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType("text/plain"); // accepted by Bluetooth on every Android version
                    send.putExtra(Intent.EXTRA_STREAM, uri);
                    send.putExtra(Intent.EXTRA_SUBJECT, safe);
                    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    Intent chooser = Intent.createChooser(send, "Enviar configuração");
                    chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(chooser);
                } catch (Exception ignored) {
                }
            });
        }
    }

    private void applyKiosk(String json, boolean save) {
        try {
            JSONObject cfg = new JSONObject(json);
            boolean on = cfg.optBoolean("on", false);
            JSONObject opts = cfg.optJSONObject("opts");
            if (opts == null) opts = new JSONObject();

            lockNav = on && opts.optBoolean("lockNav", true);
            hideBars = true; // full screen always; kiosk mode only adds the lock
            boolean screenOn = on && opts.optBoolean("screenOn", true);
            boolean autostart = on && opts.optBoolean("autostart", true);

            if (screenOn) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            setSystemBarsHidden(hideBars);
            setHomeScreen(autostart);
            if (lockNav) startLock();
            else stopLock();

            if (save) getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY_CFG, json).apply();
        } catch (Exception ignored) {
        }
    }

    @SuppressWarnings("deprecation")
    private boolean isLocked() {
        ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
        if (am == null) return false;
        if (Build.VERSION.SDK_INT >= 23) return am.getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
        return am.isInLockTaskMode();
    }

    private void startLock() {
        if (isLocked()) return;
        DevicePolicyManager dpm = (DevicePolicyManager) getSystemService(Context.DEVICE_POLICY_SERVICE);
        if (dpm != null && dpm.isDeviceOwnerApp(getPackageName())) {
            // Full kiosk: no confirmation, no way out without the PIN.
            dpm.setLockTaskPackages(new ComponentName(this, AdminReceiver.class), new String[]{getPackageName()});
        }
        try {
            startLockTask(); // Without device owner Android shows "Pin app?" (screen pinning).
        } catch (Exception ignored) {
        }
    }

    private void stopLock() {
        if (!isLocked()) return;
        try {
            stopLockTask();
        } catch (Exception ignored) {
        }
    }

    private void setHomeScreen(boolean enabled) {
        PackageManager pm = getPackageManager();
        pm.setComponentEnabledSetting(new ComponentName(this, getPackageName() + ".HomeAlias"),
                enabled ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                PackageManager.DONT_KILL_APP);
    }

    @SuppressWarnings("deprecation")
    private void setSystemBarsHidden(boolean hide) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            if (hide) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            } else {
                c.show(WindowInsets.Type.systemBars());
            }
        } else {
            View d = getWindow().getDecorView();
            d.setSystemUiVisibility(hide
                    ? View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    : View.SYSTEM_UI_FLAG_VISIBLE);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && hideBars) setSystemBarsHidden(true);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (lockNav) return; // kiosk: the Back button does nothing
        super.onBackPressed();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }
}
