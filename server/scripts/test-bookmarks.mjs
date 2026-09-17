/**
 * Phase 6 smoke test — Bookmarks & Library
 *
 * Run with:  node scripts/test-bookmarks.mjs
 * Requires:  server running on http://localhost:4000
 *            (npm run dev in /server)
 */

const BASE = 'http://localhost:4000';
const TEST_EMAIL = `smoke_p6_${Date.now()}@cove.test`;
const TEST_PASS  = 'SmokeTest123!';

let passed = 0;
let failed = 0;

function ok(label) {
  console.log(`  ✅  ${label}`);
  passed++;
}
function fail(label, detail) {
  console.error(`  ❌  ${label}`, detail ?? '');
  failed++;
}

async function json(res) {
  const text = await res.text();
  try { return JSON.parse(text); } catch { return text; }
}

async function run() {
  console.log('\n🔵  Phase 6 smoke test — Bookmarks & Library\n');

  // ─── Auth ────────────────────────────────────────────────────────────────
  const signUp = await fetch(`${BASE}/auth/sign-up`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Smoke P6', email: TEST_EMAIL, password: TEST_PASS }),
  });
  const { token } = await json(signUp);
  if (!token) return fail('sign-up returned no token — is the server running?');
  ok('sign-up');

  const H = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // ─── Bookmark Groups ──────────────────────────────────────────────────────
  const grpRes = await fetch(`${BASE}/bookmark-groups`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ name: 'Design Inspiration' }),
  });
  const { group } = await json(grpRes);
  grpRes.status === 201 && group?.id ? ok('POST /bookmark-groups') : fail('POST /bookmark-groups', grpRes.status);

  const listGrps = await json(await fetch(`${BASE}/bookmark-groups`, { headers: H }));
  listGrps.groups?.length === 1 ? ok('GET /bookmark-groups → 1') : fail('GET /bookmark-groups', listGrps);

  const patchGrp = await fetch(`${BASE}/bookmark-groups/${group.id}`, {
    method: 'PATCH', headers: H,
    body: JSON.stringify({ name: 'Inspiration' }),
  });
  (await json(patchGrp)).group?.name === 'Inspiration' ? ok('PATCH /bookmark-groups/:id') : fail('PATCH /bookmark-groups/:id');

  // ─── Bookmarks ────────────────────────────────────────────────────────────
  const bmRes = await fetch(`${BASE}/bookmarks`, {
    method: 'POST', headers: H,
    body: JSON.stringify({
      groupId: group.id,
      url: 'https://mobbin.com',
      title: 'Mobbin',
      autoTitle: 'Mobbin — Apps',
      customTitle: false,
      favicon: '',
      note: 'Great reference',
      addedAt: new Date().toISOString(),
    }),
  });
  const { bookmark } = await json(bmRes);
  bmRes.status === 201 && bookmark?.id ? ok('POST /bookmarks') : fail('POST /bookmarks', bmRes.status);

  const listBms = await json(await fetch(`${BASE}/bookmarks?groupId=${group.id}`, { headers: H }));
  listBms.bookmarks?.length === 1 ? ok('GET /bookmarks?groupId=') : fail('GET /bookmarks?groupId=', listBms);

  const patchBm = await fetch(`${BASE}/bookmarks/${bookmark.id}`, {
    method: 'PATCH', headers: H,
    body: JSON.stringify({ note: 'Updated note', customTitle: true }),
  });
  const pBm = await json(patchBm);
  pBm.bookmark?.note === 'Updated note' ? ok('PATCH /bookmarks/:id') : fail('PATCH /bookmarks/:id', pBm);

  const delBm = await fetch(`${BASE}/bookmarks/${bookmark.id}`, { method: 'DELETE', headers: H });
  delBm.status === 204 ? ok('DELETE /bookmarks/:id') : fail('DELETE /bookmarks/:id', delBm.status);

  const delGrp = await fetch(`${BASE}/bookmark-groups/${group.id}`, { method: 'DELETE', headers: H });
  delGrp.status === 204 ? ok('DELETE /bookmark-groups/:id') : fail('DELETE /bookmark-groups/:id', delGrp.status);

  // Verify cascade: groups should be 0 now
  const listAfterDel = await json(await fetch(`${BASE}/bookmark-groups`, { headers: H }));
  listAfterDel.groups?.length === 0 ? ok('Cascade delete bookmark-group') : fail('Cascade delete bookmark-group', listAfterDel);

  // ─── Library Shelves ──────────────────────────────────────────────────────
  const shelfRes = await fetch(`${BASE}/shelves`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ name: 'Contracts', description: 'Signed agreements.' }),
  });
  const { shelf } = await json(shelfRes);
  shelfRes.status === 201 && shelf?.id ? ok('POST /shelves') : fail('POST /shelves', shelfRes.status);

  const listShelves = await json(await fetch(`${BASE}/shelves`, { headers: H }));
  listShelves.shelves?.length === 1 ? ok('GET /shelves → 1') : fail('GET /shelves', listShelves);

  const patchShelf = await fetch(`${BASE}/shelves/${shelf.id}`, {
    method: 'PATCH', headers: H,
    body: JSON.stringify({ description: 'All signed agreements.' }),
  });
  (await json(patchShelf)).shelf?.description === 'All signed agreements.' ? ok('PATCH /shelves/:id') : fail('PATCH /shelves/:id');

  // ─── Library Documents ────────────────────────────────────────────────────
  const docRes = await fetch(`${BASE}/documents`, {
    method: 'POST', headers: H,
    body: JSON.stringify({
      shelfId: shelf.id,
      name: 'Contract.pdf',
      ext: 'pdf',
      size: 102400,
      uploadedAt: new Date().toISOString(),
      url: '',
      starred: false,
    }),
  });
  const { document: doc } = await json(docRes);
  docRes.status === 201 && doc?.id ? ok('POST /documents') : fail('POST /documents', docRes.status);

  const listDocs = await json(await fetch(`${BASE}/documents?shelfId=${shelf.id}`, { headers: H }));
  listDocs.documents?.length === 1 ? ok('GET /documents?shelfId=') : fail('GET /documents?shelfId=', listDocs);

  const patchDoc = await fetch(`${BASE}/documents/${doc.id}`, {
    method: 'PATCH', headers: H,
    body: JSON.stringify({ starred: true }),
  });
  (await json(patchDoc)).document?.starred === true ? ok('PATCH /documents/:id (starred)') : fail('PATCH /documents/:id', patchDoc.status);

  const delDoc = await fetch(`${BASE}/documents/${doc.id}`, { method: 'DELETE', headers: H });
  delDoc.status === 204 ? ok('DELETE /documents/:id') : fail('DELETE /documents/:id', delDoc.status);

  const delShelf = await fetch(`${BASE}/shelves/${shelf.id}`, { method: 'DELETE', headers: H });
  delShelf.status === 204 ? ok('DELETE /shelves/:id') : fail('DELETE /shelves/:id', delShelf.status);

  // Verify cascade: shelves should be 0 now
  const listShelvesAfter = await json(await fetch(`${BASE}/shelves`, { headers: H }));
  listShelvesAfter.shelves?.length === 0 ? ok('Cascade delete shelf') : fail('Cascade delete shelf', listShelvesAfter);

  // ─── Summary ─────────────────────────────────────────────────────────────
  console.log(`\n${'─'.repeat(40)}`);
  console.log(`  ${passed} passed · ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
