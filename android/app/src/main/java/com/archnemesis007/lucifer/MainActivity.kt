package com.archnemesis007.lucifer

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.archnemesis007.lucifer.engine.YtDlpEngine
import com.archnemesis007.lucifer.ui.LuciferApp
import com.archnemesis007.lucifer.ui.theme.LuciferTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // S1 spike: initialize the on-device engine early; failure here is the spike result to report.
        YtDlpEngine.init(applicationContext)

        val sharedUrl = intent
            ?.takeIf { it.action == Intent.ACTION_SEND }
            ?.getStringExtra(Intent.EXTRA_TEXT)
            ?.trim()

        setContent {
            LuciferTheme {
                LuciferApp(initialUrl = sharedUrl)
            }
        }
    }
}
