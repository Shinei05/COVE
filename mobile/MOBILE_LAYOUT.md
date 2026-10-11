# Cove mobile layout rules

Keep Harbor colors, Poppins, Cove logo, and the web application's content hierarchy. Adapt component presentation to the phone's available width and height.

All seven main tab pages share the Dashboard's fixed 56px Cove-and-clock header in the tab layout. It owns the top safe area and stays outside page scrolling and tab transitions. Page headings and local controls appear below it without duplicate brand rows. The mobile logo, launcher icons, and splash mark derive from `public/cove-favicon.png`; full-screen editors retain contextual Back and action headers.

The header's right-hand logout icon opens a centered confirmation matching the web's danger dialog: soft red badge, rounded white surface, centered Sign Out title/message, red confirmation, and bordered Cancel. Settings uses the same dialog. Disable dismissal/actions while signing out, preserve the session if secure token removal fails, and respect reduced motion.

## Global selection rule

Every multi-option form or filter control uses a dropdown. Use shared `Choices` for one value and `MultiChoices` for multiple values. Do not implement chip groups, segmented controls, expanded radio/checkbox lists, or color swatch pickers for these choices.

- Show a label, current value or selected-item summary, and an expand/collapse chevron.
- Open a bounded, scrollable overlay anchored below the field, or above it when there is more space there. The menu covers nearby content without moving it. Clamp the menu to screen edges, safe areas, and the keyboard. Lists with more than eight options include search. Only one dropdown is open at a time.
- Single selection closes the list immediately. Multiple selection uses checkboxes and a Done action.
- Close dropdowns with an outside tap, when leaving a page, or when closing their containing sheet. Android Back closes an open dropdown before leaving the page or sheet. Page and native-sheet roots each provide an overlay host to avoid clipping by scroll containers.
- Keep empty, missing-value, disabled, long-label, and no-search-result states readable.
- Apply this to Calendar view/color/visibility, board choice, card column/labels, move destination/position, folder/group/shelf filters, note types, recurrence/days, reminders, time zones, and week-start settings.
- Navigation tabs, calendar date grids, Kanban lanes, content lists, editing commands, and independent boolean switches are not option-selector controls.

This rule is also recorded in `AGENTS.md` for future implementation work.

## Calendar

```text
Shell / Calendar                     + Event
[ View: Month       v ]         Calendars
<           October 2026        >    Today
M     T     W     T     F     S     S
        Compact dates + event dots
Sunday 11 Oct
2 events · Asia/Manila
Time / full event title / calendar name
```

- Put period and view controls beside the content they change. Do not wrap a toolbar in a large padded card.
- Use date cells with a minimum height of 52 logical pixels. Event dots summarize occupancy; the selected day's agenda contains full event titles. The seven columns use the available screen width.
- Show Today as an inline action and event creation as one header action.
- Open calendar visibility, calendar editing, and reminder permission controls in a dismissible sheet. Keep API errors beside the action that failed.
- Keep the sheet scrollable and keyboard aware, respect safe areas, and animate the sheet upward over a stationary fading backdrop, with motion disabled when the OS reduced-motion preference is enabled. Opacity and translation use the native animation driver; the modal remains mounted until its exit finishes.
- Retain Day and Week timelines for scheduling. Selecting a date before changing views keeps the same date in focus.

## Kanban boards

```text
< Board name                       Settings
[ To do · 4          ] [ In progress · 2 ...
[ card               ] [ card
[ card               ] [ card
  vertical scrolling      vertical scrolling
[ + Add card         ] [ + Add card
        horizontal board scrolling →
```

- Preserve the web's side-by-side columns, 288px column width, surface-alt column backgrounds, white bordered cards, label colors, and compact metadata.
- On narrow windows, reduce column width to leave the next column visible. Keep horizontal board scrolling separate from each column's vertical scrolling; headers and Add card actions stay available.
- Hold a card for 350ms, then drag it to another column or insertion position. An insertion marker shows the target, and edge scrolling reveals offscreen columns/cards. Releasing outside the board cancels the drag.
- Native pan recognition handles the hold and scroll competition. The drag preview follows shared values on the UI thread; React updates only for a new insertion target. Edge scrolling uses elapsed time and ramps with proximity. Insertion indicators do not change list geometry. Final release coordinates determine the drop; unchanged positions skip saving. Leaving the page or backgrounding cancels movement.
- Use the card's Move action for a gesture-free alternative: choose a column and a position. Tap the title to edit; use the checkbox to complete.
- Save moves to the existing API with the destination column and ordering position, then refresh server data. Keep the original card visible until confirmed; show save failures without implying success.
- Put board settings in a compact header action. Respect system safe areas and avoid decorative transitions.

## Apply to remaining pages

- **Bookmarks, Library:** title and creation action, search, compact active-filter control, then results. Open group/shelf management on demand instead of putting a large management panel above results.
- **Notes:** hamburger header, current folder/pinned view title and item count, persistent search, then a virtualized note list with brief previews. A 56px circular + button stays at the bottom right above the tab bar; hide it when the keyboard opens and reserve list padding so it never covers the last note. Its popup exposes Note and Checklist actions, creating in the current folder or the first folder from All notes. If no folder exists, direct the user to create one.
- The Notes drawer overlays the page and contains All notes, Pinned, folder navigation/CRUD, and shared dropdowns for type and sort. Locked contents must never appear in previews or search. Full-screen note routes cover the tab navigation, with Back returning to the same list/filter state. Keep explicit Save behavior in the existing editor.
- Note and checklist previews use the same 14px corner radius as other Cove cards. Editors use a borderless title and quiet folder metadata above the content. Checklists use inline checkbox/text rows and a collapsible completed section; documents fill the available height with a horizontally scrolling formatting toolbar above the keyboard. Keep Save in the header and folder, pin, protection, and deletion controls in the options sheet.
- **Boards browser:** show the web-style list of boards in one divided surface, with names, descriptions, column counts, completion totals, due badges, and favorites. Tap a row to open the horizontally scrolling board; board settings are available from each row and the board header. Board browsing is a content list, not an option dropdown.
- **Dashboard:** four stats in two equal-width rows of two, with compact icon/value headers and wrapping labels. Up next events open a full-screen detail page with title, occurrence date/time, calendar, time zone, location, repeat rule, reminder, notes, and linked card. The header's Edit action opens the event form. Calendar event taps use the same view; recurring occurrence dates are carried from the tapped row. Containers should group meaningful content.
- **Settings:** show account identity and a prominent amber unverified-email panel with a compact Verify now action, or a green verified badge. Profile, Password, and Calendar preferences open focused sheets with errors beside their forms. Verification uses a six-digit code and resend cooldown. Include a GitHub-style activity heatmap: seven rows of daily boxes in horizontal week columns, month labels, category colors, intensity legend, 3/6/12-month dropdown, and selected-day activity breakdown. Match the web's workspace-derived activity dates; browser-local accomplishment logs cannot sync through the current API. Exclude locked-note contents from activity previews.
- Keep actions and icon hit areas at least 48 × 48 logical pixels where space permits. Test seven-column date cells on the smallest supported screen, larger text, and screen readers.
- Let labels and event titles wrap. Do not shrink text to fit desktop-style density.
- Keep bottom navigation inside OS safe areas. Check reachability of every destination separately from page layout.

These are design decisions for Cove, informed by the platform guidance below; the platforms do not prescribe this exact calendar arrangement.

## Sources

- [Android adaptive layout guidance](https://developer.android.com/design/ui/mobile/guides/layout-and-content/adapt-layout): reflow, reveal, and change component presentation according to available space.
- [Android touch target guidance](https://support.google.com/accessibility/android/answer/7101858?hl=en): 48dp targets, including padding around small icons.
- [Apple sheets guidance](https://developer.apple.com/design/human-interface-guidelines/sheets): contextual presentation for related secondary tasks.
- [Google Keep organization](https://support.google.com/keep/answer/6191044?co=GENIE.Platform%3DAndroid&hl=en): top-left menu for label management, pinned notes, and sorting inspired Cove's notes drawer.
- [Apple Notes folders](https://support.apple.com/en-ca/guide/iphone/ipha61270292/ios): folder organization informed the folder-first navigation in Cove. Cove's exact drawer and creation popup are product decisions based on the user's requested flow.
- [Google Keep lists](https://support.google.com/keep/answer/6395451?co=GENIE.Platform%3DAndroid&hl=en): inline checklist items and completed-item organization informed Cove's checklist editor.
- [Apple Notes formatting](https://support.apple.com/en-ie/guide/iphone/iph1ac0b3a2/ios): title, body, and formatting actions informed Cove's content-first document editor.

## Verification

Page transitions use a 200ms tab cross-fade and authentication fade. Detail/editor stacks use native slides (240ms simple push on iOS; native slide timing on Android). The tab strip smoothly centers a newly selected destination. OS reduced-motion changes disable transitions immediately; motion also stays off until the initial preference resolves. Harbor canvas backgrounds prevent exposed dark backgrounds during transitions.

Calendar, Kanban, and shared dropdown implementations have mobile lint and TypeScript gates. Physical-device review is still required for narrow screens, large text, keyboard overlap, searchable dropdowns, multi-selection, and both Android system-navigation modes. Further page spacing refinements remain pending.
