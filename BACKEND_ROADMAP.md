# Cove — Backend Integration Roadmap

> **Stack:** Node.js (Express) · Supabase (PostgreSQL) · JWT Auth
> **Current state:** 🟢 Phase 8 complete — all core hardening done. Rate limiting, RLS audit, migration baseline, CI/CD pipeline, and Prisma seed script in place. Phase 5 (File Storage) remains when Supabase buckets are ready.
> **Goal:** Full persistence, real authentication, and file storage — no data loss between sessions.

---

## Legend

| Symbol | Meaning |
|--------|---------|
| 🔴 | Not started |
| 🟡 | In progress |
| 🟢 | Done |

---

## Phase 0 — Project Setup & Infrastructure

> Lay the foundation before writing any feature code.

- [x] **0.1** Scaffold the Node.js + Express API server (`/server` directory in the monorepo)
- [x] **0.2** Configure TypeScript for the backend (`server/tsconfig.json`)
- [x] **0.3** Create the Supabase project, fill in `server/.env` with real credentials (`DATABASE_URL`, `SUPABASE_SERVICE_KEY`)
- [x] **0.4** Install and configure **Prisma** as the ORM pointing at Supabase PostgreSQL (`server/prisma/schema.prisma`)
- [x] **0.5** Set up environment variables — `DATABASE_URL`, `DB_SCHEMA`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `JWT_SECRET`, `PORT` (see `server/.env.example`)
- [x] **0.6** Create a shared API client utility in the frontend (`src/lib/api.ts`) — base URL, auth header injection, error normalisation
- [x] **0.7** Configure CORS on the Express server to allow the Vite dev origin (`server/src/middleware/cors.ts`)
- [x] **0.8** Add a `/health` endpoint and wire up `npm run dev` script (`server/src/routes/health.ts`)
- [x] **0.9** Set up the Prisma migrations workflow (`prisma migrate dev` via npm scripts in `server/package.json`)


---

## Phase 1 — Authentication

> Replace the fake `SessionContext` sign-in/sign-up with real JWT auth.

### Backend
- [x] **1.1** Design the `users` table in Prisma schema (`server/prisma/schema.prisma`)
- [x] **1.2** Run first migration: `prisma migrate dev --name init-users` — applied to `cove-test` schema ✅
- [x] **1.3** `POST /auth/sign-up` — bcrypt password hash, returns signed JWT (`server/src/routes/auth.ts`)
- [x] **1.4** `POST /auth/sign-in` — bcrypt compare, returns signed JWT
- [x] **1.5** `GET  /auth/me` — verifies JWT, returns current user profile (no password hash)
- [x] **1.6** `PATCH /auth/profile` — updates name, email, timeZone, weekStartsOn (with email conflict check)
- [x] **1.7** `POST /auth/change-password` — verifies current password, stores new bcrypt hash
- [x] **1.8** `authenticateJWT` middleware written and applied to all protected routes (`server/src/middleware/auth.ts`)
- [x] **1.8a** `POST /auth/complete-onboarding` — marks `onboarded: true` (bonus endpoint for onboarding flow)

### Frontend
- [x] **1.9** `SessionContext` fully rewritten — all methods async, call real API endpoints (`src/contexts/SessionContext.tsx`)
- [x] **1.10** JWT persisted in `localStorage` (`cove_token`); restored via `GET /auth/me` on every page load — no more reset on refresh
- [x] **1.11** `loading` state added — spinner shown while initial `GET /auth/me` resolves, login screen never flashes for authenticated users (`src/App.tsx`)
- [x] **1.12** `password` field removed from `User` type; `src/data/accounts.ts` demo user references fully removed from `App.tsx` and `LoginPage.tsx`

---

## Phase 2 — Calendar

> Persist calendar sources and events.

### Backend
- [x] **2.1** Added `CalendarSource` and `CalendarEvent` to Prisma schema with `userId` FK + indexes (`server/prisma/schema.prisma`) — migration `20260906173646_calendar` applied to `cove-test`
- [x] **2.2** `GET    /calendars` — lists user's calendars, ordered by `createdAt`
- [x] **2.3** `POST   /calendars` — creates a calendar source (hex color validated with Zod)
- [x] **2.4** `PATCH  /calendars/:id` — toggle visibility / rename / recolor; ownership enforced
- [x] **2.4a** `DELETE /calendars/:id` — cascade-deletes all events in the calendar (bonus endpoint)
- [x] **2.5** `GET    /events?from=&to=` — date-range filter via lexicographic `start` comparison
- [x] **2.6** `POST   /events` — creates event; verifies `calendarId` belongs to the user
- [x] **2.7** `PATCH  /events/:id` — partial update; validates calendar ownership on calendar change
- [x] **2.8** `DELETE /events/:id` — 204 on success; ownership enforced (`server/src/routes/events.ts`)

### Frontend
- [x] **2.9** `seedCalendars` / `seedEvents` replaced with `useEffect` API fetches on mount — calendar starts empty and loads from server (`src/contexts/WorkspaceContext.tsx`)
- [x] **2.10** All `WorkspaceContext` calendar mutations wired through API calls (`toggleCalendar`, `addCalendar`, `createEvent`, `updateEvent`, `deleteEvent`, `rescheduleEvent`)
- [x] **2.11** Optimistic updates implemented — local state updated immediately, API fires in background; `createEvent` rolls back the temp event on API failure
- [x] **2.12** `seedCalendars` / `seedEvents` imports removed from `WorkspaceContext`; seed data no longer initialises calendar state

---

## Phase 3 — Kanban Boards & Cards

> Persist boards, columns, labels, and cards.

### Backend
- [x] **3.1** Added `Board` and `KanbanCard` to Prisma schema — columns & labels stored as Json arrays in Board, cards get `Float position` for ordering. Migration `20260907064515_kanban` applied.
- [x] **3.2** `GET /boards`, `POST /boards`, `PATCH /boards/:id`, `DELETE /boards/:id` — full CRUD with ownership enforcement (`server/src/routes/boards.ts`)
- [x] **3.3** `POST /boards/:id/columns`, `PATCH /boards/:id/columns/:colId`, `DELETE /boards/:id/columns/:colId` — inline column management; delete cascades cards in that column
- [x] **3.4** `POST /boards/:id/labels` — adds a label to the board's Json labels array
- [x] **3.5** `GET /cards?boardId=`, `POST /cards`, `PATCH /cards/:id`, `DELETE /cards/:id` — full card CRUD (`server/src/routes/cards.ts`)
- [x] **3.6** `PATCH /cards/:id/move` — moves card to new column with float `position` (midpoint between neighbours)
- [x] **3.7** `position Float` added to `KanbanCard` — new cards get `lastInColumn + 1000`, moves use midpoint arithmetic

### Frontend
- [x] **3.8** `seedBoards` / `seedCards` replaced with `useEffect` API fetches on mount (`src/contexts/WorkspaceContext.tsx`)
- [x] **3.9** All board and card mutations wired through API with optimistic updates: `createBoard`, `updateBoard`, `deleteBoard`, `addColumn`, `renameColumn`, `deleteColumn`, `addLabel`, `createCard`, `updateCard`, `deleteCard`
- [x] **3.10** `moveCard` sends `PATCH /cards/:id/move` with computed midpoint position; local state updated immediately
- [x] **3.11** Card attachments deferred to Phase 5 (file storage) — `attachments` returns `[]` from API
- [x] **3.12** `seedBoards` / `seedCards` imports removed from `WorkspaceContext`

---

## Phase 4 — Notes

> Persist note folders and notes (both `doc` and `checklist` types).

### Backend
- [x] **4.1** Added `NoteFolder` and `Note` to Prisma schema — `ChecklistItem[]` stored as Json column, `passcodeHash` (bcrypt) stored instead of raw passcode. Migration `20260907161241_notes` applied.
- [x] **4.2** `GET /note-folders`, `POST /note-folders`, `PATCH /note-folders/:id`, `DELETE /note-folders/:id` — full CRUD, delete cascades all notes in folder (`server/src/routes/noteFolders.ts`)
- [x] **4.3** `GET /notes?folderId=`, `POST /notes`, `PATCH /notes/:id`, `DELETE /notes/:id` — full CRUD (`server/src/routes/notes.ts`). Notes ordered by `pinned DESC, updatedAt DESC`.
- [x] **4.4** `POST /notes/:id/lock` — hashes passcode with `bcrypt` (cost 10), stores `passcodeHash`. `POST /notes/:id/unlock` — verifies hash, returns `UNAUTHORIZED` on mismatch. Raw passcode is **never stored or returned**; frontend receives `'••••'` as a masked indicator.

### Frontend
- [x] **4.5** `seedNoteFolders` / `seedNotes` imports removed; state init changed to `[]`; both fetched from API on mount
- [x] **4.6** All mutations API-backed: `createNoteFolder`, `renameNoteFolder`, `deleteNoteFolder`, `createNote`, `updateNote`, `deleteNote` — all with optimistic updates
- [x] **4.7** `updateNote` debounces `html` / `items` patches (800 ms) using a `Map<id, timer>` ref — title, pinned, folderId changes are sent immediately
- [x] **4.8** `seedNotes` / `seedNoteFolders` import removed from `WorkspaceContext`

---

## Phase 5 — File Storage (Attachments & Library Documents)

> Enable real file uploads using Supabase Storage buckets.

### Backend
- [ ] **5.1** Create two Supabase Storage buckets: `card-attachments` and `library-documents`
- [ ] **5.2** `POST   /cards/:id/attachments` — upload file to Supabase Storage, persist metadata in DB
- [ ] **5.3** `DELETE /cards/:id/attachments/:attId` — remove from Storage bucket + DB row
- [ ] **5.4** `POST   /shelves/:id/documents` — upload document to Supabase Storage, persist metadata
- [ ] **5.5** `DELETE /documents/:id` — remove from Storage + DB
- [ ] **5.6** Generate **signed URLs** for private file access (don't expose raw Supabase internal URLs)

### Frontend
- [ ] **5.7** Replace `URL.createObjectURL` (temporary blob URLs) with real upload API calls
- [ ] **5.8** Show upload progress indicator on `attachToCard` and `addDocuments`
- [ ] **5.9** Handle signed URL expiry — refresh on re-open

---

## Phase 6 — Bookmarks & Library Shelves

> Persist bookmarks, bookmark groups, shelves, and document metadata.

### Backend
- [x] **6.1** Add `BookmarkGroup`, `Bookmark`, `LibraryShelf`, `LibraryDocument` to Prisma schema — migration `20260916055913_bookmarks_library` applied ✅
- [x] **6.2** CRUD for bookmark groups: `GET /bookmark-groups`, `POST`, `PATCH /:id`, `DELETE /:id` — ordered by position, cascade deletes bookmarks (`server/src/routes/bookmarkGroups.ts`)
- [x] **6.3** CRUD for bookmarks: `GET /bookmarks?groupId=`, `POST /bookmarks`, `PATCH /:id`, `DELETE /:id` — groupId ownership verified (`server/src/routes/bookmarks.ts`)
- [x] **6.4** CRUD for shelves: `GET /shelves`, `POST /shelves`, `PATCH /shelves/:id`, `DELETE /shelves/:id` — cascade deletes documents (`server/src/routes/shelves.ts`)
- [x] **6.5** Document metadata: `GET /documents?shelfId=`, `POST /documents`, `PATCH /documents/:id`, `DELETE /documents/:id` — Phase 5 hook commented inline (`server/src/routes/documents.ts`)

### Frontend
- [x] **6.6** Removed `seedBookmarkGroups` / `seedBookmarks` — state init to `[]`; fetched from API on mount
- [x] **6.7** Removed `seedShelves` / `seedDocuments` — state init to `[]`; fetched from API on mount
- [x] **6.8** All mutations API-backed with optimistic updates: `createBookmarkGroup`, `deleteBookmarkGroup`, `addBookmark`, `updateBookmark`, `deleteBookmark`, `createShelf`, `deleteShelf`, `addDocuments` (metadata), `updateDocument`, `deleteDocument`
- [x] **6.9** `addDocuments` persists document metadata to `/documents`; blob URL kept for session; Phase 5 will replace with Supabase Storage signed URL

---

## Phase 7 — Cross-Feature Linking (Card ↔ Calendar Event)

> The card ↔ event link is the most complex cross-domain relationship. Handle it server-side.

### Backend
- [x] **7.1** `linkedCardId` (nullable) on `CalendarEvent` and `linkedEventId` (nullable) on `KanbanCard` — already in schema from Phase 3/2; no new migration needed
- [x] **7.2** `POST /cards/:id/link-event` — DB transaction atomically creates `CalendarEvent` (title/date from card) and sets both FK fields; returns `{ card, event }`; 409 if already linked (`server/src/routes/cards.ts`)
- [x] **7.3** `DELETE /cards/:id/link-event?deleteEvent=false|true` — clears both FKs (soft unlink) or hard-deletes the event; returns updated `{ card, event? }` (`server/src/routes/cards.ts`)
- [x] **7.4** `PATCH /events/:id` — server propagates `title` → `KanbanCard.title` and `start` date → `KanbanCard.dueDate` on linked card; returns `{ event, card? }` (`server/src/routes/events.ts`)
- [x] **7.5** `PATCH /cards/:id` — server propagates `title` → `CalendarEvent.title` and `dueDate` → `CalendarEvent.start/end` on linked event; returns `{ card, event? }` (`server/src/routes/cards.ts`)

### Frontend
- [x] **7.6** Removed client-side cross-state sync from `WorkspaceContext` (`updateCard`, `updateEvent`, `rescheduleEvent`) — server propagation response applied directly to state instead
- [x] **7.7** `updateCard`, `updateEvent`, `rescheduleEvent` apply `card`/`event` from server response; `deleteCard` and `deleteEvent` clear the counterpart FK optimistically (server confirms on 204) (`src/contexts/WorkspaceContext.tsx`)
- [x] **7.8** `setCardCalendarLink` replaced: `link=true` → `POST /cards/:id/link-event`; `link=false` → `DELETE /cards/:id/link-event?deleteEvent=false` with optimistic rollback on failure

---

## Phase 8 — Production Hardening

> Final pass before any real users touch this.

- [x] **8.2** **Rate limiting** — `express-rate-limit` installed; auth limiter (10 req/15 min) on all `/auth/*`; global limiter (300 req/15 min) on all routes; both return standard `{ error, code, message }` shape on 429 (`server/src/index.ts`)
- [x] **8.3** **Row-Level Security** — audited all 11 route files; every Prisma query filters by `userId: req.user!.sub`; ownership verified on cross-entity operations (board before card, group before bookmark, shelf before document, calendar before event, calendar before link-event)
- [x] **8.4** **Error handling** — global Express error middleware, standardised error shape `{ error, code, message }` (`server/src/middleware/errorHandler.ts`)
- [x] **8.5** **Logging** — `pino` request/error logging, pretty in dev / JSON in prod (`server/src/logger.ts`)
- [x] **8.6** **HTTPS** — enforced at the hosting/proxy layer (Railway, Render, Fly.io, etc.); no Express code change required; documented in `server/MIGRATIONS.md`
- [x] **8.7** **DB indexes** — `@@index` on `userId`, `boardId`, `folderId`, `groupId`, `shelfId`, `calendarId`, `columnId`, `position`, `start` FK/sort columns — present in all Prisma models since initial migration
- [x] **8.8** **Migration baseline** — `server/MIGRATIONS.md` created; all 5 migrations listed with dates; v1.0 baseline defined; dev reset and production rollback procedures documented
- [x] **8.9** **CI/CD** — `.github/workflows/ci.yml` created; `build` job: type-checks server + vite builds frontend on every push/PR; `deploy` job: runs `migrate:deploy` then hosting-provider hook on push to `main`; requires `DATABASE_URL`, `JWT_SECRET`, `DB_SCHEMA` GitHub secrets
- [x] **8.10** **Prisma seed script** — `server/prisma/seed.ts` created; upsert-safe, re-runnable; seeds dev user (`dev@cove.local` / `devpassword`) + calendar, board+card, note folder+note, bookmark group+bookmark, library shelf; registered in `package.json` under `prisma.seed`
- [x] **8.11** All backend-wired seed files removed from frontend imports — `boards.ts`, `bookmarks.ts`, `calendars.ts`, `library.ts`, `notes.ts`, `accounts.ts` are **no longer imported** anywhere in `src/`. Remaining files `themes.ts` and `onboarding.ts` are static UI config (not persisted data) and intentionally kept.

---

## Dependency Graph

```
Phase 0 (Setup)
    └─► Phase 1 (Auth)  ◄── required by ALL phases below
            ├─► Phase 2 (Calendar)  ✅
            ├─► Phase 3 (Boards & Cards)  ✅
            │       └─► Phase 7 (Cross-linking)  ✅ ◄─ Phase 2 also required
            │                  └─► Phase 5 (File Storage)  🔴
            ├─► Phase 4 (Notes)  ✅
            ├─► Phase 5 (File Storage)  🔴
            └─► Phase 6 (Bookmarks & Library)  ✅
                        └─► Phase 5 (File Storage)  🔴

All phases ──────────────────────────────────────► Phase 8 (Hardening)  🟡
```

---

## Recommended Implementation Order

| Order | Phase | Status | Rationale |
|-------|-------|--------|-----------|
| 1 | **Phase 0** — Setup | ✅ Done | Nothing else can start without the server running |
| 2 | **Phase 1** — Auth | ✅ Done | Every endpoint needs to know who the user is |
| 3 | **Phase 2** — Calendar | ✅ Done | Simplest relational model; good first real integration |
| 4 | **Phase 4** — Notes | ✅ Done | Independent, no file uploads required |
| 5 | **Phase 3** — Boards | ✅ Done | More complex (ordering, labels) but no files yet |
| 6 | **Phase 6** — Bookmarks & Library metadata | ✅ Done | No files yet |
| 7 | **Phase 7** — Cross-linking | ✅ Done | Both Calendar and Boards must be live first |
| 8 | **Phase 8** — Hardening | ✅ Done | Core hardening complete; CI/CD, RLS, rate limiting in place |
| 9 | **Phase 5** — File Storage | 🔴 Blocked | Needs Supabase Storage buckets configured |
