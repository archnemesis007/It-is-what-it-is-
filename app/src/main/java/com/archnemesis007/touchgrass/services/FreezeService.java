package com.archnemesis007.touchgrass.services;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.app.admin.DevicePolicyManager;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.os.IBinder;
import android.util.Log;

import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;

import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.archnemesis007.touchgrass.R;
import com.archnemesis007.touchgrass.receivers.AdminReceiver;
import com.archnemesis007.touchgrass.ui.DummyActivity;
import com.archnemesis007.touchgrass.util.GameModeController;
import com.archnemesis007.touchgrass.util.LocalStorageManager;
import com.archnemesis007.touchgrass.util.PrivacyController;
import com.archnemesis007.touchgrass.util.SettingsManager;
import com.archnemesis007.touchgrass.util.Utility;

/** Freezes the selected sandbox apps when the screen is locked. */
public class FreezeService extends Service {
    private static final String TAG = "FreezeService";

    // Apps launched through Unfreeze & Launch are kept in addition to the selected scope.
    private static List<String> sAppToFreeze = new ArrayList<>();

    public static synchronized void registerAppToFreeze(String app) {
        if (app == null || app.isEmpty()) return;
        if (!sAppToFreeze.contains(app)) {
            sAppToFreeze.add(app);
        }
    }

    public static synchronized boolean hasPendingAppToFreeze() {
        return !sAppToFreeze.isEmpty();
    }

    /** Start or stop the screen-lock listener according to the synchronized setting. */
    public static void update(Context context) {
        if (!Utility.isProfileOwner(context)) return;
        Intent intent = new Intent(context, FreezeService.class);
        SettingsManager settings = SettingsManager.getInstance();
        if (settings.getAutoFreezeServiceEnabled() && settings.hasAutoFreezeScope()) {
            try {
                ContextCompat.startForegroundService(context, intent);
            } catch (RuntimeException e) {
                Log.e(TAG, "Could not start auto-freeze service", e);
            }
        } else {
            clearPendingApps();
            context.stopService(intent);
        }
    }

    private static void clearPendingApps() {
        synchronized (FreezeService.class) {
            sAppToFreeze = new ArrayList<>();
        }
    }

    // An app being inactive for this amount of time is considered foreground.
    private static final long APP_INACTIVE_TIMEOUT = 1000;
    private static final int NOTIFICATION_ID = 0xe49c0;

    private boolean mLockReceiverRegistered = false;
    private boolean mUnlockReceiverRegistered = false;

    // The actual receiver of the screen-off event.
    private final BroadcastReceiver mLockReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (!hasValidAutoFreezeSettings()) {
                cancelDelayedFreeze();
                clearPendingApps();
                stopSelf();
                return;
            }
            // A new lock replaces any older delayed job. This also covers an
            // empty app batch or a settings change while the service is alive.
            cancelDelayedFreeze();
            // Save usage statistics at the moment of locking for "skip foreground".
            mScreenLockTime = new Date().getTime();
            mUsageStats = new HashMap<>();
            if (SettingsManager.getInstance().getSkipForegroundEnabled()
                    && Utility.checkUsageStatsPermission(FreezeService.this)) {
                UsageStatsManager usm = getSystemService(UsageStatsManager.class);
                if (usm != null) {
                    mUsageStats = usm.queryAndAggregateUsageStats(
                            mScreenLockTime - APP_INACTIVE_TIMEOUT, mScreenLockTime);
                }
            }

            List<String> apps = getAppsToFreeze();
            int delay = SettingsManager.getInstance().getAutoFreezeDelay();
            if (delay <= 0) {
                // Do not use an alarm for the default Stage 3 instant-freeze path.
                freezeApps(apps);
                return;
            }

            if (apps.isEmpty()) return;
            if (mAlarmManager == null) {
                Log.w(TAG, "AlarmManager is unavailable; freezing immediately");
                freezeApps(apps);
                return;
            }
            // A delayed freeze can be canceled if the screen is turned back on.
            try {
                registerUnlockReceiver();
                mAlarmManager.set(AlarmManager.RTC_WAKEUP,
                        System.currentTimeMillis() + ((long) delay) * 1000,
                        null, mFreezeWork, null);
            } catch (RuntimeException e) {
                // A missing/broken alarm must not leave the apps running indefinitely.
                Log.w(TAG, "Could not schedule delayed freeze; freezing immediately", e);
                cancelDelayedFreeze();
                freezeApps(apps);
            }
        }
    };

    // Cancel a delayed freeze if the screen comes back on before the delay expires.
    private final BroadcastReceiver mUnlockReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            cancelDelayedFreeze();
        }
    };

    // Usage statistics at the moment the screen was locked.
    private Map<String, UsageStats> mUsageStats = new HashMap<>();
    private long mScreenLockTime = -1;
    private AlarmManager mAlarmManager;

    private final AlarmManager.OnAlarmListener mFreezeWork = () -> {
        synchronized (FreezeService.class) {
            unregisterUnlockReceiver();
            if (!hasValidAutoFreezeSettings()) {
                clearPendingApps();
                stopSelf();
                return;
            }
            freezeApps(getAppsToFreeze());
        }
    };

    private List<String> getAppsToFreeze() {
        Set<String> apps = new LinkedHashSet<>();
        synchronized (FreezeService.class) {
            apps.addAll(sAppToFreeze);
        }

        SettingsManager settings = SettingsManager.getInstance();
        int scope = settings.getAutoFreezeScope();
        if (!settings.getAutoFreezeServiceEnabled()
                || scope == PrivacyController.FREEZE_SCOPE_UNSET) {
            // Auto freeze is off or no scope was chosen. Do not invent a default
            // that could freeze apps unexpectedly when the screen locks.
            return new ArrayList<>();
        }
        if (scope != PrivacyController.FREEZE_LAUNCHED_ONLY) {
            List<ApplicationInfo> installed = getPackageManager().getInstalledApplications(0);
            for (ApplicationInfo info : installed) {
                String packageName = info.packageName;
                if (getPackageName().equals(packageName)
                        || (info.flags & ApplicationInfo.FLAG_INSTALLED) == 0) {
                    // TouchGrass must remain running so the sandbox stays manageable.
                    // The all-app scope intentionally includes Android system apps.
                    continue;
                }
                if (scope == PrivacyController.FREEZE_ALL
                        || PrivacyController.isGame(info)
                        || isMarked(packageName)) {
                    apps.add(packageName);
                }
            }
        }
        // This also protects the launched-only path from a malformed queued intent.
        apps.remove(getPackageName());
        return new ArrayList<>(apps);
    }

    private boolean isMarked(String packageName) {
        return LocalStorageManager.getInstance().stringListContains(
                LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE, packageName);
    }

    private void freezeApps(List<String> apps) {
        if (!hasValidAutoFreezeSettings()) {
            clearPendingApps();
            return;
        }
        DevicePolicyManager dpm = getSystemService(DevicePolicyManager.class);
        if (dpm == null) return;
        ComponentName adminComponent = new ComponentName(this, AdminReceiver.class);
        List<String> stillPending = new ArrayList<>();
        synchronized (FreezeService.class) {
            stillPending.addAll(sAppToFreeze);
        }

        for (String app : apps) {
            if (app == null || app.isEmpty() || getPackageName().equals(app)) continue;
            // The screen-lock path must never freeze the app that game mode keeps
            // running; a hidden game would just sit there until it is un-frozen.
            if (GameModeController.isActive(this)
                    && app.equals(GameModeController.getGamePackage(this))) {
                stillPending.remove(app);
                continue;
            }
            boolean shouldFreeze = true;
            UsageStats stats = mUsageStats == null ? null : mUsageStats.get(app);
            if (SettingsManager.getInstance().getSkipForegroundEnabled()
                    && stats != null && mScreenLockTime - stats.getLastTimeUsed() <= APP_INACTIVE_TIMEOUT
                    && stats.getTotalTimeInForeground() >= APP_INACTIVE_TIMEOUT) {
                // Don't freeze a foreground app when the user requested that exception.
                shouldFreeze = false;
            }

            if (shouldFreeze) {
                try {
                    dpm.setApplicationHidden(adminComponent, app, true);
                } catch (RuntimeException e) {
                    // Keep pending apps so a later screen lock can retry them.
                    Log.e(TAG, "Could not freeze " + app, e);
                    continue;
                }
            }
            // A foreground app skipped by the user's exception is no longer pending.
            // Only a failed DevicePolicyManager call remains queued for a later retry.
            stillPending.remove(app);
        }

        synchronized (FreezeService.class) {
            sAppToFreeze = stillPending;
        }
    }

    private void cancelDelayedFreeze() {
        if (mAlarmManager != null) mAlarmManager.cancel(mFreezeWork);
        unregisterUnlockReceiver();
    }

    private void registerUnlockReceiver() {
        if (mUnlockReceiverRegistered) return;
        registerReceiver(mUnlockReceiver, new IntentFilter(Intent.ACTION_SCREEN_ON));
        mUnlockReceiverRegistered = true;
    }

    private void unregisterUnlockReceiver() {
        if (!mUnlockReceiverRegistered) return;
        try {
            unregisterReceiver(mUnlockReceiver);
        } catch (IllegalArgumentException ignored) {
            // The receiver may already have been unregistered during teardown.
        }
        mUnlockReceiverRegistered = false;
    }

    private boolean hasValidAutoFreezeSettings() {
        SettingsManager settings = SettingsManager.getInstance();
        return settings.getAutoFreezeServiceEnabled() && settings.hasAutoFreezeScope();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        if (!hasValidAutoFreezeSettings()) {
            // A stale or direct start must not leave a receiver or queue alive without a scope.
            clearPendingApps();
            stopSelf();
            return;
        }
        ensureListening();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (!hasValidAutoFreezeSettings()) {
            clearPendingApps();
            stopSelf();
            return START_NOT_STICKY;
        }
        // A start request can also be the settings-change retry after an invalid
        // direct start. Recreate the listener if necessary, and replace any old alarm.
        ensureListening();
        cancelDelayedFreeze();
        return START_STICKY;
    }

    private void ensureListening() {
        if (mAlarmManager == null) {
            mAlarmManager = getSystemService(AlarmManager.class);
        }
        if (mLockReceiverRegistered) return;
        registerReceiver(mLockReceiver, new IntentFilter(Intent.ACTION_SCREEN_OFF));
        mLockReceiverRegistered = true;
        // Keep a foreground notification while the screen-lock listener is active.
        setForeground();
    }

    @Override
    public void onDestroy() {
        cancelDelayedFreeze();
        if (mLockReceiverRegistered) {
            try {
                unregisterReceiver(mLockReceiver);
            } catch (IllegalArgumentException ignored) {
                // Already unregistered.
            }
            mLockReceiverRegistered = false;
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void setForeground() {
        Notification notification = Utility.buildNotification(this,
                getString(R.string.service_auto_freeze_title),
                getString(R.string.service_auto_freeze_title),
                getString(R.string.service_auto_freeze_desc),
                R.drawable.ic_lock_open_white_24dp
        );

        // Add a quick action to freeze all applications in the current list right now.
        try {
            Intent intentFreeze = new Intent(DummyActivity.PUBLIC_FREEZE_ALL);
            // The intent for the shortcut lives in the main profile, while this
            // service runs in the work profile. It is optional during early boot,
            // before the cross-profile filters have been restored.
            Utility.transferIntentToProfileUnsigned(this, intentFreeze);
            notification.actions = new Notification.Action[] {
                    new Notification.Action.Builder(
                            null, getString(R.string.service_auto_freeze_now),
                            PendingIntent.getActivity(this, 0, intentFreeze,
                                    PendingIntent.FLAG_IMMUTABLE)
                    ).build()
            };
        } catch (RuntimeException e) {
            Log.w(TAG, "Auto-freeze shortcut is unavailable; starting without it", e);
        }
        startForeground(NOTIFICATION_ID, notification);
    }
}
