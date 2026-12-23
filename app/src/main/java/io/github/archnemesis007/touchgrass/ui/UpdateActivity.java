package io.github.archnemesis007.touchgrass.ui;

import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.activity.EdgeToEdge;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;

import io.github.archnemesis007.touchgrass.BuildConfig;
import io.github.archnemesis007.touchgrass.R;
import io.github.archnemesis007.touchgrass.util.Updater;

// Looks for a newer release, and installs it when the user taps "Update"
public class UpdateActivity extends AppCompatActivity {
    private static final String ACTION_INSTALL_STATUS = BuildConfig.APPLICATION_ID + ".action.UPDATE_STATUS";

    private TextView mStatus;
    private ProgressBar mProgress;
    private Button mAction;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_update);
        setSupportActionBar(findViewById(R.id.update_toolbar));
        getSupportActionBar().setDisplayHomeAsUpEnabled(true);
        mStatus = findViewById(R.id.update_status);
        mProgress = findViewById(R.id.update_progress);
        mAction = findViewById(R.id.update_action);

        if (ACTION_INSTALL_STATUS.equals(getIntent().getAction())) {
            onInstallStatus(getIntent());
        } else {
            check();
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (ACTION_INSTALL_STATUS.equals(intent.getAction())) {
            onInstallStatus(intent);
        }
    }

    @Override
    public boolean onSupportNavigateUp() {
        finish();
        return true;
    }

    private void check() {
        showBusy(getString(R.string.update_checking));
        new Thread(() -> {
            try {
                Updater.Release release = Updater.fetchLatest();
                runOnUiThread(() -> show(release));
            } catch (Exception e) {
                runOnUiThread(() -> showError(getString(R.string.update_check_failed, e.getMessage())));
            }
        }).start();
    }

    private void show(Updater.Release release) {
        mProgress.setVisibility(View.GONE);
        if (release == null) {
            mStatus.setText(R.string.update_none_published);
            mAction.setVisibility(View.GONE);
        } else if (!release.isNewer()) {
            mStatus.setText(getString(R.string.update_latest, BuildConfig.VERSION_NAME));
            mAction.setVisibility(View.GONE);
        } else {
            mStatus.setText(getString(R.string.update_available, release.versionName, BuildConfig.VERSION_NAME));
            showAction(R.string.update_button, v -> install(release));
        }
    }

    private void install(Updater.Release release) {
        showBusy(getString(R.string.update_downloading));
        Intent intent = new Intent(this, UpdateActivity.class).setAction(ACTION_INSTALL_STATUS);
        // The system adds the result to the intent, so it has to be mutable
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);
        PendingIntent status = PendingIntent.getActivity(this, 0, intent, flags);

        new Thread(() -> {
            try {
                Updater.install(getApplicationContext(), release, status.getIntentSender(), percent ->
                        runOnUiThread(() -> {
                            mProgress.setIndeterminate(percent < 0);
                            mProgress.setProgress(percent);
                        }));
                runOnUiThread(() -> mStatus.setText(R.string.update_confirm));
            } catch (Exception e) {
                runOnUiThread(() -> showError(getString(R.string.update_failed, e.getMessage())));
            }
        }).start();
    }

    @SuppressWarnings("deprecation")
    private void onInstallStatus(Intent intent) {
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            startActivity((Intent) intent.getParcelableExtra(Intent.EXTRA_INTENT));
        } else if (status != PackageInstaller.STATUS_SUCCESS) {
            // On success, Android closes the app to replace it
            showError(getString(R.string.update_failed,
                    intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)));
        }
    }

    private void showBusy(String message) {
        mStatus.setText(message);
        mAction.setVisibility(View.GONE);
        mProgress.setIndeterminate(true);
        mProgress.setVisibility(View.VISIBLE);
    }

    private void showError(String message) {
        mStatus.setText(message);
        mProgress.setVisibility(View.GONE);
        showAction(R.string.update_retry, v -> check());
    }

    private void showAction(int label, View.OnClickListener listener) {
        mAction.setText(label);
        mAction.setOnClickListener(listener);
        mAction.setVisibility(View.VISIBLE);
    }
}
