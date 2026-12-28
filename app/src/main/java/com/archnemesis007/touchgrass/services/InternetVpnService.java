package com.archnemesis007.touchgrass.services;

import android.app.Notification;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.VpnService;
import android.os.ParcelFileDescriptor;
import android.util.Log;

import com.archnemesis007.touchgrass.R;
import com.archnemesis007.touchgrass.util.ConnectionLog;
import com.archnemesis007.touchgrass.util.DnsBlocklist;
import com.archnemesis007.touchgrass.util.EncryptedDns;
import com.archnemesis007.touchgrass.util.InternetController;
import com.archnemesis007.touchgrass.util.LocalStorageManager;
import com.archnemesis007.touchgrass.util.ProxyRules;
import com.archnemesis007.touchgrass.util.Socks5Proxy;
import com.archnemesis007.touchgrass.util.WireGuardConfig;
import com.archnemesis007.touchgrass.util.Utility;

import com.celzero.firestack.backend.Backend;
import com.celzero.firestack.backend.DNSOpts;
import com.celzero.firestack.backend.DNSSummary;
import com.celzero.firestack.backend.DomainOpts;
import com.celzero.firestack.backend.Proxies;
import com.celzero.firestack.backend.ServerSummary;
import com.celzero.firestack.backend.Tab;
import com.celzero.firestack.intra.Bridge;
import com.celzero.firestack.intra.DefaultDNS;
import com.celzero.firestack.intra.FlowSummary;
import com.celzero.firestack.intra.Intra;
import com.celzero.firestack.intra.Mark;
import com.celzero.firestack.intra.PreMark;
import com.celzero.firestack.intra.Tunnel;

import java.io.FileInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

// A local, drop-only VPN. Blocked apps are put on this tunnel and their packets are
// read and discarded; no traffic is sent to a VPN server. During a pass with no
// blocked apps, TouchGrass itself is a placeholder so other apps still bypass it.
//
// Stage 6 adds the optional connection engine (RethinkDNS's firestack): when the
// user enables it, the tunnel routes every sandbox app and the engine's Bridge
// decides per connection whether to block or forward, which later steps build on
// (encrypted DNS, blocklists, proxies). With the engine off, nothing changes.
public class InternetVpnService extends VpnService {
    public static final String ACTION_REFRESH =
            "com.archnemesis007.touchgrass.action.INTERNET_VPN_REFRESH";
    public static final String ACTION_STOP =
            "com.archnemesis007.touchgrass.action.INTERNET_VPN_STOP";

    private static final String TAG = "InternetVpnService";
    private static final int NOTIFICATION_ID = 0x1a77e5;

    // The addresses RethinkDNS gives the engine: a gateway ending in .1 and the
    // fake DNS server it intercepts ending in .3, mirrored on IPv6.
    private static final String GATEWAY_V4 = "10.111.222.1";
    private static final String GATEWAY_V6 = "fd66:f83a:c650::1";
    private static final String FAKE_DNS_V4 = "10.111.222.3";
    private static final String FAKE_DNS_V6 = "fd66:f83a:c650::3";
    private static final int IPV4_PREFIX = 24;
    private static final int IPV6_PREFIX = 120;
    private static final int TUN_MTU = 1500;

    // DNS query types an ad/tracker answer is faked for.
    private static final int DNS_TYPE_A = 1;
    private static final int DNS_TYPE_AAAA = 28;
    private static final String UNSPECIFIED_V4 = "0.0.0.0";
    private static final String UNSPECIFIED_V6 = "::";

    private ParcelFileDescriptor mInterface;
    private Thread mDrainThread;

    // === Connection engine state (only used when the engine is enabled) ===
    private Tunnel mEngineTunnel = null;
    // Written by setup, read from the engine's callback threads.
    private volatile Set<String> mEngineBlockedApps = new HashSet<>();
    // Filled lazily from those same threads, so it has to be safe to touch there.
    private final Map<Integer, String[]> mUidPackages = new ConcurrentHashMap<>();
    private volatile DnsBlocklist mBlocklist = null;
    // The proxy id to route connections through, or null to send them out direct.
    private volatile String mProxyId = null;
    // Per-app overrides of that decision: package -> "direct" | "proxy".
    private volatile Map<String, String> mProxyRules = new HashMap<>();
    // The WireGuard proxy id when a tunnel is configured; it wins over SOCKS5.
    private volatile String mWireGuardId = null;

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
        if (LocalStorageManager.getInstance()
                .getBoolean(LocalStorageManager.PREF_CONN_ENGINE)) {
            // Stage 6: the connection engine decides per connection; every sandbox
            // app is routed through the tunnel and blocked apps are stopped there.
            try {
                establishEngineTunnel();
            } catch (Exception e) {
                Log.e(TAG, "Could not start the connection engine", e);
                InternetController.onVpnUnavailable(this);
                stopSelf();
                return START_NOT_STICKY;
            }
            return START_STICKY;
        }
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
        if (mEngineTunnel != null) {
            try {
                // The engine reads and writes the TUN itself, so it must be told
                // to disconnect before the descriptor is closed underneath it.
                mEngineTunnel.disconnect();
            } catch (Exception e) {
                Log.w(TAG, "Could not disconnect the connection engine", e);
            }
            mEngineTunnel = null;
        }
        mUidPackages.clear();
        mProxyId = null;
        mWireGuardId = null;
        mProxyRules = new HashMap<>();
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
        ConnectionLog.clear();
        closeInterface();
        stopForeground(true);
        super.onDestroy();
    }

    // === Stage 6: the connection engine (firestack) ===

    /**
     * Routes every sandbox app through the tunnel and lets the engine's Bridge
     * decide per connection. The engine reads the TUN itself, so no drain thread
     * is started here. The blocked set is read once at start; a settings change
     * restarts the service through the existing refresh flow.
     */
    private void establishEngineTunnel() throws Exception {
        mEngineBlockedApps = new HashSet<>(InternetController.getBlockedApps(this));
        mUidPackages.clear();

        VpnService.Builder builder = new VpnService.Builder();
        builder.setSession(getString(R.string.app_name));
        builder.setMtu(TUN_MTU);
        // These are the addresses RethinkDNS gives the engine: gateway and fake
        // DNS on the IPv4 subnet, mirrored on IPv6.
        builder.addAddress(GATEWAY_V4, IPV4_PREFIX);
        builder.addRoute("0.0.0.0", 0);
        builder.addDnsServer(FAKE_DNS_V4);
        try {
            builder.addAddress(GATEWAY_V6, IPV6_PREFIX);
            builder.addRoute("::", 0);
            builder.addDnsServer(FAKE_DNS_V6);
        } catch (IllegalArgumentException e) {
            Log.w(TAG, "IPv6 is unavailable; the engine will use IPv4 only", e);
        }

        ParcelFileDescriptor tunnel = builder.establish();
        if (tunnel == null) {
            Log.w(TAG, "Android could not establish the engine VPN");
            InternetController.onVpnUnavailable(this);
            stopSelf();
            return;
        }
        mInterface = tunnel;

        // The engine parses both arguments: interface addresses as CIDR prefixes,
        // fake DNS as a csv of ip:port pairs it intercepts inside the tunnel.
        String ifaceAddresses = GATEWAY_V4 + "/" + IPV4_PREFIX
                + "," + GATEWAY_V6 + "/" + IPV6_PREFIX;
        String fakeDns = FAKE_DNS_V4 + ":53,[" + FAKE_DNS_V6 + "]:53";
        // The resolver the engine sends queries to: the system one, or the
        // encrypted (DoH) one the user picked. A resolver that cannot be built
        // falls back to the system resolver rather than cutting DNS off.
        DefaultDNS defaultDns = newDefaultDns();
        startBlocklistIfEnabled();
        mEngineTunnel = Intra.connect(tunnel.getFd(), TUN_MTU, TUN_MTU,
                ifaceAddresses, fakeDns, defaultDns, mEngineBridge);
        if (mEngineTunnel == null) {
            Log.w(TAG, "The connection engine could not start");
            InternetController.onVpnUnavailable(this);
            stopSelf();
            return;
        }
        mProxyRules = ProxyRules.parse(LocalStorageManager.getInstance()
                .getStringList(LocalStorageManager.PREF_CONN_PROXY_RULES));
        registerWireGuardProxy();
        registerSocks5Proxy();
        Log.i(TAG, "Connection engine started with " + mEngineBlockedApps.size()
                + " blocked app(s)");
    }

    /**
     * Registers a WireGuard tunnel, if the user pasted a complete configuration.
     * A configuration that cannot be used leaves traffic going out as it would
     * have without WireGuard rather than cutting it off.
     */
    private void registerWireGuardProxy() {
        mWireGuardId = null;
        LocalStorageManager storage = LocalStorageManager.getInstance();
        if (!storage.getBoolean(LocalStorageManager.PREF_CONN_WG)) return;

        String config = storage.getString(LocalStorageManager.PREF_CONN_WG_CONFIG);
        String uapi = WireGuardConfig.toUapi(config);
        if (uapi == null) {
            Log.w(TAG, "WireGuard is switched on but the configuration is incomplete; "
                    + "traffic goes out as it would without it");
            return;
        }
        String endpoint = WireGuardConfig.describe(config);
        try {
            Proxies proxies = mEngineTunnel.getProxies();
            if (proxies == null) {
                Log.w(TAG, "Engine has no proxy registry; WireGuard is not used");
                return;
            }
            if (proxies.addProxy(WireGuardConfig.PROXY_ID, uapi) != null) {
                mWireGuardId = WireGuardConfig.PROXY_ID;
                Log.i(TAG, "WireGuard proxy registered: " + endpoint);
            } else {
                Log.w(TAG, "Engine rejected the WireGuard configuration: " + endpoint);
            }
        } catch (Exception e) {
            Log.e(TAG, "Could not register the WireGuard tunnel " + endpoint, e);
        }
    }

    /**
     * Registers the user's SOCKS5 proxy with the engine, if one is configured and
     * usable. A proxy that cannot be registered leaves traffic going out directly
     * rather than silently cutting it off.
     */
    private void registerSocks5Proxy() {
        mProxyId = null;
        LocalStorageManager storage = LocalStorageManager.getInstance();
        if (!storage.getBoolean(LocalStorageManager.PREF_CONN_SOCKS)) return;

        String host = storage.getString(LocalStorageManager.PREF_CONN_SOCKS_HOST);
        String port = storage.getString(LocalStorageManager.PREF_CONN_SOCKS_PORT);
        // The URL carries the credentials, so only the endpoint ever goes to logs.
        String endpoint = Socks5Proxy.describe(host, port);
        String url = Socks5Proxy.buildUrl(host, port,
                storage.getString(LocalStorageManager.PREF_CONN_SOCKS_USER),
                storage.getString(LocalStorageManager.PREF_CONN_SOCKS_PASS));
        if (url == null) {
            Log.w(TAG, "SOCKS5 proxy is switched on but not usable; traffic goes out directly");
            return;
        }
        try {
            Proxies proxies = mEngineTunnel.getProxies();
            if (proxies == null) {
                Log.w(TAG, "Engine has no proxy registry; traffic goes out directly");
                return;
            }
            if (proxies.addProxy(Socks5Proxy.PROXY_ID, url) != null) {
                mProxyId = Socks5Proxy.PROXY_ID;
                Log.i(TAG, "SOCKS5 proxy registered: " + endpoint);
            } else {
                Log.w(TAG, "Engine rejected the SOCKS5 proxy " + endpoint);
            }
        } catch (Exception e) {
            Log.e(TAG, "Could not register the SOCKS5 proxy " + endpoint, e);
        }
    }

    /**
     * Builds the resolver the engine dials: null means the engine's own system
     * resolver, which is what "System" selects.
     */
    private DefaultDNS newDefaultDns() {
        LocalStorageManager storage = LocalStorageManager.getInstance();
        EncryptedDns.Resolver resolver = EncryptedDns.resolve(
                storage.getString(LocalStorageManager.PREF_CONN_DNS),
                storage.getString(LocalStorageManager.PREF_CONN_DNS_URL),
                storage.getString(LocalStorageManager.PREF_CONN_DNS_IPS));
        if (resolver == null) return null;
        try {
            DefaultDNS dns = Intra.newDefaultDNS(Backend.DOH, resolver.url, resolver.ips);
            Log.i(TAG, "Encrypted DNS: " + resolver.url);
            return dns;
        } catch (Exception e) {
            // A bad custom URL must not take the sandbox offline; the system
            // resolver keeps working while the user fixes the setting.
            Log.e(TAG, "Could not use the encrypted resolver; using the system one", e);
            return null;
        }
    }

    // The bundled list is ~50k domains, so parsing it happens off the main
    // thread. Queries that arrive before it is ready are simply not filtered.
    private void startBlocklistIfEnabled() {
        mBlocklist = null;
        if (!LocalStorageManager.getInstance()
                .getBoolean(LocalStorageManager.PREF_CONN_BLOCKLIST)) {
            return;
        }
        final Context context = getApplicationContext();
        Thread loader = new Thread(() -> {
            DnsBlocklist list = DnsBlocklist.load(context);
            mBlocklist = list;
        }, "TouchGrass-blocklist");
        loader.setDaemon(true);
        loader.start();
    }

    /** The packages Android says own this uid; cached, since it is a binder call. */
    private String[] packagesForUid(int uid) {
        String[] packages = mUidPackages.get(uid);
        if (packages == null) {
            packages = getPackageManager().getPackagesForUid(uid);
            if (packages == null) packages = new String[0];
            mUidPackages.put(uid, packages);
        }
        return packages;
    }

    /** The DNS callbacks carry the uid as a string, or a marker like "DNS". */
    private String appLabelForUidString(String uid) {
        if (uid == null) return "unknown";
        try {
            return appLabelForUid(Integer.parseInt(uid.trim()));
        } catch (NumberFormatException e) {
            return uid;
        }
    }

    /** A readable name for the log: the package, or the uid when it has none. */
    private String appLabelForUid(int uid) {
        String[] packages = packagesForUid(uid);
        return packages.length > 0 ? packages[0] : "uid " + uid;
    }

    /**
     * Where this uid's connections should go: its own rule if it has one, the
     * global switch otherwise, and always directly when no proxy is registered.
     */
    private String routingForUid(int uid) {
        // WireGuard takes precedence over the SOCKS5 proxy while it is configured.
        String wgId = mWireGuardId;
        String proxyId = wgId != null ? wgId : mProxyId;
        // Without a usable proxy every app goes out directly, rules or not.
        if (proxyId == null) return null;
        Map<String, String> rules = mProxyRules;
        for (String pkg : packagesForUid(uid)) {
            String mode = rules.get(pkg);
            if (ProxyRules.MODE_DIRECT.equals(mode)) return null;
            if (ProxyRules.MODE_PROXY.equals(mode)) return proxyId;
        }
        return proxyId;
    }

    /** True when the connection's uid belongs to a blocked sandbox app. */
    private boolean shouldBlockUid(int uid) {
        if (uid < 0) {
            // The uid is unknown (Android quirk for some traffic); fail open so
            // the engine never cuts off an app it cannot identify.
            return false;
        }
        for (String pkg : packagesForUid(uid)) {
            if (mEngineBlockedApps.contains(pkg)) return true;
        }
        return false;
    }

    /** A decision carrying our destination plus the connection's identity. */
    private static Mark newMark(int uid, String cid, String destination) {
        Mark mark = new Mark();
        mark.setUID(String.valueOf(uid));
        mark.setCID(cid == null ? "" : cid);
        mark.setPIDCSV(destination);
        return mark;
    }

    // The engine asks this Bridge for a decision on every connection. Only the
    // block/forward decision of step 1 is implemented here; DNS, blocklists and
    // proxies are later steps of the connection-proxy plan, so their callbacks
    // stay empty. Every method the Bridge requires is implemented because the
    // whole interface is abstract.
    private final Bridge mEngineBridge = new Bridge() {
        @Override
        public void bind4(String who, String addrport, long fd) {
            // Binding engine sockets to a specific network is not needed yet.
        }

        @Override
        public void bind6(String who, String addrport, long fd) {
        }

        @Override
        public void protect(String who, long fd) {
            // The engine opens sockets to the real network through this service;
            // they must be exempt from our own tunnel or they would loop.
            try {
                if (!InternetVpnService.this.protect((int) fd)) {
                    Log.w(TAG, "Could not protect an engine socket");
                }
            } catch (RuntimeException e) {
                Log.w(TAG, "Could not protect an engine socket", e);
            }
        }

        // --- FlowListener ---

        @Override
        public PreMark preflow(int protocol, int uid, String cid, String src, String dst) {
            PreMark preMark = new PreMark();
            preMark.setUID(String.valueOf(uid));
            preMark.setIsUidSelf(uid == android.os.Process.myUid());
            return preMark;
        }

        @Override
        public Mark flow(int protocol, int uid, String cid, String src, String dst,
                         String origdsts, String domains, String probableDomains,
                         String blocklists, boolean dstIsAlg) {
            // A blocked domain is answered with the unspecified address, so an
            // app that ignores the answer still gets no connection.
            boolean unusable = dst != null
                    && (dst.startsWith(UNSPECIFIED_V4) || dst.startsWith("[" + UNSPECIFIED_V6 + "]"));
            boolean blocked = unusable || shouldBlockUid(uid);
            // Prefer the domain when the engine knows it; an address alone tells
            // the user much less about what an app was doing.
            String dest = (domains != null && !domains.isEmpty())
                    ? domains : (dst == null ? "?" : dst);
            String routeProxy = blocked ? null : routingForUid(uid);
            String routeName = routeProxy == null ? null
                    : (routeProxy.equals(mWireGuardId) ? "WG" : "P");
            ConnectionLog.connection(blocked, appLabelForUid(uid), dest, routeName);
            return newMark(uid, cid,
                    blocked ? Backend.Block : (routeProxy != null ? routeProxy : Backend.Exit));
        }

        @Override
        public Mark inflow(int protocol, int uid, String cid, String src, String dst) {
            // Inbound connections are forwarded; blocking is outgoing-only here.
            return newMark(uid, cid, Backend.Exit);
        }

        @Override
        public void flowing(Mark mark) {
        }

        @Override
        public void postflow(FlowSummary summary) {
        }

        // --- DNSListener (turned into real behaviour by the encrypted-DNS step) ---

        @Override
        public void onDNSAdded(String id) {
        }

        @Override
        public void onDNSRemoved(String id) {
        }

        @Override
        public void onDNSStopped() {
        }

        @Override
        public DomainOpts onPrequery(String who, String fid, String uid, String domain,
                                     long qtyp) {
            return null; // no rank hints: let the engine handle the query normally
        }

        @Override
        public DNSOpts onQuery(String who, String fid, String uid, String domain, long qtyp) {
            DnsBlocklist blocklist = mBlocklist;
            if (blocklist == null || !blocklist.isBlocked(domain)) {
                return null; // null: resolve with the engine's default transport
            }
            ConnectionLog.dnsBlocked(appLabelForUidString(uid), domain);
            DNSOpts opts = new DNSOpts();
            if (qtyp == DNS_TYPE_A) {
                // Answering with the unspecified IPv4 address keeps the app from
                // reaching anything while letting the query complete normally.
                opts.setIPCSV(UNSPECIFIED_V4);
            } else if (qtyp == DNS_TYPE_AAAA) {
                opts.setIPCSV(UNSPECIFIED_V6);
            } else {
                // Other record types (HTTPS, SVCB, ...) are dropped wholesale.
                opts.setTIDCSV(Backend.BlockAll);
            }
            return opts;
        }

        @Override
        public DNSOpts onUpstreamAnswer(String who, String fid, DNSSummary summary,
                                        DNSOpts forPref, String unmodifiedipcsv) {
            return null; // null: keep the upstream answer unchanged
        }

        @Override
        public void onResponse(DNSSummary summary) {
        }

        // --- ServerListener ---

        @Override
        public Tab svcRoute(String sid, String pid, String cid, String network,
                            String sipport, String dipport) {
            // Engine-internal service routes are a later step; allow them for now.
            Tab tab = new Tab();
            tab.setCID(cid == null ? "" : cid);
            tab.setBlock(false);
            return tab;
        }

        @Override
        public void onSvcComplete(ServerSummary summary) {
        }

        // --- ProxyListener ---

        @Override
        public void onProxyAdded(String id, String handle) {
        }

        @Override
        public void onProxyRemoved(String id, String handle) {
        }

        @Override
        public void onProxyUpdated(String id, String handle) {
        }

        @Override
        public void onProxyStopped(String id, String handle) {
        }

        @Override
        public void onProxiesStopped() {
        }
    };
}
