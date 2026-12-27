package com.archnemesis007.touchgrass.util;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.util.Log;

import com.archnemesis007.touchgrass.receivers.AdminReceiver;
import com.archnemesis007.touchgrass.services.FreezeService;
import com.archnemesis007.touchgrass.services.PaymentStubService;
import com.archnemesis007.touchgrass.ui.DummyActivity;

public class SettingsManager {
    private static final String TAG = "SettingsManager";
    private static SettingsManager sInstance = null;

    public static void initialize(Context context) {
        sInstance = new SettingsManager(context);
    }

    public static SettingsManager getInstance() {
        return sInstance;
    }

    private LocalStorageManager mStorage = LocalStorageManager.getInstance();
    private Context mContext;

    private SettingsManager(Context context) {
        mContext = context;
    }

    // Enforce all settings in the profile that owns the sandbox.
    public void applyAll() {
        applyPaymentStub();
        if (Utility.isProfileOwner(mContext)) {
            applyBlockContactsSearchingPolicy();
            PrivacyController.applyClipboardPolicy(mContext);
            FreezeService.update(mContext);
        }
        // The main profile pushes a complete snapshot after its sandbox binder is
        // connected (see MainActivity). Do not also push it from applyAll(): this
        // method is also called by DummyActivity while forwarding other intents.
    }

    private void applyBlockContactsSearchingPolicy() {
        if (!Utility.isProfileOwner(mContext)) return;
        try {
            mContext.getSystemService(android.app.admin.DevicePolicyManager.class)
                    .setCrossProfileContactsSearchDisabled(
                            new ComponentName(mContext, AdminReceiver.class),
                            getBlockContactsSearchingEnabled());
        } catch (RuntimeException e) {
            Log.e(TAG, "Could not apply the contact-search policy", e);
        }
    }

    private void applyOrSync() {
        if (Utility.isProfileOwner(mContext)) {
            applyAll();
        } else {
            syncSettingsToProfile();
        }
    }

    /**
     * Send the main-profile settings to the sandbox in one intent. A missing scope is
     * deliberately omitted: the receiver removes its old scope instead of inventing one.
     */
    public void syncSettingsToProfile() {
        if (Utility.isProfileOwner(mContext)) return;
        Intent intent = new Intent(DummyActivity.SYNCHRONIZE_PREFERENCE);
        intent.putExtra("sync_all", true);
        intent.putExtra(LocalStorageManager.PREF_BLOCK_CONTACTS_SEARCHING,
                getBlockContactsSearchingEnabled());
        intent.putExtra(LocalStorageManager.PREF_AUTO_FREEZE_SERVICE,
                getAutoFreezeServiceEnabled());
        intent.putExtra(LocalStorageManager.PREF_AUTO_FREEZE_DELAY, getAutoFreezeDelay());
        intent.putExtra(LocalStorageManager.PREF_DONT_FREEZE_FOREGROUND,
                getSkipForegroundEnabled());
        intent.putExtra(LocalStorageManager.PREF_SHARE_CLIPBOARD,
                getClipboardSharingEnabled());
        // Work photos are wiped on screen lock by default; the sandbox reads
        // this flag through its own storage.
        intent.putExtra(LocalStorageManager.PREF_WIPE_PHOTOS_ON_LOCK,
                getWipePhotosOnLockEnabled());
        // The sandbox runs the VPN, so the connection-engine flag must reach its
        // storage for the next VPN (re)start.
        intent.putExtra(LocalStorageManager.PREF_CONN_ENGINE, getConnEngineEnabled());
        intent.putExtra(LocalStorageManager.PREF_CONN_DNS, getConnDns());
        intent.putExtra(LocalStorageManager.PREF_CONN_DNS_URL, getConnDnsUrl());
        intent.putExtra(LocalStorageManager.PREF_CONN_DNS_IPS, getConnDnsIps());
        intent.putExtra(LocalStorageManager.PREF_CONN_BLOCKLIST, getConnBlocklistEnabled());
        intent.putExtra(LocalStorageManager.PREF_CONN_SOCKS, getConnSocksEnabled());
        intent.putExtra(LocalStorageManager.PREF_CONN_SOCKS_HOST, getConnSocksHost());
        intent.putExtra(LocalStorageManager.PREF_CONN_SOCKS_PORT, getConnSocksPort());
        intent.putExtra(LocalStorageManager.PREF_CONN_SOCKS_USER, getConnSocksUser());
        intent.putExtra(LocalStorageManager.PREF_CONN_SOCKS_PASS, getConnSocksPass());
        intent.putExtra(LocalStorageManager.PREF_CONN_PROXY_RULES, getConnProxyRules());
        intent.putExtra(LocalStorageManager.PREF_CONN_WG, getConnWireGuardEnabled());
        intent.putExtra(LocalStorageManager.PREF_CONN_WG_CONFIG, getConnWireGuardConfig());
        intent.putExtra(LocalStorageManager.PREF_APP_DISGUISE, getAppDisguise());
        if (hasAutoFreezeScope()) {
            intent.putExtra(LocalStorageManager.PREF_AUTO_FREEZE_SCOPE, getAutoFreezeScope());
        }
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            Utility.transferIntentToProfile(mContext, intent);
            mContext.startActivity(intent);
        } catch (RuntimeException e) {
            // Setup may not have created the work profile yet. MainActivity retries
            // after its sandbox binder connects, and a later settings change retries too.
            // An unavailable profile must not crash the settings UI.
            Log.w(TAG, "Could not synchronize settings with the sandbox", e);
        }
    }

    // Set the blocked state of cross-profile contacts searching
    public void setBlockContactsSearchingEnabled(boolean enabled) {
        mStorage.setBoolean(LocalStorageManager.PREF_BLOCK_CONTACTS_SEARCHING, enabled);
        applyOrSync();
    }

    // Get the blocked state of cross-profile contacts searching
    public boolean getBlockContactsSearchingEnabled() {
        return mStorage.getBoolean(LocalStorageManager.PREF_BLOCK_CONTACTS_SEARCHING);
    }

    // Set the enabled state of the auto freeze service in the profile that owns it.
    public void setAutoFreezeServiceEnabled(boolean enabled) {
        mStorage.setBoolean(LocalStorageManager.PREF_AUTO_FREEZE_SERVICE, enabled);
        if (Utility.isProfileOwner(mContext)) {
            FreezeService.update(mContext);
        } else {
            // Include the scope as well as the enabled flag; otherwise an older
            // sandbox can receive "on" while still having no scope.
            syncSettingsToProfile();
        }
    }

    // Get the enabled state of the auto freeze service
    public boolean getAutoFreezeServiceEnabled() {
        return mStorage.getBoolean(LocalStorageManager.PREF_AUTO_FREEZE_SERVICE);
    }

    // Set the delay for auto freeze service (in seconds)
    public void setAutoFreezeDelay(int seconds) {
        mStorage.setInt(LocalStorageManager.PREF_AUTO_FREEZE_DELAY, seconds);
        applyOrSync();
    }

    // Get the delay for auto freeze service
    public int getAutoFreezeDelay() {
        int ret = mStorage.getInt(LocalStorageManager.PREF_AUTO_FREEZE_DELAY);
        if (ret == Integer.MIN_VALUE) {
            // Default delay is 0 seconds
            ret = 0;
        }
        return ret;
    }

    // Choose which apps are included when the screen locks.
    public void setAutoFreezeScope(int scope) {
        if (scope < PrivacyController.FREEZE_LAUNCHED_ONLY
                || scope > PrivacyController.FREEZE_ALL) return;
        mStorage.setInt(LocalStorageManager.PREF_AUTO_FREEZE_SCOPE, scope);
        if (Utility.isProfileOwner(mContext)) {
            FreezeService.update(mContext);
        } else {
            // Send the current enabled flag too, so selecting a scope can safely
            // activate a previously saved enabled-without-scope state.
            syncSettingsToProfile();
        }
    }

    public int getAutoFreezeScope() {
        int scope = mStorage.getInt(LocalStorageManager.PREF_AUTO_FREEZE_SCOPE);
        if (scope < PrivacyController.FREEZE_LAUNCHED_ONLY
                || scope > PrivacyController.FREEZE_ALL) {
            // No scope was explicitly selected. Do not silently choose one.
            return PrivacyController.FREEZE_SCOPE_UNSET;
        }
        return scope;
    }

    public boolean hasAutoFreezeScope() {
        return getAutoFreezeScope() != PrivacyController.FREEZE_SCOPE_UNSET;
    }

    // Clipboard sharing is off by default. The wall is enforced in the work profile.
    public void setClipboardSharingEnabled(boolean enabled) {
        mStorage.setBoolean(LocalStorageManager.PREF_SHARE_CLIPBOARD, enabled);
        if (Utility.isProfileOwner(mContext)) {
            PrivacyController.applyClipboardPolicy(mContext);
        } else {
            syncSettingsToProfile();
        }
    }

    public boolean getClipboardSharingEnabled() {
        return mStorage.getBoolean(LocalStorageManager.PREF_SHARE_CLIPBOARD);
    }

    // Wipe sent work photos when the screen locks. On by default: photos sent
    // for one work session should not survive the session.
    public boolean getWipePhotosOnLockEnabled() {
        return mStorage.getBoolean(LocalStorageManager.PREF_WIPE_PHOTOS_ON_LOCK, true);
    }

    public void setWipePhotosOnLockEnabled(boolean enabled) {
        mStorage.setBoolean(LocalStorageManager.PREF_WIPE_PHOTOS_ON_LOCK, enabled);
        applyOrSync();
    }

    // Main-profile behaviour only, so it is not synced to the sandbox.
    public boolean getGameModeAutoEnabled() {
        return mStorage.getBoolean(LocalStorageManager.PREF_GAME_MODE_AUTO, true);
    }

    public void setGameModeAutoEnabled(boolean enabled) {
        mStorage.setBoolean(LocalStorageManager.PREF_GAME_MODE_AUTO, enabled);
    }

    // Stage 6: run internet blocking through the connection engine instead of the
    // drop-only tunnel. Off by default: with every switch off, internet is untouched.
    public boolean getConnEngineEnabled() {
        return mStorage.getBoolean(LocalStorageManager.PREF_CONN_ENGINE);
    }

    public void setConnEngineEnabled(boolean enabled) {
        mStorage.setBoolean(LocalStorageManager.PREF_CONN_ENGINE, enabled);
        // applyOrSync sends the snapshot; the sandbox refreshes its VPN when the
        // value actually changes there (see the synchronize handler).
        applyOrSync();
    }

    /** Which resolver the engine uses: "system", a preset, or "custom". */
    public String getConnDns() {
        String provider = mStorage.getString(LocalStorageManager.PREF_CONN_DNS);
        return provider == null || provider.isEmpty() ? EncryptedDns.PROVIDER_SYSTEM : provider;
    }

    public void setConnDns(String provider) {
        mStorage.setString(LocalStorageManager.PREF_CONN_DNS, provider);
        applyOrSync();
    }

    public String getConnDnsUrl() {
        String url = mStorage.getString(LocalStorageManager.PREF_CONN_DNS_URL);
        return url == null ? "" : url;
    }

    public void setConnDnsUrl(String url) {
        mStorage.setString(LocalStorageManager.PREF_CONN_DNS_URL, url == null ? "" : url.trim());
        applyOrSync();
    }

    public String getConnDnsIps() {
        String ips = mStorage.getString(LocalStorageManager.PREF_CONN_DNS_IPS);
        return ips == null ? "" : ips;
    }

    public void setConnDnsIps(String ips) {
        mStorage.setString(LocalStorageManager.PREF_CONN_DNS_IPS, ips == null ? "" : ips.trim());
        applyOrSync();
    }

    /** True when DNS queries for ad/tracker domains are answered with nothing. */
    public boolean getConnBlocklistEnabled() {
        return mStorage.getBoolean(LocalStorageManager.PREF_CONN_BLOCKLIST);
    }

    public void setConnBlocklistEnabled(boolean enabled) {
        mStorage.setBoolean(LocalStorageManager.PREF_CONN_BLOCKLIST, enabled);
        applyOrSync();
    }

    /** True when sandbox traffic goes out through the user's SOCKS5 proxy. */
    public boolean getConnSocksEnabled() {
        return mStorage.getBoolean(LocalStorageManager.PREF_CONN_SOCKS);
    }

    public void setConnSocksEnabled(boolean enabled) {
        mStorage.setBoolean(LocalStorageManager.PREF_CONN_SOCKS, enabled);
        applyOrSync();
    }

    public String getConnSocksHost() {
        String host = mStorage.getString(LocalStorageManager.PREF_CONN_SOCKS_HOST);
        return host == null ? "" : host;
    }

    public void setConnSocksHost(String host) {
        mStorage.setString(LocalStorageManager.PREF_CONN_SOCKS_HOST, host == null ? "" : host.trim());
        applyOrSync();
    }

    public String getConnSocksPort() {
        String port = mStorage.getString(LocalStorageManager.PREF_CONN_SOCKS_PORT);
        return port == null ? "" : port;
    }

    public void setConnSocksPort(String port) {
        mStorage.setString(LocalStorageManager.PREF_CONN_SOCKS_PORT, port == null ? "" : port.trim());
        applyOrSync();
    }

    public String getConnSocksUser() {
        String user = mStorage.getString(LocalStorageManager.PREF_CONN_SOCKS_USER);
        return user == null ? "" : user;
    }

    public void setConnSocksUser(String user) {
        mStorage.setString(LocalStorageManager.PREF_CONN_SOCKS_USER, user == null ? "" : user);
        applyOrSync();
    }

    /** The proxy password, as entered. Stored in this app's private preferences. */
    public String getConnSocksPass() {
        String pass = mStorage.getString(LocalStorageManager.PREF_CONN_SOCKS_PASS);
        return pass == null ? "" : pass;
    }

    public void setConnSocksPass(String pass) {
        mStorage.setString(LocalStorageManager.PREF_CONN_SOCKS_PASS, pass == null ? "" : pass);
        applyOrSync();
    }

    /** Which launcher name and icon the user picked; see util.Disguise. */
    public String getAppDisguise() {
        return Disguise.current();
    }

    /** Stores the choice, syncs it to the sandbox and re-labels this app. */
    public void setAppDisguise(String id) {
        Disguise.remember(id);
        Disguise.apply(mContext, id);
        applyOrSync();
    }

    /** True when sandbox traffic should go through the pasted WireGuard tunnel. */
    public boolean getConnWireGuardEnabled() {
        return mStorage.getBoolean(LocalStorageManager.PREF_CONN_WG);
    }

    public void setConnWireGuardEnabled(boolean enabled) {
        mStorage.setBoolean(LocalStorageManager.PREF_CONN_WG, enabled);
        applyOrSync();
    }

    /** The pasted WireGuard configuration, exactly as the user typed it. */
    public String getConnWireGuardConfig() {
        String config = mStorage.getString(LocalStorageManager.PREF_CONN_WG_CONFIG);
        return config == null ? "" : config;
    }

    public void setConnWireGuardConfig(String config) {
        mStorage.setString(LocalStorageManager.PREF_CONN_WG_CONFIG, config == null ? "" : config);
        applyOrSync();
    }

    /** The per-app proxy rules, as "package=mode" strings. */
    public String[] getConnProxyRules() {
        return cleanRules(mStorage.getStringList(LocalStorageManager.PREF_CONN_PROXY_RULES));
    }

    private static String[] cleanRules(String[] stored) {
        if (stored == null) return new String[0];
        java.util.List<String> kept = new java.util.ArrayList<>();
        for (String entry : stored) {
            if (entry != null && !entry.trim().isEmpty()) kept.add(entry.trim());
        }
        return kept.toArray(new String[0]);
    }

    /** How one sandbox app should be routed: default, direct or proxy. */
    public String getProxyRule(String pkgName) {
        return ProxyRules.modeOf(ProxyRules.parse(getConnProxyRules()), pkgName);
    }

    public void setProxyRule(String pkgName, String mode) {
        String[] updated = ProxyRules.with(getConnProxyRules(), pkgName, mode);
        mStorage.setStringList(LocalStorageManager.PREF_CONN_PROXY_RULES, updated);
        applyOrSync();
    }

    // Set the enabled state of "skip foreground"
    public void setSkipForegroundEnabled(boolean enabled) {
        mStorage.setBoolean(LocalStorageManager.PREF_DONT_FREEZE_FOREGROUND, enabled);
        applyOrSync();
    }

    // Get the enabled state of "skip foreground"
    public boolean getSkipForegroundEnabled() {
        return mStorage.getBoolean(LocalStorageManager.PREF_DONT_FREEZE_FOREGROUND);
    }

    public boolean getPaymentStubEnabled() {
        return mStorage.getBoolean(LocalStorageManager.PREF_PAYMENT_STUB);
    }

    public void setPaymentStubEnabled(boolean enabled) {
        mStorage.setBoolean(LocalStorageManager.PREF_PAYMENT_STUB, enabled);
        applyPaymentStub();
    }

    // Enable / disable the payment stub component based on settings in local storage
    public void applyPaymentStub() {
        boolean enabled = mStorage.getBoolean(LocalStorageManager.PREF_PAYMENT_STUB);
        mContext.getPackageManager().setComponentEnabledSetting(
                new ComponentName(mContext, PaymentStubService.class),
                enabled ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                PackageManager.DONT_KILL_APP);
    }
}
