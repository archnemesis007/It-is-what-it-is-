package com.archnemesis007.lucifer.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.archnemesis007.lucifer.engine.Detector
import com.archnemesis007.lucifer.engine.LinkKind
import com.archnemesis007.lucifer.ui.theme.AccentGradient
import java.net.URI

const val SAMPLE_URL = "https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"

@Composable
fun HomeScreen(
    initialUrl: String?,
    analyzing: Boolean,
    error: String?,
    onAnalyze: (String) -> Unit,
) {
    var text by remember(initialUrl) { mutableStateOf(initialUrl ?: "") }
    val clipboard = LocalClipboardManager.current
    var detectedLink by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) {
        val clip = clipboard.getText()?.text?.trim().orEmpty()
        if (clip.isNotEmpty() && Detector.classify(clip) != LinkKind.INVALID) {
            detectedLink = clip
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
    ) {
        Text("Namaste", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text("Save anything.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(20.dp))

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(18.dp)) {
                Text("Paste a link", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text(
                    "Video · audio · photo · file",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    style = MaterialTheme.typography.bodySmall,
                )
                Spacer(Modifier.height(14.dp))
                Row {
                    OutlinedTextField(
                        value = text,
                        onValueChange = { text = it },
                        placeholder = { Text("Paste link") },
                        singleLine = true,
                        shape = CircleShape,
                        modifier = Modifier.weight(1f),
                    )
                    TextButton(onClick = {
                        clipboard.getText()?.text?.let { text = it }
                    }) {
                        Text("Paste")
                    }
                }
                Spacer(Modifier.height(12.dp))
                // Gradient budget: main CTA is one of only two gradient users (with progress ring).
                Button(
                    onClick = { onAnalyze(if (text.isBlank()) SAMPLE_URL else text) },
                    enabled = !analyzing,
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent),
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(AccentGradient, CircleShape),
                ) {
                    Text(if (analyzing) "Analyzing…" else "Analyze", fontWeight = FontWeight.Bold)
                }
            }
        }

        Spacer(Modifier.height(14.dp))
        detectedLink?.let { link ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    val host = try { URI(link).host ?: "link" } catch (e: Exception) { "link" }
                    Text(
                        "Link found: $host",
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.weight(1f),
                    )
                    TextButton(onClick = {
                        text = link
                        detectedLink = null
                    }) { Text("Use") }
                }
            }
            Spacer(Modifier.height(14.dp))
        }
        Card(modifier = Modifier.fillMaxWidth()) {
            Text(
                "Share → Lucifer from any app",
                modifier = Modifier.padding(16.dp),
                style = MaterialTheme.typography.bodyMedium,
            )
        }

        if (error != null) {
            Spacer(Modifier.height(14.dp))
            Card(modifier = Modifier.fillMaxWidth()) {
                Text(
                    "Error: $error",
                    color = MaterialTheme.colorScheme.error,
                    modifier = Modifier.padding(16.dp),
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
        }

        Spacer(Modifier.height(18.dp))
        Text(
            "S1 spike build · engine runs on this phone",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}
