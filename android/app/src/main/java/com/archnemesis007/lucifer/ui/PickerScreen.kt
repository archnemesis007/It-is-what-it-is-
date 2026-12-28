package com.archnemesis007.lucifer.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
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
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.archnemesis007.lucifer.engine.MediaInfo
import com.archnemesis007.lucifer.ui.theme.AccentGradient

@Composable
fun PickerScreen(media: MediaInfo?, onBack: () -> Unit) {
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
                Text(
                    media.extractor,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(16.dp),
                )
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
            Card(modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp)) {
                Column(Modifier.padding(16.dp)) {
                    Text(
                        listOf(f.label, f.ext, if (f.formatId == media.recommendedFormatId) "Recommended" else "")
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
        item {
            Column {
                Spacer(Modifier.height(8.dp))
                Button(
                    onClick = { },
                    enabled = false,
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = androidx.compose.ui.graphics.Color.Transparent),
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(AccentGradient, CircleShape),
                ) {
                    Text("Download arrives in S4", fontWeight = FontWeight.Bold)
                }
                Text(
                    "Spike result only — if formats are listed above, the on-device engine works.",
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
