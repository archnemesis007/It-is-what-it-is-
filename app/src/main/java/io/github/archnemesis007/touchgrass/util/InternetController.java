package io.github.archnemesis007.touchgrass.util;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.net.Uri;
import android.net.VpnService;
import android.util.Log;

import androidx.core.content.ContextCompat;

import io.github.archnemesis007.touchgrass.receivers.AdminReceiver;
import io.github.archnemesis007.touchgrass.receivers.InternetPassReceiver;
import io.github.archnemesis007.touchgrass.services.InternetVpnService;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.Set;

// Owns the sandbox's internet policy. The main profile talks to SandboxService in
// the work profile; this class and its preferences therefore run in that profile.
public final class InternetController {
    private static final String TAG = "InternetController";
    private static final long PASS_DURATION_MS = 10 * 60 * 1000L;
    private static final Object LOCK = new Object();

    private InternetController() {
    }

    public static List<String> getBlockedApps(Context context) {
        synchronized (LOCK) {
            return new ArrayList<>(readBlockedApps(context));
        }
    }

    public static boolean isBlocked(Context context, String pkgName) {
        synchronized (LOCK) {
            return readBlockedApps(context).contains(pkgName);
        }
    }

    public static boolean isVpnPrepared(Context context) {
        try {
            return VpnService.prepare(context) == null;
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not check VPN preparation", e);
            return false;
        }
    }

    public static boolean canScheduleExactAlarms(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        try {
            return context.getSystemService(AlarmManager.class).canScheduleExactAlarms();
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not check exact alarm access", e);
            return false;
        }
    }

    // blocked=true means that this app should be blocked. Permission is requested
    // by SandboxService before a new blocked app is saved.
    public static boolean setBlocked(Context context, String pkgName, boolean blocked) {
        if (pkgName == null || pkgName.equals(context.getPackageName())) return false;
        synchronized (LOCK) {
            Set<String> apps = readBlockedApps(context);
            if (blocked) {
                // Save the block first. If the process dies before the old pass is
                // cancelled, the app remains blocked instead of failing open.
                if (apps.add(pkgName)) writeBlockedApps(context, apps);
                cancelPassLocked(context, pkgName);
            } else {
                // Cancel the pass first. If the process dies before removal, the
                // app remains blocked rather than retaining a stale future pass.
                cancelPassLocked(context, pkgName);
                if (apps.remove(pkgName)) writeBlockedApps(context, apps);
            }
            refreshLocked(context);
            return true;
        }
    }

    // Temporarily allow a currently blocked app for ten minutes. The pass is
    // persisted so it also expires correctly after a reboot.
    public static boolean startPass(Context context, String pkgName) {
        if (pkgName == null || pkgName.equals(context.getPackageName())) return false;
        synchronized (LOCK) {
            Set<String> apps = readBlockedApps(context);
            if (!apps.contains(pkgName)) return false;
            Map<String, Long> passes = readPasses(context);
            long expiry = System.currentTimeMillis() + PASS_DURATION_MS;
            passes.put(pkgName, expiry);
            // Save the deadline first. A crash before the blocked-list write leaves
            // the app blocked, which is safer than losing the pass and failing open.
            writePasses(context, passes);
            apps.remove(pkgName);
            writeBlockedApps(context, apps);
            schedulePassLocked(context, pkgName, expiry);
            refreshLocked(context);
            return true;
        }
    }

    public static boolean hasActivePasses(Context context) {
        synchronized (LOCK) {
            // Callers refresh/expire deadlines before asking this question.
            return !readPasses(context).isEmpty();
        }
    }

    public static void refresh(Context context) {
        synchronized (LOCK) {
            refreshLocked(context);
        }
    }

    // Called by InternetVpnService without recursively starting another service.
    public static void expirePassesForService(Context context) {
        synchronized (LOCK) {
            expireDuePassesLocked(context);
            Map<String, Long> passes = readPasses(context);
            for (Map.Entry<String, Long> entry : passes.entrySet()) {
                schedulePassLocked(context, entry.getKey(), entry.getValue());
            }
        }
    }

    public static void onVpnRevoked(Context context) {
        synchronized (LOCK) {
            disableAlwaysOn(context);
        }
    }

    public static void onVpnUnavailable(Context context) {
        synchronized (LOCK) {
            disableAlwaysOn(context);
        }
    }

    private static void refreshLocked(Context context) {
        expireDuePassesLocked(context);
        Map<String, Long> passes = readPasses(context);
        for (Map.Entry<String, Long> entry : passes.entrySet()) {
            schedulePassLocked(context, entry.getKey(), entry.getValue());
        }

        Set<String> apps = readBlockedApps(context);
        boolean hasPasses = !passes.isEmpty();
        if (apps.isEmpty() && !hasPasses) {
            stopVpn(context);
            disableAlwaysOn(context);
        } else if (isVpnPrepared(context)) {
            // During a pass with no permanently blocked apps, the VPN service keeps
            // a placeholder tunnel alive so always-on and reboot expiry still work.
            enableAlwaysOn(context, false);
            startVpn(context);
        } else {
            // Do not establish a tunnel without current user consent. The next
            // explicit internet-off action will ask for consent again.
            stopVpn(context);
            if (apps.isEmpty()) disableAlwaysOn(context);
        }
    }

    private static void expireDuePassesLocked(Context context) {
        long now = System.currentTimeMillis();
        Set<String> apps = readBlockedApps(context);
        Map<String, Long> passes = readPasses(context);
        boolean changed = false;
        Iterator<Map.Entry<String, Long>> iterator = passes.entrySet().iterator();
        while (iterator.hasNext()) {
            Map.Entry<String, Long> entry = iterator.next();
            if (entry.getValue() <= now) {
                apps.add(entry.getKey());
                iterator.remove();
                cancelPassAlarm(context, entry.getKey());
                changed = true;
            }
        }
        if (changed) {
            writeBlockedApps(context, apps);
            writePasses(context, passes);
        }
    }

    private static Set<String> readBlockedApps(Context context) {
        Set<String> result = new TreeSet<>();
        for (String pkgName : LocalStorageManager.getInstance().getStringList(
                LocalStorageManager.PREF_INTERNET_BLOCKED_LIST)) {
            if (pkgName != null && !pkgName.isEmpty()
                    && !pkgName.equals(context.getPackageName())) {
                result.add(pkgName);
            }
        }
        return result;
    }

    private static void writeBlockedApps(Context context, Set<String> apps) {
        LocalStorageManager.getInstance().setStringList(
                LocalStorageManager.PREF_INTERNET_BLOCKED_LIST, apps.toArray(new String[0]));
    }

    private static Map<String, Long> readPasses(Context context) {
        Map<String, Long> result = new TreeMap<>();
        for (String entry : LocalStorageManager.getInstance().getStringList(
                LocalStorageManager.PREF_INTERNET_PASS_LIST)) {
            if (entry == null) continue;
            int separator = entry.lastIndexOf('|');
            if (separator <= 0) continue;
            String pkgName = entry.substring(0, separator);
            try {
                long expiry = Long.parseLong(entry.substring(separator + 1));
                if (!pkgName.isEmpty() && !pkgName.equals(context.getPackageName())) {
                    result.put(pkgName, expiry);
                }
            } catch (NumberFormatException ignored) {
                // Ignore a damaged entry rather than disabling all internet controls.
            }
        }
        return result;
    }

    private static void writePasses(Context context, Map<String, Long> passes) {
        List<String> entries = new ArrayList<>();
        for (Map.Entry<String, Long> entry : passes.entrySet()) {
            entries.add(entry.getKey() + "|" + entry.getValue());
        }
        LocalStorageManager.getInstance().setStringList(
                LocalStorageManager.PREF_INTERNET_PASS_LIST, entries.toArray(new String[0]));
    }

    private static void cancelPassLocked(Context context, String pkgName) {
        Map<String, Long> passes = readPasses(context);
        if (passes.remove(pkgName) != null) writePasses(context, passes);
        cancelPassAlarm(context, pkgName);
    }

    private static Intent passIntent(Context context, String pkgName) {
        Uri data = new Uri.Builder()
                .scheme("touchgrass")
                .authority("internet-pass")
                .appendPath(pkgName)
                .build();
        return new Intent(context, InternetPassReceiver.class)
                .setAction(InternetPassReceiver.ACTION_EXPIRE)
                .setData(data);
    }

    private static void schedulePassLocked(Context context, String pkgName, long expiry) {
        PendingIntent pendingIntent = PendingIntent.getBroadcast(context, 0,
                passIntent(context, pkgName),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        try {
            AlarmManager alarms = context.getSystemService(AlarmManager.class);
            if (!canScheduleExactAlarms(context)) {
                scheduleInexactPass(alarms, expiry, pendingIntent);
            } else {
                try {
                    alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, expiry, pendingIntent);
                } catch (SecurityException e) {
                    Log.w(TAG, "Exact alarm access is unavailable; using an inexact alarm", e);
                    scheduleInexactPass(alarms, expiry, pendingIntent);
                }
            }
        } catch (RuntimeException e) {
            // The persisted deadline remains authoritative. A later refresh or boot
            // will reconcile it even if Android refuses to schedule an alarm.
            Log.w(TAG, "Could not schedule the internet pass alarm", e);
        }
    }

    private static void scheduleInexactPass(AlarmManager alarms, long expiry,
                                            PendingIntent pendingIntent) {
        try {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, expiry, pendingIntent);
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not schedule the fallback internet pass alarm", e);
            try {
                alarms.set(AlarmManager.RTC_WAKEUP, expiry, pendingIntent);
            } catch (RuntimeException ignored) {
                // The deadline is still persisted for the next refresh or boot.
            }
        }
    }

    private static void cancelPassAlarm(Context context, String pkgName) {
        PendingIntent pendingIntent = PendingIntent.getBroadcast(context, 0,
                passIntent(context, pkgName),
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pendingIntent != null) {
            context.getSystemService(AlarmManager.class).cancel(pendingIntent);
            pendingIntent.cancel();
        }
    }

    private static void startVpn(Context context) {
        Intent intent = new Intent(context, InternetVpnService.class)
                .setAction(InternetVpnService.ACTION_REFRESH);
        try {
            ContextCompat.startForegroundService(context, intent);
        } catch (RuntimeException e) {
            Log.e(TAG, "Could not start the sandbox VPN", e);
        }
    }

    private static void stopVpn(Context context) {
        try {
            context.stopService(new Intent(context, InternetVpnService.class));
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not stop the sandbox VPN", e);
        }
    }

    private static void enableAlwaysOn(Context context, boolean replace) {
        if (!Utility.isProfileOwner(context)) return;
        try {
            DevicePolicyManager manager = context.getSystemService(DevicePolicyManager.class);
            ComponentName admin = new ComponentName(context, AdminReceiver.class);
            String current = manager.getAlwaysOnVpnPackage(admin);
            if (context.getPackageName().equals(current) || replace || current == null) {
                // Lockdown is deliberately off: unrelated apps must keep networking
                // if the local tunnel is temporarily unavailable. Reassert this even
                // when TouchGrass was already the always-on package.
                manager.setAlwaysOnVpnPackage(admin, context.getPackageName(), false);
            }
        } catch (Exception e) {
            Log.w(TAG, "Always-on VPN is unavailable; using the current VPN session", e);
        }
    }

    private static void disableAlwaysOn(Context context) {
        if (!Utility.isProfileOwner(context)) return;
        try {
            DevicePolicyManager manager = context.getSystemService(DevicePolicyManager.class);
            ComponentName admin = new ComponentName(context, AdminReceiver.class);
            if (context.getPackageName().equals(manager.getAlwaysOnVpnPackage(admin))) {
                manager.setAlwaysOnVpnPackage(admin, null, false);
            }
        } catch (Exception e) {
            Log.w(TAG, "Could not clear the always-on VPN setting", e);
        }
    }
}
