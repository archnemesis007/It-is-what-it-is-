package com.archnemesis007.lucifer

import com.archnemesis007.lucifer.engine.Detector
import com.archnemesis007.lucifer.engine.LinkKind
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

    @Test
    fun hardening() {
        // No host / embedded credentials -> invalid (§11).
        assertEquals(LinkKind.INVALID, Detector.classify("https:///no-host.mp4"))
        assertEquals(LinkKind.INVALID, Detector.classify("https://user:pass@example.com/a.mp4"))
        // New direct extensions, case-insensitive, query-proof.
        assertEquals(LinkKind.DIRECT_FILE, Detector.classify("https://example.com/pic.HEIC"))
        assertEquals(LinkKind.DIRECT_FILE, Detector.classify("https://example.com/song.flac"))
        assertEquals(LinkKind.DIRECT_FILE, Detector.classify("https://example.com/clip.m4v?token=abc"))
        assertEquals(LinkKind.HLS, Detector.classify("https://example.com/live.m3u8?token=abc"))
    }
}
