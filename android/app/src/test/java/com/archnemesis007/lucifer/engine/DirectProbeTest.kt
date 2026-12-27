package com.archnemesis007.lucifer.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class DirectProbeTest {

    @Test
    fun sanitizeStripsPathsAndControls() {
        assertEquals("a_b_c.mp4", DirectProbe.sanitizeFilename("a/b\\c.mp4"))
        assertEquals("file", DirectProbe.sanitizeFilename("   "))
        assertEquals("file", DirectProbe.sanitizeFilename("..."))
    }

    @Test
    fun dispositionFilename() {
        assertEquals(
            "my movie.mp4",
            DirectProbe.filenameFromContentDisposition("attachment; filename*=UTF-8''my%20movie.mp4")
        )
        assertEquals(
            "report.pdf",
            DirectProbe.filenameFromContentDisposition("attachment; filename=\"report.pdf\"")
        )
        assertNull(DirectProbe.filenameFromContentDisposition(null))
        assertNull(DirectProbe.filenameFromContentDisposition("attachment"))
    }

    @Test
    fun urlFilenameAndExtension() {
        assertEquals("BigBuckBunny.mp4", DirectProbe.filenameFromUrl("https://example.com/v/BigBuckBunny.mp4"))
        assertEquals("mp4", DirectProbe.pathExtension("/v/BigBuckBunny.MP4"))
        assertNull(DirectProbe.pathExtension("/v/noext"))
        assertNull(DirectProbe.pathExtension(null))
    }

    @Test
    fun contentTypeMapping() {
        assertEquals("mp3", DirectProbe.extFromContentType("audio/mpeg"))
        assertEquals("svg", DirectProbe.extFromContentType("image/svg+xml; charset=utf-8"))
        assertEquals("matroska", DirectProbe.extFromContentType("video/x-matroska"))
        assertNull(DirectProbe.extFromContentType(null))

        assertEquals("video", DirectProbe.kindFor("video/mp4", null))
        assertEquals("audio", DirectProbe.kindFor(null, "flac"))
        assertEquals("image", DirectProbe.kindFor("image/png", null))
        assertEquals("file", DirectProbe.kindFor("application/pdf", "pdf"))
    }

    @Test
    fun contentRangeTotal() {
        assertEquals(12345L, DirectProbe.totalFromContentRange("bytes 0-0/12345"))
        assertNull(DirectProbe.totalFromContentRange("bytes 0-0/*"))
        assertNull(DirectProbe.totalFromContentRange(null))
        assertNull(DirectProbe.totalFromContentRange("garbage"))
    }
}
