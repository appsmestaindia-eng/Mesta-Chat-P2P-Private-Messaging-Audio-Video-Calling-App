package com.mestachat.mestatech;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.graphics.Bitmap;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import androidx.core.app.RemoteInput;
import androidx.core.graphics.drawable.IconCompat;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** One notification per chat, listing its unread messages, like other messengers. */
final class ChatNotifications {

    private static final int HISTORY = 8;
    private static final int SEEN = 200;

    static String tag(String chatId) {
        return "chat:" + chatId;
    }

    /** True the first time a message id is seen, so a repeated push shows nothing. */
    static synchronized boolean firstSight(Context context, String messageId) {
        SharedPreferences prefs = MestaBridge.prefs(context);
        JSONArray seen = array(prefs.getString("seen", null));
        for (int i = 0; i < seen.length(); i++) {
            if (messageId.equals(seen.optString(i))) return false;
        }
        seen.put(messageId);
        while (seen.length() > SEEN) seen.remove(0);
        prefs.edit().putString("seen", seen.toString()).apply();
        return true;
    }

    static synchronized boolean wasSeen(Context context, String id) {
        JSONArray seen = array(MestaBridge.prefs(context).getString("seen", null));
        for (int i = 0; i < seen.length(); i++) {
            if (id.equals(seen.optString(i))) return true;
        }
        return false;
    }

    static synchronized void add(Context context, Map<String, String> data) {
        String chatId = value(data, "chatId");
        SharedPreferences prefs = MestaBridge.prefs(context);
        // A swiped-away or opened notification starts the list again.
        JSONObject chat = isShowing(context, chatId) ? object(prefs.getString(tag(chatId), null)) : new JSONObject();
        try {
            JSONArray messages = chat.optJSONArray("messages");
            if (messages == null) messages = new JSONArray();
            String sender = value(data, "senderName");
            if (sender.isEmpty() || "true".equals(data.get("redacted"))) sender = value(data, "title");
            String text = value(data, "messagePreview");
            if (text.isEmpty()) text = value(data, "bodyPreview");
            if (text.isEmpty()) text = value(data, "body");
            String group = value(data, "chatTitle");
            if (group.isEmpty()) group = value(data, "groupName");
            if (group.isEmpty()) group = value(data, "title");
            messages.put(new JSONObject().put("sender", sender).put("text", text)
                .put("photo", "true".equals(data.get("redacted")) ? "" : value(data, "avatarUrl"))
                .put("time", System.currentTimeMillis()));
            while (messages.length() > HISTORY) messages.remove(0);
            chat.put("messages", messages)
                .put("group", "true".equals(data.get("isGroupChat")) && !"true".equals(data.get("redacted")))
                .put("title", group)
                .put("private", "false".equals(data.get("showPreview")))
                .put("redacted", "true".equals(data.get("redacted")))
                .put("url", value(data, "url"));
        } catch (JSONException ignored) {
            return;
        }
        prefs.edit().putString(tag(chatId), chat.toString()).apply();
        show(context, chatId, chat, "true".equals(data.get("silent")), null);
    }

    /** Puts the sent reply under the message it answers. */
    static synchronized void addOwnReply(Context context, String chatId, String text) {
        SharedPreferences prefs = MestaBridge.prefs(context);
        JSONObject chat = object(prefs.getString(tag(chatId), null));
        JSONArray messages = chat.optJSONArray("messages");
        if (messages == null) return;
        try {
            messages.put(new JSONObject().put("text", text).put("time", System.currentTimeMillis()));
            while (messages.length() > HISTORY) messages.remove(0);
        } catch (JSONException ignored) {
            return;
        }
        prefs.edit().putString(tag(chatId), chat.toString()).apply();
        show(context, chatId, chat, true, null);
    }

    static synchronized void replyPending(Context context, String chatId) {
        JSONObject chat = object(MestaBridge.prefs(context).getString(tag(chatId), null));
        if (chat.optJSONArray("messages") == null) return;
        show(context, chatId, chat, true, "Reply not sent yet. Open Mesta Chat to check.");
    }

    static synchronized void clear(Context context, String chatId) {
        context.getSystemService(NotificationManager.class).cancel(tag(chatId), 0);
        MestaBridge.prefs(context).edit().remove(tag(chatId)).apply();
    }

    private static boolean isShowing(Context context, String chatId) {
        for (StatusBarNotification item : context.getSystemService(NotificationManager.class).getActiveNotifications()) {
            if (tag(chatId).equals(item.getTag())) return true;
        }
        return false;
    }

    private static void show(Context context, String chatId, JSONObject chat, boolean silent, String note) {
        NotificationChannels.create(context);
        JSONArray messages = chat.optJSONArray("messages");
        NotificationCompat.MessagingStyle style =
            new NotificationCompat.MessagingStyle(new Person.Builder().setName("You").build());
        boolean group = chat.optBoolean("group");
        if (group) {
            style.setGroupConversation(true);
            style.setConversationTitle(chat.optString("title"));
        }
        Bitmap photo = null;
        for (int i = 0; i < messages.length(); i++) {
            JSONObject item = messages.optJSONObject(i);
            if (item == null) continue;
            String sender = item.optString("sender");
            Person person = null;
            if (item.has("sender")) {
                Person.Builder who = new Person.Builder().setName(sender.isEmpty() ? "Mesta Chat" : sender);
                Bitmap face = SenderPhoto.get(context, item.optString("photo"));
                if (face != null) {
                    who.setIcon(IconCompat.createWithBitmap(face));
                    if (!group) photo = face;
                }
                person = who.build();
            }
            style.addMessage(item.optString("text"), item.optLong("time"), person);
        }

        String url = chat.optString("url").isEmpty() ? "/app/chats/" + chatId : chat.optString("url");
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, NotificationChannels.MESSAGES)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(NotificationChannels.BRAND)
            .setLargeIcon(photo)
            .setStyle(style)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(chat.optBoolean("private")
                ? NotificationCompat.VISIBILITY_PRIVATE : NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(action(context, "open", json("url", url), tag(chatId)));
        if (note != null) builder.setSubText(note);
        if (silent) builder.setSilent(true);

        // Only real messages can be replied to; a locked account gets no actions.
        if (!chat.optBoolean("redacted")) {
            builder.addAction(new NotificationCompat.Action.Builder(
                    0, "Reply", ReplyService.intent(context, chatId))
                .addRemoteInput(new RemoteInput.Builder(ReplyService.REPLY_KEY).setLabel("Reply").build())
                .build());
            builder.addAction(new NotificationCompat.Action.Builder(
                    0, "Mark as read", ReplyService.actionIntent(context, chatId, "read"))
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ)
                .setShowsUserInterface(false)
                .build());
            builder.addAction(new NotificationCompat.Action.Builder(
                    0, "Mute", ReplyService.actionIntent(context, chatId, "mute"))
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MUTE)
                .setShowsUserInterface(false)
                .build());
        }
        Notification notification = builder.build();
        context.getSystemService(NotificationManager.class).notify(tag(chatId), 0, notification);
    }

    static PendingIntent action(Context context, String kind, String payload, String tag) {
        Intent intent = new Intent(context, NotificationActionActivity.class)
            // A unique data URI keeps one button's extras from replacing another's.
            .setData(Uri.parse("mesta://action/" + Uri.encode(tag) + "/" + kind + "/" + payload.hashCode()))
            .putExtra("kind", kind)
            .putExtra("payload", payload)
            .putExtra("tag", tag)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static String json(String key, String value) {
        return "{" + JSONObject.quote(key) + ":" + JSONObject.quote(value) + "}";
    }

    private static String value(Map<String, String> data, String key) {
        String value = data.get(key);
        return value == null ? "" : value;
    }

    private static JSONArray array(String raw) {
        try {
            return raw == null ? new JSONArray() : new JSONArray(raw);
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static JSONObject object(String raw) {
        try {
            return raw == null ? new JSONObject() : new JSONObject(raw);
        } catch (JSONException e) {
            return new JSONObject();
        }
    }
}
