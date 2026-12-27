package com.archnemesis007.lucifer.engine

import android.content.Context
import android.util.Log
import com.yausername.youtubedl_android.YoutubeDL

/**
 * On-device yt-dlp wrapper (S1 spike, hardened after first phone test).
 *
 * Phone-test finding: library init threw on first launch, the error was only
 * logged, and a later extract() failed with "instance not initialized".
 * Fix: capture ALL failures (including LinkageError from native libs),
 * retry init on the IO thread before extracting, and surface the root
 * error to the UI/Settings instead of the library's assert message.
 *
 * Library: io.github.junkfood02.youtubedl-android:library:0.17.2 (GPL-3.0 upstream).
 * BLOCKING functions — call from Dispatchers.IO only.
 */
object YtDlpEngine {
    private const val TAG = "YtDlpEngine"

    @Volatile
    var initialized: Boolean = false
        private set

    @Volatile
    var initError: String? = null
        private set

    // Cached after init: version() is read during composition (Settings),
    // so it must never call into native/Python on the main thread per frame.
    @Volatile
    private var cachedVersion: String? = null

    @Synchronized
    fun init(context: Context): Boolean {
        if (initialized) return true
        return try {
            YoutubeDL.getInstance().init(context.applicationContext)
            initialized = true
            initError = null
            cachedVersion = try {
                YoutubeDL.getInstance().version(context) ?: "unknown"
            } catch (t: Throwable) {
                "unknown"
            }
            Log.i(TAG, "engine init OK, yt-dlp $cachedVersion")
            true
        } catch (t: Throwable) {
            // Throwable, not just Exception: native-load failures are Errors.
            initialized = false
            cachedVersion = null
            initError = rootError(t)
            Log.e(TAG, "engine init failed", t)
            false
        }
    }

    fun version(context: Context): String {
        cachedVersion?.let { return it }
        return try {
            YoutubeDL.getInstance().version(context) ?: "unknown"
        } catch (t: Throwable) {
            "not initialized"
        }
    }

    /** Full cause chain, e.g. "YoutubeDLException: failed to initialize <- FileNotFoundException: ...". */
    private fun rootError(t: Throwable): String {
        val parts = ArrayList<String>()
        var cur: Throwable? = t
        while (cur != null && parts.size < 5) {
            parts.add("${cur.javaClass.simpleName}: ${cur.message ?: "no message"}")
            cur = cur.cause?.takeIf { it !== cur }
        }
        return parts.joinToString(" <- ").take(400)
    }

    fun statusText(context: Context): String {
        return when {
            initialized -> "Ready · yt-dlp ${version(context)}"
            initError != null -> "Failed to start: $initError"
            else -> "Not started · yt-dlp ${version(context)}"
        }
    }

    /**
     * Extract with init-retry. Throws IllegalStateException carrying the ROOT
     * init error (never the library's bare "instance not initialized").
     */
    fun extractReady(context: Context, url: String): MediaInfo {
        if (!initialized) {
            val ok = init(context)
            if (!ok) {
                throw IllegalStateException("Engine failed to start: ${initError ?: "unknown error"}")
            }
        }
        return extract(url)
    }

    fun extract(url: String): MediaInfo {
        val info = YoutubeDL.getInstance().getInfo(url)
        val formats = info.formats.orEmpty().mapNotNull { f ->
            val id = f.formatId ?: return@mapNotNull null
            val label = when {
                f.height > 0 -> "${f.height}p"
                !f.formatNote.isNullOrBlank() -> f.formatNote!!
                else -> f.format ?: id
            }
            val kind = when {
                f.vcodec == "none" -> "audio"
                f.acodec == "none" -> "video"
                else -> "video"
            }
            val size = when {
                f.fileSize > 0 -> f.fileSize
                f.fileSizeApproximate > 0 -> f.fileSizeApproximate
                else -> null
            }
            FormatInfo(
                formatId = id,
                label = label,
                ext = f.ext ?: "",
                resolution = if (f.width > 0 && f.height > 0) "${f.width}x${f.height}" else null,
                fileSize = size,
                kind = kind,
            )
        }
        return MediaInfo(
            sourceUrl = url,
            extractor = info.extractor ?: "yt-dlp",
            title = info.title ?: "Unknown title",
            thumbnail = info.thumbnail,
            durationSec = info.duration.takeIf { it > 0 },
            uploader = info.uploader,
            isPlaylist = false, // playlist handling arrives in S3
            entryCount = null,
            formats = formats,
        )
    }

    /** In-app engine update (no APK update needed). Blocking — call from IO. */
    fun update(context: Context): String {
        val status = YoutubeDL.getInstance().updateYoutubeDL(context.applicationContext)
        return status?.toString() ?: "done"
    }
}
