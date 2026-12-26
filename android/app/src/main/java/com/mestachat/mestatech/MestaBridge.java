package com.mestachat.mestatech;

import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;
import android.os.Build;
import android.os.PowerManager;
import androidx.biometric.BiometricManager;
import com.google.firebase.messaging.FirebaseMessaging;
import com.onesignal.OneSignal;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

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

    /**
     * Links this phone to the signed-in account. The server addresses people by
     * their user id in OneSignal, so without this no push can find the phone.
     */
    @JavascriptInterface
    public void setPushUser(String userId) {
        String id = userId == null ? "" : userId;
        prefs(context).edit().putString("push_user", id).apply();
        if (id.isEmpty()) {
            OneSignal.logout();
            context.getSystemService(NotificationManager.class).cancelAll();
        } else {
            OneSignal.login(id);
        }
    }

    /** True when a fingerprint or face is enrolled on this phone. */
    @JavascriptInterface
    public boolean biometricReady() {
        return BiometricManager.from(context).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK)
            == BiometricManager.BIOMETRIC_SUCCESS;
    }

    /** Shows the prompt. The answer arrives as mesta:biometric-ok or mesta:biometric-failed. */
    @JavascriptInterface
    public void startBiometric() {
        MainActivity.showBiometric();
    }

    @JavascriptInterface
    public void setDarkTheme(boolean dark) {
        MainActivity.setDarkTheme(dark);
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
        return "1.1.2";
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

    /** Puts back a reply that could not be sent, for the next time the app opens. */
    @JavascriptInterface
    public void keepReply(String payload) {
        queueAction(context, "reply", payload);
    }

    @JavascriptInterface
    public void chatActionDone(String id) {
        ReplyService.actionFinished(id);
    }

    /** Could not reach the server; the app does it when it is next opened. */
    @JavascriptInterface
    public void keepChatAction(String payload) {
        queueAction(context, "chat", payload);
    }

    /** The page has drawn its first screen. */
    @JavascriptInterface
    public void pageShown() {
        MainActivity.pageShown();
    }

    /** A decline has been stored on the server. */
    @JavascriptInterface
    public void actionDone() {
        MainActivity.finishBackgroundAction();
    }

    /** Keeps this phone quiet for a muted chat even before the server knows. */
    @JavascriptInterface
    public void callsShown() {
        MissedCalls.clear(context);
    }

    @JavascriptInterface
    public void setMutedChat(String chatId, double until) {
        muteChat(context, chatId, (long) until);
    }

    static void muteChat(Context context, String chatId, long until) {
        SharedPreferences.Editor editor = prefs(context).edit();
        if (until > System.currentTimeMillis()) editor.putLong("mute:" + chatId, until);
        else editor.remove("mute:" + chatId);
        editor.apply();
        if (until > System.currentTimeMillis()) ChatNotifications.clear(context, chatId);
    }

    static boolean isMuted(Context context, String chatId) {
        return prefs(context).getLong("mute:" + chatId, 0) > System.currentTimeMillis();
    }

    @JavascriptInterface
    public String takeShare() {
        String value = prefs(context).getString("share", null);
        if (value != null) prefs(context).edit().remove("share").apply();
        return value;
    }

    @JavascriptInterface
    public String readShare(int index, int offset) {
        return IncomingShare.read(context, index, offset);
    }

    @JavascriptInterface
    public void clearShare() {
        IncomingShare.clear(context);
    }

    @JavascriptInterface
    public boolean downloadAllowed() {
        return DownloadSaver.allowed(context);
    }

    /** Android 9 and older ask first. The answer arrives as mesta:storage-answer. */
    @JavascriptInterface
    public void askDownloadPermission() {
        MainActivity.askStoragePermission();
    }

    @JavascriptInterface
    public String beginDownload(String name, String mime, double size) {
        return DownloadSaver.begin(context, name, mime, (long) size);
    }

    @JavascriptInterface
    public boolean appendDownloadChunk(String token, String base64) {
        return DownloadSaver.append(token, base64);
    }

    @JavascriptInterface
    public String finishDownload(String token) {
        return DownloadSaver.finish(token);
    }

    @JavascriptInterface
    public void abortDownload(String token) {
        DownloadSaver.abort(token);
    }

    @JavascriptInterface
    public boolean beginShareFile(String name, String mime) {
        return OutgoingShare.begin(context, name, mime);
    }

    @JavascriptInterface
    public boolean appendShareFile(String base64) {
        return OutgoingShare.append(base64);
    }

    /** Opens Android's share sheet with this text and the file sent before it, if any. */
    @JavascriptInterface
    public boolean openShareSheet(String title, String text) {
        return MainActivity.openShareSheet(title, text);
    }

    @JavascriptInterface
    public void setCallActive(boolean active) {
        MainActivity.setCallActive(active);
        // Nothing may keep recording the screen once the call is over, even if
        // the app's window is already gone.
        if (!active) context.stopService(new Intent(context, ScreenCaptureService.class));
    }

    /** For the diagnostics screen: why a push might not be showing. */
    @JavascriptInterface
    public String pushStatus() {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        boolean fullScreen = Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE
            || manager.canUseFullScreenIntent();
        boolean unrestricted = context.getSystemService(PowerManager.class)
            .isIgnoringBatteryOptimizations(context.getPackageName());
        try {
            return new JSONObject()
                .put("notifications", manager.areNotificationsEnabled())
                .put("fullScreenCalls", fullScreen)
                .put("batteryUnrestricted", unrestricted)
                .put("token", prefs(context).getString("token", null) != null)
                .put("oneSignal", OneSignal.getUser().getPushSubscription().getOptedIn()
                    && !OneSignal.getUser().getPushSubscription().getId().isEmpty())
                .put("lastPushAt", prefs(context).getLong("last_push_at", 0))
                .put("lastPushType", prefs(context).getString("last_push_type", ""))
                .toString();
        } catch (JSONException e) {
            return "{}";
        }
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
