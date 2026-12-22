package com.mesta.chat

import android.content.Context
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.google.firebase.messaging.FirebaseMessaging

/**
 * The `MestaNative` object the web layer talks to.
 *
 * `getFcmToken` has to be synchronous, so it returns the cached token and starts
 * an async fetch when the cache is empty. The fetch result is pushed back into
 * the page as a `mesta:fcm-token` event, which `startFcmTokenSync` listens for.
 */
class MestaBridge(
    private val context: Context,
    private val webView: WebView,
) {
    @JavascriptInterface
    fun isNativeApp(): Boolean = true

    @JavascriptInterface
    fun platform(): String = "android"

    @JavascriptInterface
    fun getFcmToken(): String? {
        val cached = TokenStore.read(context)
        if (cached.isNullOrBlank()) refreshToken()
        return cached
    }

    @JavascriptInterface
    fun deleteFcmToken(): Boolean {
        TokenStore.clear(context)
        FirebaseMessaging.getInstance().deleteToken()
        return true
    }

    /**
     * Returns the current grant state and starts the request when it is missing.
     * The dialog is asynchronous, so a `false` here means "asked, retry later" —
     * the web layer re-registers on the next foreground pass.
     */
    @JavascriptInterface
    fun requestNotificationPermission(): Boolean {
        val granted = MainActivity.hasNotificationPermission(context)
        if (!granted) MainActivity.requestNotificationPermission()
        return granted
    }

    @JavascriptInterface
    fun getDeviceId(): String = DeviceId.get(context)

    @JavascriptInterface
    fun getAppId(): String = context.packageName

    @JavascriptInterface
    fun getAppVersion(): String = try {
        context.packageManager.getPackageInfo(context.packageName, 0).versionName ?: "unknown"
    } catch (e: Exception) {
        "unknown"
    }

    private fun refreshToken() {
        FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
            if (!task.isSuccessful) return@addOnCompleteListener
            val token = task.result ?: return@addOnCompleteListener
            TokenStore.save(context, token)
            dispatchTokenRefresh(token)
        }
    }

    companion object {
        @Volatile
        private var active: WebView? = null

        fun attach(webView: WebView) {
            active = webView
        }

        fun detach() {
            active = null
        }

        /** Pushes a rotated token into the page so the web layer re-registers. */
        fun dispatchTokenRefresh(token: String) {
            if (token.isBlank()) return
            val view = active ?: return
            val escaped = token.replace("\\", "\\\\").replace("'", "\\'")
            view.post {
                view.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('mesta:fcm-token'," +
                        "{detail:{token:'$escaped'}}));",
                    null,
                )
            }
        }
    }
}
