# Cove event notifications

## What is implemented

- Advance reminders use each event's reminder value: at start, 5/10/15/30 minutes, 1 hour, or 1 day before.
- Settings → Notifications enables this phone, start alerts, optional end alerts, and a five-second test notification.
- An event with **No reminder** sends no alerts. A zero-minute reminder and a start alert produce one notification.
- Tapping an event alert opens Event Details, including the selected recurring occurrence. Other accounts' alerts cannot open account data.
- Sound and an Android notification channel are configured. Sign-out clears scheduled/visible alerts and revokes remote delivery before removing the session. Remote sign-out requires connectivity; retry if the API cannot be reached.
- Phone scheduling works offline and while the app is closed. It schedules the next 31 days, up to the nearest 60 alerts (including start/end alerts). Opening Cove refreshes that schedule and picks up web changes.
- Remote push uses the backend's current events, including web changes and deletions. Devices use a stored revocation capability, a renewable 30-day registration, and one delivery method at a time. Open Cove at least monthly to renew registration.

## Test phone scheduling first

1. Build/install a new preview APK, then open **Settings → Notifications**.
2. Enable event notifications and accept the OS permission request.
3. Tap **Send test notification**, lock the phone, and expect an alert after about five seconds.
4. Create an event starting 7 minutes from now, set its reminder to **5 minutes before**, and save. Close Cove normally. Expect the advance reminder in about two minutes.
5. Enable start/end alerts; repeat with a short event. Check that zero-minute reminders do not duplicate start alerts.
6. Tap an alert: it should open the event's expanded details. Test while Cove is closed and already open.
7. Edit the event/reminder, delete it, choose No reminder, disable notifications, and sign out. Confirm old phone alarms are removed.

On Android, allow Cove's notifications and, if requested by the OS, **Alarms & reminders** special access. Battery restrictions, Do Not Disturb, force-stop, or a powered-off phone can prevent/delay alerts. No mobile app can deliver an alert while the phone is powered off. Test normal app closure, not Settings → Force stop.

## Android remote push setup

This setup is required once; the current project can use phone scheduling before Firebase is configured.

1. Create a Firebase project. Add an Android application with package **`com.shinei85.cove`**, matching `mobile/app.json`.
2. Download its **google-services.json** (Android client configuration).
3. Follow [Expo's FCM V1 credential guide](https://docs.expo.dev/push-notifications/fcm-credentials/) to create a Google service account key with the required Firebase Messaging permissions. Keep that private key out of Git and all `EXPO_PUBLIC_` settings.
4. From `mobile`, run:

   ```bash
   npx eas-cli@latest credentials --platform android
   ```

   Select the application, then **Google Service Account → Manage your Google Service Account Key for Push Notifications (FCM V1)** and upload the private service account JSON to EAS.

5. In your Expo project's **Environment variables**, create these for the **preview** environment:

   | Name | Value | Visibility/type |
   | --- | --- | --- |
   | `COVE_GOOGLE_SERVICES_FILE` | Upload `google-services.json` | Secret, file |
   | `EXPO_PUBLIC_REMOTE_PUSH_ENABLED` | `true` | Plain text, string |
   | `EXPO_PUBLIC_API_URL` | Your reachable HTTPS Cove API | Plain text, string |

   `app.config.js` reads the file path that EAS supplies. For local Expo commands with remote push enabled, provide a local path to the same Android client configuration. Expo Go does not support Android remote push.

6. Deploy the backend changes. Verify the destination database/schema first, then in the server's deployment environment run:

   ```bash
   npx prisma generate
   npx prisma migrate deploy
   npm run build
   ```

   On Windows, stop the running local API before `prisma generate`. During implementation, Windows refused to replace the in-use Prisma engine DLL (`EPERM`); generated model types were available and compilation passed, but a clean regeneration still needs that DLL released. On October 14, 2026, the notification migration was applied to the configured Supabase `cove-test` schema; the deployed API health endpoint also reported that schema.

   These migrations add `PushDevice` and `PushDelivery`; no existing application tables are replaced. The backend defaults to remote reminders disabled until you set **`PUSH_REMINDERS_ENABLED=true`**. Use an **always-on API instance**: a sleeping free Render instance cannot run the reminder worker on time. The worker polls every 30 seconds and retries transient failures within a five-minute window.

   Optional: enable Expo's enhanced push security and set **`EXPO_ACCESS_TOKEN`** on the backend only. Do not place it in the mobile bundle.

7. Rebuild:

   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```

8. Install the new APK. In **Settings → Notifications**, enable notifications and choose **Delivery → Push notifications**. Keep the phone online. Scheduled phone alarms are cancelled when switching to remote delivery, preventing duplicate local/remote alerts.
9. Repeat the short-event test with the app closed. Then change/delete an event on the web while Cove remains closed and verify the remote reminder follows the updated data.

Push service acceptance is recorded separately from delivery receipts. A successful Expo receipt confirms handoff to FCM/APNs, not that the user saw an alert. Transient retry ambiguity can occasionally duplicate remote notifications; delivery is best effort, not an exact-time guarantee.

## iOS

Phone scheduling uses the same event planner. Remote push additionally needs an Apple Developer membership, a bundle identifier, APNs credentials configured through EAS, and an iOS build. The current remote build gate is configured around the Android/Firebase setup; iOS remote enablement requires its own build configuration.

## Verification status

Mobile/server TypeScript, schema validation, lint (no errors), the Android export, five phone/planner tests, and six worker/device authorization tests passed. The tests use native/service/database doubles; they do not prove actual OS delivery. The notification migration is applied to the configured Supabase `cove-test` schema. Firebase/FCM credentials and the Preview environment variables have been configured by the user. Deployment of the updated backend, enabling its worker, rebuilding the APK, and physical-phone delivery checks remain to be verified.
