package com.archnemesis007.lucifer.engine

import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import java.net.URLDecoder
import java.nio.charset.StandardCharsets

/**
 * S2 direct-file probe: HEAD (range-GET fallback) for real size/type/title
 * without spawning yt-dlp. BLOCKING — call from Dispatchers.IO only.
 *
 * Stdlib HttpURLConnection on purpose: the spike build stays dependency-light;
 * OkHttp arrives with the S4 download manager (resume/progress/interruption).
 * Actual file downloading is S4 for every link kind; S2 only analyzes.
 */
object DirectProbe {

    private const val TIMEOUT_MS = 10_000
    private const val USER_AGENT =
        "Mozilla/5.0 (Linux; Android) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"

    private val AUDIO_EXTS = setOf("mp3", "m4a", "aac", "ogg", "opus", "wav", "flac")
    private val IMAGE_EXTS = setOf("jpg", "jpeg", "png", "webp", "gif", "bmp", "heic")
    private val VIDEO_EXTS = setOf("mp4", "mkv", "webm", "mov", "m4v", "avi")

    fun probe(url: String): MediaInfo {
        try {
            return probeOnce(url)
        } catch (e: Exception) {
            // Legacy http endpoints often 403 while the same object over
            // https works (observed on device, build 15) — retry upgraded.
            val upgraded = httpsVariant(url) ?: throw e
            return probeOnce(upgraded)
        }
    }

    private fun httpsVariant(url: String): String? {
        val uri = try { URI(url) } catch (e: Exception) { return null }
        if (!"http".equals(uri.scheme, ignoreCase = true)) return null
        return try {
            URI("https", uri.userInfo, uri.host, uri.port, uri.path, uri.query, uri.fragment).toString()
        } catch (e: Exception) {
            null
        }
    }

    private fun probeOnce(url: String): MediaInfo {
        val uri = URI(url)
        val isStream = Detector.classify(url) == LinkKind.HLS

        // Range GET first: one request yields type + total size
        // (Content-Range) and dodges servers that refuse HEAD.
        // The body is never read — headers only.
        var conn = open(url, head = false, range = true)
        var code = conn.responseCode
        if (code == HttpURLConnection.HTTP_NOT_IMPLEMENTED ||
            code == HttpURLConnection.HTTP_BAD_METHOD ||
            code == HttpURLConnection.HTTP_FORBIDDEN
        ) {
            conn.disconnect()
            conn = open(url, head = true)
            code = conn.responseCode
        }
        if (code == HttpURLConnection.HTTP_FORBIDDEN) {
            // Last try: plain GET, headers only (body never read).
            conn.disconnect()
            conn = open(url, head = false, range = false)
            code = conn.responseCode
        }
        try {
            if (code !in 200..299) throw IOException("HTTP $code")
            val contentType = conn.contentType
            var size = conn.contentLengthLong.takeIf { it > 0 }
            if (size == null) {
                size = totalFromContentRange(conn.getHeaderField("Content-Range"))
            }

            val headerFilename = filenameFromContentDisposition(conn.getHeaderField("Content-Disposition"))
            val title = sanitizeFilename(headerFilename ?: filenameFromUrl(url) ?: "file")

            val ext = when {
                isStream -> pathExtension(uri.path) ?: "m3u8"
                else -> pathExtension(uri.path) ?: extFromContentType(contentType) ?: ""
            }
            val kind = if (isStream) "video" else kindFor(contentType, ext)
            val format = FormatInfo(
                formatId = "direct",
                label = if (isStream) "stream" else ext.ifBlank { kind }.uppercase(),
                ext = ext,
                resolution = null,
                fileSize = size,
                kind = kind,
            )
            return MediaInfo(
                sourceUrl = url,
                extractor = if (isStream) "HLS stream" else "Direct file",
                title = title,
                thumbnail = null,
                durationSec = null,
                uploader = uri.host,
                isPlaylist = false,
                entryCount = null,
                formats = listOf(format),
            )
        } finally {
            conn.disconnect()
        }
    }

    private fun open(url: String, head: Boolean, range: Boolean = false): HttpURLConnection {
        val conn = URL(url).openConnection() as HttpURLConnection
        conn.connectTimeout = TIMEOUT_MS
        conn.readTimeout = TIMEOUT_MS
        conn.instanceFollowRedirects = true
        conn.requestMethod = if (head) "HEAD" else "GET"
        conn.setRequestProperty("User-Agent", USER_AGENT)
        conn.setRequestProperty("Accept", "*/*")
        conn.setRequestProperty("Accept-Language", "en-US,en;q=0.9")
        if (range) conn.setRequestProperty("Range", "bytes=0-0")
        return conn
    }

    // --- Pure helpers (JVM unit-tested, no Android APIs) ---

    /** Display-safe name: no path separators/control chars, capped length. S4 reuses this for real saves. */
    fun sanitizeFilename(name: String): String {
        val cleaned = name.map { ch ->
            if (ch == '/' || ch == '\\' || ch.isISOControl()) '_' else ch
        }.joinToString("").trim().trim('.')
        return cleaned.take(120).ifBlank { "file" }
    }

    /** RFC 5987 `filename*` preferred; plain `filename=` fallback. */
    fun filenameFromContentDisposition(header: String?): String? {
        if (header.isNullOrBlank()) return null
        val star = Regex("""filename\*=\s*(?:UTF-8'')?([^;]+)""", RegexOption.IGNORE_CASE).find(header)
        if (star != null) {
            return try {
                URLDecoder.decode(star.groupValues[1].trim().trim('"'), "UTF-8")
            } catch (e: Exception) {
                null
            }
        }
        val plain = Regex("""filename=\s*"?([^";]+)"?""", RegexOption.IGNORE_CASE).find(header)
        return plain?.groupValues?.get(1)?.trim()
    }

    fun filenameFromUrl(url: String): String? {
        val path = try {
            URI(url).path
        } catch (e: Exception) {
            null
        } ?: return null
        val last = path.substringAfterLast('/').trim()
        if (last.isBlank()) return null
        return try {
            if (last.contains('%')) URLDecoder.decode(last, StandardCharsets.UTF_8.name()) else last
        } catch (e: Exception) {
            last
        }
    }

    fun pathExtension(path: String?): String? {
        val last = path?.substringAfterLast('/') ?: return null
        val dot = last.lastIndexOf('.')
        if (dot <= 0 || dot == last.length - 1) return null
        return last.substring(dot + 1).lowercase().takeIf { ext -> ext.all { it.isLetterOrDigit() } }
    }

    fun extFromContentType(contentType: String?): String? {
        val base = contentType?.substringBefore(';')?.trim()?.lowercase() ?: return null
        val subtype = base.substringAfter('/', "")
        if (subtype.isBlank()) return null
        val cleaned = subtype.substringBefore('+').removePrefix("x-").filter { it.isLetterOrDigit() }
        if (cleaned.isBlank()) return null
        return if (base.startsWith("audio/") && cleaned == "mpeg") "mp3" else cleaned
    }

    fun kindFor(contentType: String?, ext: String?): String {
        val type = contentType?.substringBefore(';')?.trim()?.lowercase().orEmpty()
        return when {
            type.startsWith("video/") -> "video"
            type.startsWith("audio/") -> "audio"
            type.startsWith("image/") -> "image"
            ext != null && ext in AUDIO_EXTS -> "audio"
            ext != null && ext in IMAGE_EXTS -> "image"
            ext != null && ext in VIDEO_EXTS -> "video"
            else -> "file"
        }
    }

    /** `bytes 0-0/12345` -> 12345; `*` or junk -> null. */
    fun totalFromContentRange(header: String?): Long? {
        if (header.isNullOrBlank()) return null
        val total = header.substringAfterLast('/').trim()
        if (total == "*") return null
        return total.toLongOrNull()
    }

}
