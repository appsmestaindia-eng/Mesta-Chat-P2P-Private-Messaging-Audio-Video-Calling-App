package com.mestachat.mestatech;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;
import org.json.JSONObject;

/** Draws the data-only pushes sent by the push-send Edge Function. */
public class MestaMessagingService extends FirebaseMessagingService {

    private static final long RING_MS = 45_000;

    @Override
    public void onNewToken(String token) {
        MestaBridge.prefs(this).edit().putString("token", token).apply();
        MainActivity.emit("mesta:native-ready");
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        Map<String, String> data = message.getData();
        NotificationChannels.create(this);
        NotificationManager manager = getSystemService(NotificationManager.class);
        String type = value(data, "type");
        String callId = value(data, "callId");
        MestaBridge.prefs(this).edit()
            .putLong("last_push_at", System.currentTimeMillis())
            .putString("last_push_type", type)
            .apply();

        if ("call_ended".equals(type) || "missed_call".equals(type)) {
            stopRinging(this, callId);
            if ("missed_call".equals(type)) showPlain(manager, data, "missed:" + callId);
            return;
        }
        if ("conversation_read".equals(type)) {
            ChatNotifications.clear(this, value(data, "chatId"));
            return;
        }
        if ("call".equals(type)) {
            showCall(manager, data);
            return;
        }

        String chatId = value(data, "chatId");
        String messageId = value(data, "messageId");
        if (!messageId.isEmpty() && !chatId.isEmpty()) {
            if (!ChatNotifications.firstSight(this, messageId)) return;
            if (MestaBridge.isMuted(this, chatId)) return;
            // The chat on screen already shows the message.
            if (MainActivity.isForeground() && chatId.equals(MainActivity.openChat())) return;
            ChatNotifications.add(this, data);
            return;
        }
        String id = value(data, "eventId");
        showPlain(manager, data, "event:" + (id.isEmpty() ? String.valueOf(System.currentTimeMillis()) : id));
    }

    private void showPlain(NotificationManager manager, Map<String, String> data, String tag) {
        String url = value(data, "url").isEmpty() ? "/app" : value(data, "url");
        NotificationCompat.Builder builder = base(NotificationChannels.MESSAGES, data)
            .setContentIntent(ChatNotifications.action(
                this, "open", ChatNotifications.json("url", url), tag, false));
        if ("true".equals(data.get("silent"))) builder.setSilent(true);
        manager.notify(tag, 0, builder.build());
    }

    private void showCall(NotificationManager manager, Map<String, String> data) {
        // An open app already rings with its own call screen.
        if (MainActivity.isForeground()) return;

        boolean isGroup = !value(data, "groupCallId").isEmpty();
        String callId = value(data, "callId");
        String tag = (isGroup ? "groupcall:" : "call:") + callId;
        String open = ChatNotifications.json("url", isGroup ? "/app/chats/" + value(data, "chatId") : "/app/calls");

        Intent screen = new Intent(this, IncomingCallActivity.class)
            .setData(Uri.parse("mesta://ring/" + Uri.encode(tag)))
            .putExtra("tag", tag)
            .putExtra("callId", callId)
            .putExtra("title", value(data, "title"))
            .putExtra("body", value(data, "body"))
            .putExtra("isGroup", isGroup)
            .putExtra("accept", callJson("accept", data, isGroup))
            .putExtra("reject", callJson("reject", data, isGroup))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent fullScreen = PendingIntent.getActivity(
            this, 0, screen, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder builder = base(NotificationChannels.CALLS, data)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setTimeoutAfter(RING_MS)
            .setFullScreenIntent(fullScreen, true)
            .setContentIntent(ChatNotifications.action(this, "open", open, tag, false))
            .addAction(0, isGroup ? "Join" : "Accept", ChatNotifications.action(
                this, "call", callJson("accept", data, isGroup), tag, false))
            .addAction(0, isGroup ? "Dismiss" : "Decline", ChatNotifications.action(
                this, "call", callJson("reject", data, isGroup), tag, false));
        Notification notification = builder.build();
        // Repeats the ringtone until the call is answered, declined or times out.
        notification.flags |= Notification.FLAG_INSISTENT;
        manager.notify(tag, 0, notification);
    }

    static void stopRinging(Context context, String callId) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.cancel("call:" + callId, 0);
        manager.cancel("groupcall:" + callId, 0);
        IncomingCallActivity.dismiss(callId);
    }

    /** The open app shows its own call screen, so every ringing alert goes. */
    static void stopAllRinging(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        for (StatusBarNotification item : manager.getActiveNotifications()) {
            String tag = item.getTag();
            if (tag != null && (tag.startsWith("call:") || tag.startsWith("groupcall:"))) {
                manager.cancel(tag, item.getId());
            }
        }
    }

    private NotificationCompat.Builder base(String channel, Map<String, String> data) {
        return new NotificationCompat.Builder(this, channel)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(value(data, "title"))
            .setContentText(value(data, "body"))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true);
    }

    private static String value(Map<String, String> data, String key) {
        String value = data.get(key);
        return value == null ? "" : value;
    }

    private static String callJson(String action, Map<String, String> data, boolean isGroup) {
        return "{\"action\":" + JSONObject.quote(action)
            + ",\"callId\":" + JSONObject.quote(value(data, "callId"))
            + ",\"conversationId\":" + JSONObject.quote(value(data, "chatId"))
            + ",\"isGroup\":" + isGroup + "}";
    }
}
