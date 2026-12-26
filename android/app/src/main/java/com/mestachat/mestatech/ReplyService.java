package com.mestachat.mestatech;

import android.annotation.SuppressLint;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.app.NotificationCompat;
import androidx.webkit.WebViewAssetLoader;
import java.io.IOException;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Sends a reply typed into a notification, and carries out its "Mark as read"
 * and "Mute" buttons. Nothing comes to the screen: an app
 * that is already running sends it from the background, and with the app closed
 * a page without a window (reply.html) does the same work.
 */
public class ReplyService extends Service {

    static final String REPLY_KEY = "reply_text";
    private static final String HOST = "chat.mesta.in";
    /** A page frozen in the background gets this long before the other one takes over. */
    private static final long PAGE_MS = 6_000;
    private static final long LIMIT_MS = 45_000;

    private static final long MUTE_MS = 8 * 60 * 60 * 1000L;
    /** Buttons whose work is not confirmed yet. Used on the main thread only. */
    private static final Set<String> ACTIONS = new HashSet<>();

    private static ReplyService running;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable limit = this::stopSelf;
    private WebView page;
    private int waiting;

    static PendingIntent intent(Context context, String chatId) {
        Intent intent = new Intent(context, ReplyService.class)
            .setData(Uri.parse("mesta://reply/" + Uri.encode(chatId)))
            .putExtra("chat", chatId);
        // Android writes the typed text into this intent, so it must be mutable.
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
            | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? PendingIntent.getForegroundService(context, 0, intent, flags)
            : PendingIntent.getService(context, 0, intent, flags);
    }

    static PendingIntent actionIntent(Context context, String chatId, String action) {
        Intent intent = new Intent(context, ReplyService.class)
            .setData(Uri.parse("mesta://" + action + "/" + Uri.encode(chatId)))
            .putExtra("chat", chatId)
            .putExtra("action", action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? PendingIntent.getForegroundService(context, 0, intent, flags)
            : PendingIntent.getService(context, 0, intent, flags);
    }

    static void actionFinished(String id) {
        // Both pages may report the same one; the first counts.
        new Handler(Looper.getMainLooper()).post(() -> {
            if (ACTIONS.remove(id)) finished();
        });
    }

    /** Called on the main thread once a reply was sent or given up. */
    static void finished() {
        ReplyService service = running;
        if (service != null && --service.waiting <= 0) service.stopSelf();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        running = this;
        String action = intent == null ? null : intent.getStringExtra("action");
        goForeground(action == null ? "Sending your reply" : "Updating the chat");
        if (action != null) {
            startAction(action, intent.getStringExtra("chat"));
            return START_NOT_STICKY;
        }
        Bundle input = intent == null ? null : RemoteInput.getResultsFromIntent(intent);
        CharSequence typed = input == null ? null : input.getCharSequence(REPLY_KEY);
        String chatId = intent == null ? null : intent.getStringExtra("chat");
        if (typed == null || typed.toString().trim().isEmpty() || chatId == null) {
            if (waiting == 0) stopSelf();
            return START_NOT_STICKY;
        }

        String payload;
        try {
            payload = new JSONObject()
                .put("conversationId", chatId)
                .put("text", typed.toString().trim())
                // The same id on every attempt, so a reply can only arrive once.
                .put("clientMessageId", UUID.randomUUID().toString())
                .toString();
        } catch (JSONException e) {
            if (waiting == 0) stopSelf();
            return START_NOT_STICKY;
        }
        waiting++;
        MestaBridge.queueAction(this, "reply", payload);
        MainActivity.expectReply(getApplicationContext(), chatId, typed.toString().trim());
        if (MainActivity.hasPage()) {
            MainActivity.emit("mesta:native-action");
            handler.postDelayed(() -> {
                if (waiting <= 0) return;
                MestaBridge.queueAction(this, "reply", payload);
                openPage();
            }, PAGE_MS);
        } else {
            openPage();
        }
        handler.removeCallbacks(limit);
        handler.postDelayed(limit, LIMIT_MS);
        return START_NOT_STICKY;
    }

    private void startAction(String action, String chatId) {
        String id = UUID.randomUUID().toString();
        String payload;
        try {
            JSONObject json = new JSONObject().put("id", id).put("action", action).put("conversationId", chatId);
            // The phone reacts at once; the server follows.
            if ("mute".equals(action)) {
                long until = System.currentTimeMillis() + MUTE_MS;
                MestaBridge.muteChat(this, chatId, until);
                json.put("until", until);
            }
            payload = json.toString();
        } catch (JSONException e) {
            if (waiting == 0) stopSelf();
            return;
        }
        ChatNotifications.clear(this, chatId);
        waiting++;
        ACTIONS.add(id);
        MestaBridge.queueAction(this, "chat", payload);
        if (MainActivity.hasPage()) {
            MainActivity.emit("mesta:native-action");
            handler.postDelayed(() -> {
                if (!ACTIONS.contains(id)) return;
                MestaBridge.queueAction(this, "chat", payload);
                openPage();
            }, PAGE_MS);
        } else {
            openPage();
        }
        handler.removeCallbacks(limit);
        handler.postDelayed(limit, LIMIT_MS);
    }

    private void goForeground(String title) {
        NotificationChannels.create(this);
        android.app.Notification note = new NotificationCompat.Builder(this, NotificationChannels.REPLY)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(NotificationChannels.BRAND)
            .setContentTitle(title)
            .setSilent(true)
            .build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(42, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE);
        } else {
            startForeground(42, note);
        }
    }

    /** Same address as the app's own page, so it has the same sign-in and keys. */
    @SuppressLint("SetJavaScriptEnabled")
    private void openPage() {
        if (page != null) {
            page.evaluateJavascript("window.__mestaReplies && window.__mestaReplies()", null);
            return;
        }
        WebViewAssetLoader files = new WebViewAssetLoader.Builder()
            .setDomain(HOST)
            .addPathHandler("/", path -> {
                try {
                    return new WebResourceResponse(mimeType(path), "utf-8", getAssets().open("public/" + path));
                } catch (IOException e) {
                    return null;
                }
            })
            .build();
        page = new WebView(getApplicationContext());
        page.getSettings().setJavaScriptEnabled(true);
        page.getSettings().setDomStorageEnabled(true);
        page.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return files.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        page.addJavascriptInterface(new MestaBridge(getApplicationContext()), "MestaNative");
        page.loadUrl("https://" + HOST + "/reply.html");
    }

    private static String mimeType(String path) {
        String name = path.toLowerCase(Locale.ROOT);
        if (name.endsWith(".html")) return "text/html";
        if (name.endsWith(".js") || name.endsWith(".mjs")) return "text/javascript";
        if (name.endsWith(".css")) return "text/css";
        if (name.endsWith(".json")) return "application/json";
        if (name.endsWith(".wasm")) return "application/wasm";
        return "application/octet-stream";
    }

    /** Android's own limit for this kind of service. */
    @Override
    public void onTimeout(int startId) {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (page != null) page.destroy();
        page = null;
        running = null;
        super.onDestroy();
    }
}
