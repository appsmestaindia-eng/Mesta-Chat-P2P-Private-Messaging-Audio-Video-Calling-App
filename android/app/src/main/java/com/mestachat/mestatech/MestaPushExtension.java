package com.mestachat.mestatech;

import androidx.annotation.Keep;
import com.onesignal.notifications.INotificationReceivedEvent;
import com.onesignal.notifications.INotificationServiceExtension;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import org.json.JSONObject;

/**
 * The server sends through OneSignal; this app draws its own notifications.
 * OneSignal calls this class for every push, also while the app is closed.
 */
@Keep
public class MestaPushExtension implements INotificationServiceExtension {

    @Override
    public void onNotificationReceived(INotificationReceivedEvent event) {
        JSONObject extra = event.getNotification().getAdditionalData();
        // A message sent by hand from the OneSignal dashboard has no type.
        if (extra == null || extra.optString("type").isEmpty()) return;
        Map<String, String> data = new HashMap<>();
        for (Iterator<String> keys = extra.keys(); keys.hasNext(); ) {
            String key = keys.next();
            data.put(key, extra.optString(key));
        }
        event.preventDefault(true);
        PushHandler.handle(event.getContext(), data);
    }
}
