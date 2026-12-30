package com.archnemesis007.lucifer.download

import android.content.Context
import android.util.Log
import com.yausername.ffmpeg.FFmpeg
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLRequest
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/**
 * Blocking download execution (call from Dispatchers.IO only).
 * Direct: stream HTTP straight into MediaStore (no temp copy).
 * Extractor: yt-dlp writes a temp file, we copy it into MediaStore and
 * delete the temp. Merging separate audio+video needs ffmpeg (S4 step 2);
 * step 1 downloads the single selected format (Recommended is muxed).
 * Cancel: flag checked between chunks (direct) / process destroy (extractor);
 * partials are always deleted.
 */
object DownloadRunner {
    const val PROCESS_ID = "lucifer-download"
    private const val TAG = "DownloadRunner"
    private const val BUFFER_SIZE = 256 * 1024
    private const val USER_AGENT =
        "Mozilla/5.0 (Linux; Android) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"

    fun execute(
        context: Context,
        item: DownloadItem,
        isCancelled: () -> Boolean,
        onProgress: (progress: Float, downloaded: Long, total: Long) -> Unit,
        isPaused: () -> Boolean = { false },
        onTargetUri: (String) -> Unit = {},
    ): String {
        return if (item.direct) {
            executeDirect(context, item, isCancelled, isPaused, onTargetUri, onProgress)
        } else {
            executeExtractor(context, item, isCancelled, isPaused, onProgress)
        }
    }

    private fun executeDirect(
        context: Context,
        item: DownloadItem,
        isCancelled: () -> Boolean,
        isPaused: () -> Boolean,
        onTargetUri: (String) -> Unit,
        onProgress: (Float, Long, Long) -> Unit,
    ): String {
        val appContext = context.applicationContext
        val resumeFrom = if (item.targetUri != null) item.downloadedBytes else 0L

        val conn = (URL(item.url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 15_000
            readTimeout = 15_000
            instanceFollowRedirects = true
            setRequestProperty("User-Agent", USER_AGENT)
            setRequestProperty("Accept", "*/*")
            setRequestProperty("Accept-Language", "en-US,en;q=0.9")
            if (resumeFrom > 0) setRequestProperty("Range", "bytes=$resumeFrom-")
        }
        val code = conn.responseCode
        if (code !in 200..299) {
            conn.disconnect()
            throw IOException("HTTP $code")
        }

        var downloaded = resumeFrom
        val restarting = resumeFrom > 0 && code == 200 // server ignored Range
        if (restarting) downloaded = 0L
        val total = when {
            restarting -> conn.contentLengthLong.takeIf { it > 0 } ?: -1L
            code == 206 && conn.contentLengthLong > 0 -> downloaded + conn.contentLengthLong
            code == 206 -> -1L
            else -> conn.contentLengthLong.takeIf { it > 0 } ?: -1L
        }

        val target: SaveTarget = when {
            item.targetUri == null -> MediaStoreSaver.createTarget(appContext, item.title, item.ext, item.kind)
            restarting -> MediaStoreSaver.reopenForRewrite(appContext, item.targetUri)
            else -> MediaStoreSaver.reopenForAppend(appContext, item.targetUri)
        }
        onTargetUri(target.uri.toString())

        var lastReportAt = 0L
        try {
            conn.inputStream.use { input ->
                target.stream.use { output ->
                    val buffer = ByteArray(BUFFER_SIZE)
                    while (true) {
                        if (isCancelled()) throw DownloadCancelledException()
                        if (isPaused()) throw DownloadPausedException()
                        val read = input.read(buffer)
                        if (read < 0) break
                        output.write(buffer, 0, read)
                        downloaded += read
                        val now = System.currentTimeMillis()
                        if (now - lastReportAt >= 400) {
                            lastReportAt = now
                            onProgress(if (total > 0) downloaded.toFloat() / total else -1f, downloaded, total)
                        }
                    }
                }
            }
        } catch (e: DownloadPausedException) {
            // Keep the pending entry + partial bytes for resume.
            conn.disconnect()
            throw e
        } catch (e: Exception) {
            MediaStoreSaver.discard(appContext, target)
            conn.disconnect()
            throw e
        }
        conn.disconnect()
        MediaStoreSaver.publish(appContext, target)
        onProgress(1f, downloaded, total)
        return target.uri.toString()
    }

    private fun executeExtractor(
        context: Context,
        item: DownloadItem,
        isCancelled: () -> Boolean,
        isPaused: () -> Boolean,
        onProgress: (Float, Long, Long) -> Unit,
    ): String {
        val appContext = context.applicationContext
        try {
            FFmpeg.init(appContext)
        } catch (e: Exception) {
            Log.w(TAG, "ffmpeg init failed (merging may fail)", e)
        }
        val tempDir = File(appContext.cacheDir, "dl-temp")
        if (!tempDir.exists()) tempDir.mkdirs()

        val spec = when {
            item.formatId.isBlank() -> "best"
            item.kind == "video" && !item.muxed -> "${item.formatId}+bestaudio"
            else -> item.formatId
        }
        val request = YoutubeDLRequest(item.url)
        request.addOption("--no-playlist")
        request.addOption("--add-header", "Accept-Language:en-US,en;q=0.9")
        request.addOption("-f", spec)
        request.addOption("-c") // resume .part files after pause
        if (item.kind == "audio") {
            request.addOption("--extract-audio")
            request.addOption("--audio-format", "mp3")
        }
        if (item.embedSubtitles && item.subtitleLang.isNotBlank()) {
            request.addOption("--write-subs")
            request.addOption("--sub-langs", item.subtitleLang)
            request.addOption("--embed-subs")
        }
        request.addOption("-o", File(tempDir, "item-${item.id}.%(ext)s").absolutePath)
        try {
            YoutubeDL.getInstance().execute(
                request,
                PROCESS_ID,
                callback = { percent, _, _ ->
                    onProgress((percent / 100f).coerceIn(0f, 1f), -1L, -1L)
                    if (isCancelled() || isPaused()) {
                        YoutubeDL.destroyProcessById(PROCESS_ID)
                    }
                },
            )
        } catch (e: Exception) {
            when {
                isCancelled() -> {
                    cleanupItemFiles(tempDir, item.id)
                    throw DownloadCancelledException()
                }
                isPaused() -> throw DownloadPausedException() // keep temp partial for resume
                else -> {
                    cleanupItemFiles(tempDir, item.id)
                    throw e
                }
            }
        }
        if (isCancelled()) {
            cleanupItemFiles(tempDir, item.id)
            throw DownloadCancelledException()
        }
        if (isPaused()) throw DownloadPausedException()
        val prefix = "item-${item.id}."
        val produced = tempDir.listFiles()
            ?.filter { it.name.startsWith(prefix) && !it.name.endsWith(".part") }
            ?.maxByOrNull { it.length() }
            ?: throw IOException("Download produced no file")
        val producedExt = produced.extension.ifBlank { item.ext }
        return try {
            MediaStoreSaver.copyFile(appContext, produced, item.title, producedExt, item.kind).toString()
        } finally {
            cleanupItemFiles(tempDir, item.id)
        }
    }

    private fun cleanupItemFiles(dir: File, itemId: String) {
        val prefix = "item-$itemId."
        dir.listFiles()?.forEach { f ->
            if (f.name.startsWith(prefix)) f.delete()
        }
    }
}
