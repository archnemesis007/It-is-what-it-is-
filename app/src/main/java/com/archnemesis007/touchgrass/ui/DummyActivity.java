package com.archnemesis007.touchgrass.ui;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.app.ProgressDialog;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.ServiceConnection;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.net.VpnService;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.RemoteException;
import android.os.StrictMode;
import android.provider.Settings;
import android.util.Log;
import android.view.LayoutInflater;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.ProgressBar;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.core.content.ContextCompat;

import com.archnemesis007.touchgrass.R;
import com.archnemesis007.touchgrass.TouchGrassApplication;
import com.archnemesis007.touchgrass.receivers.AdminReceiver;
import com.archnemesis007.touchgrass.services.FreezeService;
import com.archnemesis007.touchgrass.services.IAppInstallCallback;
import com.archnemesis007.touchgrass.util.AuthenticationUtility;
import com.archnemesis007.touchgrass.util.FileProviderProxy;
import com.archnemesis007.touchgrass.util.InternetController;
import com.archnemesis007.touchgrass.util.InstallationProgressListener;
import com.archnemesis007.touchgrass.util.Disguise;
import com.archnemesis007.touchgrass.util.LocalStorageManager;
import com.archnemesis007.touchgrass.util.PrivacyController;
import com.archnemesis007.touchgrass.util.SettingsManager;
import com.archnemesis007.touchgrass.util.Utility;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Date;
import java.util.List;
import java.util.UUID;

// DummyActivity does nothing about presenting any UI
// It is a wrapper over various different operations
// that might be required to perform across user profiles
// which is only possible through Intents that are in
// the crossProfileIntentFilter
public class DummyActivity extends Activity {
    public static final String FINALIZE_PROVISION = "com.archnemesis007.touchgrass.action.FINALIZE_PROVISION";
    public static final String START_SERVICE = "com.archnemesis007.touchgrass.action.START_SERVICE";
    public static final String TRY_START_SERVICE = "com.archnemesis007.touchgrass.action.TRY_START_SERVICE";
    public static final String INSTALL_PACKAGE = "com.archnemesis007.touchgrass.action.INSTALL_PACKAGE";
    public static final String UNINSTALL_PACKAGE = "com.archnemesis007.touchgrass.action.UNINSTALL_PACKAGE";
    public static final String UNFREEZE_AND_LAUNCH = "com.archnemesis007.touchgrass.action.UNFREEZE_AND_LAUNCH";
    public static final String PUBLIC_UNFREEZE_AND_LAUNCH = "com.archnemesis007.touchgrass.action.PUBLIC_UNFREEZE_AND_LAUNCH";
    public static final String PUBLIC_FREEZE_ALL = "com.archnemesis007.touchgrass.action.PUBLIC_FREEZE_ALL";
    public static final String FREEZE_ALL_IN_LIST = "com.archnemesis007.touchgrass.action.FREEZE_ALL_IN_LIST";
    public static final String SYNCHRONIZE_PREFERENCE = "com.archnemesis007.touchgrass.action.SYNCHRONIZE_PREFERENCE";
    public static final String PACKAGEINSTALLER_CALLBACK = "com.archnemesis007.touchgrass.action.PACKAGEINSTALLER_CALLBACK";
    public static final String REQUEST_VPN_PERMISSION = "com.archnemesis007.touchgrass.action.REQUEST_VPN_PERMISSION";
    public static final String REQUEST_EXACT_ALARM = "com.archnemesis007.touchgrass.action.REQUEST_EXACT_ALARM";

    // Only these actions are allowed without a valid signature
    private static final List<String> ACTIONS_ALLOWED_WITHOUT_SIGNATURE = Arrays.asList(
            FINALIZE_PROVISION,
            PUBLIC_FREEZE_ALL,
            PUBLIC_UNFREEZE_AND_LAUNCH);

    // Only these actions are allowed to be called from the same process (pre-registered)
    // without a valid signature
    private static final List<String> ACTIONS_ALLOWED_WITHOUT_SIGNATURE_SAME_PROCESS = Arrays.asList(
            INSTALL_PACKAGE,
            UNINSTALL_PACKAGE,
            UNFREEZE_AND_LAUNCH);

    private static final int REQUEST_INSTALL_PACKAGE = 1;
    private static final int REQUEST_PERMISSION_POST_NOTIFICATIONS = 3;
    private static final int REQUEST_VPN_PERMISSION_RESULT = 4;

    private static boolean sHasRequestedPermission = false;

    // A state variable to record the last time DummyActivity was informed that someone
    // in the same process needs to call an action without signature
    // Since they must be in the same process as DummyActivity, it will be totally fine
    // to share a memory state
    private static volatile long sLastSameProcessRequest = -1;

    // Register that an intent will be sent to this Activity without signature
    // from the same process. Each registration is allowed for at most 5 seconds.
    public static synchronized void registerSameProcessRequest(Intent intent) {
        sLastSameProcessRequest = new Date().getTime();
        intent.putExtra("is_same_process", true);
    }

    private static synchronized boolean checkSameProcessRequest(Intent intent) {
        if (!intent.getBooleanExtra("is_same_process", false)) return false;
        if (sLastSameProcessRequest == -1) return false;

        boolean ret = new Date().getTime() - sLastSameProcessRequest <= 5000 // Timeout 5s
                && ACTIONS_ALLOWED_WITHOUT_SIGNATURE_SAME_PROCESS.contains(intent.getAction());
        if (ret) {
            sLastSameProcessRequest = -1; // Revoke the registered request
        }

        return ret;
    }

    private boolean mIsProfileOwner = false;
    private DevicePolicyManager mPolicyManager = null;
    private String mInstallPackage = null;
    private boolean mInstallIsNewPackage = false;
    // The Q+ install session this activity is staging, and its progress listener.
    // Kept so a failed or abandoned install frees its staged APK data and UI.
    private PackageInstaller.Session mInstallSession = null;
    private int mInstallSessionId = -1;
    private InstallationProgressListener mInstallListener = null;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        mPolicyManager = getSystemService(DevicePolicyManager.class);
        mIsProfileOwner = mPolicyManager.isProfileOwnerApp(getPackageName());
        if (mIsProfileOwner) {
            // If we are the profile owner, we enforce all our policies
            // so that we can make sure those are updated with our app
            Utility.enforceWorkProfilePolicies(this);
            Utility.enforceUserRestrictions(this);
            SettingsManager.getInstance().applyAll();

            synchronized (DummyActivity.class) {
                // Do not show permission dialog during finalization -- it will conflict with the provisioning UI
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !sHasRequestedPermission
                        && !FINALIZE_PROVISION.equals(getIntent().getAction())) {
                    // Avoid requesting permission multiple times in one session
                    // This also prevents multiple instances of DummyActivity from being blocked on each other
                    sHasRequestedPermission = true;
                    // We pretty much only send notifications to keep the process inside work profile alive
                    // as such, only request the notification permission from inside the profile
                    // This will ideally be shown and done when the user sees the app list UI for the first time
                    if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                            != PackageManager.PERMISSION_GRANTED) {
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQUEST_PERMISSION_POST_NOTIFICATIONS);
                        // Continue once the request has been completed (see onRequestPermissionResult)
                        return;
                    }
                }
            }
        }

        init();
    }

    private void init() {
        Intent intent = getIntent();

        // First check if we have a registered request from the same process
        // if it passes, we don't have to check if it has proper signature any more
        if (!checkSameProcessRequest(getIntent())) {
            // Check the intent signature first
            // Call checkIntent() first, because we might receive an auth_key from the other side any time.
            // Calling checkIntent() will ensure that the first auth_key is properly received.
            // ONLY the first received one should be stored and trusted.
            if (!AuthenticationUtility.checkIntent(intent)) {
                // If check failed and not in allowed-without-signature list
                if (!ACTIONS_ALLOWED_WITHOUT_SIGNATURE.contains(intent.getAction())) {
                    // Unauthenticated! Just exit IMMEDIATELY
                    finish();
                    return;
                }
            }
        }

        if (START_SERVICE.equals(intent.getAction())) {
            actionStartService();
        } else if (TRY_START_SERVICE.equals(intent.getAction())) {
            // Dummy activity with dummy intent won't ever fail :)
            // This is used for testing if work mode is disabled from MainActivity
            setResult(RESULT_OK);
            finish();
        } else if (REQUEST_VPN_PERMISSION.equals(intent.getAction())) {
            actionRequestVpnPermission();
        } else if (REQUEST_EXACT_ALARM.equals(intent.getAction())) {
            actionRequestExactAlarmPermission();
        } else if (INSTALL_PACKAGE.equals(intent.getAction())) {
            actionInstallPackage();
        } else if (UNINSTALL_PACKAGE.equals(intent.getAction())) {
            actionUninstallPackage();
        } else if (FINALIZE_PROVISION.equals(intent.getAction())) {
            actionFinalizeProvision();
        } else if (UNFREEZE_AND_LAUNCH.equals(intent.getAction()) || PUBLIC_UNFREEZE_AND_LAUNCH.equals(intent.getAction())) {
            actionUnfreezeAndLaunch();
        } else if (PUBLIC_FREEZE_ALL.equals(intent.getAction())) {
            actionPublicFreezeAll();
        } else if (FREEZE_ALL_IN_LIST.equals(intent.getAction())) {
            actionFreezeAllInList();
        } else if (SYNCHRONIZE_PREFERENCE.equals(intent.getAction())) {
            actionSynchronizePreference();
        } else {
            finish();
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);

        if (REQUEST_VPN_PERMISSION.equals(intent.getAction())
                || REQUEST_EXACT_ALARM.equals(intent.getAction())
                || SYNCHRONIZE_PREFERENCE.equals(intent.getAction())) {
            // DummyActivity is singleTask. Process a newly arrived settings snapshot
            // instead of dropping it when an earlier cross-profile activity is reused.
            setIntent(intent);
            init();
            return;
        }

        if (PACKAGEINSTALLER_CALLBACK.equals(intent.getAction())) {
            int status = intent.getExtras().getInt(PackageInstaller.EXTRA_STATUS);

            switch (status) {
                case PackageInstaller.STATUS_PENDING_USER_ACTION:
                    startActivity((Intent) intent.getExtras().get(Intent.EXTRA_INTENT));
                    break;
                case PackageInstaller.STATUS_SUCCESS:
                    appInstallFinished(Activity.RESULT_OK);
                    break;
                default:
                    appInstallFinished(Activity.RESULT_CANCELED);
                    break;
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == REQUEST_INSTALL_PACKAGE) {
            appInstallFinished(resultCode);
        } else if (requestCode == REQUEST_VPN_PERMISSION_RESULT) {
            onVpnPermissionResult(resultCode);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        if (requestCode == REQUEST_PERMISSION_POST_NOTIFICATIONS) {
            // Regardless of the result, continue initialization
            // This is fine because most functionalities will work anyway; it will just be a bit buggy
            // and unreliable.
            init();
        } else {
            super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        }
    }

    private void actionFinalizeProvision() {
        if (mIsProfileOwner) {
            // Only notify the main profile on pre-Oreo
            // After Oreo, since we use the activity-based finalization flow,
            // the setup wizard will wait until we finish finalization before returning
            // (Note: the actual finalization is done by common code in onCreate)
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                // This is the action used by DeviceAdminReceiver to finalize the setup
                // The work has been finished in onCreate(), now we just have to
                // inform the main profile about this
                Intent intent = new Intent(FINALIZE_PROVISION);
                // We don't need signature for this intent
                Utility.transferIntentToProfileUnsigned(this, intent);
                startActivity(intent);
            }
            finish();
        } else {
            // Set the flag telling MainActivity that we have now finished provisioning
            LocalStorageManager.getInstance()
                    .setBoolean(LocalStorageManager.PREF_HAS_SETUP, true);
            LocalStorageManager.getInstance()
                    .setBoolean(LocalStorageManager.PREF_IS_SETTING_UP, false);
            Intent intent = new Intent(SetupWizardActivity.ACTION_PROFILE_PROVISIONED);
            intent.setComponent(new ComponentName(this, SetupWizardActivity.class));
            startActivity(intent);
            Toast.makeText(this, getString(R.string.provision_finished), Toast.LENGTH_LONG).show();
            finish();
        }
    }

    private void actionRequestVpnPermission() {
        if (!mIsProfileOwner) {
            setResult(RESULT_CANCELED);
            finish();
            return;
        }
        String pkgName = getIntent().getStringExtra("package");
        if (pkgName == null) {
            setResult(RESULT_CANCELED);
            finish();
            return;
        }
        boolean blocked = getIntent().getBooleanExtra("blocked", true);
        try {
            Intent prepare = VpnService.prepare(this);
            if (prepare == null) {
                boolean applied = InternetController.setBlocked(this, pkgName, blocked);
                setResult(applied ? RESULT_OK : RESULT_CANCELED);
                finish();
                return;
            }
            startActivityForResult(prepare, REQUEST_VPN_PERMISSION_RESULT);
        } catch (RuntimeException e) {
            setResult(RESULT_CANCELED);
            finish();
        }
    }

    private void actionRequestExactAlarmPermission() {
        if (!mIsProfileOwner || Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            finish();
            return;
        }
        try {
            Intent request = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                    Uri.fromParts("package", getPackageName(), null));
            startActivity(request);
        } catch (RuntimeException e) {
            Toast.makeText(this, R.string.internet_error, Toast.LENGTH_LONG).show();
        }
        finish();
    }

    private void onVpnPermissionResult(int resultCode) {
        String pkgName = getIntent().getStringExtra("package");
        boolean blocked = getIntent().getBooleanExtra("blocked", true);
        boolean applied = false;
        if (resultCode == RESULT_OK && pkgName != null) {
            try {
                applied = InternetController.setBlocked(this, pkgName, blocked);
            } catch (RuntimeException ignored) {
                // A revoked or unavailable VPN must not leave a false success result.
            }
        }
        setResult(applied ? RESULT_OK : RESULT_CANCELED);
        finish();
    }

    private void actionStartService() {
        // This needs to be foreground because this activity won't be able to hold
        // the ServiceConnection to it.
        ((TouchGrassApplication) getApplication()).bindSandboxService(new ServiceConnection() {
            @Override
            public void onServiceConnected(ComponentName name, IBinder service) {
                Intent data = new Intent();
                Bundle bundle = new Bundle();
                bundle.putBinder("service", service);
                data.putExtra("extra", bundle);
                setResult(RESULT_OK, data);
                finish();
            }

            @Override
            public void onServiceDisconnected(ComponentName name) {
                // dummy
            }
        }, true);
    }

    private void actionInstallPackage() {
        mInstallPackage = getIntent().getStringExtra("package");
        mInstallIsNewPackage = false;
        if (mInstallPackage != null) {
            try {
                getPackageManager().getPackageInfo(mInstallPackage, 0);
            } catch (PackageManager.NameNotFoundException e) {
                mInstallIsNewPackage = true;
            }
        }

        Uri uri = null;
        if (getIntent().hasExtra("package")) {
            uri = Uri.fromParts("package", getIntent().getStringExtra("package"), null);
        }
        StrictMode.VmPolicy policy = StrictMode.getVmPolicy();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O || getIntent().hasExtra("direct_install_apk")) {
            if (getIntent().hasExtra("apk")) {
                // I really have no idea about why the "package:" uri do not work
                // after Android O, anyway we fall back to using the apk path...
                // Since I have plan to support pre-O in later versions, I keep this
                // branch in case that we reduce minSDK in the future.
                uri = Uri.fromFile(new File(getIntent().getStringExtra("apk")));
            } else if (getIntent().hasExtra("direct_install_apk")) {
                // Directly install an APK inside the profile
                // The APK will be an Uri from our own FileProviderProxy
                // which points to an opened Fd in another profile.
                // We must close the Fd when we finish.
                uri = getIntent().getParcelableExtra("direct_install_apk");
            }

            // A permissive VmPolicy must be set to work around
            // the limitation on cross-application Uri
            StrictMode.setVmPolicy(new StrictMode.VmPolicy.Builder().build());
        }

        // A direct APK install has no package extra. Read its package name once so
        // the completion fallback can deny permissions for a genuinely new package.
        discoverDirectInstallPackage(uri);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                // For Q, since we use the more "manual" method of installation,
                // we have to also pass the split APKs ("Configuration APKs" as Google calls it)
                // Although these are available since API 26, we don't need to
                // take care of them for versions before Q since we don't actually
                // install the APKs before Q.
                actionInstallPackageQ(uri, getIntent().getStringArrayExtra("split_apks"));
            } catch (IOException e) {
                throw new RuntimeException(e);
            }
        } else {
            Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE, uri);
            intent.putExtra(Intent.EXTRA_INSTALLER_PACKAGE_NAME, getPackageName());
            intent.putExtra(Intent.EXTRA_NOT_UNKNOWN_SOURCE, true);
            intent.putExtra(Intent.EXTRA_RETURN_RESULT, true);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(intent, REQUEST_INSTALL_PACKAGE);
        }

        // Restore the VmPolicy anyway
        StrictMode.setVmPolicy(policy);
    }

    private void discoverDirectInstallPackage(Uri uri) {
        if (mInstallPackage != null || uri == null || !"content".equals(uri.getScheme())) return;

        File copy = new File(getCacheDir(), "direct-install-base.apk");
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return;
            try (OutputStream out = new FileOutputStream(copy)) {
                Utility.pipe(in, out);
            }
            PackageInfo info = getPackageManager().getPackageArchiveInfo(copy.getAbsolutePath(), 0);
            if (info != null && info.packageName != null) {
                mInstallPackage = info.packageName;
                try {
                    getPackageManager().getPackageInfo(mInstallPackage, 0);
                    mInstallIsNewPackage = false;
                } catch (PackageManager.NameNotFoundException e) {
                    mInstallIsNewPackage = true;
                }
            }
        } catch (IOException | RuntimeException e) {
            // The package-added broadcast remains the fallback if inspection fails.
            Log.w("DummyActivity", "Could not inspect direct APK package", e);
        } finally {
            if (copy.exists() && !copy.delete()) {
                Log.w("DummyActivity", "Could not delete temporary APK copy");
            }
        }
    }

    // On Android Q, ACTION_INSTALL_PACKAGE has been deprecated.
    // We have to switch to using PackageInstaller for the job, which isn't quite
    // as elegant because now we really need to read the entire apk and write to it
    // Keep this case only for Q for now.
    private void actionInstallPackageQ(Uri uri, String[] split_apks) throws IOException {
        PackageInstaller pi = getPackageManager().getPackageInstaller();
        // Reclaim the staged data of any install killed earlier before staging new data.
        Utility.sweepStaleInstallArtifacts(this);
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(
                PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        PackageInstaller.Session session = null;
        try {
            int sessionId = pi.createSession(params);
            mInstallSessionId = sessionId;
            Utility.trackInstallSession(this, sessionId);

            // Show the progress dialog first
            mInstallListener = new InstallationProgressListener(this, pi, sessionId);
            pi.registerSessionCallback(mInstallListener);

            session = pi.openSession(sessionId);
            mInstallSession = session;
            final PackageInstaller.Session stagedSession = session;
            doInstallPackageQ(uri, split_apks, session, () -> {
                // We have finished piping the streams, show the progress as 10%
                stagedSession.setStagingProgress(0.1f);

                // Commit the session
                Intent intent = new Intent(this, DummyActivity.class);
                intent.setAction(PACKAGEINSTALLER_CALLBACK);
                PendingIntent pendingIntent = PendingIntent.getActivity(this, 0,
                        intent, PendingIntent.FLAG_MUTABLE);
                stagedSession.commit(pendingIntent.getIntentSender());
            });
        } catch (IOException | RuntimeException e) {
            Log.e("DummyActivity", "Could not stage the APK install", e);
            // A half-open session would keep its (possibly complete) staged APK on
            // the storage forever. Abandon it and tell the caller the install failed.
            if (session != null) {
                installFailed(session);
            } else {
                if (mInstallSessionId != -1) {
                    try {
                        pi.abandonSession(mInstallSessionId);
                    } catch (RuntimeException ignored) {
                    }
                }
                stopInstallUi();
                appInstallFinished(Activity.RESULT_CANCELED);
            }
        }
    }

    // Abandon a session whose staging failed so Android frees its staged data,
    // then answer the caller as canceled instead of leaving it waiting.
    private void installFailed(PackageInstaller.Session session) {
        try {
            session.abandon();
        } catch (RuntimeException e) {
            Log.w("DummyActivity", "Could not abandon the failed install session", e);
        }
        try {
            session.close();
        } catch (RuntimeException ignored) {
        }
        mInstallSession = null;
        stopInstallUi();
        appInstallFinished(Activity.RESULT_CANCELED);
    }

    // Detach the install progress UI and forget the session tracking. Idempotent.
    private void stopInstallUi() {
        if (mInstallListener != null) {
            try {
                getPackageManager().getPackageInstaller().unregisterSessionCallback(mInstallListener);
            } catch (RuntimeException ignored) {
            }
            mInstallListener.stop();
            mInstallListener = null;
        }
        if (mInstallSessionId != -1) {
            Utility.forgetInstallSession(this, mInstallSessionId);
            mInstallSessionId = -1;
        }
        mInstallSession = null;
    }

    // The background part of the installation process on Q (reading APKs etc)
    // that must be executed on another thread
    // Put them in background to avoid stalling the UI thread
    private void doInstallPackageQ(Uri baseUri, String[] split_apks, PackageInstaller.Session session, Runnable callback) {
        ArrayList<Uri> uris = new ArrayList<>();
        uris.add(baseUri);
        if (split_apks != null && split_apks.length > 0) {
            for (String apk : split_apks) {
                uris.add(Uri.fromFile(new File(apk)));
            }
        }

        new Thread(() -> {
            boolean staged = pipeUrisIntoSession(uris, session);
            runOnUiThread(() -> {
                if (staged) {
                    callback.run();
                    // The committed session lives on in the system; only the local
                    // handles must be released.
                    session.close();
                    mInstallSession = null;
                } else {
                    installFailed(session);
                }
            });
        }).start();
    }

    // Pipe every APK into the session. Committing a partially staged APK would
    // fail anyway while its staged data stays behind, so stop at the first error
    // and let the caller abandon the session.
    private boolean pipeUrisIntoSession(ArrayList<Uri> uris, PackageInstaller.Session session) {
        for (Uri uri : uris) {
            try (InputStream is = getContentResolver().openInputStream(uri);
                 OutputStream os = session.openWrite(UUID.randomUUID().toString(), 0, is.available())
            ) {
                Utility.pipe(is, os);
                session.fsync(os);
            } catch (IOException e) {
                Log.e("DummyActivity", "Could not stage " + uri, e);
                return false;
            }
        }
        return true;
    }

    private void actionUninstallPackage() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            actionUninstallPackageQ();
            return;
        }

        Uri uri = Uri.fromParts("package", getIntent().getStringExtra("package"), null);
        Intent intent = new Intent(Intent.ACTION_UNINSTALL_PACKAGE, uri);
        intent.putExtra(Intent.EXTRA_RETURN_RESULT, true);
        // Currently, Install & Uninstall share the same logic
        // after starting the system PackageInstaller
        // because the only thing to do is to call the callback
        // with the result code.
        // If ANY separate logic is added for any of them,
        // the request code should be separated.
        startActivityForResult(intent, REQUEST_INSTALL_PACKAGE);
    }

    private void actionUninstallPackageQ() {
        PackageInstaller pi = getPackageManager().getPackageInstaller();
        Intent intent = new Intent(this, DummyActivity.class);
        intent.setAction(PACKAGEINSTALLER_CALLBACK);
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0,
                intent, PendingIntent.FLAG_MUTABLE);
        pi.uninstall(getIntent().getStringExtra("package"), pendingIntent.getIntentSender());
    }

    private void appInstallFinished(int resultCode) {
        // Release the progress dialog, the session callback and the session tracking
        // on every completion path (the committed session notifies onFinished too).
        stopInstallUi();
        if (resultCode == RESULT_OK && mInstallIsNewPackage && mInstallPackage != null) {
            if (!PrivacyController.denyPermissionsForNewApp(this, mInstallPackage)) {
                Toast.makeText(this, R.string.permission_new_app_failed, Toast.LENGTH_LONG).show();
            }
        }
        mInstallIsNewPackage = false;
        mInstallPackage = null;
        // Clear the fd anyway since we have finished installation.
        // Because we might have been installing an APK opened from
        // the other profile. We don't know, but just clean it.
        FileProviderProxy.clearForwardProxy();

        if (!getIntent().hasExtra("callback")) return;

        // Send the result code back to the caller
        Bundle callbackExtra = getIntent().getBundleExtra("callback");
        IAppInstallCallback callback = IAppInstallCallback.Stub
                .asInterface(callbackExtra.getBinder("callback"));

        try {
            callback.callback(resultCode);
        } catch (RemoteException e) {
            // do nothing
        }

        finish();
    }

    private void actionUnfreezeAndLaunch() {
        // Unfreeze and launch an app
        // (actually this also works if the app is not frozen at all)
        // For now we only support apps in Work profile,
        // so we just check if we are profile owner here
        if (!mIsProfileOwner) {
            // Forward it to work profile
            Intent intent = new Intent(UNFREEZE_AND_LAUNCH);
            Utility.transferIntentToProfile(this, intent);
            String packageName = getIntent().getStringExtra("packageName");
            intent.putExtra("packageName", packageName);
            SettingsManager settings = SettingsManager.getInstance();
            boolean autoFreeze = settings.getAutoFreezeServiceEnabled() && settings.hasAutoFreezeScope();
            intent.putExtra("shouldFreeze",
                    autoFreeze && LocalStorageManager.getInstance()
                        .stringListContains(LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE, packageName));
            if (getIntent().hasExtra("linkedPackages")) {
                // Multiple apps should be unfrozen here
                String[] packages = getIntent().getStringExtra("linkedPackages").split(",");
                boolean[] packagesShouldFreeze = new boolean[packages.length];

                for (int i = 0; i < packages.length; i++) {
                    // Apps in linkedPackages may also need to be auto-frozen.
                    packagesShouldFreeze[i] = autoFreeze && LocalStorageManager.getInstance()
                            .stringListContains(LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE, packages[i]);
                }
                intent.putExtra("linkedPackages", packages);
                intent.putExtra("linkedPackagesShouldFreeze", packagesShouldFreeze);
            }
            startActivity(intent);
            finish();
            return;
        }

        // If we have multiple linked apps to unfreeze before launching the main one
        if (getIntent().hasExtra("linkedPackages")) {
            String[] packages = getIntent().getStringArrayExtra("linkedPackages");
            boolean[] packagesShouldFreeze = getIntent().getBooleanArrayExtra("linkedPackagesShouldFreeze");

            for (int i = 0; i < packages.length; i++) {
                // Unfreeze everything. A rejected request leaves the app hidden;
                // its launch below then fails safely instead of crashing here.
                try {
                    mPolicyManager.setApplicationHidden(
                            new ComponentName(this, AdminReceiver.class),
                            packages[i], false);
                } catch (RuntimeException e) {
                    Log.e("DummyActivity", "Could not unfreeze " + packages[i], e);
                }
                // Register freeze service
                if (packagesShouldFreeze[i]) {
                    registerAppToFreeze(packages[i]);
                }
            }
        }

        // Here is the main package to launch
        String packageName = getIntent().getStringExtra("packageName");

        // Unfreeze the app first. A rejected request keeps the app hidden; the
        // launch below then fails safely instead of crashing this activity.
        try {
            mPolicyManager.setApplicationHidden(
                    new ComponentName(this, AdminReceiver.class),
                    packageName, false);
        } catch (RuntimeException e) {
            Log.e("DummyActivity", "Could not unfreeze " + packageName, e);
        }

        // Query the start intent
        Intent launchIntent = getPackageManager().getLaunchIntentForPackage(packageName);

        if (launchIntent != null) {
            if (getIntent().getBooleanExtra("shouldFreeze", false)) {
                registerAppToFreeze(packageName);
            }
            startActivity(launchIntent);
        } else {
            // Acknowledge the user that the application cannot be launched
            Toast.makeText(this, getString(R.string.launch_app_fail, packageName), Toast.LENGTH_SHORT).show();
        }

        finish();
    }

    private void registerAppToFreeze(String packageName) {
        FreezeService.registerAppToFreeze(packageName);
        FreezeService.update(this);
    }

    private void actionPublicFreezeAll() {
        if (!SettingsManager.getInstance().hasAutoFreezeScope()) {
            Toast.makeText(this, R.string.settings_auto_freeze_scope_required,
                    Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        // For now we only support freezing apps in work profile
        // so forward this to DummyActivity in work profile
        // after loading the full list to freeze
        if (!mIsProfileOwner) {
            Intent intent = new Intent(FREEZE_ALL_IN_LIST);
            Utility.transferIntentToProfile(this, intent);
            String[] list = LocalStorageManager.getInstance()
                    .getStringList(LocalStorageManager.PREF_AUTO_FREEZE_LIST_WORK_PROFILE);
            intent.putExtra("list", list);
            startActivity(intent);
            finish();
        } else {
            throw new RuntimeException("unimplemented");
        }
    }

    private void actionFreezeAllInList() {
        if (mIsProfileOwner) {
            if (!SettingsManager.getInstance().hasAutoFreezeScope()) {
                Toast.makeText(this, R.string.settings_auto_freeze_scope_required,
                        Toast.LENGTH_LONG).show();
                finish();
                return;
            }
            String[] list = getIntent().getStringArrayExtra("list");
            if (list == null) {
                finish();
                return;
            }
            int failures = 0;
            for (String pkg : list) {
                if (getPackageName().equals(pkg)) continue;
                try {
                    if (!mPolicyManager.setApplicationHidden(
                            new ComponentName(this, AdminReceiver.class),
                            pkg, true)) {
                        // Not installed anymore, or the OEM refused the state.
                        Log.w("DummyActivity", "Could not freeze " + pkg);
                        failures++;
                    }
                } catch (RuntimeException e) {
                    // Keep freezing the rest; the screen-lock path retries later.
                    Log.e("DummyActivity", "Could not freeze " + pkg, e);
                    failures++;
                }
            }
            // Keep the screen-lock listener alive for subsequent locks when enabled.
            FreezeService.update(this);
            Toast.makeText(this,
                    failures == 0 ? R.string.freeze_all_success : R.string.freeze_all_partial_fail,
                    Toast.LENGTH_SHORT).show();
            finish();
        } else {
            finish();
        }
    }

    private void actionSynchronizePreference() {
        Intent intent = getIntent();
        LocalStorageManager storage = LocalStorageManager.getInstance();
        if (intent.getBooleanExtra("sync_all", false)) {
            // The main profile is authoritative for these settings. Read each value
            // with its current value as a fallback for older, partial senders.
            storage.setBoolean(LocalStorageManager.PREF_BLOCK_CONTACTS_SEARCHING,
                    intent.getBooleanExtra(LocalStorageManager.PREF_BLOCK_CONTACTS_SEARCHING,
                            storage.getBoolean(LocalStorageManager.PREF_BLOCK_CONTACTS_SEARCHING)));
            storage.setBoolean(LocalStorageManager.PREF_AUTO_FREEZE_SERVICE,
                    intent.getBooleanExtra(LocalStorageManager.PREF_AUTO_FREEZE_SERVICE,
                            storage.getBoolean(LocalStorageManager.PREF_AUTO_FREEZE_SERVICE)));
            storage.setInt(LocalStorageManager.PREF_AUTO_FREEZE_DELAY,
                    intent.getIntExtra(LocalStorageManager.PREF_AUTO_FREEZE_DELAY,
                            storage.getInt(LocalStorageManager.PREF_AUTO_FREEZE_DELAY)));
            storage.setBoolean(LocalStorageManager.PREF_DONT_FREEZE_FOREGROUND,
                    intent.getBooleanExtra(LocalStorageManager.PREF_DONT_FREEZE_FOREGROUND,
                            storage.getBoolean(LocalStorageManager.PREF_DONT_FREEZE_FOREGROUND)));
            storage.setBoolean(LocalStorageManager.PREF_SHARE_CLIPBOARD,
                    intent.getBooleanExtra(LocalStorageManager.PREF_SHARE_CLIPBOARD,
                            storage.getBoolean(LocalStorageManager.PREF_SHARE_CLIPBOARD)));
            storage.setBoolean(LocalStorageManager.PREF_WIPE_PHOTOS_ON_LOCK,
                    intent.getBooleanExtra(LocalStorageManager.PREF_WIPE_PHOTOS_ON_LOCK,
                            storage.getBoolean(LocalStorageManager.PREF_WIPE_PHOTOS_ON_LOCK, true)));
            // Every connection-proxy setting is read once when the VPN starts,
            // so any change to them restarts the tunnel through the refresh flow.
            String engineBefore = connectionProxySignature(storage);
            boolean engineWas = storage.getBoolean(LocalStorageManager.PREF_CONN_ENGINE);
            storage.setBoolean(LocalStorageManager.PREF_CONN_ENGINE,
                    intent.getBooleanExtra(LocalStorageManager.PREF_CONN_ENGINE, engineWas));
            // A snapshot from an older main app carries none of these extras, so
            // they are only written when they were actually sent.
            copyIfPresent(intent, storage, LocalStorageManager.PREF_CONN_DNS);
            copyIfPresent(intent, storage, LocalStorageManager.PREF_CONN_DNS_URL);
            copyIfPresent(intent, storage, LocalStorageManager.PREF_CONN_DNS_IPS);
            if (intent.hasExtra(LocalStorageManager.PREF_CONN_BLOCKLIST)) {
                storage.setBoolean(LocalStorageManager.PREF_CONN_BLOCKLIST,
                        intent.getBooleanExtra(LocalStorageManager.PREF_CONN_BLOCKLIST, false));
            }
            if (intent.hasExtra(LocalStorageManager.PREF_CONN_SOCKS)) {
                storage.setBoolean(LocalStorageManager.PREF_CONN_SOCKS,
                        intent.getBooleanExtra(LocalStorageManager.PREF_CONN_SOCKS, false));
            }
            copyIfPresent(intent, storage, LocalStorageManager.PREF_CONN_SOCKS_HOST);
            copyIfPresent(intent, storage, LocalStorageManager.PREF_CONN_SOCKS_PORT);
            copyIfPresent(intent, storage, LocalStorageManager.PREF_CONN_SOCKS_USER);
            copyIfPresent(intent, storage, LocalStorageManager.PREF_CONN_SOCKS_PASS);
            if (intent.hasExtra(LocalStorageManager.PREF_CONN_WG)) {
                storage.setBoolean(LocalStorageManager.PREF_CONN_WG,
                        intent.getBooleanExtra(LocalStorageManager.PREF_CONN_WG, false));
            }
            copyIfPresent(intent, storage, LocalStorageManager.PREF_CONN_WG_CONFIG);
            if (intent.hasExtra(LocalStorageManager.PREF_APP_DISGUISE)) {
                // The sandbox app wears the same name and icon as the main one, so
                // it is not the odd entry out in the work tab.
                String disguise = intent.getStringExtra(LocalStorageManager.PREF_APP_DISGUISE);
                storage.setString(LocalStorageManager.PREF_APP_DISGUISE,
                        disguise == null ? "" : disguise);
                Disguise.apply(this, Disguise.current());
            }
            if (intent.hasExtra(LocalStorageManager.PREF_CONN_PROXY_RULES)) {
                String[] rules = intent.getStringArrayExtra(LocalStorageManager.PREF_CONN_PROXY_RULES);
                storage.setStringList(LocalStorageManager.PREF_CONN_PROXY_RULES,
                        rules == null ? new String[0] : rules);
            }
            if (!connectionProxySignature(storage).equals(engineBefore)) {
                InternetController.refresh(this);
            }

            int scope = intent.getIntExtra(LocalStorageManager.PREF_AUTO_FREEZE_SCOPE,
                    PrivacyController.FREEZE_SCOPE_UNSET);
            if (scope >= PrivacyController.FREEZE_LAUNCHED_ONLY
                    && scope <= PrivacyController.FREEZE_ALL) {
                storage.setInt(LocalStorageManager.PREF_AUTO_FREEZE_SCOPE, scope);
            } else {
                // No scope was sent. Remove any stale value and let applyAll() stop
                // the listener; never substitute games-plus-marked as a fallback.
                storage.remove(LocalStorageManager.PREF_AUTO_FREEZE_SCOPE);
            }
        } else {
            String name = intent.getStringExtra("name");
            if (intent.hasExtra("boolean")) {
                storage.setBoolean(name, intent.getBooleanExtra("boolean", false));
            } else if (intent.hasExtra("int")) {
                storage.setInt(name, intent.getIntExtra("int", Integer.MIN_VALUE));
            }
            // TODO: Cases for other types
        }
        SettingsManager.getInstance().applyAll();
        if (mIsProfileOwner) {
            // Refresh profile policies because settings may have been changed.
            Utility.enforceWorkProfilePolicies(this);
        }
        finish();
    }

    // A snapshot of the connection-proxy settings. The VPN reads all of them when
    // it starts, so a changed snapshot means the tunnel has to be restarted.
    private static String connectionProxySignature(LocalStorageManager storage) {
        return storage.getBoolean(LocalStorageManager.PREF_CONN_ENGINE) + "|"
                + storage.getString(LocalStorageManager.PREF_CONN_DNS) + "|"
                + storage.getString(LocalStorageManager.PREF_CONN_DNS_URL) + "|"
                + storage.getString(LocalStorageManager.PREF_CONN_DNS_IPS) + "|"
                + storage.getBoolean(LocalStorageManager.PREF_CONN_BLOCKLIST) + "|"
                + storage.getBoolean(LocalStorageManager.PREF_CONN_SOCKS) + "|"
                + storage.getString(LocalStorageManager.PREF_CONN_SOCKS_HOST) + "|"
                + storage.getString(LocalStorageManager.PREF_CONN_SOCKS_PORT) + "|"
                + storage.getString(LocalStorageManager.PREF_CONN_SOCKS_USER) + "|"
                + storage.getString(LocalStorageManager.PREF_CONN_SOCKS_PASS) + "|"
                + java.util.Arrays.toString(
                        storage.getStringList(LocalStorageManager.PREF_CONN_PROXY_RULES)) + "|"
                + storage.getBoolean(LocalStorageManager.PREF_CONN_WG) + "|"
                + storage.getString(LocalStorageManager.PREF_CONN_WG_CONFIG);
    }

    // Copies a string setting from the settings snapshot, if this snapshot has it.
    private static void copyIfPresent(android.content.Intent intent,
                                      LocalStorageManager storage, String pref) {
        if (!intent.hasExtra(pref)) return;
        String value = intent.getStringExtra(pref);
        storage.setString(pref, value == null ? "" : value);
    }
}
