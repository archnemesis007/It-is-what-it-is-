// ILoadIconCallback.aidl
package com.archnemesis007.touchgrass.services;

import android.graphics.Bitmap;

interface ILoadIconCallback {
    void callback(in Bitmap icon);
}
