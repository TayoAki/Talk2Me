package com.marshmemos.notes;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.inputmethodservice.InputMethodService;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.View;
import android.view.inputmethod.InputConnection;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.core.content.ContextCompat;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;

/**
 * The Marshmemos voice keyboard: tap to talk in any app, and what was said is
 * transcribed on the phone and typed where the cursor is. Its face is the web
 * app's keyboard.html, served from the app's own files at the app's own
 * address (https://localhost), so it shares the app's downloaded speech model
 * and settings. Nothing is sent anywhere.
 */
public class DictationKeyboard extends InputMethodService {

    /** Debug builds only: CI has the keyboard type a recording, as if spoken. */
    static final String TEST_ACTION = "com.marshmemos.notes.KEYBOARD_TEST";

    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView web;
    private boolean pageReady;
    private boolean testPending;
    private BroadcastReceiver testReceiver;

    private boolean debuggable() {
        return (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        if (debuggable()) {
            testReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    testPending = true;
                    runTest();
                }
            };
            ContextCompat.registerReceiver(
                this, testReceiver, new IntentFilter(TEST_ACTION), ContextCompat.RECEIVER_EXPORTED);
        }
    }

    @Override
    public void onDestroy() {
        if (testReceiver != null) unregisterReceiver(testReceiver);
        if (web != null) web.destroy();
        super.onDestroy();
    }

    private void runTest() {
        if (!testPending || !pageReady || web == null) return;
        testPending = false;
        web.evaluateJavascript("window.dictateUrl && window.dictateUrl('/__keyboard-test.wav')", null);
    }

    @Override
    public View onCreateInputView() {
        pageReady = false;
        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new AppFiles());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                boolean allowed = ContextCompat.checkSelfPermission(
                    DictationKeyboard.this, Manifest.permission.RECORD_AUDIO)
                    == PackageManager.PERMISSION_GRANTED;
                if (allowed) {
                    request.grant(new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                } else {
                    request.deny();
                }
            }
        });
        web.addJavascriptInterface(new Bridge(), "MarshmemosKeyboard");
        web.loadUrl("https://localhost/keyboard.html");

        FrameLayout frame = new FrameLayout(this);
        int height = Math.round(200 * getResources().getDisplayMetrics().density);
        frame.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, height));
        return frame;
    }

    /** The web page's calls into the keyboard. */
    private class Bridge {
        @JavascriptInterface
        public void commit(String text) {
            main.post(() -> {
                InputConnection input = getCurrentInputConnection();
                String typed = text == null ? "" : text.trim();
                if (input == null || typed.isEmpty()) return;
                CharSequence before = input.getTextBeforeCursor(1, 0);
                if (before != null && before.length() > 0 && !Character.isWhitespace(before.charAt(0))) {
                    typed = " " + typed;
                }
                input.commitText(typed, 1);
            });
        }

        @JavascriptInterface
        public void deleteBack() {
            main.post(() -> sendDownUpKeyEvents(KeyEvent.KEYCODE_DEL));
        }

        @JavascriptInterface
        public void nextKeyboard() {
            main.post(() -> {
                if (Build.VERSION.SDK_INT >= 28 && switchToNextInputMethod(false)) return;
                InputMethodManager manager = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                if (manager != null) manager.showInputMethodPicker();
            });
        }

        @JavascriptInterface
        public void openApp() {
            main.post(() -> {
                Intent intent = new Intent(DictationKeyboard.this, MainActivity.class);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
            });
        }
    }

    /** Serves https://localhost/ from the app's web files, as the app itself does. */
    private class AppFiles extends WebViewClient {
        @Override
        public void onPageFinished(WebView view, String url) {
            pageReady = true;
            runTest();
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!"localhost".equals(url.getHost())) return null;
            String path = url.getPath() == null || url.getPath().equals("/") ? "/keyboard.html" : url.getPath();
            try {
                InputStream body;
                if (path.equals("/__keyboard-test.wav") && debuggable()) {
                    body = new FileInputStream(new File(getFilesDir(), "keyboard-test.wav"));
                } else if (path.contains("..")) {
                    return null;
                } else {
                    body = getAssets().open("public" + path);
                }
                String type = typeOf(path);
                return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, body);
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
            }
        }
    }

    private static String typeOf(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".wasm")) return "application/wasm";
        if (path.endsWith(".json") || path.endsWith(".webmanifest")) return "application/json";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".wav")) return "audio/wav";
        if (path.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }
}
