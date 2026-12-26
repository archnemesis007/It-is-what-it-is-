package com.archnemesis007.touchgrass.util;

import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.util.Log;

import androidx.exifinterface.media.ExifInterface;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

import com.archnemesis007.touchgrass.services.IAppInstallCallback;
import com.archnemesis007.touchgrass.services.SandboxService;

/**
 * Stage 4 work photos, running inside the sandbox (work profile).
 *
 * The main profile picks or shares images; each arrives here as a forwarding
 * proxy. The photo is copied into a sandbox inbox with its location, camera
 * and capture-time metadata removed, so the work side receives the picture
 * but not where or when it was taken. Sent photos are tracked so "Exit &
 * wipe", the screen lock, or a later run can delete only what TouchGrass sent.
 */
public final class WorkPhotos {
    private static final String TAG = "WorkPhotos";

    /** MediaStore sub-folder shown in the sandbox gallery. */
    public static final String INBOX_DIR = "TouchGrass";
    /** Where photos land on Android 9 and below, inside this app's own storage. */
    public static final String LEGACY_INBOX_DIR = "inbox";
    private static final String SCRATCH_NAME = "work-photo-scratch";

    // Tracked entry prefixes: only these are deleted by a wipe.
    private static final String TRACK_MEDIA = "media:";
    private static final String TRACK_FILE = "file:";

    private WorkPhotos() {}

    /** Receive one photo. Answers the callback on completion, from a worker thread. */
    public static void receivePhoto(Context context, UriForwardProxy proxy,
                                    String displayName, String mimeType,
                                    IAppInstallCallback callback) {
        new Thread(() -> {
            int result;
            try {
                result = receivePhotoBlocking(context, proxy,
                        sanitizeName(displayName), mimeType);
            } catch (RuntimeException e) {
                Log.e(TAG, "Could not receive a work photo", e);
                result = SandboxService.RESULT_CANNOT_RECEIVE_PHOTO;
            }
            try {
                callback.callback(result);
            } catch (Exception e) {
                Log.w(TAG, "Could not answer the photo receiver", e);
            }
        }).start();
    }

    /** Copy, scrub and store one photo. Returns a SandboxService result code. */
    private static int receivePhotoBlocking(Context context, UriForwardProxy proxy,
                                            String displayName, String mimeType) {
        File scratch = new File(context.getCacheDir(), SCRATCH_NAME);
        try {
            // Stage the bytes once so the proxy fd can be closed and the
            // metadata can be scrubbed before anything is published.
            ParcelFileDescriptor pfd = proxy.open("r");
            if (pfd == null) return SandboxService.RESULT_CANNOT_RECEIVE_PHOTO;
            try (InputStream in = new ParcelFileDescriptor.AutoCloseInputStream(pfd);
                 OutputStream out = new FileOutputStream(scratch)) {
                Utility.pipe(in, out);
            }

            scrubSensitiveMetadata(scratch);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                String mime = resolveMime(displayName, mimeType);
                Uri stored = storeInMediaStore(context, scratch, displayName, mime);
                if (stored == null) return SandboxService.RESULT_CANNOT_RECEIVE_PHOTO;
                track(context, TRACK_MEDIA + stored.toString());
            } else {
                File stored = storeInLegacyInbox(legacyInbox(context), scratch, displayName);
                if (stored == null) return SandboxService.RESULT_CANNOT_RECEIVE_PHOTO;
                track(context, TRACK_FILE + stored.getAbsolutePath());
            }
            return android.app.Activity.RESULT_OK;
        } catch (IOException e) {
            Log.e(TAG, "Could not copy a work photo into the sandbox", e);
            return SandboxService.RESULT_CANNOT_RECEIVE_PHOTO;
        } finally {
            //noinspection ResultOfMethodCallIgnored
            scratch.delete();
        }
    }

    /**
     * Remove location, camera make/model and capture-time metadata. JPEG, PNG,
     * WebP and HEIF carry EXIF; other formats are copied as they are. Re-encoding
     * the pixels is deliberately avoided so the picture keeps its quality.
     */
    private static void scrubSensitiveMetadata(File photo) {
        String[] sensitiveTags = new String[] {
                ExifInterface.TAG_GPS_LATITUDE,
                ExifInterface.TAG_GPS_LATITUDE_REF,
                ExifInterface.TAG_GPS_LONGITUDE,
                ExifInterface.TAG_GPS_LONGITUDE_REF,
                ExifInterface.TAG_GPS_TIMESTAMP,
                ExifInterface.TAG_GPS_DATESTAMP,
                ExifInterface.TAG_GPS_PROCESSING_METHOD,
                ExifInterface.TAG_GPS_IMG_DIRECTION,
                ExifInterface.TAG_GPS_IMG_DIRECTION_REF,
                ExifInterface.TAG_MAKE,
                ExifInterface.TAG_MODEL,
                ExifInterface.TAG_BODY_SERIAL_NUMBER,
                ExifInterface.TAG_LENS_MAKE,
                ExifInterface.TAG_LENS_MODEL,
                ExifInterface.TAG_DATETIME,
                ExifInterface.TAG_DATETIME_ORIGINAL,
                ExifInterface.TAG_DATETIME_DIGITIZED,
                ExifInterface.TAG_IMAGE_DESCRIPTION,
        };
        try {
            ExifInterface exif = new ExifInterface(photo.getAbsolutePath());
            for (String tag : sensitiveTags) {
                exif.setAttribute(tag, null);
            }
            exif.saveAttributes();
            Log.i(TAG, "Removed location, camera and time metadata from a work photo");
        } catch (IOException e) {
            // Not EXIF-capable (or damaged): the pixels are still copied as they are.
            Log.i(TAG, "No EXIF metadata to remove from a work photo");
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not scrub a work photo's metadata", e);
        }
    }

    private static Uri storeInMediaStore(Context context, File photo,
                                         String displayName, String mime) throws IOException {
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, displayName);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        // Capture time is removed, so DATE_TAKEN is deliberately not set.
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, "Pictures/" + INBOX_DIR);

        Uri target = context.getContentResolver().insert(
                MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values);
        if (target == null) return null;

        try (InputStream in = new FileInputStream(photo);
             OutputStream out = context.getContentResolver().openOutputStream(target)) {
            if (out == null) throw new IOException("MediaStore opened no stream");
            Utility.pipe(in, out);
        } catch (IOException e) {
            // Do not leave an empty pending row behind on failure.
            try {
                context.getContentResolver().delete(target, null, null);
            } catch (RuntimeException ignored) {
            }
            throw e;
        }

        ContentValues done = new ContentValues();
        done.put(MediaStore.MediaColumns.IS_PENDING, 0);
        context.getContentResolver().update(target, done, null, null);
        return target;
    }

    private static File legacyInbox(Context context) {
        File base = context.getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        File inbox = new File(base != null ? base
                : new File(context.getFilesDir(), "pictures"), LEGACY_INBOX_DIR);
        //noinspection ResultOfMethodCallIgnored
        inbox.mkdirs();
        return inbox;
    }

    private static File storeInLegacyInbox(File inbox, File photo, String displayName)
            throws IOException {
        File candidate = new File(inbox, displayName);
        int attempt = 1;
        while (candidate.exists()) {
            int dot = displayName.lastIndexOf('.');
            String stem = dot > 0 ? displayName.substring(0, dot) : displayName;
            String ext = dot > 0 ? displayName.substring(dot) : "";
            candidate = new File(inbox, stem + " (" + attempt++ + ")" + ext);
        }
        if (!photo.renameTo(candidate) || !candidate.exists()) {
            try (InputStream in = new FileInputStream(photo);
                 OutputStream out = new FileOutputStream(candidate)) {
                Utility.pipe(in, out);
            }
        }
        return candidate;
    }

    /**
     * Delete every tracked photo. Returns how many were deleted; entries that
     * could not be deleted stay tracked so the next wipe retries them.
     */
    public static int wipeSentPhotos(Context context) {
        int deleted = 0;
        List<String> keep = new ArrayList<>();
        for (String entry : LocalStorageManager.getInstance()
                .getStringList(LocalStorageManager.PREF_WORK_PHOTOS)) {
            if (entry == null || entry.isEmpty()) continue;
            boolean removed;
            if (entry.startsWith(TRACK_MEDIA)) {
                try {
                    removed = context.getContentResolver().delete(
                            Uri.parse(entry.substring(TRACK_MEDIA.length())), null, null) > 0;
                } catch (RuntimeException e) {
                    Log.w(TAG, "Could not delete a sent photo", e);
                    removed = false;
                }
            } else if (entry.startsWith(TRACK_FILE)) {
                //noinspection ResultOfMethodCallIgnored
                removed = new File(entry.substring(TRACK_FILE.length())).delete();
            } else {
                // Unreadable old entry: drop it rather than keeping junk forever.
                Log.w(TAG, "Dropping an unreadable work-photo entry");
                removed = true;
            }
            if (removed) deleted++;
            else keep.add(entry);
        }
        LocalStorageManager.getInstance().setStringList(
                LocalStorageManager.PREF_WORK_PHOTOS, keep.toArray(new String[0]));
        return deleted;
    }

    /** Wipe on screen lock when the user's setting asks for it. */
    public static void maybeWipeOnScreenOff(Context context) {
        if (!SettingsManager.getInstance().getWipePhotosOnLockEnabled()) return;
        new Thread(() -> {
            try {
                int deleted = wipeSentPhotos(context);
                if (deleted > 0) {
                    Log.i(TAG, "Wiped " + deleted + " work photos on screen lock");
                }
            } catch (RuntimeException e) {
                Log.w(TAG, "Could not wipe work photos on screen lock", e);
            }
        }).start();
    }

    private static void track(Context context, String entry) {
        LocalStorageManager.getInstance().appendStringList(
                LocalStorageManager.PREF_WORK_PHOTOS, entry);
    }

    private static String sanitizeName(String name) {
        if (name == null) return "photo.jpg";
        String clean = name.substring(Math.max(0, name.lastIndexOf('/') + 1)).trim();
        clean = clean.replace('\\', '_').replace('\0', '_');
        if (clean.isEmpty() || clean.startsWith(".")) clean = "photo.jpg";
        return clean;
    }

    private static String resolveMime(String displayName, String mimeType) {
        if (mimeType != null && mimeType.startsWith("image/")) return mimeType;
        String lower = displayName == null ? "" : displayName.toLowerCase();
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".gif")) return "image/gif";
        if (lower.endsWith(".heic") || lower.endsWith(".heif")) return "image/heif";
        return "image/jpeg";
    }
}
