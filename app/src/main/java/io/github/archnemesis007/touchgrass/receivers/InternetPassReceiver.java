package io.github.archnemesis007.touchgrass.receivers;

import android.app.AlarmManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import io.github.archnemesis007.touchgrass.util.InternetController;
import io.github.archnemesis007.touchgrass.util.Utility;

public class InternetPassReceiver extends BroadcastReceiver {
    public static final String ACTION_EXPIRE =
            "io.github.archnemesis007.touchgrass.action.INTERNET_PASS_EXPIRE";

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (Utility.isProfileOwner(context)
                && (ACTION_EXPIRE.equals(action)
                || AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED.equals(action))) {
            // Recheck the persisted deadlines and reschedule them with exact alarms
            // if Android has just granted exact-alarm access.
            InternetController.refresh(context);
        }
    }
}
