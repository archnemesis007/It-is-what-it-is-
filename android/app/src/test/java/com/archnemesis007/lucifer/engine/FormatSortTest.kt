package com.archnemesis007.lucifer.engine

import org.junit.Assert.assertEquals
import org.junit.Test

class FormatSortTest {

    private fun f(id: String, kind: String, height: Int, ext: String = "mp4", muxed: Boolean = false) =
        FormatInfo(
            formatId = id,
            label = "${height}p",
            ext = ext,
            resolution = if (height > 0) "1920x$height" else null,
            fileSize = null,
            kind = kind,
            isMuxed = muxed,
        )

    @Test
    fun sortsVideoByHeightThenAudio() {
        val sorted = FormatSort.cleanAndSort(
            listOf(
                f("a-low", "audio", 0, "m4a"),
                f("v720", "video", 720),
                f("v1080", "video", 1080),
                f("v360", "video", 360),
            )
        )
        assertEquals(listOf("v1080", "v720", "v360", "a-low"), sorted.map { it.formatId })
    }

    @Test
    fun dropsStoryboardsAndDuplicates() {
        val sorted = FormatSort.cleanAndSort(
            listOf(
                f("sb0", "image", 90, "mhtml"),
                f("v1", "video", 720),
                f("v1", "video", 720),
            )
        )
        assertEquals(listOf("v1"), sorted.map { it.formatId })
    }

    @Test
    fun recommendedPrefersMuxedAt1080OrBelow() {
        val sorted = FormatSort.cleanAndSort(
            listOf(
                f("v4k", "video", 2160, muxed = true),
                f("v1080", "video", 1080, muxed = true),
                f("v720v", "video", 720), // video-only
                f("a1", "audio", 0, "m4a"),
            )
        )
        assertEquals("v1080", FormatSort.recommendedId(sorted))
    }

    @Test
    fun recommendedFallsBackToBestVideo() {
        val sorted = FormatSort.cleanAndSort(
            listOf(
                f("v720", "video", 720),
                f("v1080", "video", 1080),
            )
        )
        assertEquals("v1080", FormatSort.recommendedId(sorted))
    }
}
