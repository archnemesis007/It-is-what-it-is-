package com.archnemesis007.touchgrass.services;

import android.app.Activity;
import android.app.Service;
import android.app.admin.DevicePolicyManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.RemoteException;
import android.util.Log;

import androidx.annotation.Nullable;

import com.archnemesis007.touchgrass.R;
import com.archnemesis007.touchgrass.TouchGrassApplication;
import com.archnemesis007.touchgrass.receivers.AdminReceiver;
import com.archnemesis007.touchgrass.ui.DummyActivity;
import com.archnemesis007.touchgrass.util.ApplicationInfoWrapper;
import com.archnemesis007.touchgrass.util.ConnectionLog;
import com.archnemesis007.touchgrass.util.AuthenticationUtility;
import com.archnemesis007.touchgrass.util.FileProviderProxy;
import com.archnemesis007.touchgrass.util.GameModeController;
import com.archnemesis007.touchgrass.util.InternetController;
import com.archnemesis007.touchgrass.util.LocalStorageManager;
import com.archnemesis007.touchgrass.util.PrivacyController;
import com.archnemesis007.touchgrass.util.SettingsManager;
import com.archnemesis007.touchgrass.util.WorkPhotos;
import com.archnemesis007.touchgrass.util.UriForwardProxy;
import com.archnemesis007.touchgrass.util.Utility;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.stream.Collectors;

public class SandboxService extends Service {
    public static final int RESULT_CANNOT_INSTALL_SYSTEM_APP = 100001;
    public static final int RESULT_CANNOT_RECEIVE_PHOTO = 100002;
    public static final int RESULT_WIPE_FAILED = 100003;

    private static final int NOTIFICATION_ID = 0x49a11;
    private DevicePolicyManager mPolicyManager = null;
    private boolean mIsProfileOwner = false;
    private PackageManager mPackageManager = null;
    private ComponentName mAdminComponent = null;
    // When we need to start an activity, we need something else to do it for us
    // as per background limitation of Android 10
    // We mostly need this for app cloning / installation
    // (we could probably just invoke DummyActivity directly from the other side,
    //  but there are cases where DummyActivity isn't needed, e.g. when cloning
    //  system applications. These cases can be handled without DummyActivity
    //  and without any visual interference.)
    // Note that this proxy can only start activity that is accessible to the
    // main profile and within the application itself.
    private IStartActivityProxy mStartActivityProxy = null;
    private ISandboxService.Stub mBinder = new ISandboxService.Stub() {
        @Override
        public void ping() {
            // Do nothing, just let the other side know we are alive
        }

        @Override
        public void stopSandboxService(boolean kill) {
            // dirty: just wait for some time and kill this service itself
            new Thread(() -> {
                try {
                    Thread.sleep(1);
                } catch (Exception e) {

                }

                ((TouchGrassApplication) getApplication()).unbindSandboxService();

                SettingsManager settings = SettingsManager.getInstance();
                boolean keepAutoFreeze = mIsProfileOwner
                        && settings.getAutoFreezeServiceEnabled() && settings.hasAutoFreezeScope();
                if (kill && !keepAutoFreeze && !(mIsProfileOwner && FreezeService.hasPendingAppToFreeze())) {
                    // Just kill the entire process if this signal is received and the process has nothing to do.
                    // An enabled screen-lock listener is work that must stay alive.
                    System.exit(0);
                }
            }).start();
        }

        @Override
        public void getApps(IGetAppsCallback callback, boolean showAll) {
            new Thread(() -> {
                int pmFlags = PackageManager.MATCH_DISABLED_COMPONENTS | PackageManager.MATCH_UNINSTALLED_PACKAGES;
                List<ApplicationInfoWrapper> list = mPackageManager.getInstalledApplications(pmFlags)
                        .stream()
                        .filter((it) -> !it.packageName.equals(getPackageName()))
                        .filter((it) -> {
                            boolean isSystem = (it.flags & ApplicationInfo.FLAG_SYSTEM) != 0;
                            boolean isHidden = isHidden(it.packageName);
                            boolean isInstalled = (it.flags & ApplicationInfo.FLAG_INSTALLED) != 0;
                            boolean canLaunch = mPackageManager.getLaunchIntentForPackage(it.packageName) != null;

                            return showAll || (!isSystem && isInstalled) || isHidden || canLaunch;
                        })
                        .map(ApplicationInfoWrapper::new)
                        .map((it) -> it.loadLabel(mPackageManager)
                                .setHidden(isHidden(it.getPackageName())))
                        .sorted((x, y) -> {
                            // Sort hidden apps at the last
                            if (x.isHidden() && !y.isHidden()) {
                                return 1;
                            } else if (!x.isHidden() && y.isHidden()) {
                                return -1;
                            } else {
                                return x.getLabel().compareTo(y.getLabel());
                            }
                        })
                        .collect(Collectors.toList());

                try {
                    callback.callback(list);
                } catch (RemoteException e) {
                    // Do Nothing
                }
            }).start();
        }

        @Override
        public void loadIcon(ApplicationInfoWrapper info, ILoadIconCallback callback) {
            new Thread(() -> {
                Bitmap icon = Utility.drawableToBitmap(info.getInfo().loadUnbadgedIcon(mPackageManager));

                try {
                    callback.callback(icon);
                } catch (RemoteException e) {
                    // Do Nothing
                }
            }).start();
        }

        @Override
        public void installApp(ApplicationInfoWrapper app, IAppInstallCallback callback) throws RemoteException {
            if (!app.isSystem()) {
                // Installing a non-system app requires firing up PackageInstaller
                // Delegate this operation to DummyActivity because
                // Only it can receive a result
                Intent intent = new Intent(DummyActivity.INSTALL_PACKAGE);
                intent.setComponent(new ComponentName(SandboxService.this, DummyActivity.class));
                intent.putExtra("package", app.getPackageName());
                intent.putExtra("apk", app.getSourceDir());
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                    intent.putExtra("split_apks", app.getSplitApks());

                // Send the callback to the DummyActivity
                Bundle callbackExtra = new Bundle();
                callbackExtra.putBinder("callback", callback.asBinder());
                intent.putExtra("callback", callbackExtra);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                DummyActivity.registerSameProcessRequest(intent);
                if (mStartActivityProxy != null)
                    mStartActivityProxy.startActivity(intent);
            } else {
                if (mIsProfileOwner) {
                    try {
                        boolean isNewPackage = !isPackageInstalled(app.getPackageName());
                        // We can only enable system apps in our own profile
                        mPolicyManager.enableSystemApp(
                                mAdminComponent,
                                app.getPackageName());

                        // Also set the hidden state to false. A false return means the
                        // app could not be made visible; report the failure so the main
                        // profile can warn instead of silently cloning nothing.
                        if (!mPolicyManager.setApplicationHidden(
                                mAdminComponent,
                                app.getPackageName(), false)) {
                            callback.callback(RESULT_CANNOT_INSTALL_SYSTEM_APP);
                            return;
                        }

                        // System apps enabled from the main side do not always emit a
                        // PACKAGE_ADDED broadcast, so apply the policy only to a new package.
                        if (isNewPackage) {
                            PrivacyController.denyPermissionsForNewApp(
                                    SandboxService.this, app.getPackageName());
                        }

                        callback.callback(Activity.RESULT_OK);
                    } catch (RuntimeException e) {
                        Log.e("SandboxService", "Could not enable system app "
                                + app.getPackageName(), e);
                        callback.callback(RESULT_CANNOT_INSTALL_SYSTEM_APP);
                    }
                } else {
                    callback.callback(RESULT_CANNOT_INSTALL_SYSTEM_APP);
                }
            }
        }

        @Override
        public void installApk(UriForwardProxy uriForwarder, IAppInstallCallback callback) throws RemoteException {
            // Directly install an APK through a given Fd
            // instead of installing an existing one
            Intent intent = new Intent(DummyActivity.INSTALL_PACKAGE);
            intent.setComponent(new ComponentName(SandboxService.this, DummyActivity.class));
            // Generate a content Uri pointing to the Fd
            // DummyActivity is expected to release the Fd after finishing
            Uri uri = FileProviderProxy.setUriForwardProxy(uriForwarder, "apk");
            intent.putExtra("direct_install_apk", uri);

            // Send the callback to the DummyActivity
            Bundle callbackExtra = new Bundle();
            callbackExtra.putBinder("callback", callback.asBinder());
            intent.putExtra("callback", callbackExtra);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            DummyActivity.registerSameProcessRequest(intent);
            if (mStartActivityProxy != null)
                mStartActivityProxy.startActivity(intent);
        }

        @Override
        public void uninstallApp(ApplicationInfoWrapper app, IAppInstallCallback callback) throws RemoteException {
            if (!app.isSystem()) {
                // Similarly, fire up DummyActivity to do uninstallation for us
                Intent intent = new Intent(DummyActivity.UNINSTALL_PACKAGE);
                intent.setComponent(new ComponentName(SandboxService.this, DummyActivity.class));
                intent.putExtra("package", app.getPackageName());

                // Send the callback to the DummyActivity
                Bundle callbackExtra = new Bundle();
                callbackExtra.putBinder("callback", callback.asBinder());
                intent.putExtra("callback", callbackExtra);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                DummyActivity.registerSameProcessRequest(intent);

                if (mStartActivityProxy != null)
                    mStartActivityProxy.startActivity(intent);
            } else {
            if (mIsProfileOwner) {
                // This is essentially the same as disabling the system app
                // There is no way to reverse the "enableSystemApp" operation here
                try {
                    if (mPolicyManager.setApplicationHidden(
                            mAdminComponent,
                            app.getPackageName(), true)) {
                        callback.callback(Activity.RESULT_OK);
                    } else {
                        // Not installed in this profile, or the OEM refused the state.
                        callback.callback(RESULT_CANNOT_INSTALL_SYSTEM_APP);
                    }
                } catch (RuntimeException e) {
                    Log.e("SandboxService", "Could not hide system app "
                            + app.getPackageName(), e);
                    callback.callback(RESULT_CANNOT_INSTALL_SYSTEM_APP);
                }
            } else {
                callback.callback(RESULT_CANNOT_INSTALL_SYSTEM_APP);
            }
            }
        }

        @Override
        public void freezeApp(ApplicationInfoWrapper app) {
            if (!mIsProfileOwner)
                throw new IllegalArgumentException("Cannot freeze app without being profile owner");

            try {
                if (!mPolicyManager.setApplicationHidden(
                        mAdminComponent,
                        app.getPackageName(), true)) {
                    Log.w("SandboxService", "Could not freeze " + app.getPackageName());
                }
            } catch (RuntimeException e) {
                // A rejected request must not escape the binder and crash the caller.
                // The UI re-reads the hidden state, so it will show the truth.
                Log.e("SandboxService", "Could not freeze " + app.getPackageName(), e);
            }
        }

        @Override
        public void unfreezeApp(ApplicationInfoWrapper app) {
            if (!mIsProfileOwner)
                throw new IllegalArgumentException("Cannot unfreeze app without being profile owner");

            try {
                if (!mPolicyManager.setApplicationHidden(
                        mAdminComponent,
                        app.getPackageName(), false)) {
                    Log.w("SandboxService", "Could not unfreeze " + app.getPackageName());
                }
            } catch (RuntimeException e) {
                // A rejected request must not escape the binder and crash the caller.
                // The UI re-reads the hidden state, so it will show the truth.
                Log.e("SandboxService", "Could not unfreeze " + app.getPackageName(), e);
            }
        }

        @Override
        public boolean hasUsageStatsPermission() {
            return Utility.checkUsageStatsPermission(SandboxService.this);
        }

        @Override
        public List<String> getCrossProfileWidgetProviders() {
            if (!mIsProfileOwner)
                throw new IllegalStateException("Cannot access cross-profile widget providers without being profile owner");
            return mPolicyManager.getCrossProfileWidgetProviders(mAdminComponent);
        }

        @Override
        public boolean setCrossProfileWidgetProviderEnabled(String pkgName, boolean enabled) {
            if (!mIsProfileOwner)
                throw new IllegalStateException("Cannot access cross-profile widget providers without being profile owner");
            if (enabled) {
                return mPolicyManager.addCrossProfileWidgetProvider(mAdminComponent, pkgName);
            } else {
                return mPolicyManager.removeCrossProfileWidgetProvider(mAdminComponent, pkgName);
            }
        }

        @Override
        public List<String> getInternetBlockedApps() {
            if (!mIsProfileOwner) {
                throw new IllegalStateException("Internet controls require the sandbox profile owner");
            }
            return InternetController.getBlockedApps(SandboxService.this);
        }

        @Override
        public boolean setAppInternetEnabled(String pkgName, boolean enabled) {
            if (!mIsProfileOwner) return false;
            boolean shouldBlock = !enabled;
            if (shouldBlock && !InternetController.isBlocked(SandboxService.this, pkgName)
                    && !InternetController.isVpnPrepared(SandboxService.this)) {
                return requestInternetPermission(pkgName);
            }
            return InternetController.setBlocked(SandboxService.this, pkgName, shouldBlock);
        }

        @Override
        public boolean isVpnPrepared() {
            return mIsProfileOwner && InternetController.isVpnPrepared(SandboxService.this);
        }

        @Override
        public boolean canScheduleExactAlarms() {
            return mIsProfileOwner && InternetController.canScheduleExactAlarms(SandboxService.this);
        }

        @Override
        public boolean requestExactAlarmPermission() {
            if (!mIsProfileOwner || Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return false;
            Intent intent = new Intent(DummyActivity.REQUEST_EXACT_ALARM);
            intent.setComponent(new ComponentName(SandboxService.this, DummyActivity.class));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            return requestProfileActivity(intent);
        }

        @Override
        public void refreshInternet() {
            if (mIsProfileOwner) InternetController.refresh(SandboxService.this);
        }

        @Override
        public boolean startInternetPass(String pkgName) {
            if (!mIsProfileOwner) return false;
            return InternetController.startPass(SandboxService.this, pkgName);
        }

        @Override
        public boolean isAutoFreezeMarked(String pkgName) {
            if (!mIsProfileOwner || pkgName == null) return false;
            return LocalStorageManager.getInstance().stringListContains(
                    LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE, pkgName);
        }

        @Override
        public void setAutoFreezeMarked(String pkgName, boolean marked) {
            if (!mIsProfileOwner || pkgName == null) return;
            LocalStorageManager storage = LocalStorageManager.getInstance();
            if (marked) {
                if (!storage.stringListContains(
                        LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE, pkgName)) {
                    storage.appendStringList(
                            LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE, pkgName);
                }
            } else {
                storage.removeFromStringList(
                        LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE, pkgName);
            }
        }

        @Override
        public void setAutoFreezeMarkedApps(List<String> packages) {
            if (!mIsProfileOwner) return;
            List<String> clean = new ArrayList<>();
            if (packages != null) {
                for (String pkg : packages) {
                    if (pkg != null && !pkg.isEmpty() && !clean.contains(pkg)) clean.add(pkg);
                }
            }
            LocalStorageManager.getInstance().setStringList(
                    LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE,
                    clean.toArray(new String[]{}));
        }

        @Override
        public List<String> getDangerousPermissions(String pkgName) {
            return PrivacyController.getDangerousPermissions(SandboxService.this, pkgName);
        }

        @Override
        public int getPermissionGrantState(String pkgName, String permission) {
            if (!mIsProfileOwner) return DevicePolicyManager.PERMISSION_GRANT_STATE_DEFAULT;
            try {
                return mPolicyManager.getPermissionGrantState(mAdminComponent, pkgName, permission);
            } catch (RuntimeException e) {
                return DevicePolicyManager.PERMISSION_GRANT_STATE_DEFAULT;
            }
        }

        @Override
        public boolean isPermissionGranted(String pkgName, String permission) {
            return PrivacyController.isPermissionGranted(SandboxService.this, pkgName, permission);
        }

        @Override
        public boolean setPermissionGrantState(String pkgName, String permission, int state) {
            return PrivacyController.setPermissionGrantState(
                    SandboxService.this, pkgName, permission, state);
        }

        @Override
        public boolean isClipboardWallEnforced() {
            return PrivacyController.isClipboardWallEnforced(SandboxService.this);
        }

        @Override
        public boolean hasWorkClipboard() {
            return PrivacyController.hasWorkClipboard(SandboxService.this);
        }

        @Override
        public boolean clearWorkClipboard() {
            return PrivacyController.clearWorkClipboard(SandboxService.this);
        }

    @Override
    public boolean isCrossProfileContactsSearchDisabled() {
        if (!mIsProfileOwner) return false;
        try {
            return mPolicyManager.getCrossProfileContactsSearchDisabled(mAdminComponent);
        } catch (RuntimeException e) {
            return false;
        }
    }

    // === Stage 4 work photos ===

    @Override
    public void receivePhoto(UriForwardProxy proxy, String displayName, String mimeType,
                             IAppInstallCallback callback) throws RemoteException {
        if (!mIsProfileOwner || proxy == null) {
            callback.callback(RESULT_CANNOT_RECEIVE_PHOTO);
            return;
        }
        // WorkPhotos answers the callback itself, on its worker thread.
        WorkPhotos.receivePhoto(SandboxService.this, proxy, displayName, mimeType, callback);
    }

    @Override
    public void wipeSentPhotos(IAppInstallCallback callback) throws RemoteException {
        if (!mIsProfileOwner) {
            callback.callback(RESULT_WIPE_FAILED);
            return;
        }
        try {
            // The count is the answer; 0 means the inbox was already empty.
            callback.callback(WorkPhotos.wipeSentPhotos(SandboxService.this));
        } catch (RuntimeException e) {
            Log.e("SandboxService", "Could not wipe work photos", e);
            callback.callback(RESULT_WIPE_FAILED);
        }
    }

    // === Stage 5 game mode ===

    @Override
    public boolean enterGameMode(String gamePackage) throws RemoteException {
        if (!mIsProfileOwner) return false;
        try {
            return GameModeController.enterGameMode(SandboxService.this, gamePackage);
        } catch (RuntimeException e) {
            Log.e("SandboxService", "Could not enter game mode", e);
            return false;
        }
    }

    @Override
    public boolean exitGameMode() throws RemoteException {
        if (!mIsProfileOwner) return false;
        try {
            return GameModeController.exitGameMode(SandboxService.this);
        } catch (RuntimeException e) {
            Log.e("SandboxService", "Could not exit game mode", e);
            return false;
        }
    }

    @Override
    public boolean isGameModeActive() throws RemoteException {
        if (!mIsProfileOwner) return false;
        try {
            return GameModeController.isActive(SandboxService.this);
        } catch (RuntimeException e) {
            return false;
        }
    }

    @Override
    public String getConnectionLog() {
        // The log is held in memory by whichever process runs the VPN; this one.
        return ConnectionLog.snapshot();
    }

    @Override
    public void clearConnectionLog() {
        ConnectionLog.clear();
    }

        @Override
        public void setStartActivityProxy(IStartActivityProxy proxy) {
            mStartActivityProxy = proxy;
        }

        @Override
        public List<String> getCrossProfilePackages() throws RemoteException {
            if (!mIsProfileOwner)
                throw new IllegalStateException("Cannot access cross-profile packages without being profile owner");
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R)
                throw new IllegalStateException("Cross-profile packages support is only available on Android 11 and later");
            return new ArrayList<>(mPolicyManager.getCrossProfilePackages(mAdminComponent));
        }

        @Override
        public void setCrossProfilePackages(List<String> packages) throws RemoteException {
            if (!mIsProfileOwner)
                throw new IllegalStateException("Cannot access cross-profile packages without being profile owner");
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R)
                throw new IllegalStateException("Cross-profile packages support is only available on Android 11 and later");
            mPolicyManager.setCrossProfilePackages(mAdminComponent, new HashSet<>(packages));
        }
    };

    private boolean requestInternetPermission(String pkgName) {
        Intent intent = new Intent(DummyActivity.REQUEST_VPN_PERMISSION);
        intent.setComponent(new ComponentName(this, DummyActivity.class));
        intent.putExtra("package", pkgName);
        intent.putExtra("blocked", true);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return requestProfileActivity(intent);
    }

    private boolean requestProfileActivity(Intent intent) {
        try {
            AuthenticationUtility.signIntent(intent);
            if (mStartActivityProxy != null) {
                mStartActivityProxy.startActivity(intent);
            } else {
                startActivity(intent);
            }
            return true;
        } catch (RemoteException | RuntimeException e) {
            Log.e("SandboxService", "Could not request profile activity", e);
            return false;
        }
    }

    @Override
    public void onCreate() {
        mPolicyManager = getSystemService(DevicePolicyManager.class);
        mPackageManager = getPackageManager();
        mIsProfileOwner = mPolicyManager.isProfileOwnerApp(getPackageName());
        mAdminComponent = new ComponentName(getApplicationContext(), AdminReceiver.class);
        if (mIsProfileOwner) {
            // Only the sandbox instance listens: sent work photos are wiped here
            // when the screen locks, unless the user turned that setting off.
            registerReceiver(mScreenOffReceiver, new IntentFilter(Intent.ACTION_SCREEN_OFF));
        }
    }

    // Wipes sent work photos when the screen locks, per the user's setting.
    private final BroadcastReceiver mScreenOffReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            WorkPhotos.maybeWipeOnScreenOff(SandboxService.this);
        }
    };

    @Override
    public void onDestroy() {
        super.onDestroy();
        if (mIsProfileOwner) {
            try {
                unregisterReceiver(mScreenOffReceiver);
            } catch (IllegalArgumentException ignored) {
                // Already unregistered during teardown.
            }
        }
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        if (intent.getBooleanExtra("foreground", false)) {
            setForeground();
        }
        return mBinder;
    }

    @Override
    public boolean onUnbind(Intent intent) {
        // Stop our foreground notification (if it was created at all) when
        // all clients have disconnected.
        // This helps to ensure no notification is left when the TouchGrass activity
        // is closed.
        stopForeground(true);
        return false;
    }

    private boolean isPackageInstalled(String packageName) {
        try {
            mPackageManager.getPackageInfo(packageName, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    private boolean isHidden(String packageName) {
        if (!mIsProfileOwner) return false;
        try {
            return mPolicyManager.isApplicationHidden(mAdminComponent, packageName);
        } catch (RuntimeException e) {
            Log.e("SandboxService", "Could not read the hidden state of " + packageName, e);
            return false;
        }
    }

    private void setForeground() {
        startForeground(NOTIFICATION_ID, Utility.buildNotification(this,
                getString(R.string.app_name),
                getString(R.string.service_title),
                getString(R.string.service_desc),
                R.drawable.ic_notification_white_24dp));
    }
}
