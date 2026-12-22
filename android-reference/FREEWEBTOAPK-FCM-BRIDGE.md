# FreeWebToApk FCM token bridge — required native change

## Verified starting point

Parsed from `mesta_chat.apk` (`com.mestachat.mestatech`, 11.9 MB):

| Fact | Evidence |
|---|---|
| Bridge class | `com.webtoapk.template.WebViewActivity$x`, 297 methods |
| Bridge global | `window.WebToApk` (the injected shim reads `window.WebToApk.getDeviceIntegrity`) |
| JS namespace | `window.AppMint`, emits `appmint:<name>` CustomEvents |
| FCM service | `AppMintMessagingService extends FirebaseMessagingService` |
| Firebase project | `mesta-chat-a0225` (`assets/google-services.json`) |
| Token method | **absent** — only `getFacebookAccessToken`, `requestIntegrityToken` |
| `getPushToken` | exists, but on OneSignal's `PushTokenManager` — unreachable from JS |
| `appmint:push` | declared as a string, **no JS shim listens for it** |
| Capacitor | `com/getcapacitor/Bridge` referenced 0 times — bundled, never used |

Requirement 6 is already satisfied: `getNotificationPermission()` and
`requestNotificationPermission()` are both on the bridge today.

## The two methods to add

Add to the class backing `window.WebToApk`:

```kotlin
import android.webkit.JavascriptInterface
import com.google.android.gms.tasks.Tasks
import com.google.firebase.messaging.FirebaseMessaging
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Returns the real FCM registration token for this install.
 * Runs on the WebView JavaBridge thread, so blocking is safe here.
 */
@JavascriptInterface
fun getPushToken(): String {
    return try {
        val token = Tasks.await(
            FirebaseMessaging.getInstance().token,
            10,
            TimeUnit.SECONDS,
        )
        JSONObject().put("token", token).toString()
    } catch (e: Exception) {
        JSONObject().put("error", e.message ?: "token_unavailable").toString()
    }
}
```

Token refresh — keep `AppMintMessagingService` intact, add one override:

```kotlin
object WebViewHolder {
    @Volatile var webView: android.webkit.WebView? = null
}

class AppMintMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        super.onNewToken(token)
        WebViewHolder.webView?.post { view ->
            val quoted = JSONObject.quote(token)
            view.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('appmint:push',{detail:{token:$quoted}}))",
                null,
            )
        }
    }
}
```

Set `WebViewHolder.webView = webView` in `WebViewActivity.onCreate`.

## JavaScript API contract

```ts
// Synchronous, returns a JSON string.
window.WebToApk.getPushToken(): string
//   → '{"token":"<fcm-registration-token>"}'
//   → '{"error":"token_unavailable"}'

// Already present today.
window.WebToApk.getNotificationPermission(): string   // "granted" | "denied"
window.WebToApk.requestNotificationPermission(): void
window.WebToApk.openNotificationSettings(): void

// Fired after Firebase rotates the token.
window.addEventListener('appmint:push', (e) => {
  const token = e.detail?.token;   // string
});
```

## Working example

```ts
const raw = window.WebToApk.getPushToken();
const { token, error } = JSON.parse(raw);
if (error) throw new Error(error);

await supabase.functions.invoke('push-register', {
  body: {
    action: 'register',
    provider: 'fcm',
    token,
    platform: 'android',
    appId: 'com.mestachat.mestatech',
  },
});
```

The website already implements this in `src/lib/freewebtoapk.ts`
(`pushToken`, `onPushToken`, `registerFreeWebToApkDevice`) and calls it from
`AppLayout` only when `hasPushTokenMethod()` is true. No website change is
needed once the builder ships the method.

## Builder configuration

`enableAppMintPush` is a config key in the template. Whether the FreeWebToApk
Builder can add a custom `@JavascriptInterface` method is **not documented in
anything I could verify**, and I will not guess. Ask the builder for:

1. A build with `getPushToken()` on the `window.WebToApk` bridge.
2. `appmint:push` dispatched from `onNewToken`.
3. Confirmation that `google-services.json` stays `mesta-chat-a0225`.

If the builder cannot add bridge methods, the supported alternatives are:

- **OneSignal** — the SDK is already bundled. Call `setPushUser(userId)` (already
  on the bridge) and deliver through OneSignal's REST API instead of FCM HTTP v1.
- **Capacitor migration** — `@capacitor/push-notifications` is already compiled
  in; see `CAPACITOR-MIGRATION.md`.
