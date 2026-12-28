package com.archnemesis007.lucifer

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import com.archnemesis007.lucifer.engine.YtDlpEngine
import com.archnemesis007.lucifer.ui.LuciferApp
import com.archnemesis007.lucifer.ui.theme.LuciferTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Warm up the engine in the background (never block the main thread).
        // If the user taps Analyze first, extractReady() retries init on IO.
        Thread { YtDlpEngine.init(applicationContext) }.start()

        val themePref = getSharedPreferences("lucifer_ui", MODE_PRIVATE).getString("theme", "system") ?: "system"

        val sharedUrl = intent
            ?.takeIf { it.action == Intent.ACTION_SEND }
            ?.getStringExtra(Intent.EXTRA_TEXT)
            ?.trim()

        setContent {
            // Owner preference (2026-12-27): UI slightly zoomed out (85%) so more fits per screen.
            val baseDensity = LocalDensity.current
            CompositionLocalProvider(
                LocalDensity provides Density(baseDensity.density * 0.85f, baseDensity.fontScale)
            ) {
                LuciferTheme(
                    darkTheme = when (themePref) {
                        "dark" -> true
                        "light" -> false
                        else -> isSystemInDarkTheme()
                    }
                ) {
                    LuciferApp(initialUrl = sharedUrl)
                }
            }
        }
    }
}
