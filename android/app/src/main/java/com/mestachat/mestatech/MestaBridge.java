package com.mestachat.mestatech;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.UUID;

/** The `window.MestaNative` object used by src/lib/fcm.ts and src/lib/androidApp.ts. */
public class MestaBridge {

    static final String PREFS = "mesta_native";
    private final Context context;

    MestaBridge(Context context) {
        this.context = context;
    }

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    @JavascriptInterface
    public String getFcmToken() {
        String token = prefs(context).getString("token", null);
        if (token == null) {
            FirebaseMessaging.getInstance().getToken().addOnSuccessListener(value -> {
                prefs(context).edit().putString("token", value).apply();
                MainActivity.emit("mesta:native-ready");
            });
        }
        return token;
    }

    @JavascriptInterface
    public boolean deleteFcmToken() {
        prefs(context).edit().remove("token").apply();
        FirebaseMessaging.getInstance().deleteToken();
        return true;
    }

    @JavascriptInterface
    public boolean requestNotificationPermission() {
        boolean granted = MainActivity.hasNotificationPermission(context);
        if (!granted) MainActivity.requestNotificationPermission();
        return granted;
    }

    @JavascriptInterface
    public String getDeviceId() {
        String id = prefs(context).getString("device_id", null);
        if (id == null) {
            id = UUID.randomUUID().toString();
            prefs(context).edit().putString("device_id", id).apply();
        }
        return id;
    }

    @JavascriptInterface
    public String getAppId() {
        return context.getPackageName();
    }

    @JavascriptInterface
    public String getAppVersion() {
        return "1.0";
    }

    /** Returns and removes the notification action of this kind, or null. */
    @JavascriptInterface
    public String takeAction(String kind) {
        String key = "action_" + kind;
        String value = prefs(context).getString(key, null);
        if (value != null) prefs(context).edit().remove(key).apply();
        return value;
    }

    @JavascriptInterface
    public void startScreenShare() {
        MainActivity.requestScreenCapture();
    }

    @JavascriptInterface
    public void stopScreenShare() {
        context.stopService(new Intent(context, ScreenCaptureService.class));
    }
}
