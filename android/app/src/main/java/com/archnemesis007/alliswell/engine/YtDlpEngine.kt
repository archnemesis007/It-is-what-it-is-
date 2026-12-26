package com.archnemesis007.alliswell.engine

import android.content.Context
import android.util.Log
import com.yausername.youtubedl_android.YoutubeDL

/**
 * On-device yt-dlp wrapper (S1 spike).
 * Library: io.github.junkfood02.youtubedl-android:library:0.17.2 (GPL-3.0 upstream).
 * All functions here BLOCK — call from Dispatchers.IO.
 */
object YtDlpEngine {
    private const val TAG = "YtDlpEngine"

    @Volatile
    var initialized: Boolean = false
        private set

    fun init(context: Context): Boolean {
        return try {
            YoutubeDL.getInstance().init(context.applicationContext)
            initialized = true
            true
        } catch (e: Exception) {
            Log.e(TAG, "engine init failed", e)
            false
        }
    }

    fun version(context: Context): String {
        return try {
            YoutubeDL.getInstance().version(context) ?: "unknown"
        } catch (e: Exception) {
            "not initialized"
        }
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
