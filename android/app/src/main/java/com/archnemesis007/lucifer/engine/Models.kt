package com.archnemesis007.lucifer.engine

// Core models shared by every extractor (docs/WORKFLOW_GUIDE.md §6, in Kotlin).
data class FormatInfo(
    val formatId: String,
    val label: String,
    val ext: String,
    val resolution: String?,
    val fileSize: Long?,
    val kind: String, // "video" | "audio" | "image" | "file"
    val isMuxed: Boolean = false, // audio+video in one file (preferred single download)
)

data class MediaInfo(
    val sourceUrl: String,
    val extractor: String,
    val title: String,
    val thumbnail: String?,
    val durationSec: Int?,
    val uploader: String?,
    val isPlaylist: Boolean,
    val entryCount: Int?,
    val formats: List<FormatInfo>,
    val subtitles: List<SubtitleInfo> = emptyList(),
    val recommendedFormatId: String? = null,
    val entries: List<PlaylistEntryInfo> = emptyList(),
)

data class SubtitleInfo(
    val lang: String,
    val name: String,
    val ext: String,
)

data class PlaylistEntryInfo(
    val title: String,
    val url: String,
    val durationSec: Int?,
)

interface Extractor {
    val name: String
    fun detect(url: String): Boolean
    fun extract(url: String): MediaInfo
}
