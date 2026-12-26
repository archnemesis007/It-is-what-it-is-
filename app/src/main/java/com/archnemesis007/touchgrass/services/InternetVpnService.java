package com.archnemesis007.touchgrass.services;

import android.app.Notification;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.VpnService;
import android.os.ParcelFileDescriptor;
import android.util.Log;

import com.archnemesis007.touchgrass.R;
import com.archnemesis007.touchgrass.util.InternetController;
import com.archnemesis007.touchgrass.util.LocalStorageManager;
import com.archnemesis007.touchgrass.util.Utility;

import com.celzero.firestack.backend.Backend;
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

    // The LAN conventions RethinkDNS uses with firestack: the tunnel gateway ends
    // in .1 and the fake DNS server (which the engine intercepts) in .3.
    private static final String IPV4_TEMPLATE = "10.111.222.%d";
    private static final String IPV6_TEMPLATE = "fd66:f83a:c650::%d";
    private static final int IPV4_PREFIX = 24;
    private static final int IPV6_PREFIX = 128;
    private static final int TUN_MTU = 1500;

    private ParcelFileDescriptor mInterface;
    private Thread mDrainThread;

    // === Connection engine state (only used when the engine is enabled) ===
    private Tunnel mEngineTunnel = null;
    private Set<String> mEngineBlockedApps = new HashSet<>();
    private final Map<Integer, String[]> mUidPackages = new HashMap<>();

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
        mEngineTunnel = null;
        mUidPackages.clear();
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
        builder.addAddress("10.111.222.1", IPV4_PREFIX);
        builder.addRoute("0.0.0.0", 0);
        try {
            builder.addAddress("fd66:f83a:c650::1", IPV6_PREFIX);
            builder.addRoute("::", 0);
        } catch (IllegalArgumentException e) {
            Log.w(TAG, "IPv6 is unavailable; the engine will use IPv4 only", e);
        }
        builder.addDnsServer("10.111.222.3");

        ParcelFileDescriptor tunnel = builder.establish();
        if (tunnel == null) {
            Log.w(TAG, "Android could not establish the engine VPN");
            InternetController.onVpnUnavailable(this);
            stopSelf();
            return;
        }
        mInterface = tunnel;

        // The LAN conventions firestack expects (as RethinkDNS configures it):
        // gateway .1 in the same subnet as the tunnel, fake DNS .3, and the fake
        // DNS address also handed to the engine so it can intercept DNS.
        String ifaceAddresses = "10.111.222.1,fd66:f83a:c650::1";
        String fakeDns = "10.111.222.3,[fd66:f83a:c650::3]:53";
        DefaultDNS dns = Intra.newDefaultDNS(Backend.DNS53, "", "");
        mEngineTunnel = Intra.connect(tunnel.getFd(), TUN_MTU, TUN_MTU,
                ifaceAddresses, fakeDns, dns, mEngineBridge);
        Log.i(TAG, "Connection engine started with " + mEngineBlockedApps.size()
                + " blocked app(s)");
    }

    /** True when the connection's uid belongs to a blocked sandbox app. */
    private boolean shouldBlockUid(int uid) {
        if (uid < 0) {
            // The uid is unknown (Android quirk for some DNS traffic); fail open
            // so the engine never cuts off an app it cannot identify.
            return false;
        }
        String[] packages = mUidPackages.get(uid);
        if (packages == null) {
            packages = getPackageManager().getPackagesForUid(uid);
            if (packages == null) packages = new String[0];
            mUidPackages.put(uid, packages);
        }
        for (String pkg : packages) {
            if (mEngineBlockedApps.contains(pkg)) return true;
        }
        return false;
    }

    private static Mark newMark(int uid, String destination) {
        Mark mark = new Mark();
        mark.setUid(String.valueOf(uid));
        mark.setCid(String.valueOf(System.nanoTime()));
        mark.setPidcsv(destination);
        return mark;
    }

    // The engine asks this Bridge for a decision on every connection. Only the
    // block/forward decision of step 1 is implemented here; DNS, blocklists and
    // proxies are later steps of the connection-proxy plan.
    private final Bridge mEngineBridge = new Bridge() {
        @Override
        public void bind4(String who, String addrPort, long fid) {
            // Binding engine sockets to specific networks is not needed yet.
        }

        @Override
        public void bind6(String who, String addrPort, long fid) {
        }

        @Override
        public void protect(String who, long fd) {
            // The engine opens sockets to the real network through this service;
            // they must be protected from our own VPN.
            try {
                if (!InternetVpnService.this.protect((int) fd)) {
                    Log.w(TAG, "Could not protect an engine socket");
                }
            } catch (RuntimeException e) {
                Log.w(TAG, "Could not protect an engine socket", e);
            }
        }

        @Override
        public Tab svcRoute(String sid, String pid, String cid, String network,
                            String sipport, String dipport) {
            // Engine-internal service routes are a later step; allow for now.
            Tab tab = new Tab();
            tab.setCid(cid == null || cid.isEmpty()
                    ? String.valueOf(System.nanoTime()) : cid);
            tab.setBlock(false);
            return tab;
        }

        @Override
        public void postflow(FlowSummary s) {
        }

        @Override
        public PreMark preflow(int protocol, int uid, String cid, String src, String dst) {
            PreMark preMark = new PreMark();
            preMark.setUid(String.valueOf(uid));
            preMark.setIsUidSelf(uid == android.os.Process.myUid());
            return preMark;
        }

        @Override
        public Mark flow(int protocol, int uid, String cid, String src, String dst,
                         String realIps, String d, String probableDomains,
                         String blocklists, boolean isAlg) {
            return newMark(uid, shouldBlockUid(uid) ? Backend.Block : Backend.Exit);
        }

        @Override
        public Mark inflow(int protocol, int recvdUid, String cid, String src, String dst) {
            // Inbound connections are forwarded; blocking is outgoing-only here.
            return newMark(recvdUid, Backend.Exit);
        }

        @Override
        public void flowing(Mark m) {
        }
    };
}
