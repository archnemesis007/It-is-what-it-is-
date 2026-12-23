// IUriOpener.aidl
package io.github.archnemesis007.touchgrass.util;

import android.os.ParcelFileDescriptor;

interface IUriOpener {
    ParcelFileDescriptor openFile(in String mode);
}
