import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { dropTestSchemaSql, testDatabaseConfig } from './database-safety.mjs';

const require = createRequire(import.meta.url);

test('isolated API baseline: auth, validation, persistence, ownership, and cleanup', async (t) => {
  const database = testDatabaseConfig(process.env.TEST_DATABASE_URL);
  // Override before importing the application. dotenv cannot replace these values.
  Object.assign(process.env, {
    NODE_ENV: 'test', DATABASE_URL: database.url, DB_SCHEMA: database.schema,
    JWT_SECRET: 'cove-integration-test-secret-not-for-production', JWT_EXPIRES_IN: '5m',
    PORT: '0', CORS_ORIGINS: 'http://localhost:5173',
    SUPABASE_URL: 'http://localhost:54321', SUPABASE_SERVICE_KEY: '',
  });

  const { PrismaClient } = require('@prisma/client');
  const cleanup = new PrismaClient({ datasources: { db: { url: database.url } } });
  let server;
  let prisma;
  let connected = false;
  try {
    await cleanup.$connect();
    connected = true;
    const migration = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
      env: process.env, encoding: 'utf8', timeout: 60_000,
    });
    // Avoid echoing connection strings from external-tool diagnostics.
    assert.equal(migration.status, 0, 'Test-schema migrations must succeed (check local PostgreSQL permissions).');

    const { app } = require('../dist/app.js');
    ({ prisma } = require('../dist/db.js'));
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;

    async function request(path, { method = 'GET', token, unlock, body, status = 200 } = {}) {
      const response = await fetch(`${base}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(unlock ? { 'X-Note-Unlock': unlock } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      assert.equal(response.status, status, `${method} ${path}`);
      return response.status === 204 ? undefined : response.json();
    }

    const health = await request('/health');
    assert.equal(health.schema, database.schema);
    assert.equal(health.database.status, 'ok');
    await request('/notes', { status: 401 });
    const invalid = await request('/auth/sign-up', { method: 'POST', body: { email: 'invalid' }, status: 422 });
    assert.equal(invalid.code, 'VALIDATION_ERROR');

    const password = 'CoveIntegration123!';
    await request('/auth/sign-up', { method: 'POST', status: 422,
      body: { name: 'Invalid zone', email: 'bad-zone@cove.test', password, timeZone: 'Not/A_Zone' } });
    const owner = await request('/auth/sign-up', {
      method: 'POST', status: 201, body: { name: 'Test owner', email: 'owner@cove.test', password, timeZone: 'Asia/Shanghai' },
    });
    const other = await request('/auth/sign-up', {
      method: 'POST', status: 201, body: { name: 'Test other', email: 'other@cove.test', password },
    });
    assert.ok(owner.token);
    assert.equal(owner.user.timeZone, 'Asia/Shanghai');
    assert.equal('passwordHash' in owner.user, false);
    const login = await request('/auth/sign-in', {
      method: 'POST', body: { email: 'owner@cove.test', password },
    });
    assert.equal(login.user.id, owner.user.id);
    const identity = await request('/auth/me', { token: login.token });
    assert.equal(identity.user.id, owner.user.id);
    const wrongPassword = await request('/auth/sign-in', {
      method: 'POST', body: { email: 'owner@cove.test', password: 'incorrect' }, status: 401,
    });
    const unknownEmail = await request('/auth/sign-in', {
      method: 'POST', body: { email: 'unknown@cove.test', password }, status: 401,
    });
    assert.equal(wrongPassword.code, 'INVALID_CREDENTIALS');
    assert.equal(wrongPassword.message, 'Invalid credentials');
    assert.equal(unknownEmail.message, wrongPassword.message);

    // ── Token revocation tests ──
    const revUser = await request('/auth/sign-up', {
      method: 'POST', status: 201, body: { name: 'Revoke User', email: 'revoke@cove.test', password },
    });
    const tokenA = revUser.token;

    // 1. Password change revokes old token
    const newPass = 'CoveNewPassword456!';
    const pwChangeRes = await request('/auth/change-password', {
      method: 'POST', token: tokenA, body: { currentPassword: password, newPassword: newPass },
    });
    assert.ok(pwChangeRes.token, 'Password change returns fresh token');
    const tokenB = pwChangeRes.token;

    // Old tokenA must now be rejected with 401 TOKEN_EXPIRED
    const expiredA = await request('/auth/me', { token: tokenA, status: 401 });
    assert.equal(expiredA.code, 'TOKEN_EXPIRED');

    // Fresh tokenB must work
    const identB = await request('/auth/me', { token: tokenB });
    assert.equal(identB.user.id, revUser.user.id);

    // 2. Email change revokes previous tokens and returns fresh token
    const emailChangeRes = await request('/auth/profile', {
      method: 'PATCH', token: tokenB, body: { email: 'revoked-new@cove.test' },
    });
    assert.ok(emailChangeRes.token, 'Email change returns fresh token');
    const tokenC = emailChangeRes.token;

    // Old tokenB must now be rejected with 401 TOKEN_EXPIRED
    const expiredB = await request('/auth/me', { token: tokenB, status: 401 });
    assert.equal(expiredB.code, 'TOKEN_EXPIRED');

    // Fresh tokenC must work
    const identC = await request('/auth/me', { token: tokenC });
    assert.equal(identC.user.email, 'revoked-new@cove.test');

    // 3. Sign out of all devices revokes all tokens
    await request('/auth/sign-out-all', { method: 'POST', token: tokenC, status: 204 });
    const expiredC = await request('/auth/me', { token: tokenC, status: 401 });
    assert.equal(expiredC.code, 'TOKEN_EXPIRED');

    // 4. Token without version claim (legacy token) is rejected
    const jwt = require('jsonwebtoken');
    const legacyToken = jwt.sign({ sub: revUser.user.id, email: 'revoked-new@cove.test' }, process.env.JWT_SECRET);
    const expiredLegacy = await request('/auth/me', { token: legacyToken, status: 401 });
    assert.equal(expiredLegacy.code, 'TOKEN_EXPIRED');

    const { folders } = await request('/note-folders', { token: owner.token });
    assert.ok(folders.length > 0, 'Signup provisions a note folder');
    const { note } = await request('/notes', {
      method: 'POST', token: owner.token, status: 201,
      body: { folderId: folders[0].id, kind: 'doc', title: 'Baseline', html: '<p>Before</p>' },
    });
    await request(`/notes/${note.id}`, {
      method: 'PATCH', token: owner.token, body: { html: '<p>Persisted</p>', pinned: true },
    });
    const persisted = await prisma.note.findUniqueOrThrow({ where: { id: note.id } });
    assert.equal(persisted.html, '<p>Persisted</p>');
    assert.equal(persisted.pinned, true);
    assert.equal(persisted.userId, owner.user.id);
    const ownNotes = await request('/notes', { token: owner.token });
    assert.equal(ownNotes.notes.find((item) => item.id === note.id)?.html, '<p>Persisted</p>');
    const otherNotes = await request('/notes', { token: other.token });
    assert.equal(otherNotes.notes.some((item) => item.id === note.id), false);
    await request(`/notes/${note.id}`, {
      method: 'PATCH', token: other.token, body: { title: 'Not allowed' }, status: 404,
    });
    await request(`/notes/${note.id}`, { method: 'DELETE', token: other.token, status: 404 });
    const locked = await request(`/notes/${note.id}/lock`, {
      method: 'POST', token: owner.token, body: { passcode: '4321' },
    });
    assert.equal('html' in locked.note, false);
    assert.equal('items' in locked.note, false);
    const listed = await request('/notes', { token: owner.token });
    assert.equal('html' in listed.notes.find((item) => item.id === note.id), false);
    assert.equal('items' in listed.notes.find((item) => item.id === note.id), false);
    await request(`/notes/${note.id}`, { token: owner.token, status: 403 });
    await request(`/notes/${note.id}`, { method: 'PATCH', token: owner.token, body: { html: 'leak' }, status: 403 });
    await request(`/notes/${note.id}`, { method: 'DELETE', token: owner.token, status: 403 });
    await request(`/notes/${note.id}/access`, { method: 'POST', token: other.token,
      body: { passcode: '4321' }, status: 404 });
    await request(`/notes/${note.id}/access`, { method: 'POST', token: owner.token,
      body: { passcode: 'wrong' }, status: 401 });
    const access = await request(`/notes/${note.id}/access`, { method: 'POST', token: owner.token,
      body: { passcode: '4321' } });
    assert.equal(access.note.html, '<p>Persisted</p>');
    assert.ok(access.accessToken);
    assert.equal((await request(`/notes/${note.id}`, { token: owner.token, unlock: access.accessToken })).note.html, '<p>Persisted</p>');
    await request(`/notes/${note.id}`, { token: other.token, unlock: access.accessToken, status: 404 });
    await request(`/notes/${note.id}`, { method: 'PATCH', token: owner.token, unlock: access.accessToken,
      body: { html: '<p>Protected edit</p>' } });
    assert.equal((await prisma.note.findUniqueOrThrow({ where: { id: note.id } })).locked, true);
    await request(`/note-folders/${folders[0].id}`, { method: 'DELETE', token: owner.token, status: 409 });
    const unprotected = await request(`/notes/${note.id}/remove-lock`, { method: 'POST', token: owner.token,
      body: { passcode: '4321' } });
    assert.equal(unprotected.note.locked, false);
    await request(`/notes/${note.id}/lock`, { method: 'POST', token: owner.token, body: { passcode: '8765' } });
    await request(`/notes/${note.id}`, { token: owner.token, unlock: access.accessToken, status: 403 });
    const newAccess = await request(`/notes/${note.id}/access`, { method: 'POST', token: owner.token,
      body: { passcode: '8765' } });
    await request(`/notes/${note.id}`, { method: 'DELETE', token: owner.token, unlock: newAccess.accessToken, status: 204 });
    assert.equal(await prisma.note.count({ where: { id: note.id } }), 0);

    const makeCalendar = async (name, token = owner.token) => (await request('/calendars', {
      method: 'POST', token, status: 201, body: { name, color: '#2563c9' },
    })).calendar;
    const makeBoard = async (name) => (await request('/boards', {
      method: 'POST', token: owner.token, status: 201, body: { name },
    })).board;
    const makeCard = async (board, title, columnId = board.columns[0].id) => (await request('/cards', {
      method: 'POST', token: owner.token, status: 201, body: { boardId: board.id, columnId, title },
    })).card;
    const link = (card, calendar) => request(`/cards/${card.id}/link-event`, {
      method: 'POST', token: owner.token, status: 201, body: { calendarId: calendar.id },
    });
    const calendar = await makeCalendar('Link test');
    const otherCalendar = await makeCalendar('Other user calendar', other.token);
    const board = await makeBoard('Link test board');
    assert.equal(board.starred, false);
    const starredBoard = await request(`/boards/${board.id}`, { method: 'PATCH', token: owner.token,
      body: { starred: true } });
    assert.equal(starredBoard.board.starred, true);
    assert.equal((await request('/boards', { token: owner.token })).boards.find((item) => item.id === board.id)?.starred, true);
    await request(`/boards/${board.id}`, { method: 'PATCH', token: other.token,
      body: { starred: false }, status: 404 });
    const detailedCard = (await request('/cards', { method: 'POST', token: owner.token, status: 201,
      body: { boardId: board.id, columnId: board.columns[0].id, title: 'Prepared card',
        description: 'All details entered before creation', dueDate: '2026-10-10', labelIds: [], completed: true,
        color: '#7a5cc4' },
    })).card;
    assert.equal(detailedCard.description, 'All details entered before creation');
    assert.equal(detailedCard.dueDate, '2026-10-10');
    assert.equal(detailedCard.completed, true);
    assert.equal(detailedCard.color, '#7a5cc4');
    assert.deepEqual(detailedCard.checklists, []);
    const checklists = [{ id: 'checklist-1', title: 'Release', items: [
      { id: 'item-1', text: 'Review', done: true }, { id: 'item-2', text: 'Publish', done: false },
    ] }];
    const editedCard = await request(`/cards/${detailedCard.id}`, { method: 'PATCH', token: owner.token,
      body: { color: '#1c7a52', checklists } });
    assert.equal(editedCard.card.color, '#1c7a52');
    assert.deepEqual(editedCard.card.checklists, checklists);
    assert.deepEqual((await request('/cards', { token: owner.token })).cards.find((item) => item.id === detailedCard.id)?.checklists, checklists);
    await request(`/cards/${detailedCard.id}`, { method: 'PATCH', token: owner.token,
      body: { checklists: [{ id: 'bad', title: 'Broken', items: [{ id: 'item', text: '', done: false }] }] }, status: 422 });
    await request(`/cards/${detailedCard.id}`, { method: 'PATCH', token: other.token,
      body: { color: '#c0392f' }, status: 404 });
    const card = await makeCard(board, 'Linked task');
    await request(`/cards/${card.id}`, { method: 'PATCH', token: owner.token,
      body: { linkedEventId: 'arbitrary' }, status: 422 });
    const directCard = await makeCard(board, 'Calendar-created task');
    const direct = await request('/events', { method: 'POST', token: owner.token, status: 201, body: {
      calendarId: calendar.id, title: 'Calendar-created event', start: '2026-10-01T09:00', end: '2026-10-01T10:00',
      recurrence: { freq: 'none', interval: 1 }, linkedCardId: directCard.id, color: '#7a5cc4',
    } });
    assert.equal(direct.event.linkedCardId, directCard.id);
    assert.equal(direct.event.color, '#7a5cc4');
    assert.equal(direct.card.linkedEventId, direct.event.id);
    await request('/events', { method: 'POST', token: owner.token, status: 409, body: {
      calendarId: calendar.id, title: 'Duplicate link', start: '2026-10-02T09:00', end: '2026-10-02T10:00',
      recurrence: { freq: 'none', interval: 1 }, linkedCardId: directCard.id,
    } });
    const directUnlink = await request(`/events/${direct.event.id}`, { method: 'PATCH', token: owner.token,
      body: { title: 'Edited schedule', linkedCardId: null, color: '#1c7a52' } });
    assert.equal(directUnlink.event.linkedCardId, null);
    assert.equal(directUnlink.event.color, '#1c7a52');
    assert.equal(directUnlink.previousCard.linkedEventId, null);
    assert.equal((await prisma.kanbanCard.findUniqueOrThrow({ where: { id: directCard.id } })).linkedEventId, null);
    const ordinaryEdit = await request(`/events/${direct.event.id}`, { method: 'PATCH', token: owner.token,
      body: { title: 'Edited again', linkedCardId: null, color: null } });
    assert.equal(ordinaryEdit.event.title, 'Edited again');
    assert.equal(ordinaryEdit.event.color, null);
    await request(`/events/${direct.event.id}`, { method: 'PATCH', token: owner.token,
      body: { color: 'not-a-color' }, status: 422 });
    await request(`/cards/${card.id}/link-event`, { method: 'POST', token: other.token,
      body: { calendarId: calendar.id }, status: 404 });
    await request(`/cards/${card.id}/link-event`, { method: 'POST', token: owner.token,
      body: { calendarId: otherCalendar.id }, status: 404 });

    const competing = await Promise.all([1, 2].map(() => fetch(`${base}/cards/${card.id}/link-event`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${owner.token}` },
      body: JSON.stringify({ calendarId: calendar.id }), signal: AbortSignal.timeout(10_000),
    })));
    assert.deepEqual(competing.map((response) => response.status).sort(), [201, 409]);
    const linked = await competing.find((response) => response.status === 201).json();
    assert.equal(linked.card.linkedEventId, linked.event.id);
    assert.equal(linked.event.linkedCardId, card.id);
    assert.equal(await prisma.calendarEvent.count({ where: { linkedCardId: card.id } }), 1);
    await request(`/events/${linked.event.id}`, { method: 'PATCH', token: other.token,
      body: { title: 'Cross-user edit' }, status: 404 });
    const unchangedLink = await request(`/events/${linked.event.id}`, { method: 'PATCH', token: owner.token,
      body: { title: 'Edited linked schedule', linkedCardId: card.id } });
    assert.equal(unchangedLink.event.linkedCardId, card.id);
    const cardPatch = await request(`/cards/${card.id}`, { method: 'PATCH', token: owner.token,
      body: { title: 'Renamed task', dueDate: '2026-10-15' } });
    assert.equal(cardPatch.event.title, 'Renamed task');
    assert.equal(cardPatch.event.start.slice(0, 10), '2026-10-15');
    const eventPatch = await request(`/events/${linked.event.id}`, { method: 'PATCH', token: owner.token,
      body: { title: 'Renamed event', start: '2026-11-01T10:00' } });
    assert.equal(eventPatch.card.title, 'Renamed event');
    assert.equal(eventPatch.card.dueDate, '2026-11-01');
    const replacementCard = await makeCard(board, 'Replacement task');
    const relinkedEvent = await request(`/events/${linked.event.id}`, { method: 'PATCH', token: owner.token,
      body: { linkedCardId: replacementCard.id } });
    assert.equal(relinkedEvent.previousCard.linkedEventId, null);
    assert.equal(relinkedEvent.card.linkedEventId, linked.event.id);
    assert.equal(relinkedEvent.card.dueDate, '2026-11-01');
    const restoredLink = await request(`/events/${linked.event.id}`, { method: 'PATCH', token: owner.token,
      body: { linkedCardId: card.id } });
    assert.equal(restoredLink.previousCard.linkedEventId, null);
    assert.equal(restoredLink.card.linkedEventId, linked.event.id);
    const schema = database.schema;
    await prisma.$executeRawUnsafe(`CREATE FUNCTION "${schema}".reject_event_propagation() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.title = 'Reject propagation' THEN RAISE EXCEPTION 'injected propagation failure';
      END IF; RETURN NEW; END; $$`);
    await prisma.$executeRawUnsafe(`CREATE TRIGGER reject_event_propagation BEFORE UPDATE ON "${schema}"."CalendarEvent"
      FOR EACH ROW EXECUTE FUNCTION "${schema}".reject_event_propagation()`);
    await request(`/cards/${card.id}`, { method: 'PATCH', token: owner.token,
      body: { title: 'Reject propagation' }, status: 500 });
    assert.equal((await prisma.kanbanCard.findUniqueOrThrow({ where: { id: card.id } })).title, 'Renamed event');
    assert.equal((await prisma.calendarEvent.findUniqueOrThrow({ where: { id: linked.event.id } })).title, 'Renamed event');
    const detached = await request(`/cards/${card.id}/link-event`, { method: 'DELETE', token: owner.token });
    assert.equal(detached.card.linkedEventId, null);
    assert.equal(detached.event.linkedCardId, null);
    assert.equal((await prisma.calendarEvent.findUniqueOrThrow({ where: { id: linked.event.id } })).linkedCardId, null);

    const deleteOnUnlink = await link(card, calendar);
    await request(`/cards/${card.id}/link-event`, { method: 'DELETE', token: other.token, status: 404 });
    const removedLink = await request(`/cards/${card.id}/link-event?deleteEvent=true`, {
      method: 'DELETE', token: owner.token,
    });
    assert.equal(removedLink.deletedEventId, deleteOnUnlink.event.id);
    assert.equal(await prisma.calendarEvent.count({ where: { id: deleteOnUnlink.event.id } }), 0);
    const relinked = await link(card, calendar);
    const deletedEvent = await request(`/events/${relinked.event.id}`, { method: 'DELETE', token: owner.token });
    assert.equal(deletedEvent.cards[0].linkedEventId, null);
    assert.equal((await prisma.kanbanCard.findUniqueOrThrow({ where: { id: card.id } })).linkedEventId, null);
    const third = await link(card, calendar);
    const deletedCard = await request(`/cards/${card.id}`, { method: 'DELETE', token: owner.token });
    assert.equal(deletedCard.events[0].linkedCardId, null);
    assert.equal((await prisma.calendarEvent.findUniqueOrThrow({ where: { id: third.event.id } })).linkedCardId, null);

    const columnCard = await makeCard(board, 'Column deletion task');
    const columnLink = await link(columnCard, calendar);
    const columnDelete = await request(`/boards/${board.id}/columns/${board.columns[0].id}`, {
      method: 'DELETE', token: owner.token,
    });
    assert.equal(columnDelete.events[0].id, columnLink.event.id);
    assert.equal((await prisma.calendarEvent.findUniqueOrThrow({ where: { id: columnLink.event.id } })).linkedCardId, null);
    const boardCard = await makeCard(board, 'Board deletion task', board.columns[1].id);
    const boardLink = await link(boardCard, calendar);
    const boardDelete = await request(`/boards/${board.id}`, { method: 'DELETE', token: owner.token });
    assert.equal(boardDelete.events[0].id, boardLink.event.id);
    assert.equal((await prisma.calendarEvent.findUniqueOrThrow({ where: { id: boardLink.event.id } })).linkedCardId, null);
    const lastBoard = await makeBoard('Calendar cascade board');
    const lastCard = await makeCard(lastBoard, 'Calendar deletion task');
    const lastLink = await link(lastCard, calendar);
    const calendarDelete = await request(`/calendars/${calendar.id}`, { method: 'DELETE', token: owner.token });
    assert.equal(calendarDelete.cards[0].id, lastCard.id);
    assert.equal((await prisma.kanbanCard.findUniqueOrThrow({ where: { id: lastCard.id } })).linkedEventId, null);
    assert.equal(await prisma.calendarEvent.count({ where: { id: lastLink.event.id } }), 0);

    const failureCalendar = await makeCalendar('Injected failure');
    const failureCard = await makeCard(lastBoard, 'Fail link');
    await prisma.$executeRawUnsafe(`CREATE FUNCTION "${schema}".reject_link_for_test() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.title = 'Fail link' AND NEW."linkedEventId" IS NOT NULL THEN
        RAISE EXCEPTION 'injected link failure'; END IF; RETURN NEW; END; $$`);
    await prisma.$executeRawUnsafe(`CREATE TRIGGER reject_link_for_test BEFORE UPDATE ON "${schema}"."KanbanCard"
      FOR EACH ROW EXECUTE FUNCTION "${schema}".reject_link_for_test()`);
    await request(`/cards/${failureCard.id}/link-event`, { method: 'POST', token: owner.token,
      body: { calendarId: failureCalendar.id }, status: 500 });
    assert.equal(await prisma.calendarEvent.count({ where: { linkedCardId: failureCard.id } }), 0);
    assert.equal((await prisma.kanbanCard.findUniqueOrThrow({ where: { id: failureCard.id } })).linkedEventId, null);
    await request('/events', { method: 'POST', token: owner.token, status: 500, body: {
      calendarId: failureCalendar.id, title: 'Fail link', start: '2026-10-03T09:00', end: '2026-10-03T10:00',
      recurrence: { freq: 'none', interval: 1 }, linkedCardId: failureCard.id,
    } });
    assert.equal(await prisma.calendarEvent.count({ where: { linkedCardId: failureCard.id } }), 0);
    t.diagnostic('HTTP assertions and direct persistence checks passed.');
  } finally {
    // Cleanup also runs on assertion/migration failure and failures remain nonzero.
    try {
      if (server) {
        await new Promise((resolve, reject) => {
          server.close((error) => error ? reject(error) : resolve());
          server.closeAllConnections();
        });
      }
    } finally {
      try {
        await prisma?.$disconnect();
      } finally {
        try {
          if (connected) {
            await cleanup.$executeRawUnsafe(dropTestSchemaSql(database.schema));
            const remaining = await cleanup.$queryRaw`SELECT schema_name FROM information_schema.schemata WHERE schema_name = ${database.schema}`;
            assert.equal(remaining.length, 0, 'The disposable schema and all fixtures must be removed');
            t.diagnostic('Disposable schema cleanup verified.');
          }
        } finally {
          await cleanup.$disconnect();
        }
      }
    }
  }
});
