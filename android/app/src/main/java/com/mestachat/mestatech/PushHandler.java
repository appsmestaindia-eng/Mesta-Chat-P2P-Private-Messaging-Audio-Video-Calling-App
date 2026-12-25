package com.mestachat.mestatech;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import java.util.Map;
import org.json.JSONObject;

/** Draws every push, whether it came through OneSignal or straight from Firebase. */
final class PushHandler {

    private static final long RING_MS = 45_000;

    private PushHandler() {}

    static void handle(Context context, Map<String, String> data) {
        String type = value(data, "type");
        String callId = value(data, "callId");
        String category = value(data, "category");
        MestaBridge.prefs(context).edit()
            .putLong("last_push_at", System.currentTimeMillis())
            .putString("last_push_type", type)
            .apply();
        if (!isForThisAccount(context, data)) return;
        NotificationChannels.create(context);
        NotificationManager manager = context.getSystemService(NotificationManager.class);

        if ("call_ended".equals(type) || "missed_call".equals(type)) {
            stopRinging(context, callId);
            if ("missed_call".equals(type)) showPlain(context, manager, data, "missed:" + callId);
            return;
        }
        if ("conversation_read".equals(type)) {
            ChatNotifications.clear(context, value(data, "chatId"));
            return;
        }
        if ("call".equals(type) || "incoming_call".equals(type) || "group_call".equals(type)) {
            showCall(context, manager, data);
            return;
        }

        String chatId = value(data, "chatId");
        String messageId = value(data, "messageId");
        if (!messageId.isEmpty() && !chatId.isEmpty()) {
            if (!ChatNotifications.firstSight(context, messageId)) return;
            if (MestaBridge.isMuted(context, chatId)) return;
            // The chat on screen already shows the message.
            if (MainActivity.isForeground() && chatId.equals(MainActivity.openChat())) return;
            ChatNotifications.add(context, data);
            return;
        }
        // The server reports a missed call as a plain message without a call id.
        if ("audio_calls".equals(category) || "video_calls".equals(category)) {
            stopAllRinging(context);
            IncomingCallActivity.dismissCurrent();
        }
        String id = value(data, "eventId");
        showPlain(context, manager, data,
            "event:" + (id.isEmpty() ? String.valueOf(System.currentTimeMillis()) : id));
    }

    /**
     * Drops a push meant for an account that is no longer signed in here, and
     * one about a Movement this account posted itself.
     */
    static boolean isForThisAccount(Context context, Map<String, String> data) {
        String me = MestaBridge.prefs(context).getString("push_user", null);
        if (me == null) return true;
        String recipient = value(data, "recipientId");
        if (me.isEmpty() || (!recipient.isEmpty() && !recipient.equals(me))) return false;
        return !("movements".equals(value(data, "category")) && me.equals(value(data, "senderId")));
    }

    private static void showPlain(Context context, NotificationManager manager, Map<String, String> data, String tag) {
        String url = value(data, "url").isEmpty() ? "/app" : value(data, "url");
        NotificationCompat.Builder builder = base(context, NotificationChannels.MESSAGES, data)
            .setContentIntent(ChatNotifications.action(
                context, "open", ChatNotifications.json("url", url), tag));
        if ("true".equals(data.get("silent"))) builder.setSilent(true);
        manager.notify(tag, 0, builder.build());
    }

    private static void showCall(Context context, NotificationManager manager, Map<String, String> data) {
        // An open app already rings with its own call screen.
        if (MainActivity.isForeground()) return;

        boolean isGroup = "group_call".equals(value(data, "type")) || !value(data, "groupCallId").isEmpty();
        String callId = value(data, "callId");
        String tag = (isGroup ? "groupcall:" : "call:") + callId;
        String title = value(data, "title").isEmpty() ? value(data, "callerName") : value(data, "title");
        String caller = value(data, "senderName");
        // A group call is titled with the group, so the body says who started it.
        String body = isGroup && !caller.isEmpty()
            ? caller + " started a group " + ("video".equals(value(data, "callType")) ? "video" : "voice") + " call"
            : value(data, "body");
        String open = ChatNotifications.json("url", isGroup ? "/app/chats/" + value(data, "chatId") : "/app/calls");

        Intent screen = new Intent(context, IncomingCallActivity.class)
            .setData(Uri.parse("mesta://ring/" + Uri.encode(tag)))
            .putExtra("tag", tag)
            .putExtra("callId", callId)
            .putExtra("title", title)
            .putExtra("body", body)
            .putExtra("isGroup", isGroup)
            .putExtra("accept", callJson("accept", data, isGroup))
            .putExtra("reject", callJson("reject", data, isGroup))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent fullScreen = PendingIntent.getActivity(
            context, 0, screen, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder builder = base(context, NotificationChannels.CALLS, data)
            .setContentTitle(title)
            .setContentText(body)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setTimeoutAfter(RING_MS)
            .setFullScreenIntent(fullScreen, true)
            .setContentIntent(ChatNotifications.action(context, "open", open, tag))
            .addAction(0, isGroup ? "Join" : "Accept", ChatNotifications.action(
                context, "call", callJson("accept", data, isGroup), tag))
            .addAction(0, isGroup ? "Dismiss" : "Decline", ChatNotifications.action(
                context, "call", callJson("reject", data, isGroup), tag));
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

    private static NotificationCompat.Builder base(Context context, String channel, Map<String, String> data) {
        return new NotificationCompat.Builder(context, channel)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(NotificationChannels.BRAND)
            .setLargeIcon("true".equals(data.get("redacted")) ? null : SenderPhoto.get(context, value(data, "avatarUrl")))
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
