# Cove mobile development checklist

This tracks the native Expo app against Cove's web experience. A checked item means the code exists; device and end-to-end checks are tracked separately below.

## 1. Foundation already built

- [x] Create the Expo app with Expo Router and TypeScript.
- [x] Apply Harbor colors, Poppins typography, and the Cove shell mark.
- [x] Share the fixed Dashboard header across all main tabs and use the web favicon for the mobile logo, launcher icons, and splash mark.
- [ ] Review the shared header/safe areas on a phone and inspect launcher icon masks in an installed build.
- [x] Configure `EXPO_PUBLIC_API_URL` for the existing Express API.
- [x] Add sign-in, sign-up, short onboarding, secure token storage, session restoration, and sign-out.
- [x] Make authentication forms scroll above the phone keyboard.
- [x] Add icon-based bottom tabs for the screens currently built: Dashboard, Boards, and Account.
- [x] Add board browsing and card creation, editing, moving, due dates, and completion.
- [x] Refresh server data after card writes and when returning to Dashboard or Boards.

## 2. Finish and verify Dashboard

- [x] Match the web dashboard's mobile section order: four stat tiles, Up next, Needs attention, and Recent notes.
- [x] Load boards, cards, calendars, events, and notes from Cove's existing API.
- [x] Match the web dashboard's Harbor colors, Poppins weights, icons, borders, and compact list rows.
- [x] Arrange stats in a 2 × 2 grid and open upcoming events in a dedicated detail view with a separate Edit action.
- [ ] Review stats on narrow screens and large text; verify event details, recurring occurrence dates, and Edit/save/Back behavior from Dashboard and Calendar.
- [ ] Compare screenshots of the mobile web dashboard and Expo dashboard at the same phone width; adjust spacing, type sizes, and wrapping.
- [ ] Confirm due-today, overdue, recurring-event, and note counts match the web for the same account and time zone.
- [ ] Test Dashboard with no data, loading, API errors, and a lost connection.
- [ ] Verify pull-to-refresh shows changes made on the web.
- [x] Make event and note summaries open their mobile destinations after Calendar and Notes screens exist.

## 3. Build the remaining web pages for mobile

- [x] **Calendar:** calendars, month/day/week views, event creation/editing/deletion, recurrence, time zones, and reminder settings with optional local phone notifications.
- [x] **Boards:** board, column, and label creation/editing/deletion; card labels/colors/checklists, temporary attachments, and linked calendar events.
- [x] **Notes:** folders, rich-text documents, checklists, pins, and server-backed note locks with temporary unlock access.
- [x] **Bookmarks:** groups and bookmark browsing, search, creation, editing, opening, and deletion.
- [x] **Library:** shelves, document browsing/search, temporary file selection, metadata upload, rename/star/delete, and local file sharing or opening existing remote downloads.
- [x] **Account and settings:** profile, password, email verification, time zone, and week-start preferences. Harbor remains the release theme.
- [x] Organize Settings into focused panels, add amber/green email status styling, and integrate a mobile activity calendar based on current workspace data.
- [ ] Verify Settings profile/email changes, verification delivery and resend, password validation, shared calendar preferences, activity dates, sheet keyboard behavior, and protected-note exclusion on a phone.
- [x] Extend icon-based bottom navigation to Dashboard, Calendar, Boards, Notes, Bookmarks, Library, and Settings. The strip scrolls on narrow screens and respects system safe areas.

Implementation notes:

- File behavior intentionally matches the web's current temporary storage. Library details sync through the API; file contents and card attachments remain available only during the current mobile login session. Restarting or signing out clears access to those temporary files. Permanent storage is a later milestone.
- Phone scheduling requires notification permission and keeps the nearest 60 alerts within 31 days. Web changes require mobile refresh in this mode. Remote delivery is implemented and awaits Firebase/FCM setup, deployment of the additive migration, and an always-on API. See `NOTIFICATIONS.md`.
- Label rename/delete uses the added authenticated API routes in `server/src/routes/boards.ts`; restart the API if it is not running with automatic reload.
- Mobile lint and TypeScript, plus server TypeScript, are implementation gates. Physical-device, screenshot, cross-platform, and end-to-end verification are deferred to the next pass as requested.

## 4. Cross-device and usability checks

- [x] Replace Calendar's large controls card and tall month cells with a compact toolbar, event indicators, selected-day agenda, and on-demand calendar management. See `MOBILE_LAYOUT.md` for the mobile layout rules.
- [x] Keep Kanban columns side by side with horizontal board scrolling, independent vertical card lists, hold-and-drag movement/reordering, and a Move card alternative.
- [x] Move the Kanban drag preview to the UI thread, memoize card tiles, sample insertion targets, use elapsed-time edge scrolling, and skip unchanged drops.
- [ ] Verify Kanban drag activation versus normal scrolling on Android and iOS, edge scrolling, same-column reordering, empty-column drops, cancelled drops, move save errors, and web/mobile order consistency.
- [x] Use dropdown filters and on-demand group/shelf management in Bookmarks and Library; organize Notes through its hamburger drawer.
- [x] Add Notes folder/pinned navigation, folder management and view options in a drawer, a circular creation button with Note/Checklist actions, and a virtualized note list linking to full-screen editors.
- [x] Round note previews consistently, replace form-style editors with borderless content layouts and inline checklist rows, simplify the formatting toolbar, and move management actions into an options sheet.
- [x] Center checklist action labels with their icons and animate shared bottom sheets upward using native modal transitions, respecting reduced motion.
- [ ] Review sheet opening/closing, rapid reopening, dropdown placement after opening, and reduced motion on Android and iOS.
- [ ] Check long note titles, rich-text selection/formatting, long checklist items, completed-item expansion, keyboard behavior, explicit saving, and protection/deletion options on a phone.
- [ ] Verify Notes drawer and creation popup, keyboard/FAB placement, locked-note previews, folder CRUD, and full-screen editor Back navigation on a phone.
- [x] Enforce the global dropdown rule through shared single/multiple selection components and `AGENTS.md`; replace view, color, column, label, recurrence, filter, and board choice controls.
- [x] Render dropdown menus as anchored overlays without shifting surrounding components, including menus inside sheets and keyboard/safe-area bounds.
- [ ] Check dropdown search, selection summaries, Android Back, long labels, empty options, sheet dismissal, and large text on a phone.
- [ ] Review remaining Boards browser and Dashboard spacing against the mobile layout rules.
- [ ] Review the revised Calendar on a physical phone, including calendar management with the keyboard open, date selection, Day/Week transitions, and large text.

- [ ] Verify sign-up and onboarding, invalid credentials, session restoration, expiry, and sign-out on a physical Android phone.
- [ ] Verify a mobile-created card appears on the web and a web-edited card appears after mobile refresh.
- [ ] Check small screens, keyboard overlap, safe areas, large text, touch targets, screen-reader labels, and reduced motion.
- [x] Add short tab cross-fades, native detail/editor slides, and authentication fades, with live OS reduced-motion support.
- [ ] Review page transitions on a phone, including rapid tab changes, back navigation, and enabling reduced motion while the app is open.
- [ ] Verify Android button navigation and gesture navigation, including switching modes and returning to the app; tabs and form actions must stay clear of the system navigation area.
- [ ] Check all empty, loading, save-error, and offline states; do not imply an edit was saved until the API confirms it.
- [ ] Review user data handling: tokens remain in SecureStore, protected notes require the server's access flow, and no secrets are placed in `EXPO_PUBLIC_` values.
- [ ] Test the same flows on iOS through Expo Go or a development build.

## 5. Prepare a release

- [x] Implement event reminder offsets, optional start/end alerts, sound, test notifications, notification tap navigation, and sign-out revocation.
- [x] Implement authenticated push-device registration and a backend worker with atomic delivery claims, retries, receipts, and invalid-token cleanup.
- [ ] Configure Firebase/FCM credentials in EAS, deploy the push migration, enable the always-on backend worker, and rebuild the APK.
- [ ] Verify notifications with the app open, backgrounded, and normally closed; test edits/deletions, offline phone scheduling, remote web changes, duplicate prevention, and sign-out.

- [ ] Provide a stable, reachable HTTPS API address for installed builds.
- [ ] Create development and release build configurations, app identifiers, icons, and splash assets.
- [ ] Run TypeScript, lint, and Android/iOS bundle checks before each release candidate.
- [ ] Test a signed build on real devices, including a fresh install and an upgrade.
- [ ] Prepare store descriptions, screenshots, privacy information, and a support contact.

## Next action

Proceed to sections 2 and 4 for the deferred verification pass: compare the web and Expo pages on the same phone, exercise CRUD and note locks, confirm reminder delivery, and check both Android system navigation modes.
