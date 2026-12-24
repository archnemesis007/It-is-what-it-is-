package io.github.archnemesis007.touchgrass.ui;

import android.app.admin.DevicePolicyManager;
import android.content.pm.PermissionInfo;
import android.os.Bundle;
import android.os.RemoteException;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.EdgeToEdge;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;

import io.github.archnemesis007.touchgrass.R;
import io.github.archnemesis007.touchgrass.services.ISandboxService;
import io.github.archnemesis007.touchgrass.util.ApplicationInfoWrapper;

import java.util.List;

/** Main-profile editor for dangerous permissions of one sandbox app. */
public class PermissionsActivity extends AppCompatActivity {
    private ISandboxService mServiceWork;
    private ApplicationInfoWrapper mApp;
    private LinearLayout mList;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_permissions);
        setSupportActionBar(findViewById(R.id.permissions_toolbar));
        if (getSupportActionBar() != null) getSupportActionBar().setDisplayHomeAsUpEnabled(true);

        mList = findViewById(R.id.permissions_list);
        mApp = getIntent().getParcelableExtra("app");
        Bundle extras = getIntent().getParcelableExtra("extras");
        if (extras != null) {
            mServiceWork = ISandboxService.Stub.asInterface(extras.getBinder("profile_service"));
        }
        if (mApp == null || mServiceWork == null) {
            Toast.makeText(this, R.string.permissions_error, Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        String label = mApp.getLabel() == null ? mApp.getPackageName() : mApp.getLabel();
        setTitle(getString(R.string.permissions_title, label));
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (mServiceWork != null && mApp != null) refreshPermissions();
    }

    private void refreshPermissions() {
        mList.removeAllViews();
        final List<String> permissions;
        try {
            permissions = mServiceWork.getDangerousPermissions(mApp.getPackageName());
        } catch (RemoteException | RuntimeException e) {
            addText(getString(R.string.permissions_error));
            return;
        }

        if (permissions.isEmpty()) {
            addText(getString(R.string.permissions_none));
            return;
        }

        for (String permission : permissions) {
            String label = permission;
            try {
                PermissionInfo info = getPackageManager().getPermissionInfo(permission, 0);
                CharSequence loadedLabel = info.loadLabel(getPackageManager());
                if (loadedLabel != null && loadedLabel.length() > 0) label = loadedLabel.toString();
            } catch (Exception ignored) {
                // The raw permission name is still useful to the user.
            }

            final String displayLabel = label;
            TextView title = new TextView(this);
            title.setText(label);
            title.setTextSize(18);
            mList.addView(title);

            TextView status = new TextView(this);
            try {
                boolean granted = mServiceWork.isPermissionGranted(
                        mApp.getPackageName(), permission);
                int policy = mServiceWork.getPermissionGrantState(
                        mApp.getPackageName(), permission);
                int statusLabel = R.string.permission_not_granted;
                if (granted) {
                    statusLabel = R.string.permission_allowed_now;
                } else if (policy == DevicePolicyManager.PERMISSION_GRANT_STATE_DENIED) {
                    statusLabel = R.string.permission_denied;
                }
                status.setText(statusLabel);
            } catch (RemoteException | RuntimeException e) {
                status.setText(R.string.permissions_error);
            }
            status.setTextSize(14);
            mList.addView(status);

            Button change = new Button(this);
            change.setText(R.string.permission_change);
            change.setOnClickListener(v -> showPermissionDialog(permission, displayLabel));
            mList.addView(change);
        }
    }

    private void showPermissionDialog(String permission, String label) {
        new AlertDialog.Builder(this)
                .setTitle(label)
                .setMessage(R.string.permission_ask_desc)
                .setItems(new CharSequence[]{
                        getString(R.string.permission_deny),
                        getString(R.string.permission_ask),
                        getString(R.string.permission_allow)}, (dialog, which) -> {
                    int state;
                    if (which == 0) {
                        state = DevicePolicyManager.PERMISSION_GRANT_STATE_DENIED;
                    } else if (which == 1) {
                        state = DevicePolicyManager.PERMISSION_GRANT_STATE_DEFAULT;
                    } else {
                        state = DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED;
                    }
                    try {
                        boolean changed = mServiceWork.setPermissionGrantState(
                                mApp.getPackageName(), permission, state);
                        Toast.makeText(this, changed ? R.string.permission_changed
                                : R.string.permission_change_failed, Toast.LENGTH_LONG).show();
                    } catch (RemoteException | RuntimeException e) {
                        Toast.makeText(this, R.string.permission_change_failed,
                                Toast.LENGTH_LONG).show();
                    }
                    refreshPermissions();
                })
                .show();
    }

    private void addText(String text) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(16);
        mList.addView(view);
    }

    @Override
    public boolean onSupportNavigateUp() {
        finish();
        return true;
    }
}
