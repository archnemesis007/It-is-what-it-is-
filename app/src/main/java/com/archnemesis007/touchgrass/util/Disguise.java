package com.archnemesis007.touchgrass.util;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import android.util.Log;

// Which name and icon the launcher shows.
//
// Android cannot rename an app at runtime, so each disguise is an
// <activity-alias> declared up front in the manifest (see the MainAlias entries).
// Switching means enabling the chosen alias and disabling the rest; exactly one
// stays enabled, which is what keeps a working launcher entry at all times.
public final class Disguise {
    private static final String TAG = "Disguise";

    /** The default: the app's own name and icon. */
    public static final String TOUCHGRASS = "touchgrass";
    public static final String AREA51 = "area51";
    public static final String BONKJAIL = "bonkjail";
    public static final String NOWIFI = "nowifi";
    public static final String CHADBOX = "chadbox";
    public static final String SUSBOX = "susbox";
    public static final String SHREKSWAMP = "shrekswamp";
    public static final String PEPEVAULT = "pepevault";

    /** Every disguise, in the order the settings dialog shows them. */
    public static final String[] IDS = {
            TOUCHGRASS, AREA51, BONKJAIL, NOWIFI, CHADBOX, SUSBOX, SHREKSWAMP, PEPEVAULT,
    };

    /** The manifest alias for each id, same order as IDS. */
    private static final String[] ALIASES = {
            ".ui.MainAliasTouchGrass",
            ".ui.MainAliasArea51",
            ".ui.MainAliasBonkJail",
            ".ui.MainAliasNoWifi",
            ".ui.MainAliasChadBox",
            ".ui.MainAliasSusBox",
            ".ui.MainAliasShrekSwamp",
            ".ui.MainAliasPepeVault",
    };

    private Disguise() {
    }

    /** The alias class belonging to an id, falling back to the default. */
    private static String aliasFor(String id) {
        for (int i = 0; i < IDS.length; i++) {
            if (IDS[i].equals(id)) return ALIASES[i];
        }
        return ALIASES[0];
    }

    /** The disguise currently stored, or the default when none is stored. */
    public static String current() {
        String stored = LocalStorageManager.getInstance().getString(
                LocalStorageManager.PREF_APP_DISGUISE);
        if (stored == null) return TOUCHGRASS;
        for (String id : IDS) {
            if (id.equals(stored)) return id;
        }
        return TOUCHGRASS;
    }

    /** Stores the choice. The caller syncs settings and re-applies it. */
    public static void remember(String id) {
        LocalStorageManager.getInstance().setString(LocalStorageManager.PREF_APP_DISGUISE, id);
    }

    /**
     * Makes sure the stored disguise is the only enabled alias. Runs on every
     * start because an update restores the manifest defaults, which would
     * otherwise silently put the app's own name and icon back.
     */
    public static void applyStored(Context context) {
        apply(context, current());
    }

    /** Enables one alias and disables the others. */
    public static void apply(Context context, String id) {
        if (context == null) return;
        String wanted = aliasFor(id);
        PackageManager pm = context.getPackageManager();
        if (pm == null) return;

        // Enable the target first: the launcher should never see zero entries.
        setEnabled(pm, context, wanted, true);
        for (String alias : ALIASES) {
            if (alias.equals(wanted)) continue;
            setEnabled(pm, context, alias, false);
        }
    }

    private static void setEnabled(PackageManager pm, Context context, String alias,
                                   boolean enabled) {
        ComponentName component = new ComponentName(context.getPackageName(),
                context.getPackageName() + alias);
        int wanted = enabled
                ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
        try {
            if (pm.getComponentEnabledSetting(component) == wanted) return;
            pm.setComponentEnabledSetting(component, wanted, PackageManager.DONT_KILL_APP);
        } catch (IllegalArgumentException | SecurityException e) {
            // An alias missing from the manifest (or a locked-down device) must not
            // take the app down; the previous entry simply stays as it was.
            Log.w(TAG, "Could not switch the launcher entry " + alias, e);
        }
    }
}
