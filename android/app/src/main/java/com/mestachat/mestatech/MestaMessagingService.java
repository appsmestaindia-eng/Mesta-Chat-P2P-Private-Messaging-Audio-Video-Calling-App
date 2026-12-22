package com.mestachat.mestatech;

import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.RemoteInput;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;
import org.json.JSONObject;

/** Draws the data-only pushes sent by the push-send Edge Function. */
public class MestaMessagingService extends FirebaseMessagingService {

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

        if ("call_ended".equals(type)) {
            manager.cancel("call:" + value(data, "callId"), 0);
            manager.cancel("groupcall:" + value(data, "callId"), 0);
            return;
        }
        if ("call".equals(type)) {
            showCall(manager, data);
        } else {
            showMessage(manager, data);
        }
    }

    private void showCall(NotificationManager manager, Map<String, String> data) {
        // An open app already rings with its own call screen.
        if (MainActivity.isForeground()) return;

        boolean isGroup = !value(data, "groupCallId").isEmpty();
        String callId = value(data, "callId");
        String tag = (isGroup ? "groupcall:" : "call:") + callId;
        String open = json("url", isGroup ? "/app/chats/" + value(data, "chatId") : "/app/calls");

        NotificationCompat.Builder builder = base(NotificationChannels.CALLS, data)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setTimeoutAfter(45_000)
            .setContentIntent(action("open", open, tag, false))
            .addAction(0, isGroup ? "Join" : "Accept",
                action("call", callJson("accept", data, isGroup), tag, false))
            .addAction(0, isGroup ? "Dismiss" : "Decline",
                action("call", callJson("reject", data, isGroup), tag, false));
        manager.notify(tag, 0, builder.build());
    }

    private void showMessage(NotificationManager manager, Map<String, String> data) {
        String chatId = value(data, "chatId");
        String messageId = value(data, "messageId");
        String tag = "msg:" + (messageId.isEmpty() ? String.valueOf(System.currentTimeMillis()) : messageId);
        String url = value(data, "url").isEmpty() ? "/app" : value(data, "url");

        NotificationCompat.Builder builder = base(NotificationChannels.MESSAGES, data)
            .setContentIntent(action("open", json("url", url), tag, false));

        // Only real messages can be replied to; a locked account gets no actions.
        if (!messageId.isEmpty() && !chatId.isEmpty() && !"true".equals(data.get("redacted"))) {
            RemoteInput input = new RemoteInput.Builder(NotificationActionActivity.REPLY_KEY)
                .setLabel("Reply")
                .build();
            builder.addAction(new NotificationCompat.Action.Builder(
                    0, "Reply", action("reply", json("conversationId", chatId), tag, true))
                .addRemoteInput(input)
                .build());
        }
        if ("true".equals(data.get("silent"))) builder.setSilent(true);
        manager.notify(tag, 0, builder.build());
    }

    private NotificationCompat.Builder base(String channel, Map<String, String> data) {
        return new NotificationCompat.Builder(this, channel)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(value(data, "title"))
            .setContentText(value(data, "body"))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true);
    }

    private PendingIntent action(String kind, String payload, String tag, boolean mutable) {
        Intent intent = new Intent(this, NotificationActionActivity.class)
            // A unique data URI keeps one button's extras from replacing another's.
            .setData(Uri.parse("mesta://action/" + Uri.encode(tag) + "/" + kind + "/" + payload.hashCode()))
            .putExtra("kind", kind)
            .putExtra("payload", payload)
            .putExtra("tag", tag)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (!mutable) flags |= PendingIntent.FLAG_IMMUTABLE;
        else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags |= PendingIntent.FLAG_MUTABLE;
        return PendingIntent.getActivity(this, 0, intent, flags);
    }

    private static String value(Map<String, String> data, String key) {
        String value = data.get(key);
        return value == null ? "" : value;
    }

    private static String json(String key, String value) {
        return "{" + JSONObject.quote(key) + ":" + JSONObject.quote(value) + "}";
    }

    private static String callJson(String action, Map<String, String> data, boolean isGroup) {
        return "{\"action\":" + JSONObject.quote(action)
            + ",\"callId\":" + JSONObject.quote(value(data, "callId"))
            + ",\"conversationId\":" + JSONObject.quote(value(data, "chatId"))
            + ",\"isGroup\":" + isGroup + "}";
    }
}
