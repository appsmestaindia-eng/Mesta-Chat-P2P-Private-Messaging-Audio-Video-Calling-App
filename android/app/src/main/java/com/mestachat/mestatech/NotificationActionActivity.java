package com.mestachat.mestatech;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.os.Bundle;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Target of notification taps and call buttons; replies go to ReplyService. It is not exported, so another
 * app cannot forge a call answer. The action is stored for the page,
 * which owns the encryption keys and the WebRTC session.
 */
public class NotificationActionActivity extends Activity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Intent intent = getIntent();
        String kind = intent.getStringExtra("kind");
        String tag = intent.getStringExtra("tag");
        boolean needsScreen = true;
        boolean needsPage = true;
        try {
            JSONObject payload = new JSONObject(intent.getStringExtra("payload"));
            if ("call".equals(kind) && "reject".equals(payload.optString("action"))) {
                needsScreen = false;
                // Dismissing a group call only silences this phone.
                if (payload.optBoolean("isGroup")) needsPage = false;
            }
            if (needsPage) MestaBridge.queueAction(this, kind, payload.toString());
        } catch (JSONException | NullPointerException ignored) {
            // A malformed intent just opens the app.
        }

        getSystemService(NotificationManager.class).cancel(tag, 0);
        if ("call".equals(kind) && tag != null) {
            // Taken or refused: this call may not ring here again.
            ChatNotifications.firstSight(this, "over:" + tag.substring(tag.indexOf(':') + 1));
            IncomingCallActivity.dismiss(tag.substring(tag.indexOf(':') + 1));
        }
        if ("open".equals(kind) && tag != null && tag.startsWith("chat:")) {
            ChatNotifications.clear(this, tag.substring(5));
        }

        if (needsPage) {
            if (needsScreen || !MainActivity.hasPage()) {
                // With the app closed, a decline has to start it; it
                // goes to the back again once the action has been carried out.
                MainActivity.returnToBackAfterAction(!needsScreen);
                startActivity(new Intent(this, MainActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
            }
            MainActivity.emit("mesta:native-action");
        }
        finish();
    }
}
