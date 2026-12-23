// ILoadIconCallback.aidl
package io.github.archnemesis007.touchgrass.services;

import android.graphics.Bitmap;

interface ILoadIconCallback {
    void callback(in Bitmap icon);
}
