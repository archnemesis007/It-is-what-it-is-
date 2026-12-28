package com.archnemesis007.lucifer.download

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class DownloadQueueTest {

    @Before
    fun reset() {
        DownloadQueue.items.clear()
    }

    private fun item(id: String, status: DownloadStatus = DownloadStatus.QUEUED) = DownloadItem(
        id = id,
        title = id,
        url = "https://example.com/$id.mp4",
        status = status,
    )

    private fun ids() = DownloadQueue.items.map { it.id }

    @Test
    fun moveSwapsQueuedOrder() {
        DownloadQueue.enqueue(item("a"))
        DownloadQueue.enqueue(item("b"))
        DownloadQueue.enqueue(item("c"))

        DownloadQueue.move("c", -1)
        assertEquals(listOf("a", "c", "b"), ids())

        DownloadQueue.move("a", 1)
        assertEquals(listOf("c", "a", "b"), ids())
    }

    @Test
    fun moveAtEndsIsNoOp() {
        DownloadQueue.enqueue(item("a"))
        DownloadQueue.enqueue(item("b"))

        DownloadQueue.move("a", -1)
        DownloadQueue.move("b", 1)
        assertEquals(listOf("a", "b"), ids())
    }

    @Test
    fun pauseQueuedThenResume() {
        DownloadQueue.enqueue(item("a"))

        DownloadQueue.pause("a")
        assertEquals(DownloadStatus.PAUSED, DownloadQueue.items[0].status)
        assertTrue(DownloadQueue.isPaused("a"))

        DownloadQueue.resume("a")
        assertEquals(DownloadStatus.QUEUED, DownloadQueue.items[0].status)
        assertFalse(DownloadQueue.isPaused("a"))
    }

    @Test
    fun clearFinishedRemovesOnlyFinished() {
        DownloadQueue.enqueue(item("a", DownloadStatus.DONE))
        DownloadQueue.enqueue(item("b", DownloadStatus.QUEUED))
        DownloadQueue.enqueue(item("c", DownloadStatus.FAILED))

        DownloadQueue.clearFinished()
        assertEquals(listOf("b"), ids())
    }
}
