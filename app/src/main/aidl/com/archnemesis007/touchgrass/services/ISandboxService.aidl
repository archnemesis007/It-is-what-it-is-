// ISandboxService.aidl
package com.archnemesis007.touchgrass.services;

import android.content.pm.ApplicationInfo;

import com.archnemesis007.touchgrass.services.IAppInstallCallback;
import com.archnemesis007.touchgrass.services.IGetAppsCallback;
import com.archnemesis007.touchgrass.services.ILoadIconCallback;
import com.archnemesis007.touchgrass.services.IStartActivityProxy;
import com.archnemesis007.touchgrass.util.ApplicationInfoWrapper;
import com.archnemesis007.touchgrass.util.UriForwardProxy;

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
    List<String> getInternetBlockedApps();
    boolean setAppInternetEnabled(String pkgName, boolean enabled);
    boolean isVpnPrepared();
    boolean canScheduleExactAlarms();
    boolean requestExactAlarmPermission();
    void refreshInternet();
    boolean startInternetPass(String pkgName);

    // Stage 3 privacy and per-app permission controls.
    boolean isAutoFreezeMarked(String pkgName);
    void setAutoFreezeMarked(String pkgName, boolean marked);
    void setAutoFreezeMarkedApps(in List<String> packages);
    List<String> getDangerousPermissions(String pkgName);
    int getPermissionGrantState(String pkgName, String permission);
    boolean isPermissionGranted(String pkgName, String permission);
    boolean setPermissionGrantState(String pkgName, String permission, int state);
    boolean isClipboardWallEnforced();
    boolean hasWorkClipboard();
    boolean clearWorkClipboard();
    boolean isCrossProfileContactsSearchDisabled();

    // Stage 4 work photos: the main profile sends picked or shared images through
    // a forwarding proxy; the sandbox copies them into its inbox with their
    // location, camera and capture-time metadata removed. wipeSentPhotos answers
    // with the number of deleted photos (0 is a valid answer), or
    // RESULT_WIPE_FAILED when the wipe itself could not run.
    void receivePhoto(in UriForwardProxy proxy, String displayName, String mimeType,
            IAppInstallCallback callback);
    void wipeSentPhotos(IAppInstallCallback callback);

    // Stage 5 game mode: freeze every sandbox app except the running game,
    // block their internet and pause sync; exitGameMode reverts exactly what
    // was changed. The main-profile drawer drives both.
    boolean enterGameMode(String gamePackage);
    boolean exitGameMode();
    boolean isGameModeActive();

    // Stage 6 connection engine: what the engine decided for recent connections,
    // as text ready to show, and a way to forget it. The log lives in this
    // profile because the VPN does, and it is only ever held in memory.
    String getConnectionLog();
    void clearConnectionLog();
}
