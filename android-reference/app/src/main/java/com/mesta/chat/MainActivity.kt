package com.mesta.chat

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    private val permissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            // A grant can arrive after the first registration attempt failed.
            if (granted) MestaBridge.dispatchTokenRefresh(TokenStore.read(this) ?: "")
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        instance = this
        NotificationChannels.create(this)

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            webViewClient = WebViewClient()
            addJavascriptInterface(MestaBridge(this@MainActivity, this), "MestaNative")
        }
        setContentView(webView)
        MestaBridge.attach(webView)

        webView.loadUrl("https://mesta.chat/app")
        if (!hasNotificationPermission(this)) requestNotificationPermission()
    }

    override fun onResume() {
        super.onResume()
        // A token can rotate while the app is backgrounded. Warming the cache
        // here means the web layer's visibilitychange pass sees the new value.
        MestaBridge.dispatchTokenRefresh(TokenStore.read(this) ?: "")
    }

    override fun onDestroy() {
        MestaBridge.detach()
        instance = null
        super.onDestroy()
    }

    companion object {
        private var instance: MainActivity? = null

        fun hasNotificationPermission(context: Context): Boolean {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
            return ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
        }

        fun requestNotificationPermission() {
            val activity = instance ?: return
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
            activity.permissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }
}
