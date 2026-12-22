package com.mesta.chat

import android.app.Application

class MestaApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        // Channels must exist before the first notification arrives, otherwise
        // Android drops it silently on API 26+.
        NotificationChannels.create(this)
    }
}
