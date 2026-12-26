package com.archnemesis007.alliswell

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.archnemesis007.alliswell.engine.YtDlpEngine
import com.archnemesis007.alliswell.ui.AllIsWellApp
import com.archnemesis007.alliswell.ui.theme.AllIsWellTheme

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
            AllIsWellTheme {
                AllIsWellApp(initialUrl = sharedUrl)
            }
        }
    }
}
