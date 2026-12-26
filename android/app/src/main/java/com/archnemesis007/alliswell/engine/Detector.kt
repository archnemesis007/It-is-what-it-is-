package com.archnemesis007.alliswell.engine

import java.net.URI

enum class LinkKind { DIRECT_FILE, HLS, WEB_PAGE, INVALID }

/**
 * Pure classifier (no Android APIs — unit-testable on JVM).
 * Security rule: only http/https; everything else is invalid (ANDROID_PLAN §11).
 */
object Detector {
    private val directExts = listOf(
        ".mp4", ".mkv", ".webm", ".mov", ".mp3", ".m4a", ".ogg", ".wav",
        ".jpg", ".jpeg", ".png", ".webp", ".gif",
        ".pdf", ".zip", ".apk", ".txt",
    )

    fun classify(raw: String): LinkKind {
        val url = raw.trim()
        if (url.isEmpty()) return LinkKind.INVALID
        val uri = try {
            URI(url)
        } catch (e: Exception) {
            return LinkKind.INVALID
        }
        val scheme = uri.scheme?.lowercase()
        if (scheme != "http" && scheme != "https") return LinkKind.INVALID
        val path = uri.path?.lowercase().orEmpty()
        return when {
            path.endsWith(".m3u8") || path.endsWith(".mpd") -> LinkKind.HLS
            directExts.any { path.endsWith(it) } -> LinkKind.DIRECT_FILE
            else -> LinkKind.WEB_PAGE
        }
    }
}
