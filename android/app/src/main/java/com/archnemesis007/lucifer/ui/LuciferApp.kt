package com.archnemesis007.lucifer.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalContext
import android.util.Log
import com.archnemesis007.lucifer.BuildConfig
import com.archnemesis007.lucifer.engine.DirectProbe
import com.archnemesis007.lucifer.engine.Detector
import com.archnemesis007.lucifer.engine.LinkKind
import com.archnemesis007.lucifer.download.DownloadQueue
import com.archnemesis007.lucifer.download.DownloadStatus
import com.archnemesis007.lucifer.engine.MediaInfo
import com.archnemesis007.lucifer.engine.YtDlpEngine
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private enum class Screen { HOME, DOWNLOAD, HISTORY, SETTINGS, PICKER }

/** Short, human errors. Raw multi-line yt-dlp stderr stays in logcat only. */
private fun friendlyError(raw: String): String = when {
    raw.contains("Please sign in") || raw.contains("Precondition check failed") ->
        "YouTube asks for sign-in (bot check). Sign-in cookies arrive in S6. Try a non-YouTube link."
    raw.contains("confirm your age") ->
        "Age-restricted video. Sign-in cookies arrive in S6."
    raw.contains("Private video") || raw.contains("This video is private") ->
        "This video is private."
    raw.contains("Video unavailable") || raw.contains("not available in your country") ->
        "Video unavailable (deleted or region-locked)."
    raw.contains("Unsupported URL") ->
        "This link type is not supported yet."
    raw.contains("Unable to resolve host") || raw.contains("Failed to connect") || raw.contains("timed out") ->
        "No connection. Check internet and try again."
    raw.contains("HTTP 404") || raw.contains("HTTP Error 404") ->
        "Link not found (404)."
    raw.contains("HTTP 403") || raw.contains("HTTP Error 403") || raw.contains("403: Forbidden") ->
        "Server refused this link (403). Try another link or site."
    raw.length > 220 -> raw.take(220) + "…"
    else -> raw
}

@Composable
fun LuciferApp(initialUrl: String?) {
    var screen by remember { mutableStateOf(Screen.HOME) }
    var media by remember { mutableStateOf<MediaInfo?>(null) }
    var analyzing by remember { mutableStateOf(false) }
    var analyzeError by remember { mutableStateOf<String?>(null) }
    var engineUpdating by remember { mutableStateOf(false) }
    var engineStatus by remember { mutableStateOf<String?>(null) }

    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("lucifer_ui", android.content.Context.MODE_PRIVATE) }
    var themeChoice by remember { mutableStateOf(prefs.getString("theme", "system") ?: "system") }
    val scope = rememberCoroutineScope()

    fun analyze(url: String) {
        val clean = url.trim()
        if (clean.isEmpty()) return
        val kind = Detector.classify(clean)
        if (kind == LinkKind.INVALID) {
            analyzeError = "Link not supported. Paste an http/https link."
            return
        }
        analyzing = true
        analyzeError = null
        scope.launch {
            try {
                val result = withContext(Dispatchers.IO) {
                    when (kind) {
                        // Direct files/streams: fast probe first (S2); if the
                        // server refuses every probe method, yt-dlp decides.
                        LinkKind.DIRECT_FILE, LinkKind.HLS -> try {
                            DirectProbe.probe(clean)
                        } catch (e: Exception) {
                            Log.w("LuciferApp", "direct probe failed, yt-dlp fallback", e)
                            YtDlpEngine.extractReady(context.applicationContext, clean)
                        }
                        else -> YtDlpEngine.extractReady(context.applicationContext, clean)
                    }
                }
                media = result
                screen = Screen.PICKER
            } catch (e: Exception) {
                analyzeError = friendlyError(e.message ?: e.javaClass.simpleName)
            } finally {
                analyzing = false
            }
        }
    }

    Scaffold(
        bottomBar = {
          Column {
            val active = DownloadQueue.items.firstOrNull {
                it.status == DownloadStatus.RUNNING ||
                    it.status == DownloadStatus.QUEUED ||
                    it.status == DownloadStatus.PAUSED
            }
            if (active != null) {
                Card(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)
                        .clickable { screen = Screen.DOWNLOAD },
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            active.title,
                            style = MaterialTheme.typography.bodySmall,
                            maxLines = 1,
                            modifier = Modifier.weight(1f),
                        )
                        Text(
                            when (active.status) {
                                DownloadStatus.RUNNING ->
                                    if (active.progress >= 0f) "${(active.progress * 100).toInt().coerceIn(0, 100)}%" else "Downloading"
                                DownloadStatus.QUEUED -> "Queued"
                                DownloadStatus.PAUSED -> "Paused"
                                else -> ""
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
            NavigationBar {
                NavigationBarItem(
                    selected = screen == Screen.HOME,
                    onClick = { screen = Screen.HOME },
                    icon = { Text("⌂") },
                    label = { Text("Home") },
                )
                NavigationBarItem(
                    selected = screen == Screen.DOWNLOAD,
                    onClick = { screen = Screen.DOWNLOAD },
                    icon = { Text("↓") },
                    label = { Text("Download") },
                )
                NavigationBarItem(
                    selected = screen == Screen.HISTORY,
                    onClick = { screen = Screen.HISTORY },
                    icon = { Text("↺") },
                    label = { Text("History") },
                )
                NavigationBarItem(
                    selected = screen == Screen.SETTINGS,
                    onClick = { screen = Screen.SETTINGS },
                    icon = { Text("⚙") },
                    label = { Text("Settings") },
                )
            }
          }
        },
    ) { padding ->
        Box(Modifier.padding(padding)) {
            when (screen) {
                Screen.HOME -> HomeScreen(
                    initialUrl = initialUrl,
                    analyzing = analyzing,
                    error = analyzeError,
                    onAnalyze = { url -> analyze(url) },
                )
                Screen.PICKER -> PickerScreen(
                    media = media,
                    onBack = { screen = Screen.HOME },
                    onDownloadStarted = { screen = Screen.DOWNLOAD },
                )
                Screen.DOWNLOAD -> DownloadScreen(
                    onCancel = { id -> DownloadQueue.cancel(id) },
                )
                Screen.HISTORY -> PlaceholderScreen(
                    "History",
                    "No downloads yet.\nHistory arrives in S6.",
                )
                Screen.SETTINGS -> SettingsScreen(
                    appBuild = BuildConfig.VERSION_NAME,
                    themeChoice = themeChoice,
                    onThemeChange = { choice ->
                        themeChoice = choice
                        prefs.edit().putString("theme", choice).apply()
                        (context as? android.app.Activity)?.recreate()
                    },
                    engineVersion = YtDlpEngine.version(context),
                    engineStatus = YtDlpEngine.statusText(context),
                    updating = engineUpdating,
                    updateStatus = engineStatus,
                    onUpdateEngine = {
                        engineUpdating = true
                        engineStatus = "Updating…"
                        scope.launch {
                            try {
                                val result = withContext(Dispatchers.IO) {
                                    YtDlpEngine.update(context.applicationContext)
                                }
                                engineStatus = "Up to date · no APK needed ($result)"
                            } catch (e: Exception) {
                                engineStatus = "Update failed: ${e.message}"
                            } finally {
                                engineUpdating = false
                            }
                        }
                    },
                )
            }
        }
    }
}
