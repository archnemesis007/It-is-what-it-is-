package com.archnemesis007.touchgrass.ui;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.RemoteException;
import android.provider.Settings;
import android.view.View;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.preference.CheckBoxPreference;
import androidx.preference.DropDownPreference;
import androidx.preference.EditTextPreference;
import androidx.preference.ListPreference;
import androidx.preference.Preference;
import androidx.preference.PreferenceFragmentCompat;

import com.archnemesis007.touchgrass.R;
import com.archnemesis007.touchgrass.services.ISandboxService;
import com.archnemesis007.touchgrass.util.Disguise;
import com.archnemesis007.touchgrass.util.EncryptedDns;
import com.archnemesis007.touchgrass.util.PrivacyController;
import com.archnemesis007.touchgrass.util.ProxyRules;
import com.archnemesis007.touchgrass.util.Socks5Proxy;
import com.archnemesis007.touchgrass.util.SettingsManager;
import com.archnemesis007.touchgrass.util.Utility;
import com.archnemesis007.touchgrass.util.WireGuardConfig;

import java.util.Arrays;

public class SettingsFragment extends PreferenceFragmentCompat implements Preference.OnPreferenceChangeListener {
    private static final String SETTINGS_VERSION = "settings_version";
    private static final String SETTINGS_SOURCE_CODE = "settings_source_code";
    private static final String SETTINGS_BUG_REPORT = "settings_bug_report";
    private static final String SETTINGS_BASED_ON = "settings_based_on";
    private static final String SETTINGS_CHECK_UPDATES = "settings_check_updates";
    private static final String SETTINGS_BLOCK_CONTACTS_SEARCHING = "settings_block_contacts_searching";
    private static final String SETTINGS_AUTO_FREEZE_SERVICE = "settings_auto_freeze_service";
    private static final String SETTINGS_AUTO_FREEZE_DELAY = "settings_auto_freeze_delay";
    private static final String SETTINGS_AUTO_FREEZE_SCOPE = "settings_auto_freeze_scope";
    private static final String SETTINGS_SHARE_CLIPBOARD = "settings_share_clipboard";
    private static final String SETTINGS_WIPE_PHOTOS_ON_LOCK = "settings_wipe_photos_on_lock";
    private static final String SETTINGS_GAME_MODE_AUTO = "settings_game_mode_auto";
    private static final String SETTINGS_CONN_ENGINE = "settings_conn_engine";
    private static final String SETTINGS_CONN_DNS = "settings_conn_dns";
    private static final String SETTINGS_CONN_DNS_URL = "settings_conn_dns_url";
    private static final String SETTINGS_CONN_DNS_IPS = "settings_conn_dns_ips";
    private static final String SETTINGS_CONN_BLOCKLIST = "settings_conn_blocklist";
    private static final String SETTINGS_CONN_LOG = "settings_conn_log";
    private static final String SETTINGS_DISGUISE = "settings_disguise";
    private static final String SETTINGS_CONN_WG = "settings_conn_wg";
    private static final String SETTINGS_CONN_WG_CONFIG = "settings_conn_wg_config";
    private static final String SETTINGS_CONN_SOCKS = "settings_conn_socks";
    private static final String SETTINGS_CONN_SOCKS_HOST = "settings_conn_socks_host";
    private static final String SETTINGS_CONN_SOCKS_PORT = "settings_conn_socks_port";
    private static final String SETTINGS_CONN_SOCKS_USER = "settings_conn_socks_user";
    private static final String SETTINGS_CONN_SOCKS_PASS = "settings_conn_socks_pass";
    private static final String SETTINGS_EMPTY_ROOM = "settings_empty_room";
    private static final String SETTINGS_SKIP_FOREGROUND = "settings_dont_freeze_foreground";
    private static final String SETTINGS_PAYMENT_STUB = "settings_payment_stub";

    private static final int[] AUTO_FREEZE_DELAY_SECONDS = new int[]{0, 60, 2 * 60, 5 * 60};
    private static final int[] AUTO_FREEZE_SCOPES = new int[]{
            PrivacyController.FREEZE_LAUNCHED_ONLY,
            PrivacyController.FREEZE_GAMES_AND_MARKED,
            PrivacyController.FREEZE_ALL};

    private SettingsManager mManager = SettingsManager.getInstance();
    private ISandboxService mServiceWork = null;

    private CheckBoxPreference mPrefBlockContactsSearching = null;
    private CheckBoxPreference mPrefAutoFreezeService = null;
    private CheckBoxPreference mPrefSkipForeground = null;
    private CheckBoxPreference mPrefPaymentStub = null;
    private CheckBoxPreference mPrefShareClipboard = null;
    private CheckBoxPreference mPrefWipePhotosOnLock = null;
    private CheckBoxPreference mPrefGameModeAuto = null;
    private CheckBoxPreference mPrefConnEngine = null;
    private ListPreference mPrefConnDns = null;
    private EditTextPreference mPrefConnDnsUrl = null;
    private EditTextPreference mPrefConnDnsIps = null;
    private CheckBoxPreference mPrefConnBlocklist = null;
    private CheckBoxPreference mPrefConnWg = null;
    private EditTextPreference mPrefConnWgConfig = null;
    private CheckBoxPreference mPrefConnSocks = null;
    private EditTextPreference mPrefConnSocksHost = null;
    private EditTextPreference mPrefConnSocksPort = null;
    private EditTextPreference mPrefConnSocksUser = null;
    private EditTextPreference mPrefConnSocksPass = null;

    private DropDownPreference mPrefAutoFreezeDelay = null;
    private DropDownPreference mPrefAutoFreezeScope = null;

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle savedInstanceState) {
        super.onViewCreated(view, savedInstanceState);
        ViewCompat.setOnApplyWindowInsetsListener(view.findViewById(androidx.preference.R.id.recycler_view), (v, windowInsets) -> {
            Insets insets = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            v.setPaddingRelative(0, 0, 0, insets.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
    }

    @Override
    public void onCreatePreferences(Bundle bundle, String s) {
        addPreferencesFromResource(R.xml.preferences_settings);
        mServiceWork = ISandboxService.Stub.asInterface(
                ((Bundle) getActivity().getIntent().getParcelableExtra("extras")).getBinder("profile_service"));

        // Set the displayed version
        try {
            findPreference(SETTINGS_VERSION).setSummary(
                    getContext().getPackageManager().getPackageInfo(
                            getContext().getPackageName(), 0).versionName);
        } catch (PackageManager.NameNotFoundException e) {
            // WTF?
        }

        // Open source code url on click
        findPreference(SETTINGS_SOURCE_CODE)
                .setOnPreferenceClickListener(this::openSummaryUrl);
        findPreference(SETTINGS_BUG_REPORT)
                .setOnPreferenceClickListener(this::openSummaryUrl);
        findPreference(SETTINGS_BASED_ON)
                .setOnPreferenceClickListener(this::openSummaryUrl);

        // === Updates ===
        findPreference(SETTINGS_CHECK_UPDATES).setOnPreferenceClickListener(pref -> {
            startActivity(new Intent(requireContext(), UpdateActivity.class));
            return true;
        });

        // === Interactions ===
        mPrefBlockContactsSearching = (CheckBoxPreference) findPreference(SETTINGS_BLOCK_CONTACTS_SEARCHING);
        mPrefBlockContactsSearching.setChecked(mManager.getBlockContactsSearchingEnabled());
        mPrefBlockContactsSearching.setOnPreferenceChangeListener(this);
        mPrefPaymentStub = (CheckBoxPreference) findPreference(SETTINGS_PAYMENT_STUB);
        mPrefPaymentStub.setChecked(mManager.getPaymentStubEnabled());
        mPrefPaymentStub.setOnPreferenceChangeListener(this);

        // === Services ===
        mPrefAutoFreezeService = (CheckBoxPreference) findPreference(SETTINGS_AUTO_FREEZE_SERVICE);
        mPrefAutoFreezeService.setChecked(mManager.getAutoFreezeServiceEnabled());
        mPrefAutoFreezeService.setOnPreferenceChangeListener(this);
        mPrefAutoFreezeDelay = findPreference(SETTINGS_AUTO_FREEZE_DELAY);
        mPrefAutoFreezeDelay.setOnPreferenceChangeListener(this);
        mPrefAutoFreezeDelay.setEntries(Arrays.stream(AUTO_FREEZE_DELAY_SECONDS).mapToObj((it) -> getString(R.string.format_minutes, it / 60)).toArray(String[]::new));
        mPrefAutoFreezeDelay.setEntryValues(Arrays.stream(AUTO_FREEZE_DELAY_SECONDS).mapToObj(String::valueOf).toArray(String[]::new));
        updateAutoFreezeDelay();

        mPrefAutoFreezeScope = findPreference(SETTINGS_AUTO_FREEZE_SCOPE);
        // LocalStorageManager is authoritative. Keep the dropdown's transient null
        // value out of SharedPreferences/data stores when no scope was chosen.
        mPrefAutoFreezeScope.setPersistent(false);
        mPrefAutoFreezeScope.setEntries(new String[]{
                getString(R.string.settings_auto_freeze_scope_launched),
                getString(R.string.settings_auto_freeze_scope_games),
                getString(R.string.settings_auto_freeze_scope_all)});
        mPrefAutoFreezeScope.setEntryValues(Arrays.stream(AUTO_FREEZE_SCOPES)
                .mapToObj(String::valueOf).toArray(String[]::new));
        mPrefAutoFreezeScope.setOnPreferenceChangeListener(this);
        updateAutoFreezeScope();

        mPrefShareClipboard = (CheckBoxPreference) findPreference(SETTINGS_SHARE_CLIPBOARD);
        mPrefShareClipboard.setChecked(mManager.getClipboardSharingEnabled());
        mPrefShareClipboard.setOnPreferenceChangeListener(this);

        mPrefWipePhotosOnLock = (CheckBoxPreference) findPreference(SETTINGS_WIPE_PHOTOS_ON_LOCK);
        mPrefWipePhotosOnLock.setChecked(mManager.getWipePhotosOnLockEnabled());
        mPrefWipePhotosOnLock.setOnPreferenceChangeListener(this);

        mPrefGameModeAuto = (CheckBoxPreference) findPreference(SETTINGS_GAME_MODE_AUTO);
        mPrefGameModeAuto.setChecked(mManager.getGameModeAutoEnabled());
        mPrefGameModeAuto.setOnPreferenceChangeListener(this);

        mPrefConnEngine = (CheckBoxPreference) findPreference(SETTINGS_CONN_ENGINE);
        mPrefConnEngine.setChecked(mManager.getConnEngineEnabled());
        mPrefConnEngine.setOnPreferenceChangeListener(this);

        mPrefConnDns = (ListPreference) findPreference(SETTINGS_CONN_DNS);
        mPrefConnDns.setValue(mManager.getConnDns());
        mPrefConnDns.setOnPreferenceChangeListener(this);
        mPrefConnDnsUrl = (EditTextPreference) findPreference(SETTINGS_CONN_DNS_URL);
        mPrefConnDnsUrl.setText(mManager.getConnDnsUrl());
        mPrefConnDnsUrl.setOnPreferenceChangeListener(this);
        mPrefConnDnsIps = (EditTextPreference) findPreference(SETTINGS_CONN_DNS_IPS);
        mPrefConnDnsIps.setText(mManager.getConnDnsIps());
        mPrefConnDnsIps.setOnPreferenceChangeListener(this);
        mPrefConnBlocklist = (CheckBoxPreference) findPreference(SETTINGS_CONN_BLOCKLIST);
        mPrefConnBlocklist.setChecked(mManager.getConnBlocklistEnabled());
        mPrefConnBlocklist.setOnPreferenceChangeListener(this);
        mPrefConnWg = (CheckBoxPreference) findPreference(SETTINGS_CONN_WG);
        mPrefConnWg.setChecked(mManager.getConnWireGuardEnabled());
        mPrefConnWg.setOnPreferenceChangeListener(this);
        mPrefConnWgConfig = (EditTextPreference) findPreference(SETTINGS_CONN_WG_CONFIG);
        mPrefConnWgConfig.setText(mManager.getConnWireGuardConfig());
        mPrefConnWgConfig.setOnPreferenceChangeListener(this);
        mPrefConnSocks = (CheckBoxPreference) findPreference(SETTINGS_CONN_SOCKS);
        mPrefConnSocks.setChecked(mManager.getConnSocksEnabled());
        mPrefConnSocks.setOnPreferenceChangeListener(this);
        mPrefConnSocksHost = (EditTextPreference) findPreference(SETTINGS_CONN_SOCKS_HOST);
        mPrefConnSocksHost.setText(mManager.getConnSocksHost());
        mPrefConnSocksHost.setOnPreferenceChangeListener(this);
        mPrefConnSocksPort = (EditTextPreference) findPreference(SETTINGS_CONN_SOCKS_PORT);
        mPrefConnSocksPort.setText(mManager.getConnSocksPort());
        mPrefConnSocksPort.setOnPreferenceChangeListener(this);
        mPrefConnSocksUser = (EditTextPreference) findPreference(SETTINGS_CONN_SOCKS_USER);
        mPrefConnSocksUser.setText(mManager.getConnSocksUser());
        mPrefConnSocksUser.setOnPreferenceChangeListener(this);
        mPrefConnSocksPass = (EditTextPreference) findPreference(SETTINGS_CONN_SOCKS_PASS);
        mPrefConnSocksPass.setText(mManager.getConnSocksPass());
        mPrefConnSocksPass.setOnPreferenceChangeListener(this);
        updateConnDnsSummary();
        updateConnSocksSummary();
        updateConnWgSummary();
        findPreference(SETTINGS_DISGUISE).setOnPreferenceClickListener(pref -> {
            showDisguiseDialog();
            return true;
        });
        updateDisguiseSummary();
        findPreference(SETTINGS_CONN_LOG).setOnPreferenceClickListener(pref -> {
            showConnectionLog();
            return true;
        });
        findPreference(SETTINGS_EMPTY_ROOM).setOnPreferenceClickListener(pref -> {
            openEmptyRoom();
            return true;
        });

        mPrefSkipForeground = (CheckBoxPreference) findPreference(SETTINGS_SKIP_FOREGROUND);
        mPrefSkipForeground.setChecked(mManager.getSkipForegroundEnabled());
        mPrefSkipForeground.setOnPreferenceChangeListener(this);
    }

    @Override
    public void onResume() {
        super.onResume();

        // Update all preferences that may change when returning
        // i.e. preferences that open another dialog for picking
        updateAutoFreezeDelay();
        updateAutoFreezeScope();
        if (mPrefShareClipboard != null) {
            mPrefShareClipboard.setChecked(mManager.getClipboardSharingEnabled());
        }
    }

    private void updateAutoFreezeDelay() {
        int delay = mManager.getAutoFreezeDelay();
        mPrefAutoFreezeDelay.setValue(String.valueOf(delay));
        mPrefAutoFreezeDelay.setSummary(getString(R.string.format_minutes, delay / 60));
    }

    private void updateAutoFreezeServiceSummary() {
        if (mPrefAutoFreezeService == null) return;
        boolean enabled = mManager.getAutoFreezeServiceEnabled();
        mPrefAutoFreezeService.setChecked(enabled);
        mPrefAutoFreezeService.setSummary(enabled && !mManager.hasAutoFreezeScope()
                ? R.string.settings_auto_freeze_waiting_scope
                : R.string.settings_auto_freeze_service_desc);
    }

    private void updateAutoFreezeScope() {
        updateAutoFreezeServiceSummary();
        if (mPrefAutoFreezeScope == null) return;
        int scope = mManager.getAutoFreezeScope();
        if (scope == PrivacyController.FREEZE_SCOPE_UNSET) {
            mPrefAutoFreezeScope.setValue(null);
            mPrefAutoFreezeScope.setSummary(R.string.settings_auto_freeze_scope_required);
            return;
        }
        mPrefAutoFreezeScope.setValue(String.valueOf(scope));
        int label = R.string.settings_auto_freeze_scope_games;
        if (scope == PrivacyController.FREEZE_LAUNCHED_ONLY) {
            label = R.string.settings_auto_freeze_scope_launched;
        } else if (scope == PrivacyController.FREEZE_ALL) {
            label = R.string.settings_auto_freeze_scope_all;
        }
        mPrefAutoFreezeScope.setSummary(label);
    }

    private void openEmptyRoom() {
        if (mServiceWork == null) return;
        Intent intent = new Intent(requireContext(), EmptyRoomActivity.class);
        Bundle extras = new Bundle();
        extras.putBinder("profile_service", mServiceWork.asBinder());
        intent.putExtra("extras", extras);
        startActivity(intent);
    }

    private boolean openSummaryUrl(Preference pref) {
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setData(Uri.parse(pref.getSummary().toString()));
        startActivity(intent);
        return true;
    }

    @Override
    public boolean onPreferenceChange(Preference preference, Object newState) {
        if (preference == mPrefBlockContactsSearching) {
            mManager.setBlockContactsSearchingEnabled((boolean) newState);
            return true;
        } else if (preference == mPrefAutoFreezeService) {
            boolean enabled = (boolean) newState;
            if (enabled && !mManager.hasAutoFreezeScope()) {
                Toast.makeText(getContext(), R.string.settings_auto_freeze_scope_required,
                        Toast.LENGTH_LONG).show();
                return false;
            }
            mManager.setAutoFreezeServiceEnabled(enabled);
            updateAutoFreezeServiceSummary();
            return true;
        } else if (preference == mPrefAutoFreezeDelay) {
            mManager.setAutoFreezeDelay(Integer.parseInt((String) newState));
            updateAutoFreezeDelay();
            return true;
        } else if (preference == mPrefAutoFreezeScope) {
            mManager.setAutoFreezeScope(Integer.parseInt((String) newState));
            updateAutoFreezeScope();
            return true;
        } else if (preference == mPrefShareClipboard) {
            mManager.setClipboardSharingEnabled((boolean) newState);
            return true;
        } else if (preference == mPrefWipePhotosOnLock) {
            mManager.setWipePhotosOnLockEnabled((boolean) newState);
            return true;
        } else if (preference == mPrefGameModeAuto) {
            mManager.setGameModeAutoEnabled((boolean) newState);
            return true;
        } else if (preference == mPrefConnEngine) {
            mManager.setConnEngineEnabled((boolean) newState);
            updateConnDnsSummary();
            updateConnSocksSummary();
            updateConnWgSummary();
            return true;
        } else if (preference == mPrefConnDns) {
            mManager.setConnDns((String) newState);
            updateConnDnsSummary();
            return true;
        } else if (preference == mPrefConnDnsUrl) {
            mManager.setConnDnsUrl((String) newState);
            mPrefConnDnsUrl.setText(mManager.getConnDnsUrl());
            updateConnDnsSummary();
            return true;
        } else if (preference == mPrefConnDnsIps) {
            mManager.setConnDnsIps((String) newState);
            mPrefConnDnsIps.setText(mManager.getConnDnsIps());
            return true;
        } else if (preference == mPrefConnBlocklist) {
            mManager.setConnBlocklistEnabled((boolean) newState);
            return true;
        } else if (preference == mPrefConnWg) {
            mManager.setConnWireGuardEnabled((boolean) newState);
            updateConnWgSummary();
            return true;
        } else if (preference == mPrefConnWgConfig) {
            mManager.setConnWireGuardConfig((String) newState);
            mPrefConnWgConfig.setText(mManager.getConnWireGuardConfig());
            updateConnWgSummary();
            return true;
        } else if (preference == mPrefConnSocks) {
            mManager.setConnSocksEnabled((boolean) newState);
            updateConnSocksSummary();
            return true;
        } else if (preference == mPrefConnSocksHost) {
            mManager.setConnSocksHost((String) newState);
            mPrefConnSocksHost.setText(mManager.getConnSocksHost());
            updateConnSocksSummary();
            return true;
        } else if (preference == mPrefConnSocksPort) {
            mManager.setConnSocksPort((String) newState);
            mPrefConnSocksPort.setText(mManager.getConnSocksPort());
            updateConnSocksSummary();
            return true;
        } else if (preference == mPrefConnSocksUser) {
            mManager.setConnSocksUser((String) newState);
            mPrefConnSocksUser.setText(mManager.getConnSocksUser());
            return true;
        } else if (preference == mPrefConnSocksPass) {
            mManager.setConnSocksPass((String) newState);
            mPrefConnSocksPass.setText(mManager.getConnSocksPass());
            return true;
        } else if (preference == mPrefSkipForeground) {
            boolean enabled = (boolean) newState;
            if (!enabled) {
                mManager.setSkipForegroundEnabled(false);
                return true;
            }

            boolean hasPermission = ensureSpecialAccessPermission(() -> {
                try {
                    return mServiceWork.hasUsageStatsPermission() && Utility.checkUsageStatsPermission(getContext());
                } catch (RemoteException e) {
                    return false;
                }
            }, R.string.request_usage_stats, Settings.ACTION_USAGE_ACCESS_SETTINGS);

            if (!hasPermission)
                return false;

            mManager.setSkipForegroundEnabled(true);
            return true;
        } else if (preference == mPrefPaymentStub) {
            mManager.setPaymentStubEnabled((boolean) newState);
            return true;
        } else {
            return false;
        }
    }

    private interface CheckPermissionCallback {
        boolean check();
    }

    private boolean ensureSpecialAccessPermission(CheckPermissionCallback checkPermission, int alertRes, String settingsAction) {
        if (!checkPermission.check()) {
            new AlertDialog.Builder(getContext())
                    .setMessage(alertRes)
                    .setPositiveButton(android.R.string.ok,
                            (dialog, which) -> startActivity(new Intent(settingsAction)))
                    .setNegativeButton(android.R.string.cancel,
                            (dialog, which) -> dialog.dismiss())
                    .show();
            return false;
        } else {
            return true;
        }
    }

    // The resolver rows only matter for the Custom preset, and every row in the
    // connection section needs the engine, so mirror that in the UI.
    private void updateConnDnsSummary() {
        if (mPrefConnDns == null) return;
        boolean engineOn = mPrefConnEngine != null && mPrefConnEngine.isChecked();
        String provider = mPrefConnDns.getValue();
        boolean custom = EncryptedDns.PROVIDER_CUSTOM.equals(provider);

        mPrefConnDns.setSummary(getString(R.string.settings_conn_dns_desc) + "\n"
                + (mPrefConnDns.getEntry() == null ? "" : mPrefConnDns.getEntry()));
        if (mPrefConnDns.isEnabled() != engineOn) {
            mPrefConnDns.setEnabled(engineOn);
        }
        if (mPrefConnDnsUrl.isEnabled() != (engineOn && custom)) {
            mPrefConnDnsUrl.setEnabled(engineOn && custom);
        }
        if (mPrefConnDnsIps.isEnabled() != (engineOn && custom)) {
            mPrefConnDnsIps.setEnabled(engineOn && custom);
        }
        if (mPrefConnBlocklist.isEnabled() != engineOn) {
            mPrefConnBlocklist.setEnabled(engineOn);
        }
    }

    // The log lives in the sandbox (that is where the VPN runs), so it is fetched
    // over the sandbox binder on a worker thread and shown in a plain dialog.
    private void showConnectionLog() {
        ISandboxService service = mServiceWork;
        if (service == null) {
            showConnLogMessage(getString(R.string.conn_log_unavailable));
            return;
        }
        new Thread(() -> {
            String log;
            try {
                log = service.getConnectionLog();
            } catch (RemoteException | RuntimeException e) {
                log = null;
            }
            final String text = log == null || log.isEmpty()
                    ? getString(R.string.conn_log_empty) : log;
            final boolean reachable = log != null;
            if (getActivity() == null) return;
            getActivity().runOnUiThread(() -> showConnLogMessage(text, reachable, service));
        }, "TouchGrass-conn-log").start();
    }

    private void showConnLogMessage(String text) {
        showConnLogMessage(text, false, null);
    }

    private void showConnLogMessage(String text, boolean reachable, ISandboxService service) {
        if (getContext() == null) return;
        android.widget.TextView body = new android.widget.TextView(getContext());
        body.setText(text);
        body.setTextIsSelectable(true);
        body.setTypeface(android.graphics.Typeface.MONOSPACE);
        body.setTextSize(11f);
        int pad = (int) (16 * getResources().getDisplayMetrics().density);
        body.setPadding(pad, pad, pad, pad);
        android.widget.ScrollView scroll = new android.widget.ScrollView(getContext());
        scroll.addView(body);

        AlertDialog.Builder builder = new AlertDialog.Builder(getContext())
                .setTitle(R.string.conn_log_title)
                .setView(scroll)
                .setNegativeButton(R.string.conn_log_close, null);
        if (reachable) {
            builder.setNeutralButton(R.string.conn_log_clear, (dialog, which) -> {
                ISandboxService target = service;
                if (target == null) return;
                new Thread(() -> {
                    try {
                        target.clearConnectionLog();
                    } catch (RemoteException | RuntimeException ignored) {
                    }
                }, "TouchGrass-conn-log-clear").start();
            });
        }
        builder.show();
    }

    // The proxy rows only matter once the proxy is switched on, and nothing in
    // this section is used without the engine, so mirror both in the UI.
    private void updateConnSocksSummary() {
        if (mPrefConnSocks == null) return;
        boolean engineOn = mPrefConnEngine != null && mPrefConnEngine.isChecked();
        boolean socksOn = mPrefConnSocks.isChecked();
        boolean rowsEnabled = engineOn && socksOn;

        if (mPrefConnSocks.isEnabled() != engineOn) mPrefConnSocks.setEnabled(engineOn);
        if (mPrefConnSocksHost.isEnabled() != rowsEnabled) mPrefConnSocksHost.setEnabled(rowsEnabled);
        if (mPrefConnSocksPort.isEnabled() != rowsEnabled) mPrefConnSocksPort.setEnabled(rowsEnabled);
        if (mPrefConnSocksUser.isEnabled() != rowsEnabled) mPrefConnSocksUser.setEnabled(rowsEnabled);
        if (mPrefConnSocksPass.isEnabled() != rowsEnabled) mPrefConnSocksPass.setEnabled(rowsEnabled);

        // Say plainly whether a usable proxy is in force, rather than leaving the
        // user to guess why their traffic is or is not proxied.
        String endpoint = Socks5Proxy.describe(
                mManager.getConnSocksHost(), mManager.getConnSocksPort());
        if (!socksOn) {
            mPrefConnSocks.setSummary(R.string.settings_conn_socks_desc);
        } else if (endpoint == null) {
            mPrefConnSocks.setSummary(R.string.settings_conn_socks_incomplete);
        } else {
            String summary = getString(R.string.settings_conn_socks_active, endpoint);
            int overrides = ProxyRules.count(mManager.getConnProxyRules());
            if (overrides > 0) {
                // Per-app rules live in the app list's long-press menu; say so here
                // rather than hiding that they exist.
                summary = summary + " " + getString(R.string.settings_conn_socks_overrides, overrides);
            }
            mPrefConnSocks.setSummary(summary);
        }
    }

    // WireGuard needs a complete configuration to be worth switching on, so the
    // row says which state it is in rather than leaving the user guessing.
    private void updateConnWgSummary() {
        if (mPrefConnWg == null) return;
        boolean engineOn = mPrefConnEngine != null && mPrefConnEngine.isChecked();
        boolean wgOn = mPrefConnWg.isChecked();

        if (mPrefConnWg.isEnabled() != engineOn) mPrefConnWg.setEnabled(engineOn);
        if (mPrefConnWgConfig.isEnabled() != (engineOn && wgOn)) {
            mPrefConnWgConfig.setEnabled(engineOn && wgOn);
        }
        if (!wgOn) {
            mPrefConnWg.setSummary(R.string.settings_conn_wg_desc);
            return;
        }
        String endpoint = WireGuardConfig.describe(mManager.getConnWireGuardConfig());
        if (endpoint == null) {
            mPrefConnWg.setSummary(R.string.settings_conn_wg_incomplete);
        } else {
            mPrefConnWg.setSummary(getString(R.string.settings_conn_wg_ready, endpoint));
        }
    }

    // The stored choice is the source of truth; Android just shows whichever alias
    // is enabled, so the row names the current one instead of a checkbox.
    private void updateDisguiseSummary() {
        Preference pref = findPreference(SETTINGS_DISGUISE);
        if (pref == null) return;
        String current = Disguise.current();
        String shown = current.equals(Disguise.TOUCHGRASS)
                ? getString(R.string.app_name)
                : disguiseLabel(current);
        pref.setSummary(getString(R.string.settings_disguise_current, shown));
    }

    private String disguiseLabel(String id) {
        switch (id) {
            case Disguise.AREA51: return getString(R.string.disguise_area51);
            case Disguise.BONKJAIL: return getString(R.string.disguise_bonkjail);
            case Disguise.NOWIFI: return getString(R.string.disguise_nowifi);
            case Disguise.CHADBOX: return getString(R.string.disguise_chadbox);
            case Disguise.SUSBOX: return getString(R.string.disguise_susbox);
            case Disguise.SHREKSWAMP: return getString(R.string.disguise_shrekswamp);
            case Disguise.PEPEVAULT: return getString(R.string.disguise_pepevault);
            default: return getString(R.string.app_name);
        }
    }

    private void showDisguiseDialog() {
        final String[] ids = Disguise.IDS;
        final String[] labels = new String[ids.length];
        int checked = 0;
        String current = Disguise.current();
        for (int i = 0; i < ids.length; i++) {
            labels[i] = disguiseLabel(ids[i]);
            if (ids[i].equals(current)) checked = i;
        }
        new AlertDialog.Builder(getContext())
                .setTitle(R.string.settings_disguise_title)
                .setSingleChoiceItems(labels, checked, (dialog, which) -> {
                    mManager.setAppDisguise(ids[which]);
                    updateDisguiseSummary();
                    dialog.dismiss();
                })
                .setNegativeButton(android.R.string.cancel, null)
                .setMessage(R.string.settings_disguise_desc)
                .show();
    }
}
