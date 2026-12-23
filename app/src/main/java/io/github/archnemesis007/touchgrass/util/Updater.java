package io.github.archnemesis007.touchgrass.util;

import android.content.Context;
import android.content.IntentSender;
import android.content.pm.PackageInstaller;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;

import io.github.archnemesis007.touchgrass.BuildConfig;

// Updates come from this project's GitHub Releases. Each release carries the APK and a
// version.json that describes it (written by scripts/publish.sh). Android itself refuses
// an APK signed with another key, so a download can only ever update this app.
// All methods use the network: call them from a background thread.
public final class Updater {
    public static final class Release {
        public final int versionCode;
        public final String versionName;
        final String apkUrl;
        final String sha256;

        Release(JSONObject json) throws JSONException {
            versionCode = json.getInt("versionCode");
            versionName = json.getString("versionName");
            apkUrl = json.getString("apk");
            sha256 = json.getString("sha256");
        }

        public boolean isNewer() {
            return versionCode > BuildConfig.VERSION_CODE;
        }
    }

    public interface Progress {
        // percent is -1 when the size is unknown
        void onProgress(int percent);
    }

    private Updater() {
    }

    // Returns null if nothing has been published yet
    public static Release fetchLatest() throws IOException, JSONException {
        HttpURLConnection conn = open(BuildConfig.UPDATE_INFO_URL);
        try {
            if (conn.getResponseCode() == HttpURLConnection.HTTP_NOT_FOUND) {
                return null;
            }
            try (InputStream in = body(conn)) {
                ByteArrayOutputStream text = new ByteArrayOutputStream();
                Utility.pipe(in, text);
                return new Release(new JSONObject(text.toString("UTF-8")));
            }
        } finally {
            conn.disconnect();
        }
    }

    // Downloads the APK into an install session and commits it. Android then asks the
    // user to confirm, and reports the result to `status`.
    public static void install(Context context, Release release, IntentSender status, Progress progress)
            throws IOException {
        PackageInstaller installer = context.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(
                PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(context.getPackageName());
        int sessionId = installer.createSession(params);
        boolean committed = false;
        try (PackageInstaller.Session session = installer.openSession(sessionId)) {
            HttpURLConnection conn = open(release.apkUrl);
            try (InputStream in = body(conn);
                 OutputStream out = session.openWrite("base.apk", 0, -1)) {
                long total = conn.getContentLength();
                long done = 0;
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                byte[] buffer = new byte[65536];
                int n;
                int shown = -2;
                while ((n = in.read(buffer)) > -1) {
                    out.write(buffer, 0, n);
                    digest.update(buffer, 0, n);
                    done += n;
                    int percent = total > 0 ? (int) (done * 100 / total) : -1;
                    if (percent != shown) {
                        shown = percent;
                        progress.onProgress(percent);
                    }
                }
                session.fsync(out);
                if (!hex(digest.digest()).equalsIgnoreCase(release.sha256)) {
                    throw new IOException("the download was damaged");
                }
            } catch (NoSuchAlgorithmException e) {
                throw new IOException(e);
            } finally {
                conn.disconnect();
            }
            session.commit(status);
            committed = true;
        } finally {
            if (!committed) {
                installer.abandonSession(sessionId);
            }
        }
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(30000);
        conn.setUseCaches(false);
        conn.setRequestProperty("User-Agent", "TouchGrass/" + BuildConfig.VERSION_NAME);
        return conn;
    }

    private static InputStream body(HttpURLConnection conn) throws IOException {
        int code = conn.getResponseCode();
        if (code != HttpURLConnection.HTTP_OK) {
            throw new IOException("the server answered " + code);
        }
        return conn.getInputStream();
    }

    private static String hex(byte[] bytes) {
        StringBuilder text = new StringBuilder();
        for (byte b : bytes) {
            text.append(String.format(Locale.ROOT, "%02x", b & 0xff));
        }
        return text.toString();
    }
}
