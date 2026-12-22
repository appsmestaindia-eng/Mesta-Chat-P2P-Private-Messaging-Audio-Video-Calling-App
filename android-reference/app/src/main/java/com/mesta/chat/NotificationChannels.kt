package com.mesta.chat

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.provider.Settings

/**
 * The two channels the server addresses by id. `buildFcmMessage` sets
 * `channel_id` to one of these, so the names must match exactly.
 */
object NotificationChannels {
    const val MESSAGES = "mesta_messages"
    const val CALLS = "mesta_calls"

    fun create(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return

        val messages = NotificationChannel(
            MESSAGES,
            "Messages",
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = "New chat messages"
            enableVibration(true)
        }

        val calls = NotificationChannel(
            CALLS,
            "Calls",
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = "Incoming voice and video calls"
            enableVibration(true)
            setSound(
                Settings.System.DEFAULT_RINGTONE_URI,
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build(),
            )
        }

        manager.createNotificationChannel(messages)
        manager.createNotificationChannel(calls)
    }

    fun forCategory(category: String?): String = when (category) {
        "call", "call_invite", "call_start", "call_end" -> CALLS
        else -> MESSAGES
    }
}
