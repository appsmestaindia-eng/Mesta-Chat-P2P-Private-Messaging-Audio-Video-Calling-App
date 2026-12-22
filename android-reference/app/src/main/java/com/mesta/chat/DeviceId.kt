package com.mesta.chat

import android.content.Context
import java.util.UUID

/** Stable per-install identifier, generated once and kept across launches. */
object DeviceId {
    private const val PREFS = "mesta_device"
    private const val KEY = "device_id"

    fun get(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        prefs.getString(KEY, null)?.let { return it }
        val id = UUID.randomUUID().toString()
        prefs.edit().putString(KEY, id).apply()
        return id
    }
}
