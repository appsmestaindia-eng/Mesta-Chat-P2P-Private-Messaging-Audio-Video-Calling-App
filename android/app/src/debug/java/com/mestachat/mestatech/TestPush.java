package com.mestachat.mestatech;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import java.util.HashMap;
import java.util.Map;

/** Test builds only: hands the app a push as OneSignal would. */
public class TestPush extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        Map<String, String> data = new HashMap<>();
        for (String key : intent.getExtras().keySet()) data.put(key, String.valueOf(intent.getExtras().get(key)));
        PendingResult result = goAsync();
        new Thread(() -> { PushHandler.handle(context.getApplicationContext(), data); result.finish(); }).start();
    }
}
