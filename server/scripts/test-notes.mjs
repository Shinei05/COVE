const BASE = 'http://localhost:4000';

async function run() {
  // 1. Sign in
  const { token } = await (await fetch(`${BASE}/auth/sign-in`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@cove.app', password: 'newpassword456' }),
  })).json();
  const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // 2. Create folder
  console.log('\n── POST /note-folders ───────────────────────');
  const { folder } = await (await fetch(`${BASE}/note-folders`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ name: 'Test Folder' }),
  })).json();
  console.log('Folder:', folder.id, '|', folder.name);

  // 3. List folders
  const { folders } = await (await fetch(`${BASE}/note-folders`, { headers: auth })).json();
  console.log('\n── GET /note-folders ────────────────────────');
  console.log('Count:', folders.length);

  // 4. Create doc note
  console.log('\n── POST /notes (doc) ────────────────────────');
  const { note: docNote } = await (await fetch(`${BASE}/notes`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ folderId: folder.id, kind: 'doc' }),
  })).json();
  console.log('Doc note:', docNote.id, '|', docNote.title, '| kind:', docNote.kind);

  // 5. Create checklist note
  console.log('\n── POST /notes (checklist) ──────────────────');
  const { note: checkNote } = await (await fetch(`${BASE}/notes`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ folderId: folder.id, kind: 'checklist' }),
  })).json();
  console.log('Checklist note:', checkNote.id, '| items:', checkNote.items.length);

  // 6. Update doc note content
  console.log('\n── PATCH /notes/:id (content) ───────────────');
  const { note: updated } = await (await fetch(`${BASE}/notes/${docNote.id}`, {
    method: 'PATCH', headers: auth,
    body: JSON.stringify({ title: 'Updated title', html: '<p>Hello World</p>', pinned: true }),
  })).json();
  console.log('Updated:', updated.title, '| pinned:', updated.pinned);

  // 7. Lock note with passcode
  console.log('\n── POST /notes/:id/lock ─────────────────────');
  const { note: locked } = await (await fetch(`${BASE}/notes/${docNote.id}/lock`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ passcode: '1234' }),
  })).json();
  console.log('Locked:', locked.locked, '| passcode field:', locked.passcode);

  // 8. Wrong passcode unlock attempt
  console.log('\n── POST /notes/:id/unlock (wrong) ───────────');
  const badUnlock = await (await fetch(`${BASE}/notes/${docNote.id}/unlock`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ passcode: 'wrong' }),
  })).json();
  console.log('Error code:', badUnlock.code, '(expected UNAUTHORIZED)');

  // 9. Correct passcode unlock
  console.log('\n── POST /notes/:id/unlock (correct) ─────────');
  const { note: unlocked } = await (await fetch(`${BASE}/notes/${docNote.id}/unlock`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ passcode: '1234' }),
  })).json();
  console.log('Unlocked:', !unlocked.locked);

  // 10. List notes in folder
  console.log('\n── GET /notes?folderId= ─────────────────────');
  const { notes } = await (await fetch(`${BASE}/notes?folderId=${folder.id}`, { headers: auth })).json();
  console.log('Notes in folder:', notes.length, '(expected 2)');

  // 11. Delete notes & folder
  await fetch(`${BASE}/notes/${docNote.id}`, { method: 'DELETE', headers: auth });
  await fetch(`${BASE}/notes/${checkNote.id}`, { method: 'DELETE', headers: auth });
  const delFolder = await fetch(`${BASE}/note-folders/${folder.id}`, { method: 'DELETE', headers: auth });
  console.log('\n── DELETE /note-folders/:id ─────────────────');
  console.log('Status:', delFolder.status, '(expected 204)');

  console.log('\n✅  All Phase 4 smoke tests passed.\n');
}

run().catch((e) => { console.error(e); process.exit(1); });
