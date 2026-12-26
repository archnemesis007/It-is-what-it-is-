package com.archnemesis007.alliswell.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import com.archnemesis007.alliswell.engine.MediaInfo
import com.archnemesis007.alliswell.engine.YtDlpEngine
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private enum class Screen { HOME, DOWNLOAD, HISTORY, SETTINGS, PICKER }

@Composable
fun AllIsWellApp(initialUrl: String?) {
    var screen by remember { mutableStateOf(Screen.HOME) }
    var media by remember { mutableStateOf<MediaInfo?>(null) }
    var analyzing by remember { mutableStateOf(false) }
    var analyzeError by remember { mutableStateOf<String?>(null) }
    var engineUpdating by remember { mutableStateOf(false) }
    var engineStatus by remember { mutableStateOf<String?>(null) }

    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    fun analyze(url: String) {
        val clean = url.trim()
        if (clean.isEmpty()) return
        analyzing = true
        analyzeError = null
        scope.launch {
            try {
                val result = withContext(Dispatchers.IO) { YtDlpEngine.extract(clean) }
                media = result
                screen = Screen.PICKER
            } catch (e: Exception) {
                analyzeError = e.message ?: e.javaClass.simpleName
            } finally {
                analyzing = false
            }
        }
    }

    Scaffold(
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = screen == Screen.HOME,
                    onClick = { screen = Screen.HOME },
                    icon = { Icon(Icons.Default.Home, contentDescription = "Home") },
                    label = { Text("Home") },
                )
                NavigationBarItem(
                    selected = screen == Screen.DOWNLOAD,
                    onClick = { screen = Screen.DOWNLOAD },
                    icon = { Icon(Icons.Default.Download, contentDescription = "Download") },
                    label = { Text("Download") },
                )
                NavigationBarItem(
                    selected = screen == Screen.HISTORY,
                    onClick = { screen = Screen.HISTORY },
                    icon = { Icon(Icons.Default.History, contentDescription = "History") },
                    label = { Text("History") },
                )
                NavigationBarItem(
                    selected = screen == Screen.SETTINGS,
                    onClick = { screen = Screen.SETTINGS },
                    icon = { Icon(Icons.Default.Settings, contentDescription = "Settings") },
                    label = { Text("Settings") },
                )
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
                )
                Screen.DOWNLOAD -> PlaceholderScreen(
                    "Download",
                    "No active download.\nQueue manager arrives in S4.",
                )
                Screen.HISTORY -> PlaceholderScreen(
                    "History",
                    "No downloads yet.\nHistory arrives in S6.",
                )
                Screen.SETTINGS -> SettingsScreen(
                    engineVersion = YtDlpEngine.version(context),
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
