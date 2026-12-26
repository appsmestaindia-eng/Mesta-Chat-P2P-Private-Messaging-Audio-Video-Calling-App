package com.mestachat.mestatech;

import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** One notification per caller, which counts the calls missed since it was last opened or swiped away. */
final class MissedCalls {
    private static final String PREFIX = "missed:";

    private MissedCalls() {}

    static synchronized void add(Context context, Map<String, String> data) {
        String callId = value(data, "callId");
        if (!callId.isEmpty() && !ChatNotifications.firstSight(context, PREFIX + callId)) return;

        String chatId = value(data, "chatId");
        String caller = value(data, "callerName");
        if (caller.isEmpty()) caller = value(data, "title");
        String tag = PREFIX + (chatId.isEmpty() ? caller : chatId);
        boolean video = "video".equals(value(data, "callType"));

        SharedPreferences prefs = MestaBridge.prefs(context);
        int voiceCalls = 0;
        int videoCalls = 0;
        if (isShowing(context, tag)) {
            try {
                JSONArray counts = new JSONArray(prefs.getString(tag, "[0,0]"));
                voiceCalls = counts.optInt(0);
                videoCalls = counts.optInt(1);
            } catch (JSONException ignored) {
                // Counting starts again.
            }
        }
        if (video) videoCalls++;
        else voiceCalls++;
        prefs.edit().putString(tag, new JSONArray().put(voiceCalls).put(videoCalls).toString()).apply();

        int count = voiceCalls + videoCalls;
        String kind = videoCalls == 0 ? "voice call" : voiceCalls == 0 ? "video call" : "call";
        String title = count == 1 ? "Missed " + kind : count + " missed " + kind + "s";
        // With content hidden on the lock screen the server leaves the name out.
        String from = "false".equals(data.get("showSender")) || caller.isEmpty() ? "" : " from " + caller;
        String text = (count == 1 ? "You got a missed " + kind : "You got " + count + " missed " + kind + "s") + from;

        long at = 0;
        try {
            at = Long.parseLong(value(data, "missedAt"));
        } catch (NumberFormatException ignored) {
            // An older server does not send the time.
        }
        NotificationCompat.Builder builder =
            new NotificationCompat.Builder(context, NotificationChannels.MESSAGES)
                .setSmallIcon(R.drawable.ic_notification)
                .setColor(NotificationChannels.BRAND)
                .setLargeIcon(from.isEmpty() ? null : SenderPhoto.get(context, value(data, "avatarUrl")))
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setNumber(count)
                .setWhen(at > 0 ? at : System.currentTimeMillis())
                .setShowWhen(true)
                .setCategory(NotificationCompat.CATEGORY_MISSED_CALL)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(ChatNotifications.action(
                    context, "open", ChatNotifications.json("url", "/app/calls"), tag));
        if ("true".equals(data.get("silent"))) builder.setSilent(true);
        context.getSystemService(NotificationManager.class).notify(tag, 0, builder.build());
    }

    /** The call list on screen shows them all. */
    static synchronized void clear(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        for (StatusBarNotification item : manager.getActiveNotifications()) {
            String tag = item.getTag();
            if (tag != null && tag.startsWith(PREFIX)) manager.cancel(tag, item.getId());
        }
    }

    private static boolean isShowing(Context context, String tag) {
        for (StatusBarNotification item : context.getSystemService(NotificationManager.class).getActiveNotifications()) {
            if (tag.equals(item.getTag())) return true;
        }
        return false;
    }

    private static String value(Map<String, String> data, String key) {
        String value = data.get(key);
        return value == null ? "" : value;
    }
}
