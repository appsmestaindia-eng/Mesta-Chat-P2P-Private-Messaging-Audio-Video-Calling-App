package com.mestachat.mestatech;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;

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

    /** Adds an action for the page. Several replies can wait at once. */
    static synchronized void queueAction(Context context, String kind, String payload) {
        String key = "queue_" + kind;
        JSONArray queue = queue(context, key);
        queue.put(payload);
        prefs(context).edit().putString(key, queue.toString()).apply();
    }

    private static JSONArray queue(Context context, String key) {
        try {
            return new JSONArray(prefs(context).getString(key, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    /** Returns and removes the oldest waiting action of this kind, or null. */
    @JavascriptInterface
    public String takeAction(String kind) {
        synchronized (MestaBridge.class) {
            String key = "queue_" + kind;
            JSONArray queue = queue(context, key);
            if (queue.length() == 0) return null;
            String value = queue.optString(0, null);
            queue.remove(0);
            prefs(context).edit().putString(key, queue.toString()).apply();
            return value;
        }
    }

    @JavascriptInterface
    public void replyResult(String chatId, String text, boolean sent) {
        MainActivity.replyFinished(context, chatId, text, sent);
    }

    /** A decline has been stored on the server. */
    @JavascriptInterface
    public void actionDone() {
        MainActivity.finishBackgroundAction();
    }

    @JavascriptInterface
    public void setOpenChat(String chatId) {
        MainActivity.setOpenChat(chatId);
        if (chatId != null && !chatId.isEmpty()) ChatNotifications.clear(context, chatId);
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
