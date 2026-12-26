package com.mestachat.mestatech;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.provider.Settings;

final class NotificationChannels {

    static final String MESSAGES = "mesta_messages";
    static final String CALLS = "mesta_calls";
    static final String SCREEN = "mesta_screen";
    static final String REPLY = "mesta_reply";
    static final String DOWNLOADS = "mesta_downloads";

    /** The app's own purple, behind the small icon. */
    static final int BRAND = 0xFF5A63AC;

    static void create(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);

        manager.createNotificationChannel(
            new NotificationChannel(MESSAGES, "Messages", NotificationManager.IMPORTANCE_HIGH));

        NotificationChannel calls =
            new NotificationChannel(CALLS, "Calls", NotificationManager.IMPORTANCE_HIGH);
        calls.enableVibration(true);
        calls.setSound(
            Settings.System.DEFAULT_RINGTONE_URI,
            new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());
        manager.createNotificationChannel(calls);

        manager.createNotificationChannel(
            new NotificationChannel(SCREEN, "Screen sharing", NotificationManager.IMPORTANCE_LOW));

        manager.createNotificationChannel(
            new NotificationChannel(REPLY, "Sending replies", NotificationManager.IMPORTANCE_MIN));

        manager.createNotificationChannel(
            new NotificationChannel(DOWNLOADS, "Downloads", NotificationManager.IMPORTANCE_LOW));
    }
}
