package com.archnemesis007.lucifer.download

import org.junit.Assert.assertEquals
import org.junit.Test

class MediaStoreSaverTest {

    @Test
    fun displayNameEnsuresExtension() {
        assertEquals("My Video.mp4", MediaStoreSaver.displayName("My Video", "mp4"))
        assertEquals("My Video.mp4", MediaStoreSaver.displayName("My Video.mp4", "mp4"))
        assertEquals("notes", MediaStoreSaver.displayName("notes", ""))
    }

    @Test
    fun mimeMapping() {
        assertEquals("video/mp4", MediaStoreSaver.mimeForExt("mp4", "video"))
        assertEquals("audio/mpeg", MediaStoreSaver.mimeForExt("mp3", "audio"))
        assertEquals("image/jpeg", MediaStoreSaver.mimeForExt("jpg", "image"))
        assertEquals("application/pdf", MediaStoreSaver.mimeForExt("pdf", "file"))
        assertEquals("video/*", MediaStoreSaver.mimeForExt("", "video"))
    }
}
