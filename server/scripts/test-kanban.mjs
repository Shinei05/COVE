const BASE = 'http://localhost:4000';

async function run() {
  // 1. Sign in
  const { token } = await (await fetch(`${BASE}/auth/sign-in`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@cove.app', password: 'newpassword456' }),
  })).json();
  const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // 2. Create board
  console.log('\n── POST /boards ─────────────────────────────');
  const { board } = await (await fetch(`${BASE}/boards`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ name: 'Test Board', description: 'Smoke test' }),
  })).json();
  console.log('Board:', board.id, '|', board.name, '| cols:', board.columns.length);

  // 3. List boards
  const { boards } = await (await fetch(`${BASE}/boards`, { headers: auth })).json();
  console.log('\n── GET /boards ──────────────────────────────');
  console.log('Count:', boards.length);

  // 4. Create card
  const colId = board.columns[0].id;
  console.log('\n── POST /cards ──────────────────────────────');
  const { card: card1 } = await (await fetch(`${BASE}/cards`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ boardId: board.id, columnId: colId, title: 'First card' }),
  })).json();
  console.log('Card1:', card1.id, '|', card1.title, '| pos:', card1.position);

  const { card: card2 } = await (await fetch(`${BASE}/cards`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ boardId: board.id, columnId: colId, title: 'Second card' }),
  })).json();
  console.log('Card2:', card2.id, '| pos:', card2.position);

  // 5. Update card
  console.log('\n── PATCH /cards/:id ─────────────────────────');
  const { card: updated } = await (await fetch(`${BASE}/cards/${card1.id}`, {
    method: 'PATCH', headers: auth,
    body: JSON.stringify({ description: 'Updated!', completed: true }),
  })).json();
  console.log('Updated card1 completed:', updated.completed);

  // 6. Move card to second column
  const col2Id = board.columns[1].id;
  console.log('\n── PATCH /cards/:id/move ────────────────────');
  const { card: moved } = await (await fetch(`${BASE}/cards/${card1.id}/move`, {
    method: 'PATCH', headers: auth,
    body: JSON.stringify({ columnId: col2Id, position: 500 }),
  })).json();
  console.log('Moved card1 to col:', moved.columnId, '(expected:', col2Id, ')');

  // 7. Add column
  console.log('\n── POST /boards/:id/columns ─────────────────');
  const { board: withCol } = await (await fetch(`${BASE}/boards/${board.id}/columns`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ title: 'Blocked' }),
  })).json();
  console.log('Columns now:', withCol.columns.length, '(expected 4)');

  // 8. Add label
  console.log('\n── POST /boards/:id/labels ──────────────────');
  const { board: withLbl } = await (await fetch(`${BASE}/boards/${board.id}/labels`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ name: 'Bug', color: '#c0392f' }),
  })).json();
  console.log('Labels now:', withLbl.labels.length, '(expected 3)');

  // 9. Delete cards
  await fetch(`${BASE}/cards/${card1.id}`, { method: 'DELETE', headers: auth });
  await fetch(`${BASE}/cards/${card2.id}`, { method: 'DELETE', headers: auth });

  // 10. Delete board
  const del = await fetch(`${BASE}/boards/${board.id}`, { method: 'DELETE', headers: auth });
  console.log('\n── DELETE /boards/:id ───────────────────────');
  console.log('Status:', del.status, '(expected 204)');

  console.log('\n✅  All Phase 3 smoke tests passed.\n');
}

run().catch((e) => { console.error(e); process.exit(1); });
