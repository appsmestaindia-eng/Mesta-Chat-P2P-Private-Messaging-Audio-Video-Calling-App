package com.mestachat.mestatech;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.projection.MediaProjectionConfig;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends BridgeActivity {

    private static volatile MainActivity instance;
    private static volatile boolean foreground;
    private static volatile String openChat = "";
    private static volatile boolean returnToBack;
    private static final Handler HANDLER = new Handler(Looper.getMainLooper());
    private static final Map<String, Runnable> PENDING_REPLIES = new HashMap<>();
    private ActivityResultLauncher<Intent> captureLauncher;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        captureLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
                    emit("mesta:screen-denied");
                    return;
                }
                Intent service = new Intent(this, ScreenCaptureService.class)
                    .putExtra(ScreenCaptureService.EXTRA_CODE, result.getResultCode())
                    .putExtra(ScreenCaptureService.EXTRA_DATA, result.getData());
                ContextCompat.startForegroundService(this, service);
            });
        super.onCreate(savedInstanceState);
        instance = this;
        NotificationChannels.create(this);

        // An interface is only visible to pages loaded after it is added.
        WebView webView = getBridge().getWebView();
        webView.addJavascriptInterface(new MestaBridge(getApplicationContext()), "MestaNative");
        // With no connection and nothing cached, show a page that reconnects by itself.
        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame()) {
                    view.loadUrl("file:///android_asset/public/offline.html?to="
                        + Uri.encode(getBridge().getServerUrl()));
                }
            }
        });
        webView.loadUrl(getBridge().getServerUrl());

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasNotificationPermission(this)) {
            requestNotificationPermission();
        } else {
            askForFullScreenCalls();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == 7001) {
            // The first token registration stopped at the permission prompt.
            emit("mesta:native-ready");
            askForFullScreenCalls();
        }
    }

    /** Android 14 can withhold the full-screen ringing view until the user allows it. */
    private void askForFullScreenCalls() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return;
        if (getSystemService(NotificationManager.class).canUseFullScreenIntent()) return;
        if (MestaBridge.prefs(this).getBoolean("asked_full_screen", false)) return;
        MestaBridge.prefs(this).edit().putBoolean("asked_full_screen", true).apply();
        new AlertDialog.Builder(this)
            .setTitle("Show incoming calls")
            .setMessage("Allow full-screen notifications so calls can ring on your lock screen.")
            .setPositiveButton("Allow", (dialog, which) -> startActivity(new Intent(
                Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                Uri.parse("package:" + getPackageName()))))
            .setNegativeButton("Not now", null)
            .show();
    }

    static boolean hasPage() {
        return instance != null;
    }

    static String openChat() {
        return openChat;
    }

    static void setOpenChat(String chatId) {
        openChat = chatId == null ? "" : chatId;
    }

    static void returnToBackAfterAction(boolean value) {
        returnToBack = value;
    }

    static void finishBackgroundAction() {
        if (!returnToBack) return;
        returnToBack = false;
        MainActivity activity = instance;
        if (activity != null) activity.runOnUiThread(() -> activity.moveTaskToBack(true));
    }

    /** If the page never reports back, say that the reply is still waiting. */
    static void expectReply(Context context, String chatId) {
        Runnable late = () -> ChatNotifications.replyPending(context, chatId);
        Runnable previous = PENDING_REPLIES.put(chatId, late);
        if (previous != null) HANDLER.removeCallbacks(previous);
        HANDLER.postDelayed(late, 20_000);
    }

    static void replyFinished(Context context, String chatId, String text, boolean sent) {
        HANDLER.post(() -> {
            Runnable late = PENDING_REPLIES.remove(chatId);
            if (late != null) HANDLER.removeCallbacks(late);
            if (sent) ChatNotifications.addOwnReply(context, chatId, text);
            else ChatNotifications.replyPending(context, chatId);
            finishBackgroundAction();
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        foreground = true;
        MestaMessagingService.stopAllRinging(this);
        emit("mesta:native-action");
    }

    @Override
    public void onPause() {
        foreground = false;
        super.onPause();
    }

    @Override
    public void onDestroy() {
        instance = null;
        stopService(new Intent(this, ScreenCaptureService.class));
        super.onDestroy();
    }

    static boolean isForeground() {
        return foreground;
    }

    /** Runs a script in the page, if the page is alive. */
    static void evaluate(String script) {
        MainActivity activity = instance;
        if (activity == null || activity.getBridge() == null) return;
        WebView webView = activity.getBridge().getWebView();
        webView.post(() -> webView.evaluateJavascript(script, null));
    }

    static void emit(String event) {
        evaluate("window.dispatchEvent(new CustomEvent('" + event + "'))");
    }

    static void requestScreenCapture() {
        MainActivity activity = instance;
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            MediaProjectionManager manager = activity.getSystemService(MediaProjectionManager.class);
            // Whole screen only: Android 14+ would otherwise offer "A single app".
            activity.captureLauncher.launch(Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE
                ? manager.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay())
                : manager.createScreenCaptureIntent());
        });
    }

    static boolean hasNotificationPermission(android.content.Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true;
        return ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED;
    }

    static void requestNotificationPermission() {
        MainActivity activity = instance;
        if (activity == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return;
        activity.runOnUiThread(() ->
            activity.requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 7001));
    }
}
