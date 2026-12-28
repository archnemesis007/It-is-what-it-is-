package com.archnemesis007.touchgrass.util;

import java.text.SimpleDateFormat;
import java.util.ArrayDeque;
import java.util.Date;
import java.util.Deque;
import java.util.Locale;

// A small, in-memory record of what the connection engine decided, kept where the
// VPN runs (the sandbox) and read from the main app over the sandbox binder.
//
// It is deliberately bounded and never written to disk: 300 entries, cleared when
// the service stops or the user clears it, so it stays a "what just happened"
// view rather than a browsing history. Repeats of the same decision are folded
// into one line with a count instead of filling the buffer.
public final class ConnectionLog {
    private static final int CAPACITY = 300;
    private static final long REPEAT_WINDOW_MS = 3000;
    private static final SimpleDateFormat TIME =
            new SimpleDateFormat("HH:mm:ss", Locale.ROOT);

    private static final class Entry {
        // The line without its time, kept so a repeat can be spotted without
        // formatting a clock string for every connection.
        final String body;
        final String text;
        final long at;
        int repeats = 1;

        Entry(String body, String text, long at) {
            this.body = body;
            this.text = text;
            this.at = at;
        }
    }

    private static final Deque<Entry> sEntries = new ArrayDeque<>();
    private static int sBlocked = 0;
    private static int sAllowed = 0;
    private static int sDnsBlocked = 0;

    private ConnectionLog() {
    }

    /** Records an outgoing connection and the engine's decision for it. */
    public static synchronized void connection(boolean blocked, String app, String dest,
                                               String route) {
        if (blocked) {
            sBlocked++;
        } else {
            sAllowed++;
        }
        // "ALLOW→P" / "ALLOW→WG" make it visible which way a connection left.
        String kind = blocked ? "BLOCK  "
                : (route == null ? "ALLOW  " : "ALLOW\u2192" + route);
        add(kind + app + " \u2192 " + dest);
    }

    /** Records a DNS query the ad/tracker list stopped. */
    public static synchronized void dnsBlocked(String app, String domain) {
        sDnsBlocked++;
        add("DNS    " + app + " \u2192 " + domain);
    }

    private static void add(String body) {
        long now = System.currentTimeMillis();
        Entry last = sEntries.peekLast();
        // Same decision again, soon after: bump its count instead of logging it.
        if (last != null && now - last.at < REPEAT_WINDOW_MS && last.body.equals(body)) {
            last.repeats++;
            return;
        }
        if (sEntries.size() >= CAPACITY) {
            sEntries.pollFirst();
        }
        String text = TIME.format(new Date(now)) + "  " + body;
        sEntries.addLast(new Entry(body, text, now));
    }

    /** The whole log, newest first, with a short header of counters and settings. */
    public static synchronized String snapshot() {
        StringBuilder sb = new StringBuilder();
        sb.append(sBlocked).append(" blocked \u00b7 ")
                .append(sAllowed).append(" allowed \u00b7 ")
                .append(sDnsBlocked).append(" DNS blocked")
                .append('\n');
        // The settings singletons are always initialised in this process, but the
        // header is decoration: losing it must never lose the log itself.
        SettingsManager settings = SettingsManager.getInstance();
        LocalStorageManager storage = LocalStorageManager.getInstance();
        if (settings != null && storage != null) {
            sb.append("DNS: ").append(settings.getConnDns())
                    .append(" \u00b7 Ad/tracker list: ")
                    .append(storage.getBoolean(LocalStorageManager.PREF_CONN_BLOCKLIST)
                            ? "on" : "off")
                    .append('\n');
        }
        if (sEntries.isEmpty()) {
            sb.append('\n').append("Nothing logged yet.");
            return sb.toString();
        }
        sb.append('\n');
        java.util.Iterator<Entry> it = sEntries.descendingIterator();
        while (it.hasNext()) {
            Entry entry = it.next();
            sb.append(entry.text);
            if (entry.repeats > 1) {
                sb.append("  \u00d7").append(entry.repeats);
            }
            sb.append('\n');
        }
        return sb.toString();
    }

    /** Forgets everything, for the user-facing Clear action. */
    public static synchronized void clear() {
        sEntries.clear();
        sBlocked = 0;
        sAllowed = 0;
        sDnsBlocked = 0;
    }
}
