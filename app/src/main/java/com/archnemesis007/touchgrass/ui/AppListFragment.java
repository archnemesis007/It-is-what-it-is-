package com.archnemesis007.touchgrass.ui;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.RemoteException;
import android.view.ContextMenu;
import android.view.LayoutInflater;
import android.view.Menu;
import android.view.MenuItem;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.appcompat.view.ActionMode;
import androidx.localbroadcastmanager.content.LocalBroadcastManager;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import com.archnemesis007.touchgrass.R;
import com.archnemesis007.touchgrass.services.IAppInstallCallback;
import com.archnemesis007.touchgrass.services.IGetAppsCallback;
import com.archnemesis007.touchgrass.services.ILoadIconCallback;
import com.archnemesis007.touchgrass.services.ISandboxService;
import androidx.core.content.ContextCompat;

import com.archnemesis007.touchgrass.services.GameModeDrawerService;
import com.archnemesis007.touchgrass.services.SandboxService;
import com.archnemesis007.touchgrass.util.ApplicationInfoWrapper;
import com.archnemesis007.touchgrass.util.LocalStorageManager;
import com.archnemesis007.touchgrass.util.PrivacyController;
import com.archnemesis007.touchgrass.util.ProxyRules;
import com.archnemesis007.touchgrass.util.SettingsManager;
import com.archnemesis007.touchgrass.util.Utility;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

public class AppListFragment extends BaseFragment {
    static final String BROADCAST_REFRESH = "com.archnemesis007.touchgrass.broadcast.REFRESH";

    // Menu Items
    private static final int MENU_ITEM_CLONE = 10001;
    private static final int MENU_ITEM_UNINSTALL = 10002;
    private static final int MENU_ITEM_FREEZE = 10003;
    private static final int MENU_ITEM_UNFREEZE = 10004;
    private static final int MENU_ITEM_LAUNCH = 10005;
    private static final int MENU_ITEM_CREATE_UNFREEZE_SHORTCUT = 10006;
    private static final int MENU_ITEM_AUTO_FREEZE = 10007;
    private static final int MENU_ITEM_ALLOW_CROSS_PROFILE_WIDGET = 10008;
    private static final int MENU_ITEM_ALLOW_CROSS_PROFILE_INTERACTION = 10009;
    private static final int MENU_ITEM_INTERNET = 10010;
    private static final int MENU_ITEM_INTERNET_PASS = 10011;
    private static final int MENU_ITEM_PERMISSIONS = 10012;
    private static final int MENU_ITEM_GAME_MODE = 10013;
    private static final int MENU_ITEM_PROXY_ROUTING = 10014;

    private ISandboxService mService = null;
    private boolean mIsRemote = false;
    private boolean mRefreshing = false;
    private Drawable mDefaultIcon = null;
    private ApplicationInfoWrapper mSelectedApp = null;

    // Cache of allowed Cross-profile widget providers
    // Only useful if this fragment manages the work profile
    private Set<String> mCrossProfileWidgetProviders = new HashSet<>();

    // Packages allowed to interact across profiles
    private Set<String> mCrossProfilePackages = new HashSet<>();

    // Internet blocking is stored in the work profile and read through its service.
    private Set<String> mInternetBlockedApps = new HashSet<>();

    // Views
    private RecyclerView mList = null;
    private AppListAdapter mAdapter = null;
    private SwipeRefreshLayout mSwipeRefresh = null;

    // Variable to store the current action mode object if any
    private ActionMode mActionMode = null;

    // Receiver for Refresh events
    // used for app changes
    private BroadcastReceiver mRefreshReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            refresh();
        }
    };

    // Receiver for context menu closed event
    private BroadcastReceiver mContextMenuClosedReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            mSelectedApp = null;
        }
    };

    // Receiver for search event
    private BroadcastReceiver mSearchReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            String query = intent.getStringExtra("text");
            if ("".equals(query)) {
                // Consider empty query as null
                query = null;
            }
            mAdapter.setSearchQuery(query);
        }
    };

    static AppListFragment newInstance(ISandboxService service, boolean isRemote) {
        AppListFragment fragment = new AppListFragment();
        Bundle args = new Bundle();
        args.putBinder("service", service.asBinder());
        args.putBoolean("is_remote", isRemote);
        fragment.setArguments(args);
        return fragment;
    }

    @Override
    public void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        mDefaultIcon = getActivity().getPackageManager().getDefaultActivityIcon();
        IBinder service = getArguments().getBinder("service");
        mService = ISandboxService.Stub.asInterface(service);
        mIsRemote = getArguments().getBoolean("is_remote");
    }

    @Override
    public void onResume() {
        super.onResume();
        LocalBroadcastManager.getInstance(getContext())
                .registerReceiver(mRefreshReceiver, new IntentFilter(BROADCAST_REFRESH));
        LocalBroadcastManager.getInstance(getContext())
                .registerReceiver(mContextMenuClosedReceiver,
                        new IntentFilter(MainActivity.BROADCAST_CONTEXT_MENU_CLOSED));
        LocalBroadcastManager.getInstance(getContext())
                .registerReceiver(mSearchReceiver,
                        new IntentFilter(MainActivity.BROADCAST_SEARCH_FILTER_CHANGED));
        refresh();
    }

    @Override
    public void onPause() {
        super.onPause();
        mSelectedApp = null;
        LocalBroadcastManager.getInstance(getContext())
                .unregisterReceiver(mRefreshReceiver);
        LocalBroadcastManager.getInstance(getContext())
                .unregisterReceiver(mContextMenuClosedReceiver);
        LocalBroadcastManager.getInstance(getContext())
                .unregisterReceiver(mSearchReceiver);
    }

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle savedInstanceState) {
        View view = inflater.inflate(R.layout.fragment_list, container, false);

        // Save the views
        mList = view.findViewById(R.id.fragment_list_recycler_view);
        mSwipeRefresh = view.findViewById(R.id.fragment_swipe_refresh);
        mAdapter = new AppListAdapter(mService, mDefaultIcon);
        mAdapter.setControlsVisible(mIsRemote);
        mAdapter.setControlsHandler(new AppListAdapter.AppControlsHandler() {
            @Override
            public void onInternetClick(ApplicationInfoWrapper app) {
                toggleInternet(app);
            }

            @Override
            public void onFreezeClick(ApplicationInfoWrapper app) {
                setAppFrozen(app, !app.isHidden());
            }
        });
        mAdapter.setContextMenuHandler((info, v) -> {
            mSelectedApp = info;
            mList.showContextMenuForChild(v);
        });
        if (mIsRemote) {
            // Allow multi-select actions if this is in the work profile
            // to allow things like multi-app unfreeze shortcuts
            mAdapter.allowMultiSelect();
            mAdapter.setActionModeHandler(this::createMultiSelectActionMode);
            mAdapter.setActionModeCancelHandler(() -> {
                if (mActionMode != null) {
                    mActionMode.finish();
                }
            });
        }
        mList.setAdapter(mAdapter);
        mList.setLayoutManager(new LinearLayoutManager(getActivity()));
        mList.setHasFixedSize(true);

        mSwipeRefresh.setOnRefreshListener(this::refresh);
        registerForContextMenu(mList);

        return view;
    }

    void refresh() {
        if (mAdapter == null) return;
        if (mRefreshing) return;
        if (mAdapter.isMultiSelectMode()) {
            mSwipeRefresh.setRefreshing(false);
            return; // Disallow refreshing when we are multi-selecting
        }
        mRefreshing = true;
        mSwipeRefresh.setRefreshing(true);

        if (mIsRemote) {
            try {
                // Also reconciles pass deadlines and reschedules alarms after returning
                // from Android's exact-alarm settings.
                mService.refreshInternet();
            } catch (RemoteException | RuntimeException ignored) {

            }
            try {
                // The main UI is the editor of the mark list. Mirror it into the
                // sandbox so FreezeService can use it after a process restart.
                List<String> markedApps = new ArrayList<>();
                for (String pkg : LocalStorageManager.getInstance().getStringList(
                        LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE)) {
                    if (pkg != null && !pkg.isEmpty()) markedApps.add(pkg);
                }
                mService.setAutoFreezeMarkedApps(markedApps);
            } catch (RemoteException | RuntimeException ignored) {

            }
        }

        try {
            mService.getApps(new IGetAppsCallback.Stub() {
                @Override
                public void callback(List<ApplicationInfoWrapper> apps) {
                    if (mIsRemote) {
                        // Update the cross-profile packages / widget providers list
                        try {
                            mCrossProfileWidgetProviders.clear();
                            mCrossProfileWidgetProviders.addAll(mService.getCrossProfileWidgetProviders());
                            mCrossProfilePackages.clear();
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)
                                mCrossProfilePackages.addAll(mService.getCrossProfilePackages());
                        } catch (RemoteException | RuntimeException ignored) {

                        }

                        // Keep the last known state if the work service is temporarily
                        // unavailable, rather than showing every app as internet-on.
                        try {
                            List<String> blockedApps = mService.getInternetBlockedApps();
                            mInternetBlockedApps.clear();
                            mInternetBlockedApps.addAll(blockedApps);
                        } catch (RemoteException | RuntimeException ignored) {

                        }
                    }

                    if (mIsRemote) {
                        Utility.deleteMissingApps(
                                LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE,
                                apps);
                    }
                    runOnUiThread(() -> {
                        mSwipeRefresh.setRefreshing(false);
                        mAdapter.setInternetBlockedApps(mInternetBlockedApps);
                        mAdapter.setData(apps);
                        mRefreshing = false;
                    });
                }
            }, ((MainActivity) getActivity()).mShowAll);
        } catch (RemoteException e) {
            mRefreshing = false;
            if (mSwipeRefresh != null) mSwipeRefresh.setRefreshing(false);
        }
    }

    // Enter multi-select mode for work profile
    boolean createMultiSelectActionMode() {
        mActionMode = ((AppCompatActivity) getActivity()).startSupportActionMode(new ActionMode.Callback() {
            @Override
            public boolean onCreateActionMode(ActionMode mode, Menu menu) {
                menu.add(Menu.NONE, MENU_ITEM_CREATE_UNFREEZE_SHORTCUT, Menu.NONE, R.string.create_unfreeze_shortcut)
                        .setShowAsAction(MenuItem.SHOW_AS_ACTION_NEVER);
                return true;
            }

            @Override
            public boolean onPrepareActionMode(ActionMode mode, Menu menu) {
                mode.setTitle(R.string.batch_operation);
                return true;
            }

            @Override
            public boolean onActionItemClicked(ActionMode mode, MenuItem item) {
                List<ApplicationInfoWrapper> list = mAdapter.getSelectedItems();
                if (list == null) {
                    // We can't perform any action on nothing
                    return false;
                }

                switch (item.getItemId()) {
                    case MENU_ITEM_CREATE_UNFREEZE_SHORTCUT:
                        // When multiple apps are selected for creating unfreeze & launch shortcut
                        // the shortcut will launch the first one, before which all the others
                        // will be unfrozen. This helps apps that has dependency relationships.
                        loadIconAndAddUnfreezeShortcut(list.get(0), list);
                        mode.finish();
                        return true;
                }

                return false;
            }

            @Override
            public void onDestroyActionMode(ActionMode mode) {
                mActionMode = null;
                mAdapter.cancelMultiSelectMode();
            }
        });
        return true;
    }

    @Override
    public void onCreateContextMenu(ContextMenu menu, View v, ContextMenu.ContextMenuInfo menuInfo) {
        super.onCreateContextMenu(menu, v, menuInfo);
        if (mSelectedApp == null) return;

        if (mIsRemote) {
            if (!mSelectedApp.isSystem())
                menu.add(Menu.NONE, MENU_ITEM_CLONE, Menu.NONE, R.string.clone_to_main_profile);
            // Freezing / Unfreezing is only available in profiles that we can control
            if (mSelectedApp.isHidden()) {
                menu.add(Menu.NONE, MENU_ITEM_UNFREEZE, Menu.NONE, R.string.unfreeze_app);
                menu.add(Menu.NONE, MENU_ITEM_LAUNCH, Menu.NONE, R.string.unfreeze_and_launch);
            } else {
                menu.add(Menu.NONE, MENU_ITEM_FREEZE, Menu.NONE, R.string.freeze_app);
                menu.add(Menu.NONE, MENU_ITEM_LAUNCH, Menu.NONE, R.string.launch);
            }
            boolean internetBlocked = mInternetBlockedApps.contains(mSelectedApp.getPackageName());
            menu.add(Menu.NONE, MENU_ITEM_INTERNET, Menu.NONE,
                    getString(internetBlocked ? R.string.internet_turn_on : R.string.internet_turn_off,
                            mSelectedApp.getLabel()));
            if (internetBlocked) {
                menu.add(Menu.NONE, MENU_ITEM_INTERNET_PASS, Menu.NONE, R.string.internet_pass);
            }
            menu.add(Menu.NONE, MENU_ITEM_PERMISSIONS, Menu.NONE, R.string.app_permissions);
            menu.add(Menu.NONE, MENU_ITEM_GAME_MODE, Menu.NONE, R.string.game_mode);
            // Stage 6: which way this app's traffic leaves, when the engine is on.
            if (mIsRemote && SettingsManager.getInstance() != null
                    && SettingsManager.getInstance().getConnEngineEnabled()) {
                menu.add(Menu.NONE, MENU_ITEM_PROXY_ROUTING, Menu.NONE, R.string.proxy_routing);
            }

            // Cross-profile widget / packages settings is also limited to work profile
            MenuItem crossProfileWdiegt =
                    menu.add(Menu.NONE, MENU_ITEM_ALLOW_CROSS_PROFILE_WIDGET, Menu.NONE,
                            R.string.allow_cross_profile_widgets);
            crossProfileWdiegt.setCheckable(true);
            crossProfileWdiegt.setChecked(
                    mCrossProfileWidgetProviders.contains(mSelectedApp.getPackageName()));

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                MenuItem crossProfileInteraction =
                        menu.add(Menu.NONE, MENU_ITEM_ALLOW_CROSS_PROFILE_INTERACTION, Menu.NONE,
                                R.string.allow_cross_profile_interaction);
                crossProfileInteraction.setCheckable(true);
                crossProfileInteraction.setChecked(
                        mCrossProfilePackages.contains(mSelectedApp.getPackageName()));
            }

            // TODO: If we implement God Mode (i.e. TouchGrass as device owner), we should
            // TODO: use two different lists to store auto freeze apps because we'll be
            // TODO: able to freeze apps in main profile.
            MenuItem autoFreeze = menu.add(Menu.NONE, MENU_ITEM_AUTO_FREEZE, Menu.NONE, R.string.auto_freeze);
            autoFreeze.setCheckable(true);
            autoFreeze.setChecked(isAutoFreezeMarked(mSelectedApp));
            menu.add(Menu.NONE, MENU_ITEM_CREATE_UNFREEZE_SHORTCUT, Menu.NONE, R.string.create_unfreeze_shortcut);
        } else {
            menu.add(Menu.NONE, MENU_ITEM_CLONE, Menu.NONE, R.string.clone_to_work_profile);
        }

        if (!mSelectedApp.isSystem()) {
            // We can't uninstall system apps in both cases
            // but we'll be able to "freeze" them
            menu.add(Menu.NONE, MENU_ITEM_UNINSTALL, Menu.NONE, R.string.uninstall_app);
        }

        if (menu.size() > 0) {
            // Only set title when the menu is not empty
            // this ensures that no menu will be shown
            // if no operation available
            menu.setHeaderTitle(
                    getString(R.string.app_context_menu_title, mSelectedApp.getLabel()));
        }
    }

    @Override
    public boolean onContextItemSelected(MenuItem item) {
        if (mSelectedApp == null) return false;

        switch (item.getItemId()) {
            case MENU_ITEM_INTERNET:
                toggleInternet(mSelectedApp);
                return true;
            case MENU_ITEM_INTERNET_PASS:
                startInternetPass(mSelectedApp);
                return true;
            case MENU_ITEM_PERMISSIONS:
                Intent permissionsIntent = new Intent(getContext(), PermissionsActivity.class);
                permissionsIntent.putExtra("app", mSelectedApp);
                Bundle permissionsExtras = new Bundle();
                permissionsExtras.putBinder("profile_service", mService.asBinder());
                permissionsIntent.putExtra("extras", permissionsExtras);
                startActivity(permissionsIntent);
                return true;
            case MENU_ITEM_CLONE:
                if (Utility.isMIUI() && !mSelectedApp.isSystem()) {
                    // Cannot clone non-system apps on MIUI
                    // Keep this variable intact when showing the dialog
                    final ApplicationInfoWrapper selectedApp = mSelectedApp;
                    new AlertDialog.Builder(getContext())
                            .setMessage(R.string.miui_cannot_clone)
                            .setPositiveButton(android.R.string.ok, null)
                            .setNegativeButton(R.string.continue_anyway, (diag, button) ->
                                    installOrUninstall(selectedApp, true))
                            .show();
                } else {
                    installOrUninstall(mSelectedApp, true);
                }
                return true;
            case MENU_ITEM_UNINSTALL:
                installOrUninstall(mSelectedApp, false);
                return true;
            case MENU_ITEM_FREEZE:
                setAppFrozen(mSelectedApp, true);
                return true;
            case MENU_ITEM_UNFREEZE:
                setAppFrozen(mSelectedApp, false);
                return true;
            case MENU_ITEM_LAUNCH:
                // LAUNCH and UNFREEZE_AND_LAUNCH share the same ID
                // because the implementation of UNFREEZE_AND_LAUNCH in DummyActivity
                // will work for both
                Intent intent = new Intent(DummyActivity.UNFREEZE_AND_LAUNCH);
                intent.setComponent(new ComponentName(getContext(), DummyActivity.class));
                intent.putExtra("packageName", mSelectedApp.getPackageName());
                intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                DummyActivity.registerSameProcessRequest(intent);
                startActivity(intent);
                // Stage 5: a game or marked app launched from TouchGrass opens the
                // game-mode drawer automatically, per the privacy/service setting.
                if (mIsRemote && shouldOpenGameMode(mSelectedApp)) {
                    startGameModeDrawer(mSelectedApp.getPackageName());
                }
                return true;
            case MENU_ITEM_GAME_MODE:
                startGameModeDrawer(mSelectedApp.getPackageName());
                return true;
            case MENU_ITEM_PROXY_ROUTING:
                showProxyRoutingDialog(mSelectedApp);
                return true;
            case MENU_ITEM_CREATE_UNFREEZE_SHORTCUT:
                loadIconAndAddUnfreezeShortcut(mSelectedApp, null);
                return true;
            case MENU_ITEM_AUTO_FREEZE:
                setAutoFreezeMarked(mSelectedApp, !isAutoFreezeMarked(mSelectedApp));
                return true;
            case MENU_ITEM_ALLOW_CROSS_PROFILE_WIDGET: {
                boolean newState = !item.isChecked();
                try {
                    if (mService.setCrossProfileWidgetProviderEnabled(mSelectedApp.getPackageName(), newState)) {
                        item.setChecked(newState);

                        // Update the cached list of all cross-profile widget providers
                        if (newState) {
                            mCrossProfileWidgetProviders.add(mSelectedApp.getPackageName());
                        } else {
                            mCrossProfileWidgetProviders.remove(mSelectedApp.getPackageName());
                        }
                    }
                } catch (RemoteException e) {

                }
                return true;
            }
            case MENU_ITEM_ALLOW_CROSS_PROFILE_INTERACTION: {
                boolean newState = !item.isChecked();
                if (newState) {
                    mCrossProfilePackages.add(mSelectedApp.getPackageName());
                } else {
                    mCrossProfilePackages.remove(mSelectedApp.getPackageName());
                }
                try {
                    mService.setCrossProfilePackages(new ArrayList<>(mCrossProfilePackages));
                    item.setChecked(newState);
                } catch (RemoteException ignored) {

                }
                return true;
            }
        }

        return super.onContextItemSelected(item);
    }

    private void toggleInternet(ApplicationInfoWrapper app) {
        if (app == null || !mIsRemote) return;
        boolean enable = mInternetBlockedApps.contains(app.getPackageName());
        try {
            boolean permissionRequested = !enable && !mService.isVpnPrepared();
            boolean accepted = mService.setAppInternetEnabled(app.getPackageName(), enable);
            if (!accepted) {
                Toast.makeText(getContext(), R.string.internet_error, Toast.LENGTH_LONG).show();
            } else if (permissionRequested) {
                Toast.makeText(getContext(), R.string.internet_permission_requested,
                        Toast.LENGTH_LONG).show();
            } else {
                Toast.makeText(getContext(),
                        getString(enable ? R.string.internet_on_success : R.string.internet_off_success,
                                app.getLabel()), Toast.LENGTH_SHORT).show();
            }
            refresh();
        } catch (RemoteException e) {
            Toast.makeText(getContext(), R.string.internet_error, Toast.LENGTH_LONG).show();
        }
    }

    private void startInternetPass(ApplicationInfoWrapper app) {
        if (app == null || !mIsRemote) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                if (!mService.canScheduleExactAlarms()) {
                    new AlertDialog.Builder(getContext())
                            .setMessage(R.string.internet_exact_alarm_desc)
                            .setPositiveButton(R.string.internet_allow_exact,
                                    (dialog, which) -> startInternetPassNow(app, true))
                            .setNegativeButton(R.string.internet_use_fallback,
                                    (dialog, which) -> startInternetPassNow(app, false))
                            .show();
                    return;
                }
            } catch (RemoteException e) {
                Toast.makeText(getContext(), R.string.internet_error, Toast.LENGTH_LONG).show();
                return;
            }
        }
        startInternetPassNow(app, false);
    }

    private void startInternetPassNow(ApplicationInfoWrapper app, boolean requestExactAlarm) {
        try {
            if (mService.startInternetPass(app.getPackageName())) {
                if (requestExactAlarm && !mService.requestExactAlarmPermission()) {
                    Toast.makeText(getContext(), R.string.internet_exact_request_failed,
                            Toast.LENGTH_LONG).show();
                } else {
                    Toast.makeText(getContext(),
                            getString(R.string.internet_pass_started, app.getLabel()),
                            Toast.LENGTH_LONG).show();
                }
            } else {
                Toast.makeText(getContext(), R.string.internet_error, Toast.LENGTH_LONG).show();
            }
            refresh();
        } catch (RemoteException e) {
            Toast.makeText(getContext(), R.string.internet_error, Toast.LENGTH_LONG).show();
        }
    }

    private boolean isAutoFreezeMarked(ApplicationInfoWrapper app) {
        if (app == null) return false;
        if (mIsRemote) {
            try {
                return mService.isAutoFreezeMarked(app.getPackageName());
            } catch (RemoteException | RuntimeException ignored) {
                // Fall back to the last known main-side value.
            }
        }
        return LocalStorageManager.getInstance().stringListContains(
                LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE, app.getPackageName());
    }

    private void setAutoFreezeMarked(ApplicationInfoWrapper app, boolean marked) {
        if (app == null) return;
        if (mIsRemote) {
            try {
                mService.setAutoFreezeMarked(app.getPackageName(), marked);
            } catch (RemoteException | RuntimeException ignored) {
                // Keep the main-side copy so the next refresh can retry.
            }
        }

        LocalStorageManager storage = LocalStorageManager.getInstance();
        if (marked) {
            if (!storage.stringListContains(
                    LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE, app.getPackageName())) {
                storage.appendStringList(
                        LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE, app.getPackageName());
            }
        } else {
            storage.removeFromStringList(
                    LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE, app.getPackageName());
        }
    }

    private void setAppFrozen(ApplicationInfoWrapper app, boolean frozen) {
        if (app == null || !mIsRemote) return;
        try {
            if (frozen) {
                mService.freezeApp(app);
            } else {
                mService.unfreezeApp(app);
            }
        } catch (RemoteException | RuntimeException e) {
            // The sandbox side logs the DevicePolicyManager failure; the following
            // refresh() re-reads the true hidden state either way.
            return;
        }
        Toast.makeText(getContext(),
                getString(frozen ? R.string.freeze_success : R.string.unfreeze_success,
                        app.getLabel()), Toast.LENGTH_SHORT).show();
        refresh();
    }

    // === Stage 5 game mode ===

    /** Games and Auto Freeze apps open the drawer automatically, when enabled. */
    private boolean shouldOpenGameMode(ApplicationInfoWrapper app) {
        if (!LocalStorageManager.getInstance()
                .getBoolean(LocalStorageManager.PREF_GAME_MODE_AUTO, true)) {
            return false;
        }
        return PrivacyController.isGame(app.getInfo())
                || isAutoFreezeMarked(app);
    }

    private void startGameModeDrawer(String packageName) {
        if (mService == null) return;
        Intent drawer = new Intent(getContext(), GameModeDrawerService.class);
        drawer.putExtra(GameModeDrawerService.EXTRA_GAME, packageName);
        Bundle bundle = new Bundle();
        bundle.putBinder("work", mService.asBinder());
        drawer.putExtra(GameModeDrawerService.EXTRA_SERVICE_BUNDLE, bundle);
        try {
            ContextCompat.startForegroundService(getContext(), drawer);
        } catch (RuntimeException e) {
            // Starting a foreground service must not break the launch flow.
        }
    }

    void installOrUninstall(final ApplicationInfoWrapper app, final boolean isInstall) {
        mSelectedApp = null;
        IAppInstallCallback.Stub callback = new IAppInstallCallback.Stub() {
            @Override
            public void callback(int result) {
                runOnUiThread(() ->
                        installAppCallback(result, app, isInstall));
            }
        };

        try {
            if (isInstall) {
                ((MainActivity) getActivity()).getOtherService(mIsRemote)
                        .installApp(app, callback);
            } else {
                mService.uninstallApp(app, callback);
            }
        } catch (RemoteException e) {
            // TODO: Maybe tell the user?
        }
    }

    void installAppCallback(int result, ApplicationInfoWrapper app, boolean isInstall) {
        if (result == Activity.RESULT_OK) {
            String message = getString(isInstall ? R.string.clone_success : R.string.uninstall_success);
            message = String.format(message, app.getLabel());
            Toast.makeText(getContext(), message, Toast.LENGTH_SHORT).show();
            LocalBroadcastManager.getInstance(getContext())
                    .sendBroadcast(new Intent(BROADCAST_REFRESH));
        } else if (result == SandboxService.RESULT_CANNOT_INSTALL_SYSTEM_APP) {
            Toast.makeText(getContext(),
                    getString(isInstall ? R.string.clone_fail_system_app :
                            R.string.uninstall_fail_system_app), Toast.LENGTH_SHORT).show();
        }
    }

    void loadIconAndAddUnfreezeShortcut(final ApplicationInfoWrapper app, final List<ApplicationInfoWrapper> linkedApps) {
        try {
            // Call the service to load the latest icon
            mService.loadIcon(app, new ILoadIconCallback.Stub() {
                @Override
                public void callback(Bitmap icon) {
                    runOnUiThread(() -> addUnfreezeShortcut(app, linkedApps, icon));
                }
            });
        } catch (RemoteException e) {
            // Ignore
        }
    }

    void addUnfreezeShortcut(ApplicationInfoWrapper app, List<ApplicationInfoWrapper> linkedApps, Bitmap icon) {
        String id = "touchgrass-" + app.getPackageName();
        // First, create an Intent to be sent when clicking on the shortcut
        Intent launchIntent = new Intent(DummyActivity.PUBLIC_UNFREEZE_AND_LAUNCH);
        launchIntent.setComponent(new ComponentName(getContext(), DummyActivity.class));
        launchIntent.putExtra("packageName", app.getPackageName());
        if (linkedApps != null) {
            String appListStr = linkedApps.stream()
                    .map(ApplicationInfoWrapper::getPackageName).collect(Collectors.joining(","));
            id += appListStr.hashCode();
            // Multiple apps can be added so that
            // these "linked" apps are all unfrozen
            // before launching the main app
            // Note: PersistableBundle doesn't support String array lists inside them
            launchIntent.putExtra("linkedPackages", appListStr);
        }
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

        // Then tell the launcher to add the shortcut
        Utility.createLauncherShortcut(getContext(), launchIntent,
                Icon.createWithBitmap(icon), id,
                app.getLabel());
    }

    // Which way one app's traffic leaves: its own rule, or the global setting.
    private void showProxyRoutingDialog(ApplicationInfoWrapper app) {
        SettingsManager manager = SettingsManager.getInstance();
        if (manager == null) return;
        final String pkg = app.getPackageName();
        final String[] modes = {
                ProxyRules.MODE_DEFAULT, ProxyRules.MODE_DIRECT, ProxyRules.MODE_PROXY};
        final String[] labels = {
                getString(R.string.proxy_route_default),
                getString(R.string.proxy_route_direct),
                getString(R.string.proxy_route_proxy)};
        String current = manager.getProxyRule(pkg);
        int checked = 0;
        for (int i = 0; i < modes.length; i++) {
            if (modes[i].equals(current)) checked = i;
        }
        new AlertDialog.Builder(getContext())
                .setTitle(getString(R.string.proxy_route_title, app.getLabel()))
                .setSingleChoiceItems(labels, checked, (dialog, which) -> {
                    manager.setProxyRule(pkg, modes[which]);
                    dialog.dismiss();
                })
                .setNegativeButton(android.R.string.cancel, null)
                .setMessage(R.string.proxy_routing_note)
                .show();
    }
}
