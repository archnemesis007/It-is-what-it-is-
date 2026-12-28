package com.archnemesis007.lucifer.download

import android.content.Context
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
    private const val BUFFER_SIZE = 256 * 1024
    private const val USER_AGENT =
        "Mozilla/5.0 (Linux; Android) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"

    fun execute(
        context: Context,
        item: DownloadItem,
        isCancelled: () -> Boolean,
        onProgress: (progress: Float, downloaded: Long, total: Long) -> Unit,
    ): String {
        return if (item.direct) {
            executeDirect(context, item, isCancelled, onProgress)
        } else {
            executeExtractor(context, item, isCancelled, onProgress)
        }
    }

    private fun executeDirect(
        context: Context,
        item: DownloadItem,
        isCancelled: () -> Boolean,
        onProgress: (Float, Long, Long) -> Unit,
    ): String {
        val appContext = context.applicationContext
        val conn = (URL(item.url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 15_000
            readTimeout = 15_000
            instanceFollowRedirects = true
            setRequestProperty("User-Agent", USER_AGENT)
        }
        val code = conn.responseCode
        if (code !in 200..299) {
            conn.disconnect()
            throw IOException("HTTP $code")
        }
        val total = conn.contentLengthLong.takeIf { it > 0 } ?: -1L
        val target = MediaStoreSaver.createTarget(appContext, item.title, item.ext, item.kind)
        var downloaded = 0L
        var lastReportAt = 0L
        try {
            conn.inputStream.use { input ->
                target.stream.use { output ->
                    val buffer = ByteArray(BUFFER_SIZE)
                    while (true) {
                        if (isCancelled()) throw DownloadCancelledException()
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
        onProgress: (Float, Long, Long) -> Unit,
    ): String {
        val appContext = context.applicationContext
        val tempDir = File(appContext.cacheDir, "dl-temp")
        if (!tempDir.exists()) tempDir.mkdirs()
        val before = tempDir.listFiles()?.map { it.name }?.toSet() ?: emptySet()

        val request = YoutubeDLRequest(item.url)
        request.addOption("--no-playlist")
        if (item.formatId.isNotBlank()) request.addOption("-f", item.formatId)
        request.addOption("-o", File(tempDir, "%(title)s.%(ext)s").absolutePath)
        try {
            YoutubeDL.getInstance().execute(
                request,
                PROCESS_ID,
                callback = { percent, _, _ ->
                    onProgress((percent / 100f).coerceIn(0f, 1f), -1L, -1L)
                },
            )
        } catch (e: Exception) {
            cleanupNewFiles(tempDir, before)
            if (isCancelled()) throw DownloadCancelledException()
            throw e
        }
        if (isCancelled()) {
            cleanupNewFiles(tempDir, before)
            throw DownloadCancelledException()
        }
        val produced = (tempDir.listFiles()?.filter { it.name !in before } ?: emptyList())
            .maxByOrNull { it.lastModified() }
            ?: throw IOException("Download produced no file")
        val producedExt = produced.extension.ifBlank { item.ext }
        return try {
            MediaStoreSaver.copyFile(appContext, produced, item.title, producedExt, item.kind).toString()
        } finally {
            produced.delete()
        }
    }

    private fun cleanupNewFiles(dir: File, before: Set<String>) {
        dir.listFiles()?.forEach { f ->
            if (f.name !in before) f.delete()
        }
    }
}
