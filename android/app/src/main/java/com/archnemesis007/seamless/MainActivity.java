package com.archnemesis007.seamless;

import android.os.Bundle;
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
