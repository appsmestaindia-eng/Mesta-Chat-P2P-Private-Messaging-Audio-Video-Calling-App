# Android FCM reference implementation

**This directory is not compiled by this repository.** The workspace is a React +
Vite web app; there is no Gradle project here and no APK is built from it. These
files are the native half of the FCM flow, written so the APK build has exactly
what the web layer expects. Nothing here has been built or run on a device.

## Two different Firebase files

| File | Where it goes | What it is |
|---|---|---|
| `google-services.json` | `app/google-services.json` in the APK | Android **client** config. Read by the Gradle plugin. |
| service account JSON | `/admin/firebase` in the web app | **Server** credentials. Signs FCM sends. Never ship this in the APK. |

Uploading the service account JSON into the APK, or `google-services.json` into
the admin panel, is the most common way this flow breaks. The admin panel
rejects `google-services.json` explicitly.

## What the web layer calls

`src/lib/fcm.ts` reads `window.MestaNative` and expects:

| Method | Returns | Notes |
|---|---|---|
| `getFcmToken()` | `string \| null` | Synchronous. Returns the cached token; a miss kicks off an async fetch. |
| `deleteFcmToken()` | `boolean` | Deletes the token on the device at sign-out. |
| `onTokenRefresh(cb)` | `void` | Implemented in the JS shim, not in Kotlin — see `mesta-bridge.js`. |
| `requestNotificationPermission()` | `boolean` | Returns the *current* grant state and starts the request when denied. |
| `getDeviceId()` | `string` | Stable per-install id. |
| `getAppId()` | `string` | Firebase Android app id or package name. |
| `getAppVersion()` | `string` | Version name. |

## Wiring order

1. Copy `google-services.json` into `app/`.
2. Apply the `com.google.gms.google-services` plugin.
3. Add the dependencies from `app/build.gradle.kts`.
4. Merge the manifest entries.
5. Register `MestaFirebaseMessagingService` and create the channels in
   `Application.onCreate()`.
6. Inject `mesta-bridge.js` into the WebView before the page loads.
7. Sign in on the device. `startFcmTokenSync()` registers the token through
   `fcm-register`; the admin panel's device count moves from 0 to 1.

## What is still unverified

No APK has been built from these files, no device has registered a token, and no
notification has been delivered. The backend half is verified; the native half is
not.
