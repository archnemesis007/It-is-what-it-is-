package com.archnemesis007.touchgrass;

import android.app.Application;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;

import java.util.ArrayList;
import java.util.List;

import com.archnemesis007.touchgrass.services.SandboxService;
import com.archnemesis007.touchgrass.util.Disguise;
import com.archnemesis007.touchgrass.util.LocalStorageManager;
import com.archnemesis007.touchgrass.util.SettingsManager;
import com.archnemesis007.touchgrass.util.Utility;

public class TouchGrassApplication extends Application {
    private final List<ServiceConnection> mSandboxServiceConnections = new ArrayList<>();

    @Override
    public void onCreate() {
        super.onCreate();
        LocalStorageManager.initialize(this);
        SettingsManager.initialize(this);
        // A killed install leaves a staged APK or a badging copy behind; free it at
        // process start in whichever profile we are running in.
        Utility.sweepStaleInstallArtifacts(this);
        // Stage 7: an update restores the manifest's default launcher entry, so the
        // stored name and icon are re-applied on every start. It is a no-op when
        // the right alias is already the only one enabled.
        Disguise.applyStored(this);
    }

    // The sandbox side (foreground) keeps every connection: each DummyActivity waits for its own
    // before it finishes. Dropping one that hadn't connected yet (two start requests can arrive
    // together) left that invisible activity on top of the app, blocking every touch.
    public synchronized void bindSandboxService(ServiceConnection conn, boolean foreground) {
        if (!foreground) {
            unbindSandboxService();
        }
        Intent intent = new Intent(getApplicationContext(), SandboxService.class);
        intent.putExtra("foreground", foreground);
        bindService(intent, conn, Context.BIND_AUTO_CREATE);
        mSandboxServiceConnections.add(conn);
    }

    public synchronized void unbindSandboxService() {
        for (ServiceConnection conn : mSandboxServiceConnections) {
            try {
                unbindService(conn);
            } catch (Exception e) {
                // This method call might fail if the service is already unbound
                // just ignore anything that might happen.
                // We will be stopping already if this would ever happen.
            }
        }
        mSandboxServiceConnections.clear();
    }

}
