package com.mestachat.mestatech;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.app.PictureInPictureParams;
import android.content.res.Configuration;
import android.graphics.Color;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.projection.MediaProjectionConfig;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import androidx.core.splashscreen.SplashScreen;
import androidx.activity.OnBackPressedCallback;
import android.os.SystemClock;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Rational;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends BridgeActivity {

    private static volatile MainActivity instance;
    private static volatile boolean foreground;
    private static volatile String openChat = "";
    private static volatile boolean returnToBack;
    private static volatile boolean callActive;
    private static volatile boolean pageShown;
    private boolean choosingScreen;
    /** Screenshot holds from the page: secret chats and profile views. */
    public static class SecureBridge {
        @JavascriptInterface
        public void set(boolean on) {
            MainActivity activity = instance;
            if (activity == null) return;
            activity.runOnUiThread(() -> {
                if (on) activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            });
        }
    }
    private static final Handler HANDLER = new Handler(Looper.getMainLooper());
    private static final Map<String, Runnable> PENDING_REPLIES = new HashMap<>();
    private ActivityResultLauncher<Intent> captureLauncher;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The logo stays up until the page has drawn the same logo, or for
        // five seconds at most.
        pageShown = false;
        long started = SystemClock.elapsedRealtime();
        SplashScreen.installSplashScreen(this).setKeepOnScreenCondition(
            () -> !pageShown && SystemClock.elapsedRealtime() - started < 5000);
        captureLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
                    emit("mesta:screen-denied");
                    return;
                }
                // The call can end while Android is still asking.
                if (!callActive) {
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
        drawEdgeToEdge();

        // An interface is only visible to pages loaded after it is added.
        WebView webView = getBridge().getWebView();
        webView.addJavascriptInterface(new MestaBridge(getApplicationContext()), "MestaNative");
        webView.addJavascriptInterface(new SecureBridge(), "MestaSecure");
        webView.loadUrl(getBridge().getLocalUrl());
        if (savedInstanceState == null) handleIncoming(getIntent());
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                // The page decides. On the chat list the app goes to the
                // background and stays ready, like other messengers.
                webView.evaluateJavascript("!!(window.__mestaBack && window.__mestaBack())", handled -> {
                    if (!"true".equals(handled)) moveTaskToBack(true);
                });
            }
        });

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasNotificationPermission(this)) {
            requestNotificationPermission();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == 7001) {
            // The first token registration stopped at the permission prompt.
            emit("mesta:native-ready");
        }
        if (requestCode == 7003) emit("mesta:storage-answer");
    }

    static void askStoragePermission() {
        MainActivity activity = instance;
        if (activity == null) return;
        activity.runOnUiThread(() -> androidx.core.app.ActivityCompat.requestPermissions(
            activity, new String[] { android.Manifest.permission.WRITE_EXTERNAL_STORAGE }, 7003));
    }

    /** Android 14 can withhold the full-screen ringing view until the user allows it. */
    private void askForFullScreenCalls() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return;
        if (getSystemService(NotificationManager.class).canUseFullScreenIntent()) return;
        // Never in front of a call that has just been answered.
        if (!foreground || callActive || isFinishing()) return;
        long asked = MestaBridge.prefs(this).getLong("full_screen_asked_at", 0);
        if (System.currentTimeMillis() - asked < 24 * 60 * 60 * 1000L) return;
        MestaBridge.prefs(this).edit().putLong("full_screen_asked_at", System.currentTimeMillis()).apply();
        new AlertDialog.Builder(this)
            .setTitle("Show incoming calls")
            .setMessage("Allow full-screen notifications so calls can ring on your lock screen.")
            .setPositiveButton("Allow", (dialog, which) -> startActivity(new Intent(
                Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                Uri.parse("package:" + getPackageName()))))
            .setNegativeButton("Not now", null)
            .show();
    }

    /**
     * One look on every Android version: the app's own colour fills the screen
     * behind the bars, no page is covered by them, and the page shrinks while
     * the keyboard is open.
     */
    private void drawEdgeToEdge() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            getWindow().setStatusBarColor(Color.TRANSPARENT);
            // Android 7 and older cannot draw dark navigation icons.
            getWindow().setNavigationBarColor(
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ? Color.TRANSPARENT : Color.BLACK);
        }
        setDarkTheme((getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
            == Configuration.UI_MODE_NIGHT_YES);
        View root = findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            int keyboard = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            view.setPadding(bars.left, bars.top, bars.right, Math.max(keyboard, bars.bottom));
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(root);
    }

    /** Matches the bar icons and window colour to the theme chosen in the app. */
    static void setDarkTheme(boolean dark) {
        MainActivity activity = instance;
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            int color = dark ? Color.rgb(15, 15, 15) : Color.rgb(250, 250, 250);
            activity.getWindow().getDecorView().setBackgroundColor(color);
            if (activity.getBridge() != null) activity.getBridge().getWebView().setBackgroundColor(color);
            WindowInsetsControllerCompat bars =
                WindowCompat.getInsetsController(activity.getWindow(), activity.getWindow().getDecorView());
            bars.setAppearanceLightStatusBars(!dark);
            bars.setAppearanceLightNavigationBars(!dark);
        });
    }

    static boolean openShareSheet(String title, String text) {
        MainActivity activity = instance;
        return activity != null && OutgoingShare.open(activity, title, text);
    }

    static void showBiometric() {
        MainActivity activity = instance;
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            BiometricPrompt prompt = new BiometricPrompt(activity, ContextCompat.getMainExecutor(activity),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        emit("mesta:biometric-ok");
                    }

                    @Override
                    public void onAuthenticationError(int code, CharSequence message) {
                        emit("mesta:biometric-failed");
                    }
                });
            prompt.authenticate(new BiometricPrompt.PromptInfo.Builder()
                .setTitle("Unlock Mesta Chat")
                .setSubtitle("Use your fingerprint or face")
                .setNegativeButtonText("Use PIN")
                .setConfirmationRequired(false)
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK)
                .build());
        });
    }

    static void pageShown() {
        MainActivity activity = instance;
        if (activity == null || activity.getBridge() == null) return;
        WebView webView = activity.getBridge().getWebView();
        // Wait until what the page has drawn is really on the screen.
        webView.post(() -> webView.postVisualStateCallback(0, new WebView.VisualStateCallback() {
            @Override
            public void onComplete(long requestId) {
                pageShown = true;
            }
        }));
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

    static void setCallActive(boolean active) {
        callActive = active;
        MainActivity activity = instance;
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            activity.updateAutoPip();
            // The call ended in the small window: close it instead of showing chats in it.
            if (!active && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
                && activity.isInPictureInPictureMode()) activity.moveTaskToBack(true);
        });
    }

    private PictureInPictureParams pipParams() {
        PictureInPictureParams.Builder builder = new PictureInPictureParams.Builder()
            .setAspectRatio(new Rational(9, 16));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            builder.setAutoEnterEnabled(callActive && !choosingScreen);
        }
        return builder.build();
    }

    private boolean canPip() {
        return getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE);
    }

    private void updateAutoPip() {
        // Phones without this feature throw on the call below.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && canPip()) setPictureInPictureParams(pipParams());
    }

    /** Leaving the app during a call keeps it on screen in a small window. */
    @Override
    public void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (!callActive || choosingScreen || Build.VERSION.SDK_INT < Build.VERSION_CODES.O
            || Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) return;
        if (canPip()) enterPictureInPictureMode(pipParams());
    }

    @Override
    public void onPictureInPictureModeChanged(boolean inPip, Configuration config) {
        super.onPictureInPictureModeChanged(inPip, config);
        emit(inPip ? "mesta:pip" : "mesta:pip-exit");
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleIncoming(intent);
    }

    /** A shared file or a chat.mesta.in link from another app. */
    private void handleIncoming(Intent intent) {
        if (intent == null || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        if (IncomingShare.matches(intent)) {
            IncomingShare.save(getApplicationContext(), intent, () -> emit("mesta:native-share"));
            return;
        }
        Uri link = intent.getData();
        if (!Intent.ACTION_VIEW.equals(intent.getAction()) || link == null
            || !"chat.mesta.in".equals(link.getHost()) || link.getEncodedPath() == null) return;
        // The bare address opens the app where it is, like its icon does.
        if (link.getEncodedPath().length() < 2) return;
        String url = link.getEncodedPath()
            + (link.getEncodedQuery() == null ? "" : "?" + link.getEncodedQuery())
            + (link.getEncodedFragment() == null ? "" : "#" + link.getEncodedFragment());
        MestaBridge.queueAction(this, "open", ChatNotifications.json("url", url));
        emit("mesta:native-action");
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
    static void expectReply(Context context, String chatId, String text) {
        Runnable late = () -> ChatNotifications.replyPending(context, chatId);
        Runnable previous = PENDING_REPLIES.put(chatId + '\n' + text, late);
        if (previous != null) HANDLER.removeCallbacks(previous);
        HANDLER.postDelayed(late, 25_000);
    }

    static void replyFinished(Context context, String chatId, String text, boolean sent) {
        HANDLER.post(() -> {
            // Both pages may report the same reply; the first one counts.
            Runnable late = PENDING_REPLIES.remove(chatId + '\n' + text);
            if (late == null) return;
            HANDLER.removeCallbacks(late);
            if (sent) ChatNotifications.addOwnReply(context, chatId, text);
            else ChatNotifications.replyPending(context, chatId);
            ReplyService.finished();
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        foreground = true;
        if (choosingScreen) {
            choosingScreen = false;
            updateAutoPip();
        }
        PushHandler.stopAllRinging(this);
        if (hasNotificationPermission(this)) {
            getWindow().getDecorView().postDelayed(this::askForFullScreenCalls, 4_000);
        }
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

    /** Asks the page whether it still uses the shared screen. */
    static void usesSharedScreen(ValueCallback<Boolean> answer) {
        MainActivity activity = instance;
        if (activity == null || activity.getBridge() == null) {
            answer.onReceiveValue(false);
            return;
        }
        WebView webView = activity.getBridge().getWebView();
        webView.post(() -> webView.evaluateJavascript("typeof window.__mestaFrame === 'function'"
            + " && (!window.__mestaShareCheck || window.__mestaShareCheck())",
            value -> answer.onReceiveValue("true".equals(value))));
    }

    static void requestScreenCapture() {
        MainActivity activity = instance;
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            // The consent dialog must not push the call into a small window.
            activity.choosingScreen = true;
            activity.updateAutoPip();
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
