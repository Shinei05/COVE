/**
 * Phase 7 smoke test — Card ↔ Calendar Event cross-linking
 *
 * Run with:  node scripts/test-crosslink.mjs
 * Requires:  server running on http://localhost:4000
 *            (npm run dev in /server)
 */

const BASE = 'http://localhost:4000';
const TEST_EMAIL = `smoke_p7_${Date.now()}@cove.test`;
const TEST_PASS  = 'SmokeTest123!';

let passed = 0;
let failed = 0;

function ok(label) { console.log(`  ✅  ${label}`); passed++; }
function fail(label, detail) { console.error(`  ❌  ${label}`, detail ?? ''); failed++; }

async function j(res) {
  const text = await res.text();
  try { return JSON.parse(text); } catch { return text; }
}

async function run() {
  console.log('\n🔵  Phase 7 smoke test — Card ↔ Event Cross-linking\n');

  // ─── Setup: auth + calendar + card ───────────────────────────────────────
  const { token } = await j(await fetch(`${BASE}/auth/sign-up`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Smoke P7', email: TEST_EMAIL, password: TEST_PASS }),
  }));
  if (!token) return fail('sign-up — is the server running?');
  ok('sign-up');

  const H = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // Create a calendar
  const calRes = await j(await fetch(`${BASE}/calendars`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ name: 'Work', color: '#2563c9' }),
  }));
  const cal = calRes.calendar;
  cal?.id ? ok('create calendar') : fail('create calendar', calRes);

  // Create a board + card
  const boardRes = await j(await fetch(`${BASE}/boards`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ name: 'Sprint 1', description: '' }),
  }));
  const board = boardRes.board;
  board?.id ? ok('create board') : fail('create board', boardRes);

  const colId = board.columns[0]?.id;
  const cardRes = await j(await fetch(`${BASE}/cards`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ boardId: board.id, columnId: colId, title: 'Build login' }),
  }));
  const card = cardRes.card;
  card?.id ? ok('create card') : fail('create card', cardRes);

  // ─── 7.2 link-event ──────────────────────────────────────────────────────
  const linkRes = await j(await fetch(`${BASE}/cards/${card.id}/link-event`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ calendarId: cal.id }),
  }));
  const linkedCard  = linkRes.card;
  const linkedEvent = linkRes.event;

  linkRes.card?.linkedEventId && linkRes.event?.id
    ? ok('POST /cards/:id/link-event — both IDs set')
    : fail('POST /cards/:id/link-event', linkRes);

  linkedCard?.linkedEventId === linkedEvent?.id
    ? ok('card.linkedEventId === event.id')
    : fail('card.linkedEventId mismatch', linkRes);

  linkedEvent?.linkedCardId === card.id
    ? ok('event.linkedCardId === card.id')
    : fail('event.linkedCardId mismatch', linkRes);

  // Duplicate link should fail with 409
  const dupRes = await fetch(`${BASE}/cards/${card.id}/link-event`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ calendarId: cal.id }),
  });
  dupRes.status === 409 ? ok('duplicate link → 409 ALREADY_LINKED') : fail('duplicate link should 409', dupRes.status);

  // ─── 7.5 PATCH card propagates to event ──────────────────────────────────
  const patchCardTitle = await j(await fetch(`${BASE}/cards/${card.id}`, {
    method: 'PATCH', headers: H,
    body: JSON.stringify({ title: 'Build secure login' }),
  }));
  patchCardTitle.card?.title === 'Build secure login'
    ? ok('PATCH /cards/:id — card title updated')
    : fail('PATCH /cards/:id title', patchCardTitle);
  patchCardTitle.event?.title === 'Build secure login'
    ? ok('PATCH /cards/:id — event title propagated')
    : fail('PATCH /cards/:id event title not propagated', patchCardTitle);

  const patchCardDate = await j(await fetch(`${BASE}/cards/${card.id}`, {
    method: 'PATCH', headers: H,
    body: JSON.stringify({ dueDate: '2026-10-15' }),
  }));
  patchCardDate.card?.dueDate === '2026-10-15'
    ? ok('PATCH /cards/:id — card dueDate updated')
    : fail('PATCH /cards/:id dueDate', patchCardDate);
  patchCardDate.event?.start?.startsWith('2026-10-15')
    ? ok('PATCH /cards/:id — event start date propagated')
    : fail('PATCH /cards/:id event start not propagated', patchCardDate.event?.start);

  // ─── 7.4 PATCH event propagates to card ──────────────────────────────────
  const patchEventTitle = await j(await fetch(`${BASE}/events/${linkedEvent.id}`, {
    method: 'PATCH', headers: H,
    body: JSON.stringify({ title: 'Implement login flow' }),
  }));
  patchEventTitle.event?.title === 'Implement login flow'
    ? ok('PATCH /events/:id — event title updated')
    : fail('PATCH /events/:id title', patchEventTitle);
  patchEventTitle.card?.title === 'Implement login flow'
    ? ok('PATCH /events/:id — card title propagated')
    : fail('PATCH /events/:id card title not propagated', patchEventTitle);

  const patchEventStart = await j(await fetch(`${BASE}/events/${linkedEvent.id}`, {
    method: 'PATCH', headers: H,
    body: JSON.stringify({ start: '2026-11-01T10:00', end: '2026-11-01T11:00' }),
  }));
  patchEventStart.event?.start === '2026-11-01T10:00'
    ? ok('PATCH /events/:id — event start updated')
    : fail('PATCH /events/:id start', patchEventStart);
  patchEventStart.card?.dueDate === '2026-11-01'
    ? ok('PATCH /events/:id — card dueDate propagated')
    : fail('PATCH /events/:id card dueDate not propagated', patchEventStart.card?.dueDate);

  // ─── 7.3 unlink (keep event alive) ───────────────────────────────────────
  const unlinkRes = await j(await fetch(`${BASE}/cards/${card.id}/link-event?deleteEvent=false`, {
    method: 'DELETE', headers: H,
  }));
  unlinkRes.card?.linkedEventId === null
    ? ok('DELETE /cards/:id/link-event — card.linkedEventId cleared')
    : fail('DELETE /cards/:id/link-event card FK', unlinkRes);
  unlinkRes.event?.linkedCardId === null
    ? ok('DELETE /cards/:id/link-event — event.linkedCardId cleared')
    : fail('DELETE /cards/:id/link-event event FK', unlinkRes);

  // Event should still exist
  const evStillExists = await fetch(`${BASE}/events`, { headers: H });
  const { events } = await j(evStillExists);
  events?.some((e) => e.id === linkedEvent.id)
    ? ok('event still exists after soft unlink')
    : fail('event was deleted after soft unlink');

  // ─── Re-link, then delete event — card FK should clear ───────────────────
  const reLink = await j(await fetch(`${BASE}/cards/${card.id}/link-event`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ calendarId: cal.id }),
  }));
  const reLinkedEvent = reLink.event;
  reLink.card?.linkedEventId ? ok('re-link card to new event') : fail('re-link failed', reLink);

  const delEventRes = await fetch(`${BASE}/events/${reLinkedEvent.id}`, {
    method: 'DELETE', headers: H,
  });
  delEventRes.status === 200 ? ok('DELETE /events/:id → 200 with unlinked card') : fail('DELETE /events/:id', delEventRes.status);

  // Card's linkedEventId should now be null
  const finalCards = await j(await fetch(`${BASE}/cards?boardId=${board.id}`, { headers: H }));
  const finalCard = finalCards.cards?.find((c) => c.id === card.id);
  finalCard?.linkedEventId === null
    ? ok('DELETE /events/:id — card.linkedEventId cleared by server')
    : fail('DELETE /events/:id card FK not cleared', finalCard?.linkedEventId);

  // ─── Summary ─────────────────────────────────────────────────────────────
  console.log(`\n${'─'.repeat(44)}`);
  console.log(`  ${passed} passed · ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => { console.error('Unexpected error:', err); process.exit(1); });
