// IGetAppsCallback.aidl
package io.github.archnemesis007.touchgrass.services;

import io.github.archnemesis007.touchgrass.util.ApplicationInfoWrapper;

interface IGetAppsCallback {
    void callback(in List<ApplicationInfoWrapper> apps);
}
