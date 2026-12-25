package com.mestachat.mestatech;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.StatusBarNotification;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.HashMap;
import java.util.Map;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Feeds the app the payloads push-send produces and reads the notification shade. */
@RunWith(AndroidJUnit4.class)
public class PushHandlerTest {

    private Context context;
    private NotificationManager manager;

    @Before
    public void setUp() throws Exception {
        context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        manager = context.getSystemService(NotificationManager.class);
        MestaBridge.prefs(context).edit().clear().putString("push_user", "me").commit();
        manager.cancelAll();
        Thread.sleep(500);
    }

    private static Map<String, String> data(String... pairs) {
        Map<String, String> map = new HashMap<>();
        map.put("recipientId", "me");
        for (int i = 0; i < pairs.length; i += 2) map.put(pairs[i], pairs[i + 1]);
        return map;
    }

    private Notification shown(String tag) throws Exception {
        for (int i = 0; i < 20; i++) {
            for (StatusBarNotification item : manager.getActiveNotifications()) {
                if (tag.equals(item.getTag())) return item.getNotification();
            }
            Thread.sleep(100);
        }
        return null;
    }

    private static Bundle lastMessage(Notification notification) {
        Parcelable[] messages = notification.extras.getParcelableArray(Notification.EXTRA_MESSAGES);
        return (Bundle) messages[messages.length - 1];
    }

    @Test
    public void directMessageShowsSenderAndText() throws Exception {
        PushHandler.handle(context, data("type", "message", "chatId", "c1", "messageId", "m1", "title", "Darshan",
            "senderName", "Darshan", "body", "Hello", "bodyPreview", "Hello", "groupName", "",
            "isGroupChat", "false", "senderId", "other", "showPreview", "true", "category", "messages"));
        Notification notification = shown("chat:c1");
        assertNotNull(notification);
        assertEquals("Hello", lastMessage(notification).getCharSequence("text").toString());
        assertEquals("Darshan", lastMessage(notification).getCharSequence("sender").toString());
        assertEquals(Notification.VISIBILITY_PUBLIC, notification.visibility);
    }

    @Test
    public void groupMessageShowsGroupSenderAndText() throws Exception {
        PushHandler.handle(context, data("type", "message", "chatId", "g1", "messageId", "m2", "title", "Family",
            "senderName", "Asha", "body", "Dinner?", "bodyPreview", "Dinner?", "groupName", "Family",
            "isGroupChat", "true", "senderId", "other", "showPreview", "true", "category", "groups"));
        Notification notification = shown("chat:g1");
        assertNotNull(notification);
        assertEquals("Family",
            notification.extras.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE).toString());
        assertEquals("Dinner?", lastMessage(notification).getCharSequence("text").toString());
        assertEquals("Asha", lastMessage(notification).getCharSequence("sender").toString());
    }

    @Test
    public void repeatedPushIsShownOnce() throws Exception {
        for (int i = 0; i < 2; i++) {
            PushHandler.handle(context, data("type", "message", "chatId", "c2", "messageId", "m3",
                "senderName", "A", "title", "A", "bodyPreview", "Once", "isGroupChat", "false"));
        }
        assertEquals(1, shown("chat:c2").extras.getParcelableArray(Notification.EXTRA_MESSAGES).length);
    }

    @Test
    public void directCallRingsFullScreenAndStops() throws Exception {
        PushHandler.handle(context, data("type", "incoming_call", "callId", "k1", "chatId", "c1",
            "title", "Darshan", "callerName", "Darshan", "body", "Incoming video call", "callType", "video",
            "isGroupChat", "false"));
        Notification notification = shown("call:k1");
        assertNotNull(notification);
        assertEquals("Darshan", notification.extras.getCharSequence(Notification.EXTRA_TITLE).toString());
        assertEquals("Incoming video call", notification.extras.getCharSequence(Notification.EXTRA_TEXT).toString());
        assertNotNull(notification.fullScreenIntent);
        assertEquals(2, notification.actions.length);
        assertTrue((notification.flags & Notification.FLAG_INSISTENT) != 0);
        PushHandler.handle(context, data("type", "call_ended", "callId", "k1"));
        Thread.sleep(500);
        assertNull(shown("call:k1"));
    }

    @Test
    public void groupCallNamesGroupAndCaller() throws Exception {
        PushHandler.handle(context, data("type", "group_call", "callId", "k2", "groupCallId", "k2", "chatId", "g1",
            "title", "Family", "callerName", "Family", "senderName", "Asha", "callType", "audio",
            "body", "Incoming group voice call", "isGroupChat", "true"));
        Notification notification = shown("groupcall:k2");
        assertNotNull(notification);
        assertEquals("Family", notification.extras.getCharSequence(Notification.EXTRA_TITLE).toString());
        assertEquals("Asha started a group voice call",
            notification.extras.getCharSequence(Notification.EXTRA_TEXT).toString());
    }

    @Test
    public void ownMovementAndOtherAccountsAreDropped() throws Exception {
        PushHandler.handle(context, data("type", "message", "eventId", "e1", "category", "movements",
            "senderId", "me", "title", "Me", "body", "shared a new Movement."));
        PushHandler.handle(context, data("type", "message", "eventId", "e2", "recipientId", "someone",
            "title", "X", "body", "Y"));
        assertNull(shown("event:e1"));
        assertNull(shown("event:e2"));
        PushHandler.handle(context, data("type", "message", "eventId", "e3", "category", "movements",
            "senderId", "other", "title", "Asha", "body", "shared a new Movement."));
        assertNotNull(shown("event:e3"));
    }

    @Test
    public void callWakesASleepingPhone() throws Exception {
        android.os.PowerManager power = context.getSystemService(android.os.PowerManager.class);
        InstrumentationRegistry.getInstrumentation().getUiAutomation()
            .executeShellCommand("input keyevent KEYCODE_SLEEP").close();
        for (int i = 0; i < 50 && power.isInteractive(); i++) Thread.sleep(100);
        Thread.sleep(2000);
        PushHandler.handle(context, data("type", "incoming_call", "callId", "k3", "chatId", "c1",
            "title", "Darshan", "body", "Incoming voice call", "callType", "audio", "isGroupChat", "false"));
        long start = System.currentTimeMillis();
        while (!IncomingCallActivity.isShowing("k3") && System.currentTimeMillis() - start < 25_000) Thread.sleep(200);
        android.util.Log.i("MestaTest", "ring screen after " + (System.currentTimeMillis() - start) + " ms, screen on: "
            + power.isInteractive());
        assertTrue("ring screen shown", IncomingCallActivity.isShowing("k3"));
        for (int i = 0; i < 50 && !power.isInteractive(); i++) Thread.sleep(100);
        assertTrue("screen turned on", power.isInteractive());
        Thread.sleep(6000);
        PushHandler.handle(context, data("type", "call_ended", "callId", "k3"));
        for (int i = 0; i < 50 && IncomingCallActivity.isShowing("k3"); i++) Thread.sleep(100);
        assertTrue("ring screen closed", !IncomingCallActivity.isShowing("k3"));
    }
}
