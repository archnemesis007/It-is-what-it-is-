package com.archnemesis007.lucifer.download

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.archnemesis007.lucifer.engine.DirectProbe
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.OutputStream

/**
 * Saves finished files ONLY into the user's visible Lucifer folders
 * (Movies/Lucifer, Music/Lucifer, Pictures/Lucifer, Download/Lucifer)
 * via MediaStore on Android 10+. Pre-10 fallback: app-specific external
 * folder (no permission needed; legacy public-storage permission flow is
 * deferred — owner device is Android 16).
 */
object MediaStoreSaver {

    fun displayName(title: String, ext: String): String {
        val base = DirectProbe.sanitizeFilename(title)
        val cleanExt = ext.lowercase().trimStart('.')
        if (cleanExt.isBlank()) return base
        return if (base.endsWith(".$cleanExt", ignoreCase = true)) base else "$base.$cleanExt"
    }

    fun mimeForExt(ext: String, kind: String): String = when (ext.lowercase()) {
        "mp4" -> "video/mp4"
        "mkv" -> "video/x-matroska"
        "webm" -> "video/webm"
        "mov" -> "video/quicktime"
        "m4v" -> "video/x-m4v"
        "avi" -> "video/x-msvideo"
        "mp3" -> "audio/mpeg"
        "m4a" -> "audio/mp4"
        "aac" -> "audio/aac"
        "ogg" -> "audio/ogg"
        "wav" -> "audio/wav"
        "flac" -> "audio/flac"
        "opus" -> "audio/opus"
        "jpg", "jpeg" -> "image/jpeg"
        "png" -> "image/png"
        "webp" -> "image/webp"
        "gif" -> "image/gif"
        "bmp" -> "image/bmp"
        "heic" -> "image/heic"
        "pdf" -> "application/pdf"
        "zip" -> "application/zip"
        "apk" -> "application/vnd.android.package-archive"
        else -> when (kind) {
            "video" -> "video/*"
            "audio" -> "audio/*"
            "image" -> "image/*"
            else -> "application/octet-stream"
        }
    }

    private fun relativePath(kind: String): String = when (kind) {
        "video" -> "Movies/Lucifer"
        "audio" -> "Music/Lucifer"
        "image" -> "Pictures/Lucifer"
        else -> "Download/Lucifer"
    }

    private fun legacyDir(context: Context, kind: String): File {
        val type = when (kind) {
            "video" -> Environment.DIRECTORY_MOVIES
            "audio" -> Environment.DIRECTORY_MUSIC
            "image" -> Environment.DIRECTORY_PICTURES
            else -> "Download" // literal: DIRECTORY_DOWNLOADS is API 29+
        }
        val base = context.getExternalFilesDir(type) ?: context.filesDir
        val dir = File(base, "Lucifer")
        if (!dir.exists()) dir.mkdirs()
        return dir
    }

    /** Creates a pending MediaStore entry or legacy file. Caller streams bytes in, then publish/discard. */
    fun createTarget(context: Context, title: String, ext: String, kind: String): SaveTarget {
        val name = displayName(title, ext)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val collection = when (kind) {
                "video" -> MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                "audio" -> MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
                "image" -> MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                else -> MediaStore.Downloads.EXTERNAL_CONTENT_URI
            }
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                put(MediaStore.MediaColumns.MIME_TYPE, mimeForExt(ext, kind))
                put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath(kind))
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val uri = context.contentResolver.insert(collection, values)
                ?: throw IOException("MediaStore insert failed")
            val stream = context.contentResolver.openOutputStream(uri)
                ?: throw IOException("MediaStore output stream unavailable")
            return SaveTarget(uri = uri, stream = stream, legacyFile = null)
        }
        val file = File(legacyDir(context, kind), name)
        return SaveTarget(uri = Uri.fromFile(file), stream = file.outputStream(), legacyFile = file)
    }

    /** Reopens a pending MediaStore entry (or legacy file) positioned for resume-append. */
    fun reopenForAppend(context: Context, uriString: String): SaveTarget {
        val uri = Uri.parse(uriString)
        return if (uri.scheme == "content") {
            val stream = context.contentResolver.openOutputStream(uri, "wa")
                ?: throw IOException("MediaStore append stream unavailable")
            SaveTarget(uri, stream, null)
        } else {
            val file = File(uri.path ?: throw IOException("bad saved uri"))
            SaveTarget(uri, FileOutputStream(file, true), file)
        }
    }

    /** Reopens a pending entry truncated to zero (server ignored Range on resume). */
    fun reopenForRewrite(context: Context, uriString: String): SaveTarget {
        val uri = Uri.parse(uriString)
        return if (uri.scheme == "content") {
            val stream = context.contentResolver.openOutputStream(uri, "wt")
                ?: throw IOException("MediaStore rewrite stream unavailable")
            SaveTarget(uri, stream, null)
        } else {
            val file = File(uri.path ?: throw IOException("bad saved uri"))
            SaveTarget(uri, FileOutputStream(file), file)
        }
    }

    fun publish(context: Context, target: SaveTarget) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
            context.contentResolver.update(target.uri, values, null, null)
        }
    }

    fun discard(context: Context, target: SaveTarget) {
        try {
            target.stream.close()
        } catch (e: Exception) {
            // already closed by use{} — nothing to do
        }
        if (target.legacyFile != null) {
            target.legacyFile.delete()
        } else {
            context.contentResolver.delete(target.uri, null, null)
        }
    }

    fun discardUri(context: Context, uriString: String) {
        try {
            val uri = Uri.parse(uriString)
            if (uri.scheme == "content") {
                context.contentResolver.delete(uri, null, null)
            } else {
                uri.path?.let { File(it).delete() }
            }
        } catch (e: Exception) {
            // best-effort cleanup only
        }
    }

    /** Copies a finished temp file into its Lucifer folder; returns the saved uri. */
    fun copyFile(context: Context, file: File, title: String, ext: String, kind: String): Uri {
        val target = createTarget(context, title, ext, kind)
        try {
            FileInputStream(file).use { input ->
                target.stream.use { output -> input.copyTo(output) }
            }
            publish(context, target)
            return target.uri
        } catch (e: Exception) {
            discard(context, target)
            throw e
        }
    }
}

class SaveTarget(val uri: Uri, val stream: OutputStream, val legacyFile: File?)
