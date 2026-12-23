package io.github.archnemesis007.touchgrass;

import android.app.Application;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;

import java.util.ArrayList;
import java.util.List;

import io.github.archnemesis007.touchgrass.services.SandboxService;
import io.github.archnemesis007.touchgrass.util.LocalStorageManager;
import io.github.archnemesis007.touchgrass.util.SettingsManager;

public class TouchGrassApplication extends Application {
    private final List<ServiceConnection> mSandboxServiceConnections = new ArrayList<>();

    @Override
    public void onCreate() {
        super.onCreate();
        LocalStorageManager.initialize(this);
        SettingsManager.initialize(this);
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
