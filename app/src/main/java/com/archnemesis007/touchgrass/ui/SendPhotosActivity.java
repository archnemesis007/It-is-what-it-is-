package com.archnemesis007.touchgrass.ui;

import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.IBinder;
import android.os.RemoteException;
import android.widget.Toast;

import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;

import java.util.ArrayList;

import com.archnemesis007.touchgrass.R;
import com.archnemesis007.touchgrass.services.IAppInstallCallback;
import com.archnemesis007.touchgrass.services.ISandboxService;
import com.archnemesis007.touchgrass.services.SandboxService;
import com.archnemesis007.touchgrass.util.UriForwardProxy;
import com.archnemesis007.touchgrass.util.Utility;

/**
 * Stage 4: the share target for "Send to sandbox". The gallery shares one or
 * more images here in the main profile; they are copied into the sandbox inbox
 * with their location, camera and capture-time metadata removed. Nothing is
 * displayed and nothing is stored on the main side.
 */
public class SendPhotosActivity extends AppCompatActivity {
    private final ActivityResultLauncher<Intent> mBindWorkService =
            registerForActivityResult(new ActivityResultContracts.StartActivityForResult(),
                    this::bindWorkServiceCb);

    private ArrayList<Uri> mUris = new ArrayList<>();
    private int mSent = 0;
    private int mFailed = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (getSystemService(android.app.admin.DevicePolicyManager.class)
                .isProfileOwnerApp(getPackageName())) {
            // The sandbox side cannot receive photos from itself; also keeps a
            // sandbox-app share pointing at TouchGrass from doing anything.
            finish();
            return;
        }

        collectUris();
        if (mUris.isEmpty()) {
            finish();
            return;
        }

        Intent intent = new Intent(DummyActivity.START_SERVICE);
        intent.addFlags(Intent.FLAG_ACTIVITY_NO_ANIMATION);
        try {
            Utility.transferIntentToProfile(this, intent);
        } catch (IllegalStateException e) {
            // No work profile exists at all.
            Toast.makeText(this, R.string.work_profile_not_found, Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        mBindWorkService.launch(intent);
    }

    private void collectUris() {
        String action = getIntent().getAction();
        if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            ArrayList<Uri> list = getIntent().getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (list != null) mUris.addAll(list);
        } else if (Intent.ACTION_SEND.equals(action)) {
            Uri uri = getIntent().getParcelableExtra(Intent.EXTRA_STREAM);
            if (uri != null) mUris.add(uri);
        }
        // A missing or non-image extra is treated as an empty request.
        for (int i = mUris.size() - 1; i >= 0; i--) {
            if (mUris.get(i) == null) mUris.remove(i);
        }
    }

    private void bindWorkServiceCb(ActivityResult result) {
        if (result.getResultCode() != RESULT_OK || result.getData() == null) {
            Toast.makeText(this, R.string.work_mode_disabled, Toast.LENGTH_LONG).show();
            finish();
            return;
        }

        Bundle extra = result.getData().getBundleExtra("extra");
        IBinder binder = extra.getBinder("service");
        ISandboxService sandbox = ISandboxService.Stub.asInterface(binder);
        if (sandbox == null) {
            Toast.makeText(this, R.string.work_mode_disabled, Toast.LENGTH_LONG).show();
            finish();
            return;
        }

        // One callback per photo; the count runs on the main thread via runOnUiThread.
        for (Uri uri : mUris) {
            try {
                sandbox.receivePhoto(new UriForwardProxy(getApplicationContext(), uri),
                        queryDisplayName(uri), getContentResolver().getType(uri),
                        new IAppInstallCallback.Stub() {
                            @Override
                            public void callback(int resultCode) {
                                runOnUiThread(() -> onPhotoResult(resultCode));
                            }
                        });
            } catch (RemoteException | RuntimeException e) {
                onPhotoResult(SandboxService.RESULT_CANNOT_RECEIVE_PHOTO);
            }
        }
    }

    private void onPhotoResult(int resultCode) {
        if (resultCode == android.app.Activity.RESULT_OK) {
            mSent++;
        } else {
            mFailed++;
        }
        if (mSent + mFailed < mUris.size()) return;

        if (mFailed == 0) {
            Toast.makeText(this, getString(R.string.photos_sent_success, mSent),
                    Toast.LENGTH_LONG).show();
        } else if (mSent == 0) {
            Toast.makeText(this, R.string.photos_sent_fail, Toast.LENGTH_LONG).show();
        } else {
            Toast.makeText(this,
                    getString(R.string.photos_sent_partial, mSent, mFailed), Toast.LENGTH_LONG).show();
        }
        finish();
    }

    private String queryDisplayName(Uri uri) {
        try (android.database.Cursor cursor = getContentResolver()
                .query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME);
                if (index >= 0 && cursor.getString(index) != null) {
                    return cursor.getString(index);
                }
            }
        } catch (RuntimeException ignored) {
        }
        return uri.getLastPathSegment();
    }
}
