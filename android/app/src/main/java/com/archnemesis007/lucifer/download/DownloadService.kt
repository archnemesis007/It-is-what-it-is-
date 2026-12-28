package com.archnemesis007.lucifer.download

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import com.archnemesis007.lucifer.MainActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Foreground download service: drains DownloadQueue one item at a time,
 * posts progress notifications, stops itself when the queue is empty.
 * (Pause/reorder/priority are S4 step 2.)
 */
class DownloadService : Service() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var runningJob: Job? = null
    private var lastNotifyAt = 0L

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ensureChannel()
        startForegroundCompat(buildNotification("Downloads", "Starting…", -1f))
        if (runningJob?.isActive != true) {
            runningJob = scope.launch { drainQueue() }
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }

    private suspend fun drainQueue() {
        while (true) {
            val item = DownloadQueue.nextQueued() ?: break
            DownloadQueue.markRunning(item.id)
            notifyNow(item.title, "Downloading", item.progress)
            try {
                val uri = withContext(Dispatchers.IO) {
                    DownloadRunner.execute(
                        applicationContext,
                        item,
                        isCancelled = { DownloadQueue.isCancelled(item.id) },
                        isPaused = { DownloadQueue.isPaused(item.id) },
                        onTargetUri = { uri ->
                            DownloadQueue.update(item.id) { it.copy(targetUri = uri) }
                        },
                        onProgress = { percent, downloaded, total ->
                            DownloadQueue.update(item.id) {
                                it.copy(progress = percent, downloadedBytes = downloaded, totalBytes = total)
                            }
                            notifyThrottled(item.title, percent, downloaded, total)
                        },
                    )
                }
                if (DownloadQueue.isCancelled(item.id)) {
                    MediaStoreSaver.discardUri(applicationContext, uri)
                    DownloadQueue.markCancelled(item.id)
                } else {
                    DownloadQueue.markDone(item.id, uri)
                }
            } catch (e: DownloadPausedException) {
                DownloadQueue.markPaused(item.id)
            } catch (e: DownloadCancelledException) {
                DownloadQueue.markCancelled(item.id)
            } catch (e: Exception) {
                if (DownloadQueue.isCancelled(item.id)) {
                    DownloadQueue.markCancelled(item.id)
                } else {
                    DownloadQueue.markFailed(item.id, e.message)
                }
            }
        }
        stopForeground(STOP_FOREGROUND_DETACH)
        stopSelf()
    }

    private fun ensureChannel() {
        val manager = getSystemService(NotificationManager::class.java) ?: return
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Downloads",
            NotificationManager.IMPORTANCE_LOW,
        ).apply {
            description = "Download progress"
        }
        manager.createNotificationChannel(channel)
    }

    private fun startForegroundCompat(notification: Notification) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun buildNotification(title: String, text: String, progress: Float): Notification {
        val openIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle(title)
            .setContentText(text)
            .setContentIntent(openIntent)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
        if (progress >= 0f) {
            builder.setProgress(100, (progress * 100).toInt().coerceIn(0, 100), false)
        } else {
            builder.setProgress(0, 0, true)
        }
        return builder.build()
    }

    private fun notifyNow(title: String, text: String, progress: Float) {
        lastNotifyAt = System.currentTimeMillis()
        val manager = getSystemService(NotificationManager::class.java) ?: return
        manager.notify(NOTIFICATION_ID, buildNotification(title, text, progress.coerceAtLeast(0f)))
    }

    private fun notifyThrottled(title: String, progress: Float, downloaded: Long, total: Long) {
        val now = System.currentTimeMillis()
        if (now - lastNotifyAt < 1000) return
        lastNotifyAt = now
        val text = when {
            progress < 0f && downloaded > 0 -> "${downloaded / (1024 * 1024)} MB downloaded"
            progress >= 0f -> "${(progress * 100).toInt().coerceIn(0, 100)}%"
            else -> "Downloading…"
        }
        val manager = getSystemService(NotificationManager::class.java) ?: return
        manager.notify(NOTIFICATION_ID, buildNotification(title, text, progress))
    }

    companion object {
        private const val CHANNEL_ID = "downloads"
        private const val NOTIFICATION_ID = 41

        fun start(context: Context) {
            context.startForegroundService(Intent(context, DownloadService::class.java))
        }
    }
}
