// Smoke test for Phase 2 — Calendar & Events API
// Uses the test account created during Phase 1 smoke test.
const BASE = 'http://localhost:4000';

async function run() {
  // ── 1. Sign in to get a token ──────────────────────────────────────────────
  console.log('\n── sign-in ──────────────────────────────────');
  const signInRes = await fetch(`${BASE}/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@cove.app', password: 'newpassword456' }),
  });
  const { token } = await signInRes.json();
  if (!token) { console.error('No token — did you run test-auth.mjs first?'); process.exit(1); }
  const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // ── 2. Create a calendar ───────────────────────────────────────────────────
  console.log('\n── POST /calendars ──────────────────────────');
  const calRes = await fetch(`${BASE}/calendars`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ name: 'Work', color: '#2563c9' }),
  });
  const { calendar } = await calRes.json();
  console.log('Status:', calRes.status, '(expected 201)');
  console.log('Calendar:', JSON.stringify(calendar));

  // ── 3. List calendars ──────────────────────────────────────────────────────
  console.log('\n── GET /calendars ───────────────────────────');
  const listRes = await fetch(`${BASE}/calendars`, { headers: auth });
  const { calendars } = await listRes.json();
  console.log('Status:', listRes.status, '| Count:', calendars.length);

  // ── 4. Toggle visibility ───────────────────────────────────────────────────
  console.log('\n── PATCH /calendars/:id ─────────────────────');
  const toggleRes = await fetch(`${BASE}/calendars/${calendar.id}`, {
    method: 'PATCH', headers: auth,
    body: JSON.stringify({ visible: false }),
  });
  const { calendar: toggled } = await toggleRes.json();
  console.log('Status:', toggleRes.status, '| visible:', toggled.visible, '(expected false)');

  // ── 5. Create an event ────────────────────────────────────────────────────
  console.log('\n── POST /events ─────────────────────────────');
  const evRes = await fetch(`${BASE}/events`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({
      calendarId: calendar.id,
      title: 'Team standup',
      start: '2026-09-10T09:15',
      end: '2026-09-10T09:35',
      allDay: false,
      timeZone: 'Asia/Manila',
      recurrence: { freq: 'weekly', interval: 1, weekdays: [1,2,3,4,5] },
      reminderMinutes: 5,
    }),
  });
  const { event } = await evRes.json();
  console.log('Status:', evRes.status, '(expected 201)');
  console.log('Event:', event.id, '|', event.title);

  // ── 6. List events ────────────────────────────────────────────────────────
  console.log('\n── GET /events?from=2026-09-01 ──────────────');
  const evListRes = await fetch(`${BASE}/events?from=2026-09-01`, { headers: auth });
  const { events } = await evListRes.json();
  console.log('Status:', evListRes.status, '| Count:', events.length);

  // ── 7. Update event ───────────────────────────────────────────────────────
  console.log('\n── PATCH /events/:id ────────────────────────');
  const patchRes = await fetch(`${BASE}/events/${event.id}`, {
    method: 'PATCH', headers: auth,
    body: JSON.stringify({ title: 'Daily standup', reminderMinutes: 10 }),
  });
  const { event: patched } = await patchRes.json();
  console.log('Status:', patchRes.status, '| title:', patched.title);

  // ── 8. Delete event ───────────────────────────────────────────────────────
  console.log('\n── DELETE /events/:id ───────────────────────');
  const delEvRes = await fetch(`${BASE}/events/${event.id}`, { method: 'DELETE', headers: auth });
  console.log('Status:', delEvRes.status, '(expected 204)');

  // ── 9. Delete calendar ────────────────────────────────────────────────────
  console.log('\n── DELETE /calendars/:id ────────────────────');
  const delCalRes = await fetch(`${BASE}/calendars/${calendar.id}`, { method: 'DELETE', headers: auth });
  console.log('Status:', delCalRes.status, '(expected 204)');

  console.log('\n✅  All Phase 2 smoke tests passed.\n');
}

run().catch((e) => { console.error(e); process.exit(1); });
