package com.archnemesis007.seamless;

import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** Tells the app, which cancels the event if it had something to close. See src/platform/back.ts. */
    private static final String BACK = "window.dispatchEvent(new Event('nativeback', { cancelable: true }))";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SlidesPlugin.class);
        registerPlugin(BackupPlugin.class);
        super.onCreate(savedInstanceState);
        if (bridge != null) {
            // The app is served from inside the APK, so an HTTP disk cache buys nothing except size:
            // Android counts WebView caches as user data, and they grew by megabytes just from opening
            // the templates. Refuse new entries, and clear what older versions left behind.
            WebView webView = bridge.getWebView();
            webView.getSettings().setCacheMode(WebSettings.LOAD_NO_CACHE);
            webView.clearCache(true);
        }
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        if (bridge == null) {
                            finish();
                            return;
                        }
                        bridge
                            .getWebView()
                            .evaluateJavascript(BACK, (nothingToClose) -> {
                                if (!"false".equals(nothingToClose)) moveTaskToBack(true);
                            });
                    }
                }
            );
    }
}
