package com.archnemesis007.lucifer.ui

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.archnemesis007.lucifer.download.DownloadItem
import com.archnemesis007.lucifer.download.DownloadQueue
import com.archnemesis007.lucifer.download.DownloadService
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import coil.compose.AsyncImage
import com.archnemesis007.lucifer.engine.MediaInfo
import java.util.UUID
import com.archnemesis007.lucifer.ui.theme.AccentGradient

@Composable
fun PickerScreen(media: MediaInfo?, onBack: () -> Unit, onDownloadStarted: () -> Unit = {}) {
    var selectedFormatId by remember(media?.sourceUrl) {
        mutableStateOf(media?.recommendedFormatId ?: media?.formats?.firstOrNull()?.formatId ?: "")
    }
    val chosenSubtitleLang = media?.subtitles?.firstOrNull { it.lang.startsWith("en") }?.lang
        ?: media?.subtitles?.firstOrNull()?.lang ?: ""
    var embedSubtitles by remember(media?.sourceUrl) { mutableStateOf(false) }
    val context = LocalContext.current
    val notifyPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    if (media == null) {
        Column(Modifier.padding(20.dp)) {
            TextButton(onClick = onBack) { Text("← Back") }
            Spacer(Modifier.height(12.dp))
            Text("No link analyzed yet.", style = MaterialTheme.typography.titleMedium)
        }
        return
    }

    // LazyColumn: YouTube can return 30-60 formats. A scrollable Column would
    // compose every card at once; LazyColumn composes only the visible ones.
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 20.dp),
    ) {
        item {
            TextButton(onClick = onBack) { Text("← Back") }
        }
        item { Spacer(Modifier.height(8.dp)) }
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(180.dp)
                    .background(MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.shapes.large),
            ) {
                if (media.thumbnail != null) {
                    AsyncImage(
                        model = media.thumbnail,
                        contentDescription = null,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize().clip(MaterialTheme.shapes.large),
                    )
                } else {
                    Text(
                        media.extractor,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(16.dp),
                    )
                }
            }
        }
        item { Spacer(Modifier.height(16.dp)) }
        item {
            Text(media.title, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        }
        media.uploader?.let { uploader ->
            item {
                Text(uploader, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        if (media.subtitles.isNotEmpty()) {
            item {
                Text(
                    "Subtitles: " + media.subtitles.take(8).joinToString(", ") { it.lang },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        item { Spacer(Modifier.height(18.dp)) }
        item {
            Text(
                if (media.isPlaylist) "Videos in playlist" else "Choose format",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
            )
        }
        item { Spacer(Modifier.height(10.dp)) }
        if (media.isPlaylist) {
            items(items = media.entries, key = { e -> e.url + "|" + e.title }) { e ->
                Card(modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp)) {
                    Column(Modifier.padding(16.dp)) {
                        Text(e.title, fontWeight = FontWeight.Bold)
                        e.durationSec?.let { d ->
                            Text(
                                "${d / 60}:${(d % 60).toString().padStart(2, '0')}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
        }
        items(
            items = media.formats,
            key = { f -> "${f.formatId}|${f.label}|${f.ext}|${f.resolution}|${f.kind}|${f.fileSize}" },
        ) { f ->
            val selected = f.formatId == selectedFormatId
            Card(
                modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp).clickable { selectedFormatId = f.formatId },
                border = if (selected) BorderStroke(2.dp, MaterialTheme.colorScheme.primary) else null,
            ) {
                Column(Modifier.padding(16.dp)) {
                    Text(
                        listOf(
                            f.label,
                            f.ext,
                            if (f.formatId == media.recommendedFormatId) "Recommended" else "",
                            if (selected) "Selected" else "",
                        )
                            .filter { it.isNotBlank() }
                            .joinToString(" · "),
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        listOfNotNull(f.resolution, formatSize(f.fileSize), f.kind).joinToString(" · "),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
        if (!media.isPlaylist && media.subtitles.isNotEmpty()) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = embedSubtitles, onCheckedChange = { embedSubtitles = it })
                    Text(
                        "Embed subtitles ($chosenSubtitleLang)",
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }
            }
        }
        item {
            Column {
                Spacer(Modifier.height(8.dp))
                Button(
                    onClick = {
                        if (media.isPlaylist) {
                            media.entries.forEach { entry ->
                                DownloadQueue.enqueue(
                                    DownloadItem(
                                        id = UUID.randomUUID().toString(),
                                        title = entry.title,
                                        url = entry.url,
                                        formatId = "",
                                        ext = "",
                                        kind = "video",
                                        direct = false,
                                        embedSubtitles = embedSubtitles,
                                        subtitleLang = chosenSubtitleLang,
                                    )
                                )
                            }
                            if (media.entries.isNotEmpty()) {
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                                    ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                                ) {
                                    notifyPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                                }
                                context.startForegroundService(Intent(context, DownloadService::class.java))
                                onDownloadStarted()
                            }
                        } else {
                        val format = media.formats.firstOrNull { it.formatId == selectedFormatId }
                            ?: media.formats.firstOrNull()
                        if (format != null) {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                                ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                            ) {
                                notifyPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                            }
                            val isDirectFile = media.extractor == "Direct file" && !media.isPlaylist
                            DownloadQueue.enqueue(
                                DownloadItem(
                                    id = UUID.randomUUID().toString(),
                                    title = media.title,
                                    url = media.sourceUrl,
                                    formatId = if (isDirectFile) "" else format.formatId,
                                    ext = format.ext,
                                    kind = format.kind,
                                    direct = isDirectFile,
                                    muxed = format.isMuxed,
                                    embedSubtitles = embedSubtitles,
                                    subtitleLang = chosenSubtitleLang,
                                )
                            )
                            context.startForegroundService(Intent(context, DownloadService::class.java))
                            onDownloadStarted()
                        }
                        }
                    },
                    enabled = (media.isPlaylist && media.entries.isNotEmpty()) || selectedFormatId.isNotBlank(),
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = androidx.compose.ui.graphics.Color.Transparent),
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(AccentGradient, CircleShape),
                ) {
                    Text(
                        if (media.isPlaylist) "Download all" else "Download",
                        fontWeight = FontWeight.Bold,
                    )
                }
                Text(
                    "Saves to the Lucifer folder in Movies, Music, Pictures, or Downloads.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(top = 12.dp),
                )
            }
        }
    }
}

private fun formatSize(bytes: Long?): String {
    if (bytes == null || bytes <= 0) return "size unknown"
    val kb = bytes / 1024
    return if (kb < 1024) "$kb KB" else "${kb / 1024} MB"
}
