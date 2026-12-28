package com.archnemesis007.lucifer.engine

/**
 * Pure format cleanup (JVM unit-tested): drop storyboards, dedupe by id,
 * best-first order (video by height desc, then audio, image, file;
 * larger size first within the same height), and the Recommended pick.
 */
object FormatSort {

    fun cleanAndSort(input: List<FormatInfo>): List<FormatInfo> =
        input.filterNot { it.ext.equals("mhtml", ignoreCase = true) }
            .distinctBy { it.formatId }
            .sortedWith(
                compareBy<FormatInfo> { kindRank(it.kind) }
                    .thenByDescending { heightOf(it) }
                    .thenByDescending { it.fileSize ?: -1L }
            )

    /** Best muxed (audio+video) at <=1080p, else best muxed, else best video, else first. Input must be sorted. */
    fun recommendedId(formats: List<FormatInfo>): String? {
        val muxedHd = formats.firstOrNull { it.isMuxed && heightOf(it) in 1..1080 }
        val muxed = formats.firstOrNull { it.isMuxed }
        val video = formats.firstOrNull { it.kind == "video" }
        return (muxedHd ?: muxed ?: video ?: formats.firstOrNull())?.formatId
    }

    private fun kindRank(kind: String): Int = when (kind) {
        "video" -> 0
        "audio" -> 1
        "image" -> 2
        else -> 3
    }

    private fun heightOf(f: FormatInfo): Int =
        f.resolution?.substringAfter('x')?.toIntOrNull() ?: 0
}
