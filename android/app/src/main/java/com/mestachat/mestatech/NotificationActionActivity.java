package com.mestachat.mestatech;

import android.app.Activity;
import android.app.NotificationManager;
import android.app.RemoteInput;
import android.content.Intent;
import android.os.Bundle;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Target of every notification tap and button. It is not exported, so another
 * app cannot forge a reply or a call answer. The action is stored for the page,
 * which owns the encryption keys and the WebRTC session.
 */
public class NotificationActionActivity extends Activity {

    static final String REPLY_KEY = "reply_text";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Intent intent = getIntent();
        String kind = intent.getStringExtra("kind");
        String tag = intent.getStringExtra("tag");
        boolean isReply = "reply".equals(kind);
        boolean needsScreen = true;
        boolean needsPage = true;
        String chatId = "";
        try {
            JSONObject payload = new JSONObject(intent.getStringExtra("payload"));
            if (isReply) {
                Bundle input = RemoteInput.getResultsFromIntent(intent);
                CharSequence text = input == null ? null : input.getCharSequence(REPLY_KEY);
                chatId = payload.optString("conversationId");
                if (text == null || text.toString().trim().isEmpty()) needsPage = false;
                else payload.put("text", text.toString());
                needsScreen = false;
            } else if ("call".equals(kind) && "reject".equals(payload.optString("action"))) {
                needsScreen = false;
                // Dismissing a group call only silences this phone.
                if (payload.optBoolean("isGroup")) needsPage = false;
            }
            if (needsPage) MestaBridge.queueAction(this, kind, payload.toString());
        } catch (JSONException | NullPointerException ignored) {
            // A malformed intent just opens the app.
        }

        if (!isReply) getSystemService(NotificationManager.class).cancel(tag, 0);
        if ("call".equals(kind) && tag != null) {
            IncomingCallActivity.dismiss(tag.substring(tag.indexOf(':') + 1));
        }
        if ("open".equals(kind) && tag != null && tag.startsWith("chat:")) {
            ChatNotifications.clear(this, tag.substring(5));
        }

        if (needsPage) {
            if (needsScreen || !MainActivity.hasPage()) {
                // With the app closed, a reply or decline has to start it; it
                // goes to the back again once the action has been carried out.
                MainActivity.returnToBackAfterAction(!needsScreen);
                startActivity(new Intent(this, MainActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
            }
            MainActivity.emit("mesta:native-action");
            if (isReply) MainActivity.expectReply(getApplicationContext(), chatId);
        }
        finish();
    }
}
