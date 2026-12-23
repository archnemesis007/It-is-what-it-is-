package io.github.archnemesis007.touchgrass;

import android.app.Application;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;

import io.github.archnemesis007.touchgrass.services.SandboxService;
import io.github.archnemesis007.touchgrass.util.LocalStorageManager;
import io.github.archnemesis007.touchgrass.util.SettingsManager;

public class TouchGrassApplication extends Application {
    private ServiceConnection mSandboxServiceConnection = null;

    @Override
    public void onCreate() {
        super.onCreate();
        LocalStorageManager.initialize(this);
        SettingsManager.initialize(this);
    }

    public void bindSandboxService(ServiceConnection conn, boolean foreground) {
        unbindSandboxService();
        Intent intent = new Intent(getApplicationContext(), SandboxService.class);
        intent.putExtra("foreground", foreground);
        bindService(intent, conn, Context.BIND_AUTO_CREATE);
        mSandboxServiceConnection = conn;
    }

    public void unbindSandboxService() {
        if (mSandboxServiceConnection != null) {
            try {
                unbindService(mSandboxServiceConnection);
            } catch (Exception e) {
                // This method call might fail if the service is already unbound
                // just ignore anything that might happen.
                // We will be stopping already if this would ever happen.
            }
        }

        mSandboxServiceConnection = null;
    }

}
