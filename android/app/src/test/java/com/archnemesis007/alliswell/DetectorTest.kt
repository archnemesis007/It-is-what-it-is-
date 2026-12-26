package com.archnemesis007.alliswell

import com.archnemesis007.alliswell.engine.Detector
import com.archnemesis007.alliswell.engine.LinkKind
import org.junit.Assert.assertEquals
import org.junit.Test

class DetectorTest {
    @Test
    fun directFileWithQuery() {
        assertEquals(LinkKind.DIRECT_FILE, Detector.classify("https://example.com/a/b.mp4?x=1"))
        assertEquals(LinkKind.DIRECT_FILE, Detector.classify("https://example.com/notes.pdf"))
    }

    @Test
    fun hlsStreams() {
        assertEquals(LinkKind.HLS, Detector.classify("https://example.com/master.m3u8"))
        assertEquals(LinkKind.HLS, Detector.classify("https://example.com/manifest.mpd"))
    }

    @Test
    fun webPage() {
        assertEquals(LinkKind.WEB_PAGE, Detector.classify("https://www.youtube.com/watch?v=aqz-KE-bpKQ"))
    }

    @Test
    fun invalidInputs() {
        assertEquals(LinkKind.INVALID, Detector.classify(""))
        assertEquals(LinkKind.INVALID, Detector.classify("file:///etc/passwd"))
        assertEquals(LinkKind.INVALID, Detector.classify("ftp://example.com/file.mp4"))
        assertEquals(LinkKind.INVALID, Detector.classify("not a url"))
    }
}
