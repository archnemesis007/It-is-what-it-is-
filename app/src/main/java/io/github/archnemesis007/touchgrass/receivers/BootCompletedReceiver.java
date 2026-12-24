package io.github.archnemesis007.touchgrass.receivers;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import io.github.archnemesis007.touchgrass.util.InternetController;
import io.github.archnemesis007.touchgrass.util.SettingsManager;
import io.github.archnemesis007.touchgrass.util.Utility;

// Always-on VPN restores the tunnel after reboot. This receiver also expires any
// passes whose ten-minute deadline elapsed while the phone was off.
public class BootCompletedReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if ((Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction()))
                && Utility.isProfileOwner(context)) {
            InternetController.refresh(context);
            // Reapply the complete owner-side policy set, including contact search,
            // clipboard restrictions, payment stub, and the screen-lock listener.
            SettingsManager.getInstance().applyAll();
        }
    }
}
