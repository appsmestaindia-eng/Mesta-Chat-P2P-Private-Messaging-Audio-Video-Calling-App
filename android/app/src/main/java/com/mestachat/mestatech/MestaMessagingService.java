package com.mestachat.mestatech;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/** Pushes sent straight to Firebase. Those sent through OneSignal arrive in MestaPushExtension. */
public class MestaMessagingService extends FirebaseMessagingService {

    @Override
    public void onNewToken(String token) {
        MestaBridge.prefs(this).edit().putString("token", token).apply();
        MainActivity.emit("mesta:native-ready");
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        Map<String, String> data = message.getData();
        // Android hands every push to every listener. OneSignal marks its own
        // with "custom"; drawing it here too would show it twice.
        if (data.containsKey("custom") || data.get("type") == null) return;
        PushHandler.handle(getApplicationContext(), data);
    }
}
