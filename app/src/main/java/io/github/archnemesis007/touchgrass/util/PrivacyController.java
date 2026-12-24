package io.github.archnemesis007.touchgrass.util;

import android.app.admin.DevicePolicyManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.PermissionInfo;
import android.os.Build;
import android.os.Bundle;
import android.os.UserManager;
import android.util.Log;

import java.util.ArrayList;
import java.util.List;

import io.github.archnemesis007.touchgrass.receivers.AdminReceiver;

/** Profile-owner operations used by Stage 3 privacy controls. */
public final class PrivacyController {
    public static final int FREEZE_SCOPE_UNSET = -1;
    public static final int FREEZE_LAUNCHED_ONLY = 0;
    public static final int FREEZE_GAMES_AND_MARKED = 1;
    public static final int FREEZE_ALL = 2;

    private static final String TAG = "PrivacyController";

    private PrivacyController() {}

    /** Cross-profile copy/paste restriction is available since API 21. */
    public static boolean isClipboardPolicySupported() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP;
    }

    /** Android 9 added the separate share-into-managed-profile restriction. */
    public static boolean isShareIntoManagedProfileSupported() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P;
    }

    /**
     * Apply the requested clipboard wall in the sandbox profile. When sharing is off,
     * request Android's cross-profile copy/paste and share-into-managed-profile
     * restrictions. When sharing is on, clear the supported restrictions. These flags are
     * policy state, not a guarantee that every copy path is blocked on every OEM.
     */
    public static void applyClipboardPolicy(Context context) {
        if (!Utility.isProfileOwner(context) || !isClipboardPolicySupported()) return;

        boolean share = SettingsManager.getInstance().getClipboardSharingEnabled();
        DevicePolicyManager dpm = context.getSystemService(DevicePolicyManager.class);
        ComponentName admin = new ComponentName(context, AdminReceiver.class);
        setRestriction(dpm, admin, UserManager.DISALLOW_CROSS_PROFILE_COPY_PASTE, !share);
        if (isShareIntoManagedProfileSupported()) {
            setRestriction(dpm, admin, UserManager.DISALLOW_SHARE_INTO_MANAGED_PROFILE, !share);
        }
    }

    private static void setRestriction(DevicePolicyManager dpm, ComponentName admin,
                                       String restriction, boolean disallow) {
        try {
            if (disallow) {
                dpm.addUserRestriction(admin, restriction);
            } else {
                dpm.clearUserRestriction(admin, restriction);
            }
        } catch (RuntimeException e) {
            // Do not crash the profile owner when an OEM rejects a restriction.
            // Empty room reads the actual restrictions and reports that the wall is off.
            Log.e(TAG, "Could not update clipboard restriction " + restriction, e);
        }
    }

    /** Check all restriction flags supported on this Android version; this is not a guarantee of every copy path. */
    public static boolean isClipboardWallEnforced(Context context) {
        if (!Utility.isProfileOwner(context) || !isClipboardPolicySupported()) return false;
        UserManager users = context.getSystemService(UserManager.class);
        if (users == null) return false;
        Bundle restrictions = users.getUserRestrictions();
        if (!restrictions.getBoolean(UserManager.DISALLOW_CROSS_PROFILE_COPY_PASTE, false)) {
            return false;
        }
        return !isShareIntoManagedProfileSupported()
                || restrictions.getBoolean(UserManager.DISALLOW_SHARE_INTO_MANAGED_PROFILE, false);
    }

    public static boolean hasWorkClipboard(Context context) {
        if (!Utility.isProfileOwner(context)) return false;
        try {
            ClipboardManager clipboard = context.getSystemService(ClipboardManager.class);
            if (clipboard == null) return false;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return clipboard.hasPrimaryClip();
            }
            // clearPrimaryClip() was added in API 28. Before then, the clear
            // operation below leaves an empty text clip, which is not nonempty data.
            return !isEmptyClip(clipboard.getPrimaryClip());
        } catch (RuntimeException e) {
            Log.e(TAG, "Could not read sandbox clipboard state", e);
            return false;
        }
    }

    private static boolean isEmptyClip(ClipData clip) {
        if (clip == null || clip.getItemCount() == 0) return true;
        for (int i = 0; i < clip.getItemCount(); i++) {
            ClipData.Item item = clip.getItemAt(i);
            if ((item.getText() != null && item.getText().length() > 0)
                    || (item.getHtmlText() != null && item.getHtmlText().length() > 0)
                    || item.getUri() != null || item.getIntent() != null) {
                return false;
            }
        }
        return true;
    }

    /** Clear the sandbox primary clip. The caller may need to restore the parent clip. */
    public static boolean clearWorkClipboard(Context context) {
        if (!Utility.isProfileOwner(context)) return false;
        try {
            ClipboardManager clipboard = context.getSystemService(ClipboardManager.class);
            if (clipboard == null) return false;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                clipboard.clearPrimaryClip();
            } else {
                // API 24-27 has no clearPrimaryClip(). Replace the clip with an
                // empty value rather than invoking a method that does not exist.
                clipboard.setPrimaryClip(ClipData.newPlainText("Empty", ""));
            }
            return true;
        } catch (RuntimeException e) {
            Log.e(TAG, "Could not clear sandbox clipboard", e);
            return false;
        }
    }

    /** List dangerous runtime permissions requested by a package in this profile. */
    public static List<String> getDangerousPermissions(Context context, String packageName) {
        List<String> result = new ArrayList<>();
        if (!Utility.isProfileOwner(context) || packageName == null
                || context.getPackageName().equals(packageName)) {
            return result;
        }

        PackageManager pm = context.getPackageManager();
        try {
            PackageInfo info = pm.getPackageInfo(packageName, PackageManager.GET_PERMISSIONS);
            if (info.requestedPermissions == null) return result;
            for (String permission : info.requestedPermissions) {
                try {
                    PermissionInfo permissionInfo = pm.getPermissionInfo(permission, 0);
                    int protection;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        protection = permissionInfo.getProtection()
                                & PermissionInfo.PROTECTION_MASK_BASE;
                    } else {
                        //noinspection deprecation
                        protection = permissionInfo.protectionLevel
                                & PermissionInfo.PROTECTION_MASK_BASE;
                    }
                    if (protection == PermissionInfo.PROTECTION_DANGEROUS
                            && !result.contains(permission)) {
                        result.add(permission);
                    }
                } catch (PackageManager.NameNotFoundException ignored) {
                    // A permission can disappear after an app or Android update.
                }
            }
        } catch (PackageManager.NameNotFoundException ignored) {
            // The package may have been uninstalled while the list was being built.
        }
        return result;
    }

    /** Deny every dangerous runtime permission requested by a newly added app. */
    public static boolean denyPermissionsForNewApp(Context context, String packageName) {
        if (!Utility.isProfileOwner(context) || packageName == null
                || context.getPackageName().equals(packageName)) {
            return false;
        }

        boolean success = true;
        DevicePolicyManager dpm = context.getSystemService(DevicePolicyManager.class);
        ComponentName admin = new ComponentName(context, AdminReceiver.class);
        for (String permission : getDangerousPermissions(context, packageName)) {
            try {
                if (!dpm.setPermissionGrantState(admin, packageName, permission,
                        DevicePolicyManager.PERMISSION_GRANT_STATE_DENIED)) {
                    success = false;
                }
            } catch (RuntimeException e) {
                success = false;
                Log.e(TAG, "Could not deny " + permission + " for " + packageName, e);
            }
        }
        if (!success) {
            Log.w(TAG, "Could not deny every dangerous permission for " + packageName);
        }
        return success;
    }

    public static boolean setPermissionGrantState(Context context, String packageName,
                                                   String permission, int state) {
        if (!Utility.isProfileOwner(context) || packageName == null || permission == null
                || context.getPackageName().equals(packageName)) {
            return false;
        }
        try {
            DevicePolicyManager dpm = context.getSystemService(DevicePolicyManager.class);
            ComponentName admin = new ComponentName(context, AdminReceiver.class);
            return dpm.setPermissionGrantState(admin, packageName, permission, state);
        } catch (RuntimeException e) {
            Log.e(TAG, "Could not change permission " + permission + " for " + packageName, e);
            return false;
        }
    }

    public static boolean isPermissionGranted(Context context, String packageName,
                                               String permission) {
        if (!Utility.isProfileOwner(context) || packageName == null || permission == null) {
            return false;
        }
        try {
            return context.getPackageManager().checkPermission(permission, packageName)
                    == PackageManager.PERMISSION_GRANTED;
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** Android's game category is developer supplied and is not a complete detector. */
    public static boolean isGame(ApplicationInfo info) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return info.category == ApplicationInfo.CATEGORY_GAME;
        }
        //noinspection deprecation
        return (info.flags & ApplicationInfo.FLAG_IS_GAME) != 0;
    }
}
