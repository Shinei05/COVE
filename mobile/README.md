# Cove mobile

Cove mobile is an Expo / React Native companion to the web app. It uses the same Express API and database, with Harbor colors, Poppins, and native touch controls.

## Local setup on a phone

1. Install dependencies with `npm install` in this folder.
2. Start the Cove API from the repository root with `npm run dev:server`. It needs the existing `server/.env` and a reachable database.
3. Find your PC's local IPv4 address with `ipconfig` (Command Prompt) or `ipconfig.exe` (Git Bash). Copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_API_URL=http://YOUR_PC_IP:4000`. The phone and PC must use the same local network; the PC may connect by Ethernet. `localhost` on the phone points to the phone, not the PC.
4. Run `npx expo start`, then open the QR code in Expo Go. Reload the app after changing `.env.local`. If the API is unreachable, check that the server is running and Windows Firewall allows the local connection.

The API URL is public configuration. Never put `JWT_SECRET`, database credentials, or Supabase service keys in `EXPO_PUBLIC_` variables. Released builds need a reachable HTTPS API URL. Expo Go is for development; use a development build for production-grade testing.

## Checks

Run `npx tsc --noEmit` and `npx expo lint` from this folder. The app can be bundled with `npx expo export --platform android` and `npx expo export --platform ios`.

## Current workflow

Sign in or create an account. New accounts see a short introduction. Bottom navigation opens Dashboard, Calendar, Boards, Notes, Bookmarks, Library, and Settings. Swipe the navigation strip to reach all pages on a narrow phone. It adapts to system navigation insets and hides when the keyboard opens.

- **Dashboard:** web-style summary tiles, Up next, Needs attention, and Recent notes. Event rows open expanded details; notes open their full-screen editors.
- **Calendar:** month grid, day/week time grids, calendars, recurring event editing, reminders, and linked cards. Recurring edits and deletion affect the entire series.
- **Boards:** board/column/label management, cards, completion, due dates, colors, checklists, attachments, and linked events.
- **Notes:** searchable note list with previews, hamburger drawer for folders/pinned notes and organization, and a circular bottom-right + button. The creation popup offers Note or Checklist and opens a full-screen editor; Back returns to the list. Folder creation/rename/delete and type/sort filters live in the drawer. Unlock tokens stay in memory, locked-note contents are excluded from list previews/search, and protected editor content is cleared when leaving or backgrounding the app.
- **Bookmarks:** groups, search, saved URLs, notes, and editing. Only HTTP/HTTPS links open externally.
- **Library:** shelves, document search, rename/star/delete, file selection and sharing.
- **Settings:** profile, password, email verification, time zone, week start, and notification permissions, delivery, start/end alerts, and a test notification.

## Event notifications

See [NOTIFICATIONS.md](./NOTIFICATIONS.md) for phone scheduling, Firebase/FCM setup, backend deployment, rebuilding the APK, and physical-phone verification. Scheduled reminders work while Cove is closed; remote delivery additionally requires Firebase credentials and the new backend migration on an always-on server.

Pull down on a page to refresh changes made on the web. Writes refresh server data after confirmation. No offline editing is supported.

## Performance and refresh rates

Page navigation reuses workspace data requested within the last 30 seconds. Older cached data refreshes in the background after a 300ms transition window; first load starts immediately. Pull-to-refresh and confirmed writes always fetch immediately, and failed requests can be retried without waiting for the cache window. Navigation does not continuously poll the server, so pull to refresh when checking a specific web change.

iOS builds opt into ProMotion through `CADisableMinimumFrameDurationOnPhone`. This native setting requires a new Cove build and does not alter Expo Go. Android uses the device's display scheduling policy; no forced 120Hz mode is configured. The OS can reduce refresh rate for power, thermal, or device settings. A 120Hz display does not guarantee the app renders 120 frames per second.

Measure responsiveness in an installed release build on a physical device. Expo Go's development checks affect performance. Profile navigation, dropdown opening, long lists, and Kanban dragging with representative data, checking actual frame times as well as display refresh rate. At 120 FPS the frame budget is about 8.3ms. Kanban uses native long-press pan recognition and a Reanimated UI-thread drag preview; JavaScript samples drop targets and updates React only when the target changes. Edge scrolling uses elapsed frame time, and release coordinates determine the final drop. Unchanged drops skip the API write; leaving the screen or backgrounding cancels the drag. Large content lists should be virtualized when profiling shows rendering cost grows with collection size. Reduced-motion preferences remain supported.

References: [React Native performance](https://reactnative.dev/docs/performance), [Android adaptive refresh rate](https://developer.android.com/develop/ui/views/animations/adaptive-refresh-rate), [Apple ProMotion](https://developer.apple.com/documentation/quartzcore/optimizing-iphone-and-ipad-apps-to-support-promotion-displays).

Mobile selectors use dropdowns globally: single-choice fields close after selection, and multiple-choice fields use checkboxes with a Done action. Long option lists include search. Folder/group/shelf management opens on demand. This rule is recorded in `AGENTS.md` and `MOBILE_LAYOUT.md`.

## Temporary files and reminders

File storage matches the current web implementation: only Library document metadata is saved to the API. Selected files and card attachments stay local during the current login session. They are unavailable after restarting or signing out, and are not uploaded to permanent storage. The file picker accepts Cove's document/image/archive formats up to 50 MB per file. Use Download / share to export an available local file through the phone's sharing sheet, or open an existing HTTP/HTTPS download URL. A missing file produces an explanation instead of a broken download.

Enable notifications in Settings or the Calendar. Phone scheduling keeps the nearest 60 alerts within 31 days and includes optional start/end alerts. Remote push support is implemented but requires Firebase/FCM configuration, the backend migration, and an always-on API. See `NOTIFICATIONS.md`. Device delivery and timing remain to be verified. A scheduling error does not undo a saved event.

The API now includes authenticated label rename/delete routes. Restart a non-watching server to load them. No database schema migration was added. See [CHECKLIST.md](./CHECKLIST.md) for implementation status and the deferred phone/visual verification pass.
