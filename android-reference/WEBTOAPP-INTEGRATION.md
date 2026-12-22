# WebToApp integration findings

Sources: `webtoapp.design/blog/documentation`, `/blog/advanced-push-notifications`,
`/blog/push-notification-permissions`, `/blog/onesignal-functions`,
`/blog/app-helper-script`, `/blog/send-push-notification`. Fetched 2026-12-20.

## 1. Why `MestaNative` was not found

WebToApp does not register a bridge object. It injects **global functions** into
the page after load. The contract in `src/lib/fcm.ts` looks for
`window.MestaNative.getFcmToken()`; that object was never going to exist.

The builder is not incapable of exposing a token. The contract was wrong.

## 2. The documented push API

| Function | Shape | Notes |
|---|---|---|
| `getNotificationToken()` | `await` → `{ token }` | The app instance's push token |
| `notificationPermissionsGranted()` | `await` → `{ granted }` | Boolean |
| `requestNotificationPermissions(openSettingsIfNecessary)` | `await` → void | `true` opens OS settings if previously denied |
| `executeWhenAppReady(fn)` | sync | Runs `fn` only inside the app, after injection. Also the app-vs-browser detector |
| `getAppPlatform()` | sync → `"android"` \| `"ios"` \| `null` | `null` means browser |
| `oneSignalLogin(externalId)` | sync | Only if OneSignal is enabled |
| `oneSignalLogout()` | sync | Only if OneSignal is enabled |

Helper script: `https://webtoapp.design/static/js/app-helper.js` (minified, not
obfuscated). It can be self-hosted.

Documented token caveats, verbatim in substance: the token changes when the same
user uses a different device, when the app is reinstalled, or when app data is
cleared. Store one token per device per user. Keep tokens secret.

## 3. The constraint that decides the path

`getNotificationToken()` returns **WebToApp's push token**, not a Firebase
registration token. The documentation states delivery happens by calling the
webtoapp.design API with that token and the app-specific API key.

Consequences:

- The token **cannot** be sent through `push-send`, which uses FCM HTTP v1 and
  expects an FCM registration token. FCM would reject it as `INVALID_ARGUMENT`.
- `fcm-register` can still store it, but storing it in `fcm_tokens` would be
  misleading: that table feeds an FCM sender that cannot deliver to it.
- Delivery must go through WebToApp's API, or through OneSignal if enabled.

## 4. Path A — integrate with WebToApp's push system

Viable. Requires a **new delivery path**, not a reuse of `push-send`.

1. Detect the app with `getAppPlatform() !== null`, or wrap in
   `executeWhenAppReady`. Do not use `MestaNative`.
2. Inside `executeWhenAppReady`, call `getNotificationToken()` and store
   `{ token, deviceId, appVersion, platform: 'webtoapp' }` against the signed-in
   user. A new table or a `provider` column is needed — `fcm_tokens` is FCM-only.
3. Re-read the token on every foreground pass, because it rotates on reinstall
   and data clear. There is no documented token-refresh event, so polling on
   resume is the only supported mechanism.
4. Send through the WebToApp API with the app-specific API key. That key is a
   server secret and must live in an Edge Function, never in the bundle.
5. Keep the browser/PWA Web Push path untouched.

Open questions that must be answered before building:

- Does the plan include push notifications? The docs gate every push function on
  it, and the functions throw if it is not included.
- What is the exact send endpoint and payload? The API reference is behind the
  app dashboard, which I cannot access.
- Is OneSignal enabled? If so, `oneSignalLogin(userId)` plus OneSignal's REST API
  is a second delivery path and may be simpler than WebToApp's own API.

## 5. Path B — why custom native or Capacitor is required

Path B is only necessary if one of these is true:

- the plan does not include push notifications, or
- WebToApp's API cannot express the notification payload this product needs, or
- the product requires the token to be an FCM token so `push-send` stays the
  single sender.

In those cases the token must come from Firebase directly, which means
`FirebaseMessaging.getInstance().token` in code compiled into the APK, which
means `addJavascriptInterface` or a Capacitor plugin. WebToApp does not accept
custom Kotlin, so that is impossible there. See `CAPACITOR-MIGRATION.md`.

## 6. What was not changed

The production notification pipeline is untouched: `push-send`, `fcm-register`,
`fcm-admin`, `src/lib/push.ts`, and the Web Push service worker all behave
exactly as before. The only additions are read-only diagnostics.
