package com.archnemesis007.seamless;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;

/** Saves finished slides to the gallery and shares them. The other half is src/platform/slides.ts. */
@CapacitorPlugin(name = "Slides")
public class SlidesPlugin extends Plugin {

    /** Adds one picture to the gallery. From Android 10 an app may add its own without any permission. */
    @PluginMethod
    public void save(PluginCall call) {
        ContentResolver resolver = getContext().getContentResolver();
        Uri uri = null;
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, call.getString("name"));
            values.put(MediaStore.MediaColumns.MIME_TYPE, call.getString("type"));
            values.put(
                MediaStore.MediaColumns.RELATIVE_PATH,
                Environment.DIRECTORY_PICTURES + "/" + getContext().getString(R.string.app_name)
            );
            // Hidden from the gallery until it is complete.
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IOException("The gallery refused the picture");
            try (OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new IOException("The gallery refused the picture");
                out.write(bytes(call));
            }
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(uri, done, null, null);
            JSObject result = new JSObject();
            result.put("uri", uri.toString());
            call.resolve(result);
        } catch (Exception problem) {
            if (uri != null) resolver.delete(uri, null, null);
            call.reject("Not saved", problem);
        }
    }

    /** Takes back a picture that save() added, when a later one could not be saved. */
    @PluginMethod
    public void remove(PluginCall call) {
        try {
            getContext().getContentResolver().delete(Uri.parse(call.getString("uri")), null, null);
            call.resolve();
        } catch (Exception problem) {
            call.reject("Not removed", problem);
        }
    }

    /** Puts one picture where share() will find it. `first` clears away what was shared before. */
    @PluginMethod
    public void stage(PluginCall call) {
        try {
            File folder = folder();
            if (Boolean.TRUE.equals(call.getBoolean("first"))) {
                File[] old = folder.listFiles();
                if (old != null) for (File file : old) file.delete();
            }
            // Only the last part of the name, so it cannot point at another folder.
            File file = new File(folder, new File(call.getString("name")).getName());
            try (OutputStream out = new FileOutputStream(file)) {
                out.write(bytes(call));
            }
            JSObject result = new JSObject();
            result.put("file", file.getName());
            call.resolve(result);
        } catch (Exception problem) {
            call.reject("Not shared", problem);
        }
    }

    /** Opens Android's share sheet with the staged pictures, in the order given. */
    @PluginMethod
    public void share(PluginCall call) {
        try {
            ArrayList<Uri> pictures = new ArrayList<>();
            for (Object name : call.getArray("files").toList()) {
                File file = new File(folder(), new File((String) name).getName());
                pictures.add(FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file));
            }
            Intent send = new Intent(pictures.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND);
            send.setType(call.getString("type"));
            if (pictures.size() > 1) send.putParcelableArrayListExtra(Intent.EXTRA_STREAM, pictures);
            else send.putExtra(Intent.EXTRA_STREAM, pictures.get(0));
            // The app that receives them may read these pictures and nothing else.
            ClipData clip = ClipData.newRawUri(null, pictures.get(0));
            for (Uri picture : pictures.subList(1, pictures.size())) clip.addItem(new ClipData.Item(picture));
            send.setClipData(clip);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(send, getContext().getString(R.string.share_slides)));
            call.resolve();
        } catch (Exception problem) {
            call.reject("Not shared", problem);
        }
    }

    private File folder() throws IOException {
        File folder = new File(getContext().getCacheDir(), "share");
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("No room to share");
        return folder;
    }

    private static byte[] bytes(PluginCall call) {
        return Base64.decode(call.getString("data"), Base64.DEFAULT);
    }
}
