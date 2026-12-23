// ISandboxService.aidl
package io.github.archnemesis007.touchgrass.services;

import android.content.pm.ApplicationInfo;

import io.github.archnemesis007.touchgrass.services.IAppInstallCallback;
import io.github.archnemesis007.touchgrass.services.IGetAppsCallback;
import io.github.archnemesis007.touchgrass.services.ILoadIconCallback;
import io.github.archnemesis007.touchgrass.services.IStartActivityProxy;
import io.github.archnemesis007.touchgrass.util.ApplicationInfoWrapper;
import io.github.archnemesis007.touchgrass.util.UriForwardProxy;

interface ISandboxService {
    void ping();
    void stopSandboxService(boolean kill);
    void getApps(IGetAppsCallback callback, boolean showAll);
    void loadIcon(in ApplicationInfoWrapper info, ILoadIconCallback callback);
    void installApp(in ApplicationInfoWrapper app, IAppInstallCallback callback);
    void installApk(in UriForwardProxy uri, IAppInstallCallback callback);
    void uninstallApp(in ApplicationInfoWrapper app, IAppInstallCallback callback);
    void freezeApp(in ApplicationInfoWrapper app);
    void unfreezeApp(in ApplicationInfoWrapper app);
    boolean hasUsageStatsPermission();
    List<String> getCrossProfileWidgetProviders();
    boolean setCrossProfileWidgetProviderEnabled(String pkgName, boolean enabled);
    void setStartActivityProxy(in IStartActivityProxy proxy);
    List<String> getCrossProfilePackages();
    void setCrossProfilePackages(in List<String> packages);
}
