# Why the WebToApp APK cannot satisfy the FCM contract

## The boundary

`src/lib/fcm.ts` reads the token from `window.MestaNative.getFcmToken()`. That
object only exists if native code calls:

```kotlin
webView.addJavascriptInterface(MestaBridge(context, webView), "MestaNative")
```

`addJavascriptInterface` is a method on `android.webkit.WebView`. It can only be
called from Kotlin/Java source that is compiled into the APK.

A WebToApp APK is generated from WebToApp's own template. You supply a URL and
configuration; you do not supply Kotlin classes, and you cannot register a
JavaScript interface into their `WebView`. Their `NotificationFcmService` is
internal to their SDK: it receives messages and posts notifications, but it does
not expose the token to the page.

So the token exists inside the APK and is unreachable from JavaScript. This is
not a bug in the web code and no web-side change can cross it. The only two
outcomes inside a WebToApp build are:

- `window.MestaNative` is `undefined` → `fcmStatus()` returns `no-bridge`
- the wrapper exposes some other object → the diagnostic page reports its name

## Confirm it on the device

Open `/app/diagnostics` inside the installed APK. It reports:

- whether `window.MestaNative` exists and which of the six contract methods are callable
- every known wrapper global (`Android`, `WebToApp`, `WTApp`, `Capacitor`, …)
- any other global exposing token/bridge/device/push functions
- Web Push availability, which is expected to be absent in a WebView

Copy the report. It is the definitive answer for that specific APK build.

## Migration path: Capacitor

Capacitor compiles your own `MainActivity`, so the existing bridge attaches
unchanged. No web code changes are needed — the contract stays identical.

1. `npm i @capacitor/core @capacitor/cli @capacitor/android && npx cap init`
2. `npx cap add android`
3. Copy `app/src/main/java/com/mesta/chat/*.kt` into
   `android/app/src/main/java/com/mesta/chat/`
4. Put `google-services.json` in `android/app/` and apply the
   `com.google.gms.google-services` plugin (see `app/build.gradle.kts`)
5. Attach the bridge in `MainActivity.onCreate`, after `super.onCreate`:

```kotlin
package com.mesta.chat

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // bridge.webView is the Capacitor WebView. Registering here keeps the
        // synchronous contract that src/lib/fcm.ts expects.
        bridge.webView.addJavascriptInterface(
            MestaBridge(applicationContext, bridge.webView),
            "MestaNative",
        )
        MestaBridge.attach(bridge.webView)
        NotificationChannels.createAll(this)
    }
}
```

6. `npx cap sync android && cd android && ./gradlew assembleDebug`

`MestaBridge.kt` already dispatches `mesta:fcm-token` on token rotation, which
`startFcmTokenSync()` listens for, so requirement 3 needs no extra work.

## If you must stay on WebToApp

The only integration WebToApp offers is its own notification pipeline. That
pipeline does not call `fcm-register`, so the Admin Panel device count stays at
zero and `push-send` cannot target the device. Accepting it means accepting that
Android push is managed outside this backend — it is not a fix for this
requirement, it is a different product decision.
