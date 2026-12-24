package io.github.archnemesis007.touchgrass.services;

import android.app.Notification;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.VpnService;
import android.os.ParcelFileDescriptor;
import android.util.Log;

import io.github.archnemesis007.touchgrass.R;
import io.github.archnemesis007.touchgrass.util.InternetController;
import io.github.archnemesis007.touchgrass.util.Utility;

import java.io.FileInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

// A local, drop-only VPN. Blocked apps are put on this tunnel and their packets are
// read and discarded; no traffic is sent to a VPN server. During a pass with no
// blocked apps, TouchGrass itself is a placeholder so other apps still bypass it.
public class InternetVpnService extends VpnService {
    public static final String ACTION_REFRESH =
            "io.github.archnemesis007.touchgrass.action.INTERNET_VPN_REFRESH";
    public static final String ACTION_STOP =
            "io.github.archnemesis007.touchgrass.action.INTERNET_VPN_STOP";

    private static final String TAG = "InternetVpnService";
    private static final int NOTIFICATION_ID = 0x1a77e5;

    private ParcelFileDescriptor mInterface;
    private Thread mDrainThread;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (!Utility.isProfileOwner(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            closeInterface();
            stopSelf();
            return START_NOT_STICKY;
        }

        InternetController.expirePassesForService(this);
        List<String> blockedApps = InternetController.getBlockedApps(this);
        boolean hasPasses = InternetController.hasActivePasses(this);
        if (blockedApps.isEmpty() && !hasPasses) {
            InternetController.onVpnUnavailable(this);
            stopSelf();
            return START_NOT_STICKY;
        }
        String description = blockedApps.isEmpty() && hasPasses
                ? getString(R.string.internet_vpn_pass_desc)
                : getString(R.string.internet_vpn_desc, blockedApps.size());
        Notification notification = Utility.buildNotification(this,
                getString(R.string.app_name),
                getString(R.string.internet_vpn_title),
                description,
                R.drawable.ic_notification_white_24dp);
        notification.flags |= Notification.FLAG_ONGOING_EVENT;
        try {
            startForeground(NOTIFICATION_ID, notification);
        } catch (RuntimeException e) {
            Log.e(TAG, "Could not start the VPN foreground service", e);
            InternetController.onVpnUnavailable(this);
            stopSelf();
            return START_NOT_STICKY;
        }

        if (VpnService.prepare(this) != null) {
            InternetController.onVpnUnavailable(this);
            stopSelf();
            return START_NOT_STICKY;
        }

        closeInterface();
        try {
            VpnService.Builder builder = new VpnService.Builder();
            builder.setSession(getString(R.string.app_name));
            List<String> tunnelApps = new ArrayList<>(blockedApps);
            if (tunnelApps.isEmpty()) {
                // An empty allowed-application list would route every app through the
                // tunnel. Use TouchGrass itself as a placeholder while only a pass is
                // active; all other apps continue to bypass the VPN.
                tunnelApps.add(getPackageName());
            }
            int installedApps = 0;
            for (String pkgName : tunnelApps) {
                try {
                    getPackageManager().getPackageInfo(pkgName, 0);
                    builder.addAllowedApplication(pkgName);
                    installedApps++;
                } catch (PackageManager.NameNotFoundException e) {
                    Log.w(TAG, "Blocked app is no longer installed: " + pkgName);
                }
            }
            if (installedApps == 0) {
                InternetController.onVpnUnavailable(this);
                stopSelf();
                return START_NOT_STICKY;
            }

            builder.addAddress("10.0.0.2", 32);
            builder.addRoute("0.0.0.0", 0);
            try {
                builder.addAddress("fd00::2", 64);
                builder.addRoute("::", 0);
            } catch (IllegalArgumentException e) {
                // IPv4 blocking still works on devices without IPv6 support.
                Log.w(TAG, "IPv6 is unavailable; using IPv4 only", e);
            }

            ParcelFileDescriptor tunnel = builder.establish();
            if (tunnel == null) {
                Log.w(TAG, "Android could not establish the VPN");
                InternetController.onVpnUnavailable(this);
                stopSelf();
                return START_NOT_STICKY;
            }
            mInterface = tunnel;
            startDrain(tunnel);
        } catch (Exception e) {
            Log.e(TAG, "Could not establish the sandbox VPN", e);
            InternetController.onVpnUnavailable(this);
            stopSelf();
            return START_NOT_STICKY;
        }
        return START_STICKY;
    }

    private void startDrain(ParcelFileDescriptor tunnel) {
        mDrainThread = new Thread(() -> {
            byte[] buffer = new byte[32768];
            try (FileInputStream input = new FileInputStream(tunnel.getFileDescriptor())) {
                while (!Thread.currentThread().isInterrupted()) {
                    if (input.read(buffer) < 0) break;
                }
            } catch (IOException ignored) {
                // Closing the tunnel is the normal way to stop the drain thread.
            }
        }, "TouchGrass-VPN-drain");
        mDrainThread.setDaemon(true);
        mDrainThread.start();
    }

    private synchronized void closeInterface() {
        if (mInterface != null) {
            try {
                mInterface.close();
            } catch (IOException ignored) {
            }
            mInterface = null;
        }
        if (mDrainThread != null) {
            mDrainThread.interrupt();
            mDrainThread = null;
        }
    }

    @Override
    public void onRevoke() {
        InternetController.onVpnRevoked(this);
        closeInterface();
        stopSelf();
        super.onRevoke();
    }

    @Override
    public void onDestroy() {
        closeInterface();
        stopForeground(true);
        super.onDestroy();
    }
}
