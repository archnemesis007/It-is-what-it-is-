package com.archnemesis007.lucifer.download

import androidx.compose.runtime.mutableStateListOf
import com.yausername.youtubedl_android.YoutubeDL
import java.util.Collections

/**
 * In-memory download queue (Room history is S6). Compose snapshot state,
 * safe to mutate from IO threads. Sequential runner lives in DownloadService.
 */
object DownloadQueue {
    val items = mutableStateListOf<DownloadItem>()
    private val cancelledIds = Collections.synchronizedSet(HashSet<String>())
    private val pausedIds = Collections.synchronizedSet(HashSet<String>())

    fun enqueue(item: DownloadItem) {
        cancelledIds.remove(item.id)
        items.add(item)
    }

    fun cancel(id: String) {
        cancelledIds.add(id)
        pausedIds.remove(id)
        update(id) { it.copy(status = DownloadStatus.CANCELLED) }
        // If this item is the running yt-dlp task, stop its process now;
        // the runner checks the flag and cleans up partial files.
        YoutubeDL.destroyProcessById(DownloadRunner.PROCESS_ID)
    }

    fun isCancelled(id: String): Boolean = cancelledIds.contains(id)

    fun pause(id: String) {
        pausedIds.add(id)
        val current = items.firstOrNull { it.id == id } ?: return
        if (current.status == DownloadStatus.QUEUED) {
            update(id) { it.copy(status = DownloadStatus.PAUSED) }
        }
        // Running extractor: kill the process (partial temp file is kept for -c resume).
        // Running direct: the copy loop sees the flag between chunks.
        YoutubeDL.destroyProcessById(DownloadRunner.PROCESS_ID)
    }

    fun resume(id: String) {
        pausedIds.remove(id)
        cancelledIds.remove(id)
        update(id) { it.copy(status = DownloadStatus.QUEUED) }
    }

    fun isPaused(id: String): Boolean = pausedIds.contains(id)

    fun markPaused(id: String) = update(id) { it.copy(status = DownloadStatus.PAUSED) }

    /** Moves a QUEUED item up/down past other QUEUED items (runner takes the first QUEUED). */
    fun move(id: String, direction: Int) {
        val index = items.indexOfFirst { it.id == id }
        if (index < 0) return
        var target = index + direction
        while (target in items.indices && items[target].status != DownloadStatus.QUEUED) {
            target += direction
        }
        if (target !in items.indices) return
        val tmp = items[index]
        items[index] = items[target]
        items[target] = tmp
    }

    fun clearFinished() {
        items.removeAll {
            it.status == DownloadStatus.DONE ||
                it.status == DownloadStatus.FAILED ||
                it.status == DownloadStatus.CANCELLED
        }
    }

    fun nextQueued(): DownloadItem? = items.firstOrNull { it.status == DownloadStatus.QUEUED }

    fun update(id: String, transform: (DownloadItem) -> DownloadItem) {
        val index = items.indexOfFirst { it.id == id }
        if (index >= 0) items[index] = transform(items[index])
    }

    fun markRunning(id: String) = update(id) { it.copy(status = DownloadStatus.RUNNING) }

    fun markDone(id: String, uri: String?) =
        update(id) { it.copy(status = DownloadStatus.DONE, progress = 1f, savedUri = uri) }

    fun markFailed(id: String, error: String?) =
        update(id) { it.copy(status = DownloadStatus.FAILED, error = error) }

    fun markCancelled(id: String) = update(id) { it.copy(status = DownloadStatus.CANCELLED) }
}
