# Cove — Migration Reference

> This document tracks the Prisma migration history, the v1.0 production baseline, and rollback procedures.

---

## Migration History

| # | Name | Applied | What it adds |
|---|------|---------|--------------|
| 1 | `20260905144127_init_users` | 2026-09-05 | `User` table — id, name, email, passwordHash, timeZone, weekStartsOn, onboarded |
| 2 | `20260906173646_calendar` | 2026-09-06 | `CalendarSource`, `CalendarEvent` — userId FK, indexes on userId/calendarId/start |
| 3 | `20260907064515_kanban` | 2026-09-07 | `Board` (columns/labels as Json), `KanbanCard` — Float position, linkedEventId |
| 4 | `20260907161241_notes` | 2026-09-07 | `NoteFolder`, `Note` — items as Json, passcodeHash (bcrypt), pinned, kind |
| 5 | `20260916055913_bookmarks_library` | 2026-09-16 | `BookmarkGroup`, `Bookmark`, `LibraryShelf`, `LibraryDocument` — position ordering |
| 6 | `20260918070603_ai_config` | 2026-09-18 | `UserAiConfig` — per-user Ollama configuration |
| 7 | `20260924120000_unique_crosslinks` | 2026-09-24 | Unique cross-links between calendar events and kanban cards |
| 8 | `20260926020000_event_color` | 2026-09-26 | Calendar event custom colors |
| 9 | `20260926120000_card_checklists_colors_board_stars` | 2026-09-26 | Card checklists, card colors, board star flags |
| 10 | `20261014120000_token_version` | 2026-10-14 | `User.tokenVersion` column for server-side JWT revocation |

---

## v1.0 Baseline

All 5 migrations above applied = **v1.0 stable production schema**.

To verify the current state of your database matches the baseline:

```bash
cd server
npm run migrate:status
```

Expected output: all 5 migrations listed as `Applied`.

---

## Applying Migrations

### Development
```bash
cd server
npm run migrate:dev -- --name <description>
```

### Production / CI
```bash
cd server
npm run migrate:deploy
```

`migrate:deploy` only applies pending migrations — it never resets data. Safe to run on every deploy.

---

## Rollback Procedures

> [!WARNING]
> Prisma does not support automatic rollbacks. Follow the procedures below carefully.

### Development rollback
```bash
# Reset the entire dev schema (destroys all data — dev only!)
cd server
npx prisma migrate reset
```

### Production rollback

1. **Before any migration**, take a manual Supabase database snapshot via the Supabase dashboard (Project → Database → Backups).
2. If a migration causes a problem:
   - Restore from the pre-migration snapshot in Supabase dashboard.
   - Remove the bad migration folder from `server/prisma/migrations/`.
   - Fix the schema and create a corrected migration.

### Rolling forward (preferred)
Write a new "fix" migration that undoes the problematic change rather than restoring from backup. This is safer for production and preserves user data.

---

## Adding a New Migration

1. Update `server/prisma/schema.prisma`
2. Run:
   ```bash
   cd server
   npm run migrate:dev -- --name <short-description>
   ```
3. Commit the generated `prisma/migrations/<timestamp>_<name>/migration.sql` file.
4. Add an entry to this file's Migration History table.
5. Run `npx prisma generate` to update the Prisma Client types.
