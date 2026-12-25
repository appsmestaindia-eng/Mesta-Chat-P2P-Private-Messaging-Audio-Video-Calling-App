package com.mestachat.mestatech;

import android.app.Application;
import com.onesignal.OneSignal;

/** Starts OneSignal with the process, so a push can wake a closed app. */
public class MestaApp extends Application {

    /** Public identifier, not a key. */
    private static final String ONESIGNAL_APP_ID = "a9af1d13-d1e4-4b1b-9ce8-951e26ce37ac";

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationChannels.create(this);
        OneSignal.initWithContext(this, ONESIGNAL_APP_ID);
    }
}
