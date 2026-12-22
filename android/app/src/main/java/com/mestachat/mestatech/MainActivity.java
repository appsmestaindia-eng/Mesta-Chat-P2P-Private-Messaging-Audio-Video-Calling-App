package com.mestachat.mestatech;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static volatile MainActivity instance;
    private static volatile boolean foreground;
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
        webView.loadUrl(getBridge().getServerUrl());

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasNotificationPermission(this)) {
            requestNotificationPermission();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        foreground = true;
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
            activity.captureLauncher.launch(manager.createScreenCaptureIntent());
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
