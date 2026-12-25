// IGetAppsCallback.aidl
package com.archnemesis007.touchgrass.services;

import com.archnemesis007.touchgrass.util.ApplicationInfoWrapper;

interface IGetAppsCallback {
    void callback(in List<ApplicationInfoWrapper> apps);
}
