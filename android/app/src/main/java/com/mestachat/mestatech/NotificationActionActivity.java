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
        try {
            JSONObject payload = new JSONObject(intent.getStringExtra("payload"));
            if ("reply".equals(kind)) {
                Bundle input = RemoteInput.getResultsFromIntent(intent);
                CharSequence text = input == null ? null : input.getCharSequence(REPLY_KEY);
                if (text != null) payload.put("text", text.toString());
            }
            MestaBridge.prefs(this).edit().putString("action_" + kind, payload.toString()).apply();
        } catch (JSONException | NullPointerException ignored) {
            // A malformed intent just opens the app.
        }
        getSystemService(NotificationManager.class).cancel(intent.getStringExtra("tag"), 0);
        startActivity(new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
        MainActivity.emit("mesta:native-action");
        finish();
    }
}
