package com.archnemesis007.touchgrass.util;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Per-app proxy routing. Each sandbox app can follow the global setting, be sent
// out directly, or be sent through the SOCKS5 proxy regardless of the global
// setting. Rules travel as "package=mode" strings, which is what the settings
// snapshot already does for every other list.
public final class ProxyRules {
    /** Follow whatever the proxy switch says (the default for every app). */
    public static final String MODE_DEFAULT = "default";
    /** Always connect directly, even when the proxy is on. */
    public static final String MODE_DIRECT = "direct";
    /** Use the proxy when one is registered. */
    public static final String MODE_PROXY = "proxy";

    private ProxyRules() {
    }

    /** Parses the stored rules into a package -> mode map. */
    public static Map<String, String> parse(String[] stored) {
        Map<String, String> rules = new HashMap<>();
        if (stored == null) return rules;
        for (String entry : stored) {
            if (entry == null) continue;
            int eq = entry.indexOf('=');
            if (eq <= 0 || eq == entry.length() - 1) continue;
            String pkg = entry.substring(0, eq).trim();
            String mode = entry.substring(eq + 1).trim();
            if (pkg.isEmpty()) continue;
            if (MODE_DIRECT.equals(mode) || MODE_PROXY.equals(mode)) {
                rules.put(pkg, mode);
            }
        }
        return rules;
    }

    /** The stored mode for a package; MODE_DEFAULT when it has no rule. */
    public static String modeOf(Map<String, String> rules, String pkg) {
        if (rules == null || pkg == null) return MODE_DEFAULT;
        String mode = rules.get(pkg);
        return mode == null ? MODE_DEFAULT : mode;
    }

    /** Returns a copy of the rule list with one package set to mode. */
    public static String[] with(String[] stored, String pkg, String mode) {
        List<String> kept = new ArrayList<>();
        if (stored != null) {
            for (String entry : stored) {
                if (entry == null) continue;
                String trimmed = entry.trim();
                if (trimmed.isEmpty()) continue;
                int eq = trimmed.indexOf('=');
                if (eq > 0 && trimmed.substring(0, eq).trim().equals(pkg)) continue;
                kept.add(trimmed);
            }
        }
        // "default" is the absence of a rule, so it is never stored.
        if (pkg != null && !pkg.isEmpty()
                && !MODE_DEFAULT.equals(mode)
                && (MODE_DIRECT.equals(mode) || MODE_PROXY.equals(mode))) {
            kept.add(pkg + "=" + mode);
        }
        return kept.toArray(new String[0]);
    }

    /** How many apps carry an explicit rule; used for the settings summary. */
    public static int count(String[] stored) {
        return parse(stored).size();
    }
}
