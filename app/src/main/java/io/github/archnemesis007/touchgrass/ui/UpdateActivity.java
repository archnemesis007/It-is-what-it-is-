package io.github.archnemesis007.touchgrass.ui;

import android.content.ActivityNotFoundException;
import android.os.Bundle;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.EdgeToEdge;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;

import io.github.archnemesis007.touchgrass.R;
import io.github.archnemesis007.touchgrass.util.Updater;

// A manual handoff to GitHub and Android. No update request or install session is
// started by TouchGrass.
public class UpdateActivity extends AppCompatActivity {
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_update);
        setSupportActionBar(findViewById(R.id.update_toolbar));
        getSupportActionBar().setDisplayHomeAsUpEnabled(true);

        ((TextView) findViewById(R.id.update_status)).setText(R.string.update_manual_desc);
        Button action = findViewById(R.id.update_action);
        action.setText(R.string.update_open_releases);
        action.setOnClickListener(v -> openReleasePage());
    }

    @Override
    public boolean onSupportNavigateUp() {
        finish();
        return true;
    }

    private void openReleasePage() {
        try {
            Updater.openReleasePage(this);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.update_browser_failed, Toast.LENGTH_LONG).show();
        }
    }
}
