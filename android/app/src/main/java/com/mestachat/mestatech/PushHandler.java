package com.mestachat.mestatech;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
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
            // The stop can overtake the ring; the late ring must stay quiet.
            if (!callId.isEmpty()) ChatNotifications.firstSight(context, "over:" + callId);
            if ("missed_call".equals(type)) MissedCalls.add(context, data);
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
        if (!callId.isEmpty() && ChatNotifications.wasSeen(context, "over:" + callId)) return;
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
            .setContentIntent(ChatNotifications.action(context, "open", open, tag));
        PendingIntent accept = ChatNotifications.action(context, "call", callJson("accept", data, isGroup), tag);
        PendingIntent reject = ChatNotifications.action(context, "call", callJson("reject", data, isGroup), tag);
        boolean callStyle = !isGroup && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S;
        if (callStyle) {
            // The phone's own incoming-call layout: it stays open with both
            // buttons, also on the lock screen.
            builder.setStyle(NotificationCompat.CallStyle.forIncomingCall(
                new Person.Builder().setName(title.isEmpty() ? "Mesta Chat" : title).setImportant(true).build(),
                reject, accept));
        } else {
            builder.addAction(0, isGroup ? "Join" : "Accept", accept)
                .addAction(0, isGroup ? "Dismiss" : "Decline", reject);
        }
        Notification notification = builder.build();
        // Repeats the ringtone until the call is answered, declined or times out.
        notification.flags |= Notification.FLAG_INSISTENT;
        manager.notify(tag, 0, notification);
        if (callStyle) {
            // Android can drop this layout without a word, for example just
            // after an update of the app. The plain one is always accepted.
            Context app = context.getApplicationContext();
            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                if (MainActivity.isForeground() || IncomingCallActivity.isShowing(callId)
                    || ChatNotifications.wasSeen(app, "over:" + callId) || isPosted(manager, tag)) return;
                builder.setStyle(null)
                    .addAction(0, "Accept", accept)
                    .addAction(0, "Decline", reject);
                Notification plain = builder.build();
                plain.flags |= Notification.FLAG_INSISTENT;
                manager.notify(tag, 0, plain);
            }, 1_000);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE && !manager.canUseFullScreenIntent()) {
            // The app asks for the permission the next time it opens.
            MestaBridge.prefs(context).edit().remove("full_screen_asked_at").apply();
        }
        wakeScreen(context);
        if (context.getSystemService(KeyguardManager.class).isKeyguardLocked()) {
            Context app = context.getApplicationContext();
            showAgainAfterUnlock(app, manager, tag, callId, notification);
            // Posted to a dark screen, some phones only play the sound. The
            // screen is on now, so a second try can show it.
            new Handler(Looper.getMainLooper()).postDelayed(
                () -> showAgain(manager, tag, callId, notification), 2_000);
        }
    }

    /** Without the full-screen view the phone would ring with a dark screen. */
    @SuppressWarnings("deprecation")
    private static void wakeScreen(Context context) {
        PowerManager power = context.getSystemService(PowerManager.class);
        if (power.isInteractive()) return;
        try {
            power.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP,
                "mesta:ringing").acquire(15_000);
        } catch (RuntimeException ignored) {
            // The ringtone and the notification are already there.
        }
    }

    /** A phone unlocked while it rings shows the call, not only its sound. */
    private static void showAgainAfterUnlock(
        Context context, NotificationManager manager, String tag, String callId, Notification notification) {
        long started = SystemClock.elapsedRealtime();
        context.registerReceiver(new BroadcastReceiver() {
            @Override
            public void onReceive(Context ignored, Intent intent) {
                context.unregisterReceiver(this);
                long left = RING_MS - (SystemClock.elapsedRealtime() - started);
                if (left < 2_000) return;
                showAgain(manager, tag, callId, notification);
            }
        }, new IntentFilter(Intent.ACTION_USER_PRESENT));
    }

    private static boolean isPosted(NotificationManager manager, String tag) {
        for (StatusBarNotification item : manager.getActiveNotifications()) {
            if (tag.equals(item.getTag())) return true;
        }
        return false;
    }

    private static void showAgain(
        NotificationManager manager, String tag, String callId, Notification notification) {
        if (MainActivity.isForeground() || IncomingCallActivity.isShowing(callId)) return;
        for (StatusBarNotification item : manager.getActiveNotifications()) {
            // Gone means answered, declined or ended.
            if (!tag.equals(item.getTag())) continue;
            manager.cancel(tag, 0);
            manager.notify(tag, 0, notification);
            return;
        }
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
