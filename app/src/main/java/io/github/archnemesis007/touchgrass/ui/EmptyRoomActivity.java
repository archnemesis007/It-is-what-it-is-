package io.github.archnemesis007.touchgrass.ui;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.os.Bundle;
import android.os.RemoteException;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.EdgeToEdge;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;

import io.github.archnemesis007.touchgrass.R;
import io.github.archnemesis007.touchgrass.services.ISandboxService;

/** A non-sensitive view of what the sandbox can currently see. */
public class EmptyRoomActivity extends AppCompatActivity {
    private ISandboxService mServiceWork;
    private TextView mWall;
    private TextView mClipboard;
    private TextView mContacts;
    private Button mClear;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_empty_room);
        setSupportActionBar(findViewById(R.id.empty_room_toolbar));
        if (getSupportActionBar() != null) getSupportActionBar().setDisplayHomeAsUpEnabled(true);
        setTitle(R.string.empty_room_title);

        mWall = findViewById(R.id.empty_room_wall);
        mClipboard = findViewById(R.id.empty_room_clipboard);
        mContacts = findViewById(R.id.empty_room_contacts);
        mClear = findViewById(R.id.empty_room_clear);

        Bundle extras = getIntent().getParcelableExtra("extras");
        if (extras != null) {
            mServiceWork = ISandboxService.Stub.asInterface(extras.getBinder("profile_service"));
        }
        if (mServiceWork == null) {
            Toast.makeText(this, R.string.empty_room_unavailable, Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        mClear.setOnClickListener(v -> confirmClear());
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (mServiceWork != null) refreshStatus();
    }

    private void refreshStatus() {
        try {
            boolean wall = mServiceWork.isClipboardWallEnforced();
            mWall.setText(wall ? R.string.empty_room_clipboard_wall_on
                    : R.string.empty_room_clipboard_wall_off);
            mClipboard.setText(mServiceWork.hasWorkClipboard()
                    ? R.string.empty_room_clip_nonempty : R.string.empty_room_clip_empty);
            mContacts.setText(mServiceWork.isCrossProfileContactsSearchDisabled()
                    ? R.string.empty_room_contacts_blocked : R.string.empty_room_contacts_allowed);
            mClear.setEnabled(wall);
            mClear.setText(wall ? R.string.empty_room_clear : R.string.empty_room_clear_disabled);
        } catch (RemoteException | RuntimeException e) {
            mWall.setText(R.string.empty_room_unavailable);
            mClipboard.setText(R.string.empty_room_unavailable);
            mContacts.setText(R.string.empty_room_unavailable);
            mClear.setEnabled(false);
        }
    }

    private void confirmClear() {
        new AlertDialog.Builder(this)
                .setTitle(R.string.empty_room_clear_title)
                .setMessage(R.string.empty_room_clear_desc)
                .setPositiveButton(R.string.empty_room_clear, (dialog, which) -> clearClipboard())
                .setNegativeButton(android.R.string.cancel, null)
                .show();
    }

    private void clearClipboard() {
        ClipboardManager mainClipboard = getSystemService(ClipboardManager.class);
        if (mainClipboard == null) {
            Toast.makeText(this, R.string.empty_room_clear_failed, Toast.LENGTH_LONG).show();
            return;
        }

        final ClipData mainClip;
        final boolean wall;
        try {
            // This activity is in the foreground main profile, so reading the main
            // clip here is permitted. Its contents are never shown or logged.
            mainClip = mainClipboard.getPrimaryClip();
            wall = mServiceWork.isClipboardWallEnforced();
        } catch (RemoteException | RuntimeException e) {
            Toast.makeText(this, R.string.empty_room_clear_failed, Toast.LENGTH_LONG).show();
            return;
        }
        if (!wall) {
            Toast.makeText(this, R.string.empty_room_clear_disabled, Toast.LENGTH_LONG).show();
            return;
        }

        boolean cleared = false;
        try {
            cleared = mServiceWork.clearWorkClipboard();
        } catch (RemoteException | RuntimeException ignored) {
            // Still attempt to restore the main clip below.
        }

        if (mainClip != null) {
            try {
                // Clearing a related profile's clip can also clear the parent clip
                // on Android. Restore it while the import restriction is still on,
                // so the restored main clip cannot flow back into the sandbox.
                mainClipboard.setPrimaryClip(mainClip);
            } catch (RuntimeException e) {
                cleared = false;
            }
        }

        Toast.makeText(this, cleared ? R.string.empty_room_clear_success
                : R.string.empty_room_clear_failed, Toast.LENGTH_LONG).show();
        refreshStatus();
    }

    @Override
    public boolean onSupportNavigateUp() {
        finish();
        return true;
    }
}
