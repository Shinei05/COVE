/**
 * Cove — Prisma seed script
 *
 * Creates a consistent dev user + minimal starter data so the app
 * is immediately usable after a fresh `prisma migrate reset` or
 * `prisma db push` in a development environment.
 *
 * Run via:
 *   cd server && npx prisma db seed
 *
 * Or directly:
 *   cd server && npx ts-node prisma/seed.ts
 *
 * IMPORTANT: Never run against production. Seed data is for development only.
 */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const SALT_ROUNDS = 10;
const DEV_EMAIL   = 'dev@cove.local';
const DEV_PASS    = 'devpassword';

async function main() {
  console.log('🌱  Seeding development database…\n');

  // ─── User ────────────────────────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash(DEV_PASS, SALT_ROUNDS);

  const user = await prisma.user.upsert({
    where:  { email: DEV_EMAIL },
    update: {},
    create: {
      name:         'Dev User',
      email:        DEV_EMAIL,
      passwordHash,
      timeZone:     'Asia/Manila',
      weekStartsOn: 1,
      onboarded:    true,
    },
  });
  console.log(`  ✅  User         ${user.email}  (id: ${user.id})`);

  // ─── Calendar ────────────────────────────────────────────────────────────────
  const calendar = await prisma.calendarSource.upsert({
    where:  { id: 'seed_cal_work' },
    update: {},
    create: {
      id:      'seed_cal_work',
      userId:  user.id,
      name:    'Work',
      color:   '#2563c9',
      visible: true,
    },
  });
  console.log(`  ✅  Calendar     "${calendar.name}"`);

  await prisma.calendarEvent.upsert({
    where:  { id: 'seed_ev_1' },
    update: {},
    create: {
      id:             'seed_ev_1',
      userId:         user.id,
      calendarId:     calendar.id,
      title:          'Team standup',
      start:          `${today()}T09:00`,
      end:            `${today()}T09:30`,
      allDay:         false,
      timeZone:       user.timeZone,
      recurrence:     { freq: 'none', interval: 1 },
      reminderMinutes: 5,
    },
  });
  console.log(`  ✅  Event        "Team standup"`);

  // ─── Board ───────────────────────────────────────────────────────────────────
  const board = await prisma.board.upsert({
    where:  { id: 'seed_board_1' },
    update: {},
    create: {
      id:          'seed_board_1',
      userId:      user.id,
      name:        'My first board',
      description: 'A sample Kanban board to get started.',
      columns: [
        { id: 'col_todo',       title: 'To do' },
        { id: 'col_inprogress', title: 'In progress' },
        { id: 'col_done',       title: 'Done' },
      ],
      labels: [
        { id: 'lbl_priority', name: 'Priority',      color: '#c0392f' },
        { id: 'lbl_nicetohave', name: 'Nice to have', color: '#2563c9' },
      ],
    },
  });
  console.log(`  ✅  Board        "${board.name}"`);

  await prisma.kanbanCard.upsert({
    where:  { id: 'seed_card_1' },
    update: {},
    create: {
      id:          'seed_card_1',
      userId:      user.id,
      boardId:     board.id,
      columnId:    'col_todo',
      title:       'Set up the project',
      description: 'Configure environment variables and run migrations.',
      position:    1000,
      labelIds:    ['lbl_priority'],
      completed:   false,
    },
  });
  console.log(`  ✅  Card         "Set up the project"`);

  // ─── Note Folder + Note ──────────────────────────────────────────────────────
  const folder = await prisma.noteFolder.upsert({
    where:  { id: 'seed_folder_1' },
    update: {},
    create: {
      id:     'seed_folder_1',
      userId: user.id,
      name:   'General',
    },
  });
  console.log(`  ✅  Note folder  "${folder.name}"`);

  await prisma.note.upsert({
    where:  { id: 'seed_note_1' },
    update: {},
    create: {
      id:       'seed_note_1',
      userId:   user.id,
      folderId: folder.id,
      title:    'Welcome to Cove',
      kind:     'doc',
      html:     '<p>Welcome! This is your first note. Start writing anything here.</p>',
      items:    [],
      pinned:   true,
    },
  });
  console.log(`  ✅  Note         "Welcome to Cove"`);

  // ─── Bookmark Group + Bookmark ───────────────────────────────────────────────
  const group = await prisma.bookmarkGroup.upsert({
    where:  { id: 'seed_grp_1' },
    update: {},
    create: {
      id:       'seed_grp_1',
      userId:   user.id,
      name:     'Getting started',
      position: 0,
    },
  });
  console.log(`  ✅  Bookmark grp "${group.name}"`);

  await prisma.bookmark.upsert({
    where:  { id: 'seed_bm_1' },
    update: {},
    create: {
      id:          'seed_bm_1',
      userId:      user.id,
      groupId:     group.id,
      url:         'https://www.notion.so',
      title:       'Notion',
      autoTitle:   'Notion',
      customTitle: false,
      favicon:     'https://www.notion.so/images/favicon.ico',
      note:        '',
      addedAt:     new Date().toISOString(),
      position:    0,
    },
  });
  console.log(`  ✅  Bookmark     "Notion"`);

  // ─── Library Shelf ───────────────────────────────────────────────────────────
  const shelf = await prisma.libraryShelf.upsert({
    where:  { id: 'seed_shelf_1' },
    update: {},
    create: {
      id:          'seed_shelf_1',
      userId:      user.id,
      name:        'References',
      description: 'Useful reference documents.',
      position:    0,
    },
  });
  console.log(`  ✅  Shelf        "${shelf.name}"`);

  console.log(`\n🎉  Done! Sign in with:\n    Email:    ${DEV_EMAIL}\n    Password: ${DEV_PASS}\n`);
}

/** Returns today's date as yyyy-MM-dd */
function today(): string {
  return new Date().toISOString().split('T')[0];
}

main()
  .catch((err) => {
    console.error('❌  Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
