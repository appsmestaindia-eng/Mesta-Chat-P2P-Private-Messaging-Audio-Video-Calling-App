# Mesta Chat - Setup Checklist

> Names only. Never put secret values in this repo, in chat, or in issues.
> Secret values go only into GitHub Actions secrets / Supabase function secrets.

## Branch state (24 Dec 2026)

- `main` - Android Capacitor app, notification/call fixes. APK build workflow exists.
- `medo-sync` - latest MeDo code, group/offline/Movement fixes.
- Backups: `backup-main-24dec` (from main), `backup-medo-sync-24dec` (from medo-sync).
- [ ] PENDING: merge `medo-sync` into `main`, resolve conflicts keeping fixes from both sides. Do not delete or force-push any branch.

## 1. GitHub Actions secrets (Settings -> Secrets and variables -> Actions)

Add these secret NAMES with their real values in GitHub only:

- [ ] `ANDROID_KEYSTORE_BASE64` - release keystore file, base64 encoded
- [ ] `ANDROID_KEYSTORE_PASSWORD`
- [ ] `ANDROID_KEY_ALIAS`
- [ ] `ANDROID_KEY_PASSWORD`
- [ ] `SUPABASE_ACCESS_TOKEN` - Supabase personal access token for CLI deploys
- [ ] `SUPABASE_PROJECT_REF` - Supabase project reference

Without the keystore secrets, builds are debug-signed only. The release AAB
workflow (`.github/workflows/android-release.yml`) fails fast if they are missing.

## 2. Supabase function secrets (Supabase dashboard -> Edge Functions -> Secrets)

Set these NAMES with real values in Supabase only (never in the repo):

- [ ] `ONESIGNAL_APP_ID`
- [ ] `ONESIGNAL_REST_API_KEY`
- [ ] `FIREBASE_PROJECT_ID`
- [ ] `FIREBASE_CLIENT_EMAIL`
- [ ] `FIREBASE_PRIVATE_KEY` (FCM service account)
- [ ] `VAPID_PUBLIC_KEY`
- [ ] `VAPID_PRIVATE_KEY`
- [ ] `VAPID_SUBJECT`

Also confirm the app's other server keys used by edge functions (Agora,
Cloudinary, TURN) are set there if the functions read them. Client-side
`VITE_*` names are listed in `.env.example` with empty values.

## 3. Deploy order

1. [ ] Merge `medo-sync` into `main` and resolve conflicts (both sides' fixes kept).
2. [ ] Add the GitHub Actions secrets above.
3. [ ] Set the Supabase function secrets above.
4. [ ] Run `.github/workflows/supabase-deploy.yml` manually (Actions -> Run workflow): applies migrations, then deploys edge functions.
5. [ ] Run the Android APK workflow and confirm it passes; install and phone-test.
6. [ ] Run `.github/workflows/android-release.yml` manually to build the signed release AAB artifact.
7. [ ] Publish the website so `/.well-known/assetlinks.json` is live (see below).

## 4. assetlinks live check

- [ ] Open `https://<production-domain>/.well-known/assetlinks.json` in a browser - it must return JSON (not 404/HTML).
- [ ] The SHA-256 fingerprint in it must match the release keystore certificate (`keytool -list -v -keystore <file>`).
- [ ] After publishing, reinstall the app and tap a production link - it should open in the app, not the browser.

## 5. Phone test checklist (Darshan's 5 problems)

Do not call anything final/fixed until these pass on a real phone,
with at least two accounts:

- [ ] Group notification (app closed) shows group name + actual message content.
- [ ] Individual and group notifications show real content + sender, not just "New Message".
- [ ] Offline: previously loaded chats open offline; messages sent offline queue and auto-send when back online.
- [ ] Adding a Movement does not send a notification to yourself.
- [ ] Group name appears for group messages/calls in-app and in Android notifications.
- [ ] Existing working features still work: login remembered, calls (incl. PiP), mute, share from other apps, screenshot blocking.

## Remaining after this checklist file

- Branch merge (`medo-sync` -> `main`) - pending.
- Secret VALUES - to be entered by the owner in GitHub/Supabase only.
- Phone testing - pending.

