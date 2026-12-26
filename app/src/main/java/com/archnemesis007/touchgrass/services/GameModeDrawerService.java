package com.archnemesis007.touchgrass.services;

import android.app.Notification;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.RemoteException;
import android.provider.Settings;
import android.util.Log;
import android.view.Display;
import android.view.Gravity;
import android.view.LayoutInflater;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageButton;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.Nullable;

import com.archnemesis007.touchgrass.R;
import com.archnemesis007.touchgrass.util.Utility;

/**
 * Stage 5: the slide-out game-mode panel (a Gametime-style drawer).
 *
 * It runs in the main profile and draws over the sandbox game with an
 * overlay window (the user grants "Display over other apps" once). The
 * sandbox-side powers (freeze others, internet, sync) run through the
 * sandbox binder; DND and the refresh-rate boost act in the main profile
 * because they change global settings. Every change is undone by Exit,
 * by the screen turning off, or at service teardown.
 */
public class GameModeDrawerService extends Service {
    public static final String EXTRA_GAME = "game";
    public static final String EXTRA_SERVICE_BUNDLE = "extra";

    private static final String TAG = "GameModeDrawer";
    private static final int NOTIFICATION_ID = 0x6a3d;

    private ISandboxService mSandbox = null;
    private String mGame = null;

    private WindowManager mWindowManager = null;
    private View mDrawerView = null;
    private TextView mTitle = null;
    private Button mFreezeOthers = null;
    private Button mInternet = null;
    private Button mDnd = null;
    private Button mBoost = null;

    private boolean mGameModeEntered = false;
    private boolean mDndOn = false;
    private int mPrevDndFilter = -1;
    private boolean mRefreshBoosted = false;
    private float mPrevPeakRefresh = Float.NaN;
    private float mPrevUserRefresh = Float.NaN;

    // Screen lock always ends a game session: undo and disappear.
    private final BroadcastReceiver mScreenOffReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            undoAll();
            stopSelf();
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        Notification notification = Utility.buildNotification(this,
                getString(R.string.game_mode_title),
                getString(R.string.game_mode_title),
                getString(R.string.game_mode_notification_desc),
                R.drawable.ic_lock_open_white_24dp);
        startForeground(NOTIFICATION_ID, notification);
        registerReceiver(mScreenOffReceiver, new IntentFilter(Intent.ACTION_SCREEN_OFF));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            mGame = intent.getStringExtra(EXTRA_GAME);
            Bundle bundle = intent.getBundleExtra(EXTRA_SERVICE_BUNDLE);
            if (bundle != null && bundle.getBinder("work") != null) {
                mSandbox = ISandboxService.Stub.asInterface(bundle.getBinder("work"));
            }
        }
        if (mGame == null) mGame = "";

        mWindowManager = getSystemService(WindowManager.class);
        if (!Settings.canDrawOverlays(this)) {
            Toast.makeText(this, R.string.game_mode_needs_overlay, Toast.LENGTH_LONG).show();
            stopSelf();
            return START_NOT_STICKY;
        }
        if (mDrawerView == null) {
            buildDrawer();
        }
        updateButtons();
        return START_STICKY;
    }

    private void buildDrawer() {
        mDrawerView = LayoutInflater.from(this).inflate(R.layout.game_mode_drawer, null);
        mTitle = mDrawerView.findViewById(R.id.game_mode_drawer_title);
        mFreezeOthers = mDrawerView.findViewById(R.id.game_mode_freeze_others);
        mInternet = mDrawerView.findViewById(R.id.game_mode_internet);
        mDnd = mDrawerView.findViewById(R.id.game_mode_dnd);
        mBoost = mDrawerView.findViewById(R.id.game_mode_boost);
        Button exit = mDrawerView.findViewById(R.id.game_mode_exit);
        ImageButton handle = mDrawerView.findViewById(R.id.game_mode_handle);
        View expanded = mDrawerView.findViewById(R.id.game_mode_panel);

        handle.setOnClickListener(v -> {
            boolean show = expanded.getVisibility() != View.VISIBLE;
            expanded.setVisibility(show ? View.VISIBLE : View.GONE);
        });
        mFreezeOthers.setOnClickListener(v -> toggleFreezeOthers());
        mInternet.setOnClickListener(v -> toggleGameInternet());
        mDnd.setOnClickListener(v -> toggleDnd());
        mBoost.setOnClickListener(v -> toggleBoost());
        exit.setOnClickListener(v -> {
            undoAll();
            stopSelf();
        });
        mTitle.setText(mGame);

        // Draggable: follow vertical touches; the drawer stays on the right edge.
        WindowManager.LayoutParams params = overlayParams();
        handle.setOnTouchListener(new View.OnTouchListener() {
            private float mStartY = 0, mStartTouchY = 0;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        mStartY = params.y;
                        mStartTouchY = event.getRawY();
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        params.y = (int) (mStartY - (event.getRawY() - mStartTouchY));
                        mWindowManager.updateViewLayout(mDrawerView, params);
                        return true;
                    default:
                        return false;
                }
            }
        });

        try {
            mWindowManager.addView(mDrawerView, params);
        } catch (RuntimeException e) {
            Log.e(TAG, "Could not show the game-mode drawer", e);
            Toast.makeText(this, R.string.game_mode_needs_overlay, Toast.LENGTH_LONG).show();
            stopSelf();
        }
    }

    private WindowManager.LayoutParams overlayParams() {
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.END;
        params.x = 0;
        params.y = 200;
        return params;
    }

    private void updateButtons() {
        if (mDrawerView == null) return;
        mTitle.setText(mGame);
        mFreezeOthers.setText(getString(mGameModeEntered
                ? R.string.game_mode_freeze_others_on : R.string.game_mode_freeze_others));
        mInternet.setText(getString(R.string.game_mode_internet));
        mDnd.setText(getString(mDndOn
                ? R.string.game_mode_dnd_on : R.string.game_mode_dnd));
        mBoost.setText(getString(mGameModeEntered || mDndOn || mRefreshBoosted
                ? R.string.game_mode_boost_on : R.string.game_mode_boost));
    }

    // === Sandbox powers, through the sandbox binder ===

    private boolean sandboxReachable() {
        if (mSandbox == null) return false;
        try {
            mSandbox.ping();
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private void toggleFreezeOthers() {
        if (!sandboxReachable()) {
            Toast.makeText(this, R.string.work_mode_disabled, Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            if (mGameModeEntered) {
                mGameModeEntered = !mSandbox.exitGameMode();
            } else {
                mGameModeEntered = mSandbox.enterGameMode(mGame);
            }
            Toast.makeText(this, mGameModeEntered
                    ? R.string.game_mode_freeze_done : R.string.game_mode_exit_done,
                    Toast.LENGTH_SHORT).show();
        } catch (RemoteException | RuntimeException e) {
            Log.e(TAG, "Game-mode freeze toggle failed", e);
            Toast.makeText(this, R.string.game_mode_action_failed, Toast.LENGTH_SHORT).show();
        }
        updateButtons();
    }

    private void toggleGameInternet() {
        if (!sandboxReachable()) {
            Toast.makeText(this, R.string.work_mode_disabled, Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            boolean blocked = mSandbox.getInternetBlockedApps().contains(mGame);
            if (mSandbox.setAppInternetEnabled(mGame, blocked)) {
                Toast.makeText(this, getString(blocked
                        ? R.string.internet_on_success : R.string.internet_off_success, mGame),
                        Toast.LENGTH_SHORT).show();
            } else {
                Toast.makeText(this, R.string.internet_error, Toast.LENGTH_SHORT).show();
            }
        } catch (RemoteException | RuntimeException e) {
            Log.e(TAG, "Game-mode internet toggle failed", e);
            Toast.makeText(this, R.string.internet_error, Toast.LENGTH_SHORT).show();
        }
    }

    // === Main-profile powers ===

    private void toggleDnd() {
        android.app.NotificationManager nm = getSystemService(android.app.NotificationManager.class);
        if (nm == null) return;
        if (!nm.isNotificationPolicyAccessGranted()) {
            Toast.makeText(this, R.string.game_mode_needs_dnd, Toast.LENGTH_LONG).show();
            startActivity(new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return;
        }
        if (mDndOn) {
            if (mPrevDndFilter >= 0) {
                try {
                    nm.setInterruptionFilter(mPrevDndFilter);
                } catch (RuntimeException e) {
                    Log.w(TAG, "Could not restore the interruption filter", e);
                }
            }
            mDndOn = false;
            mPrevDndFilter = -1;
        } else {
            try {
                mPrevDndFilter = nm.getCurrentInterruptionFilter();
                nm.setInterruptionFilter(android.app.NotificationManager.INTERRUPTION_FILTER_PRIORITY);
                mDndOn = true;
            } catch (RuntimeException e) {
                Log.w(TAG, "Could not enable do not disturb", e);
                Toast.makeText(this, R.string.game_mode_action_failed, Toast.LENGTH_SHORT).show();
            }
        }
        updateButtons();
    }

    /** The refresh-rate boost: ask the system for its highest supported rate. */
    private void toggleBoost() {
        if (mRefreshBoosted) {
            restoreRefreshRate();
            updateButtons();
            return;
        }
        // Boost = everything at once: freeze others + sync pause + DND + refresh.
        if (!mGameModeEntered) {
            toggleFreezeOthers();
            if (!mGameModeEntered) return; // sandbox unreachable; nothing changed
        }
        if (!mDndOn) toggleDnd();

        WindowManager windowManager = getSystemService(WindowManager.class);
        Display display = windowManager == null ? null : windowManager.getDefaultDisplay();
        float max = 0;
        if (display != null) {
            for (Display.Mode mode : display.getSupportedModes()) {
                if (mode.getRefreshRate() > max) max = mode.getRefreshRate();
            }
        }
        if (max > 0 && Settings.System.canWrite(this)) {
            try {
                mPrevPeakRefresh = Settings.System.getFloat(getContentResolver(), "peak_refresh_rate");
            } catch (Settings.SettingNotFoundException | RuntimeException ignored) {
                mPrevPeakRefresh = Float.NaN;
            }
            try {
                mPrevUserRefresh = Settings.System.getFloat(getContentResolver(), "user_refresh_rate");
            } catch (Settings.SettingNotFoundException | RuntimeException ignored) {
                mPrevUserRefresh = Float.NaN;
            }
            try {
                Settings.System.putFloat(getContentResolver(), "peak_refresh_rate", max);
                Settings.System.putFloat(getContentResolver(), "user_refresh_rate", max);
                mRefreshBoosted = true;
            } catch (RuntimeException e) {
                // The keys are OEM-specific; not every device honours them.
                Log.w(TAG, "Could not raise the refresh rate", e);
                Toast.makeText(this, R.string.game_mode_refresh_unsupported, Toast.LENGTH_SHORT).show();
            }
        } else if (!Settings.System.canWrite(this)) {
            Toast.makeText(this, R.string.game_mode_needs_write_settings, Toast.LENGTH_LONG).show();
            startActivity(new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else {
            Toast.makeText(this, R.string.game_mode_refresh_unsupported, Toast.LENGTH_SHORT).show();
        }
        updateButtons();
    }

    private void restoreRefreshRate() {
        if (!mRefreshBoosted) return;
        try {
            if (!Float.isNaN(mPrevPeakRefresh)) {
                Settings.System.putFloat(getContentResolver(), "peak_refresh_rate", mPrevPeakRefresh);
            }
            if (!Float.isNaN(mPrevUserRefresh)) {
                Settings.System.putFloat(getContentResolver(), "user_refresh_rate", mPrevUserRefresh);
            }
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not restore the refresh rate", e);
        }
        mRefreshBoosted = false;
    }

    /** Undo everything game mode changed, in every profile. */
    private void undoAll() {
        restoreRefreshRate();
        if (mDndOn) toggleDnd();
        if (mGameModeEntered && sandboxReachable()) {
            try {
                mSandbox.exitGameMode();
            } catch (RemoteException | RuntimeException e) {
                Log.e(TAG, "Could not exit sandbox game mode", e);
            }
        }
        mGameModeEntered = false;
        updateButtons();
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        unregisterReceiver(mScreenOffReceiver);
        if (mDrawerView != null && mWindowManager != null) {
            try {
                mWindowManager.removeView(mDrawerView);
            } catch (RuntimeException ignored) {
            }
            mDrawerView = null;
        }
        // Last resort: an activity-less revert, best effort.
        undoAll();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
