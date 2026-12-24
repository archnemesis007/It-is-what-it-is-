package io.github.archnemesis007.touchgrass.util;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;

// TouchGrass deliberately does not download or install its own updates. The release
// page is opened in the user's browser; Android's normal manual install flow is used
// after the APK has been downloaded there.
public final class Updater {
    private static final String RELEASES_URL =
            "https://github.com/archnemesis007/It-is-what-it-is-/releases";

    private Updater() {
    }

    public static void openReleasePage(Context context) {
        context.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(RELEASES_URL)));
    }
}
