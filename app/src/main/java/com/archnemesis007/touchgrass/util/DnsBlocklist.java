package com.archnemesis007.touchgrass.util;

import android.content.Context;
import android.util.Log;

import com.archnemesis007.touchgrass.R;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.zip.GZIPInputStream;

// The bundled ad/tracker blocklist. It ships suffix-closed (no entry whose parent
// is also listed), so a lookup only has to test the domain and its parent
// suffixes against a sorted array - no per-entry object overhead.
//
// Loading happens once, off the main thread; the engine calls isBlocked() from
// its own threads, so the array is published through a volatile field.
public final class DnsBlocklist {
    private static final String TAG = "DnsBlocklist";

    private static volatile String[] sDomains = null;
    private static volatile int sCount = 0;
    private static volatile DnsBlocklist sInstance = null;

    private DnsBlocklist() {
    }

    /** Loads the list once per process; safe to call from any thread. */
    public static DnsBlocklist load(Context context) {
        DnsBlocklist existing = sInstance;
        if (existing != null) return existing;
        synchronized (DnsBlocklist.class) {
            if (sInstance != null) return sInstance;
            List<String> domains = new ArrayList<>(52000);
            try (InputStream raw = context.getResources().openRawResource(R.raw.blocklist);
                 InputStream in = maybeGunzip(raw);
                 BufferedReader reader = new BufferedReader(new InputStreamReader(in, "UTF-8"))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    line = line.trim();
                    if (line.isEmpty() || line.startsWith("#")) continue;
                    domains.add(line.toLowerCase(java.util.Locale.ROOT));
                }
            } catch (IOException e) {
                Log.e(TAG, "Could not read the bundled blocklist", e);
            }
            String[] array = domains.toArray(new String[0]);
            Arrays.sort(array);
            sCount = array.length;
            sDomains = array;
            sInstance = new DnsBlocklist();
            Log.i(TAG, "Loaded " + sCount + " blocked domains");
            return sInstance;
        }
    }

    /** True when the list is in memory and can answer questions. */
    public static boolean isReady() {
        return sDomains != null;
    }

    private static InputStream maybeGunzip(InputStream in) throws IOException {
        return new GZIPInputStream(in);
    }

    /**
     * True when the domain, or any parent of it, is on the list. A query for
     * "ads.tracker.example.com" is therefore blocked when "example.com" is
     * listed, which is what a suffix-closed list expects.
     */
    public boolean isBlocked(String domain) {
        String[] domains = sDomains;
        if (domains == null || domain == null) return false;
        String name = domain.toLowerCase(java.util.Locale.ROOT);
        if (name.endsWith(".")) name = name.substring(0, name.length() - 1);
        int from = 0;
        while (from < name.length()) {
            // Compare from the first label that starts a suffix, so the walk
            // tries "a.b.com", then "b.com", then "com".
            if (Arrays.binarySearch(domains, name.substring(from)) >= 0) return true;
            int dot = name.indexOf('.', from);
            if (dot < 0) break;
            from = dot + 1;
        }
        return false;
    }

    /** Number of loaded domains; 0 until load() has finished. */
    public static int size() {
        return sCount;
    }
}
