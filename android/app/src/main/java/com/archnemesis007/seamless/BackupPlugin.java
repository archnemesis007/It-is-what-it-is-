package com.archnemesis007.seamless;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

/**
 * Saves a backup to the Downloads folder, piece by piece, as it can be too big for memory. From Android 10 an
 * app may add files there without any permission. The other half is src/platform/backup.ts.
 */
@CapacitorPlugin(name = "Backup")
public class BackupPlugin extends Plugin {

    private Uri uri;
    private OutputStream out;

    @PluginMethod
    public void open(PluginCall call) {
        try {
            discard();
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, call.getString("name"));
            values.put(MediaStore.MediaColumns.MIME_TYPE, "application/octet-stream");
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            // Hidden from other apps until it is complete.
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            uri = resolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IOException("Downloads refused the file");
            out = resolver().openOutputStream(uri);
            if (out == null) throw new IOException("Downloads refused the file");
            call.resolve();
        } catch (Exception problem) {
            discard();
            call.reject("Not saved", problem);
        }
    }

    @PluginMethod
    public void write(PluginCall call) {
        try {
            out.write(Base64.decode(call.getString("data"), Base64.DEFAULT));
            call.resolve();
        } catch (Exception problem) {
            call.reject("Not saved", problem);
        }
    }

    @PluginMethod
    public void close(PluginCall call) {
        try {
            out.close();
            out = null;
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver().update(uri, done, null, null);
            JSObject result = new JSObject();
            result.put("uri", uri.toString());
            // Finished, so that a later open() does not delete it.
            uri = null;
            call.resolve(result);
        } catch (Exception problem) {
            call.reject("Not saved", problem);
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        discard();
        call.resolve();
    }

    /** Opens Android's share sheet with a saved backup. */
    @PluginMethod
    public void share(PluginCall call) {
        try {
            Uri saved = Uri.parse(call.getString("uri"));
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("application/octet-stream");
            send.putExtra(Intent.EXTRA_STREAM, saved);
            // The app that receives it may read this file and nothing else.
            send.setClipData(ClipData.newRawUri(null, saved));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(send, getContext().getString(R.string.share_backup)));
            call.resolve();
        } catch (Exception problem) {
            call.reject("Not shared", problem);
        }
    }

    /** Removes a file that was not finished. */
    private void discard() {
        try {
            if (out != null) out.close();
        } catch (IOException ignored) {
            // It is about to be deleted.
        }
        out = null;
        if (uri != null) resolver().delete(uri, null, null);
        uri = null;
    }

    private ContentResolver resolver() {
        return getContext().getContentResolver();
    }
}
