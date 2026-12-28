package com.archnemesis007.lucifer.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Card
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.archnemesis007.lucifer.download.DownloadItem
import com.archnemesis007.lucifer.download.DownloadQueue
import com.archnemesis007.lucifer.download.DownloadStatus
import com.archnemesis007.lucifer.download.DownloadService
import com.archnemesis007.lucifer.download.MediaStoreSaver

@Composable
fun DownloadScreen(onCancel: (String) -> Unit) {
    val items = DownloadQueue.items
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(20.dp),
    ) {
        Row(modifier = Modifier.fillMaxWidth()) {
            Text(
                "Download",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.weight(1f),
            )
            if (items.any {
                    it.status == DownloadStatus.DONE ||
                        it.status == DownloadStatus.FAILED ||
                        it.status == DownloadStatus.CANCELLED
                }
            ) {
                TextButton(onClick = { DownloadQueue.clearFinished() }) { Text("Clear finished") }
            }
        }
        Spacer(Modifier.height(16.dp))
        if (items.isEmpty()) {
            Text(
                "No downloads yet.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        } else {
            LazyColumn(modifier = Modifier.fillMaxSize()) {
                items(items = items, key = { it.id }) { item ->
                    DownloadRow(item = item, onCancel = onCancel)
                }
            }
        }
    }
}

@Composable
private fun DownloadRow(item: DownloadItem, onCancel: (String) -> Unit) {
    val context = LocalContext.current
    Card(modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp)) {
        Column(Modifier.padding(16.dp)) {
            Text(
                item.title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                maxLines = 2,
            )
            Spacer(Modifier.height(8.dp))
            when (item.status) {
                DownloadStatus.QUEUED -> Row {
                    Text(
                        "Queued",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.weight(1f).padding(top = 8.dp),
                    )
                    TextButton(onClick = { DownloadQueue.move(item.id, -1) }) { Text("↑") }
                    TextButton(onClick = { DownloadQueue.move(item.id, 1) }) { Text("↓") }
                }
                DownloadStatus.RUNNING -> {
                    if (item.progress >= 0f) {
                        LinearProgressIndicator(
                            progress = { item.progress },
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Text(
                            "${(item.progress * 100).toInt().coerceIn(0, 100)}%",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(top = 6.dp),
                        )
                    } else {
                        LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                        if (item.downloadedBytes > 0) {
                            Text(
                                "${item.downloadedBytes / (1024 * 1024)} MB downloaded",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(top = 6.dp),
                            )
                        }
                    }
                    Row {
                        TextButton(onClick = { DownloadQueue.pause(item.id) }) { Text("Pause") }
                        TextButton(onClick = { onCancel(item.id) }) { Text("Cancel") }
                    }
                }
                DownloadStatus.DONE -> Row {
                    Text(
                        "Done",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(top = 8.dp),
                    )
                    item.savedUri?.let { uri ->
                        TextButton(onClick = {
                            try {
                                val intent = Intent(Intent.ACTION_VIEW).apply {
                                    setDataAndType(Uri.parse(uri), MediaStoreSaver.mimeForExt(item.ext, item.kind))
                                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                                }
                                context.startActivity(intent)
                            } catch (e: Exception) {
                                // No viewer app for this type — file stays in its folder.
                            }
                        }) { Text("Open") }
                    }
                }
                DownloadStatus.PAUSED -> {
                    Text(
                        "Paused",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Row {
                        TextButton(onClick = {
                            DownloadQueue.resume(item.id)
                            DownloadService.start(context)
                        }) { Text("Resume") }
                        TextButton(onClick = { onCancel(item.id) }) { Text("Cancel") }
                    }
                }
                DownloadStatus.FAILED -> Text(
                    item.error ?: "Failed",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error,
                )
                DownloadStatus.CANCELLED -> Text(
                    "Cancelled",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}
