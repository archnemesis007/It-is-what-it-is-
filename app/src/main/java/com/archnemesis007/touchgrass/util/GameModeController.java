package com.archnemesis007.touchgrass.util;

import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.util.Log;

import java.util.ArrayList;
import java.util.List;

import com.archnemesis007.touchgrass.receivers.AdminReceiver;

/**
 * Stage 5 game mode, running inside the sandbox (work profile).
 *
 * Entering freezes every installed sandbox app except the running game, blocks
 * their internet, and pauses background sync. Everything that was changed is
 * recorded and reverted by {@link #exitGameMode}. The state survives process
 * death in storage, so an exit always finds what was changed. This is the
 * sandbox half of the boost; DND and refresh-rate boosts live in the
 * main-profile drawer because they act outside the sandbox.
 */
public final class GameModeController {
    private static final String TAG = "GameModeController";

    // Persisted state: "<game>|<previously-visible apps>|<apps we blocked>|<prev master sync>"
    private static final String STATE_ACTIVE = "active";
    private static final String SEP_APP = ",";

    private GameModeController() {}

    /** Enter game mode for one game. A previous session is reverted first. */
    public static boolean enterGameMode(Context context, String gamePackage) {
        if (!Utility.isProfileOwner(context)) return false;
        if (gamePackage == null || gamePackage.isEmpty()
                || gamePackage.equals(context.getPackageName())) return false;
        if (isActive(context)) {
            // A leftover or a new pick: revert the old session before starting one.
            exitGameMode(context);
        }

        DevicePolicyManager dpm = context.getSystemService(DevicePolicyManager.class);
        ComponentName admin = new ComponentName(context, AdminReceiver.class);
        List<String> froze = new ArrayList<>();
        List<String> blocked = new ArrayList<>();

        for (ApplicationInfo info : context.getPackageManager().getInstalledApplications(0)) {
            String pkg = info.packageName;
            if (pkg.equals(context.getPackageName()) || pkg.equals(gamePackage)) continue;
            if ((info.flags & ApplicationInfo.FLAG_INSTALLED) == 0) continue;
            try {
                if (dpm.setApplicationHidden(admin, pkg, true)) {
                    froze.add(pkg);
                } else {
                    Log.w(TAG, "Could not freeze " + pkg + " for game mode");
                }
            } catch (RuntimeException e) {
                Log.e(TAG, "Could not freeze " + pkg + " for game mode", e);
            }
            try {
                if (!InternetController.isBlocked(context, pkg)
                        && InternetController.setBlocked(context, pkg, true)) {
                    blocked.add(pkg);
                }
            } catch (RuntimeException e) {
                Log.w(TAG, "Could not block internet for " + pkg + " in game mode", e);
            }
        }

        boolean syncWasOn = ContentResolver.getMasterSyncAutomatically();
        try {
            ContentResolver.setMasterSyncAutomatically(false);
        } catch (RuntimeException e) {
            // The previous value is still recorded; the exit revert will retry it.
            Log.w(TAG, "Could not pause background sync", e);
        }

        persistState(context, gamePackage, froze, blocked, syncWasOn);
        Log.i(TAG, "Game mode for " + gamePackage + ": froze " + froze.size()
                + ", blocked " + blocked.size());
        return true;
    }

    /** Revert everything game mode changed. Safe to call when nothing is active. */
    public static boolean exitGameMode(Context context) {
        String[] state = readState(context);
        if (state == null) return false;

        DevicePolicyManager dpm = context.getSystemService(DevicePolicyManager.class);
        ComponentName admin = new ComponentName(context, AdminReceiver.class);

        for (String pkg : split(state[1])) {
            try {
                dpm.setApplicationHidden(admin, pkg, false);
            } catch (RuntimeException e) {
                Log.e(TAG, "Could not un-freeze " + pkg + " after game mode", e);
            }
        }
        for (String pkg : split(state[2])) {
            try {
                InternetController.setBlocked(context, pkg, false);
            } catch (RuntimeException e) {
                Log.w(TAG, "Could not restore internet for " + pkg, e);
            }
        }
        try {
            ContentResolver.setMasterSyncAutomatically(Boolean.parseBoolean(state[3]));
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not restore background sync", e);
        }

        LocalStorageManager.getInstance().remove(LocalStorageManager.PREF_GAME_MODE_STATE);
        Log.i(TAG, "Game mode exited: unfroze " + split(state[1]).size()
                + ", unblocked " + split(state[2]).size());
        return true;
    }

    public static boolean isActive(Context context) {
        return readState(context) != null;
    }

    public static String getGamePackage(Context context) {
        return readState(context, 0);
    }

    private static void persistState(Context context, String game,
                                     List<String> froze, List<String> blocked, boolean syncWasOn) {
        List<String> unfrozen = new ArrayList<>();
        // Only apps that were actually hidden are recorded; un-freezing exactly
        // those restores the device without touching anything else.
        unfrozen.addAll(froze);
        String state = STATE_ACTIVE
                + "|" + game
                + "|" + Utility.stringJoin(SEP_APP, unfrozen.toArray(new String[0]))
                + "|" + Utility.stringJoin(SEP_APP, blocked.toArray(new String[0]))
                + "|" + syncWasOn;
        LocalStorageManager.getInstance().setString(LocalStorageManager.PREF_GAME_MODE_STATE, state);
    }

    private static String[] readState(Context context) {
        String raw = LocalStorageManager.getInstance().getString(LocalStorageManager.PREF_GAME_MODE_STATE);
        if (raw == null || !raw.startsWith(STATE_ACTIVE + "|")) return null;
        // game | frozen | blocked | syncPrev
        String[] parts = raw.split("\\|", -1);
        if (parts.length != 5) return null;
        return new String[]{parts[1], parts[2], parts[3], parts[4]};
    }

    private static String readState(Context context, int field) {
        String[] state = readState(context);
        return state == null ? null : state[field];
    }

    private static List<String> split(String joined) {
        List<String> result = new ArrayList<>();
        if (joined == null || joined.isEmpty()) return result;
        for (String pkg : joined.split(SEP_APP)) {
            if (!pkg.isEmpty()) result.add(pkg);
        }
        return result;
    }
}
