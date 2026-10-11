This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- **Global mobile UI rule:** all controls that choose among multiple options must use the shared dropdown pattern. Use `Choices` for single selection and `MultiChoices` for several selections, from `src/components/page-ui.tsx`. Do not add segmented controls, chip groups, radio-button panels, color swatch pickers, or expanded checkbox groups for option selection. Keep dropdowns labeled, show the current value, preserve 48px touch targets, and support search for long option lists. Bottom navigation, spatial calendar dates, Kanban columns/cards, content lists, and independent boolean toggles remain their existing interaction patterns.
- Dropdown menus must render in the shared overlay host, anchored to the field and constrained by screen edges, safe areas, and the keyboard. Opening or closing a menu must not change the page or sheet layout. Never insert the options list into normal document flow.
- Date and time values use labeled form fields with native date/time pickers, rather than action-button styling or option dropdowns. Picker dialogs/sheets must overlay the form without reflowing it.
- The Boards page must show a visible list matching the web board rows, not a board-selection dropdown. Kanban columns remain side by side with horizontal scrolling.
- Notes uses a hamburger drawer for folder navigation and organization, plus a bottom-right circular creation button. Its creation popup exposes two direct actions (Note and Checklist), per the user's requested flow. Folder navigation and those creation actions are exceptions to option dropdowns; note type/sort filters still use shared dropdowns. Notes open as full-screen stack pages, with Back returning to the list.

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
