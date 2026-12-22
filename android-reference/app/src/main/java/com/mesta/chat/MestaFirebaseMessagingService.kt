package com.mesta.chat

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import androidx.core.app.NotificationCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class MestaFirebaseMessagingService : FirebaseMessagingService() {

    /**
     * Firebase rotates the token on reinstall, restore and periodically. The
     * cache is updated here and the page is told immediately; if the WebView is
     * gone the web layer picks the new value up on its next foreground pass.
     */
    override fun onNewToken(token: String) {
        TokenStore.save(this, token)
        MestaBridge.dispatchTokenRefresh(token)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        val data = message.data
        val title = message.notification?.title ?: data["title"] ?: "Mesta Chat"
        val body = message.notification?.body ?: data["body"] ?: ""
        val channel = NotificationChannels.forCategory(data["category"])

        // App Lock and Secret Chat redaction are decided on the server; the
        // payload already carries the redacted text when it applies.
        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            data["url"]?.let { putExtra("mesta_url", it) }
        }
        val pending = PendingIntent.getActivity(
            this,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val notification = NotificationCompat.Builder(this, channel)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(
                if (channel == NotificationChannels.CALLS) NotificationCompat.CATEGORY_CALL
                else NotificationCompat.CATEGORY_MESSAGE,
            )
            .build()

        val id = (data["tag"] ?: System.currentTimeMillis().toString()).hashCode()
        getSystemService(NotificationManager::class.java)?.notify(id, notification)
    }
}
