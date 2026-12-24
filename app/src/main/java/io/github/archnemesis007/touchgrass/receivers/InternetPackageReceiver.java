package io.github.archnemesis007.touchgrass.receivers;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;

import io.github.archnemesis007.touchgrass.util.InternetController;
import io.github.archnemesis007.touchgrass.util.PrivacyController;
import io.github.archnemesis007.touchgrass.util.Utility;

// Rebuild the per-app tunnel after sandbox package changes. In particular, a package
// blocked before it was uninstalled must not silently regain direct networking when
// it is cloned back into the work profile.
public class InternetPackageReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (!Utility.isProfileOwner(context)) return;
        String action = intent.getAction();
        Uri data = intent.getData();
        if (data == null || !"package".equals(data.getScheme())) return;
        if (Intent.ACTION_PACKAGE_REMOVED.equals(action)
                && intent.getBooleanExtra(Intent.EXTRA_REPLACING, false)) {
            // PACKAGE_REPLACED/ADDED will refresh the replacement package.
            return;
        }
        if (Intent.ACTION_PACKAGE_ADDED.equals(action)
                && !intent.getBooleanExtra(Intent.EXTRA_REPLACING, false)) {
            // A newly installed sandbox app starts with dangerous permissions denied.
            // Replacements are updates, so they must not reset the user's choices.
            PrivacyController.denyPermissionsForNewApp(context, data.getSchemeSpecificPart());
        }
        if (Intent.ACTION_PACKAGE_ADDED.equals(action)
                || Intent.ACTION_PACKAGE_REMOVED.equals(action)
                || Intent.ACTION_PACKAGE_REPLACED.equals(action)) {
            InternetController.refresh(context);
        }
    }
}
