import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

// Type-check separately in CI; execute the actual store with Node, no browser or DB needed.
const source = await readFile(new URL('../src/lib/workspaceStore.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ES2020 } });
const { WorkspaceStore } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const defer = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
const tick = () => new Promise((resolve) => setImmediate(resolve));
const note = { id: 'n1', folderId: 'f1', title: 'Original', html: 'old', items: [], kind: 'doc', pinned: false,
  locked: false, passcode: null, createdAt: '2026-09-23T00:00:00Z', updatedAt: '2026-09-23T00:00:00Z' };

test('save notifications follow confirmed writes, not loads or failed requests', async (t) => {
  const changes = [];
  const store = new WorkspaceStore(async (method, path) => {
    if (method === 'GET' && path === '/notes') return { notes: [] };
    if (method === 'POST' && path === '/boards') return { board: { id: 'b1', name: 'Plan' } };
    throw new Error('Save rejected');
  });
  t.after(() => store.dispose());
  store.subscribeMutations((key) => changes.push(key));
  await store.refresh('notes');
  assert.deepEqual(changes, []);
  await store.create('boards', 'board', { name: 'Plan' });
  assert.equal(changes.length, 1);
  assert.match(changes[0], /^create:boards:/);
  await assert.rejects(store.patch('boards', 'board', 'b1', { name: 'Changed' }), /Save rejected/);
  assert.equal(changes.length, 1);
});

test('a disposed workspace signals session end instead of retaining an editable session', async () => {
  let ended = 0;
  const store = new WorkspaceStore(async () => { throw new Error('Unexpected request'); }, 800, () => { ended++; });
  store.dispose();
  await assert.rejects(store.patch('cards', 'card', 'c1', { title: 'Late edit' }), /session has ended/);
  assert.equal(ended, 1);
});

test('pending note drafts signal session end when their workspace is disposed', async () => {
  let ended = 0;
  const store = new WorkspaceStore(async (method, path) => {
    if (method === 'GET' && path === '/notes') return { notes: [{ ...note }] };
    throw new Error('Unexpected request');
  }, 60_000, () => { ended++; });
  await store.refresh('notes');
  const pending = store.updateNote('n1', { html: 'Unfinished edit' });
  store.dispose();
  await assert.rejects(pending, /session ended/);
  await tick();
  assert.equal(ended, 1);
});

test('quiet checklist ticks save without a success notice; card edits still notify', async (t) => {
  const changes = [];
  let saved = { id: 'c1', attachments: [], description: '', checklists: [
    { id: 'list-1', title: 'Tasks', items: [{ id: 'item-1', text: 'Review', done: false }] },
  ] };
  const store = new WorkspaceStore(async (method, path, body) => {
    if (method === 'GET' && path === '/cards') return { cards: [saved] };
    if (method === 'PATCH' && path === '/cards/c1') {
      saved = { ...saved, ...body };
      return { card: saved };
    }
    throw new Error('Unexpected request');
  });
  t.after(() => store.dispose());
  store.subscribeMutations((key) => changes.push(key));
  await store.refresh('cards');

  const checked = [{ ...saved.checklists[0], items: [{ ...saved.checklists[0].items[0], done: true }] }];
  await store.patch('cards', 'card', 'c1', { checklists: checked }, { silentSuccess: true });
  assert.equal(store.getSnapshot().cards[0].checklists[0].items[0].done, true);
  assert.deepEqual(changes, []);

  await store.patch('cards', 'card', 'c1', { description: 'Updated details' });
  assert.deepEqual(changes, ['save:cards:c1']);
});

test('locked note content is loaded only after access and cleared on relock', async (t) => {
  const calls = [];
  const masked = { ...note, locked: true, passcode: '••••' };
  delete masked.html; delete masked.items;
  const store = new WorkspaceStore(async (method, path, body, _signal, headers) => {
    calls.push({ method, path, body, headers });
    if (path === '/notes' && method === 'GET') return { notes: [masked] };
    if (path === '/notes/n1/access') return { note: { ...note, locked: true, html: 'private content' },
      accessToken: 'temporary', expiresAt: Date.now() + 60_000 };
    if (path === '/notes/n1' && method === 'PATCH') return { note: { ...note, locked: true, html: body.html } };
    throw new Error('Unexpected request');
  });
  t.after(() => store.dispose());
  await store.refresh('notes');
  assert.equal(store.getSnapshot().notes[0].html, '');
  await assert.rejects(store.updateNote('n1', { html: 'unauthorized' }), /Unlock/);
  await store.unlockNote('n1', '4321');
  assert.equal(store.getSnapshot().notes[0].html, 'private content');
  const edit = store.updateNote('n1', { html: 'edited private' });
  await store.flushNote('n1'); await edit;
  assert.equal(calls.find((call) => call.method === 'PATCH').headers['X-Note-Unlock'], 'temporary');
  await store.relockNote('n1');
  assert.equal(store.getSnapshot().notes[0].html, '');
  assert.equal(store.getSnapshot().unlockedNotes.n1, undefined);
  await assert.rejects(store.updateNote('n1', { html: 'unauthorized again' }), /Unlock/);
});

test('temporary note access expiry removes protected content from the session', async (t) => {
  const masked = { ...note, locked: true }; delete masked.html; delete masked.items;
  const store = new WorkspaceStore(async (method, path) => {
    if (path === '/notes' && method === 'GET') return { notes: [masked] };
    if (path === '/notes/n1/access') return { note: { ...note, locked: true, html: 'short-lived secret' },
      accessToken: 'temporary', expiresAt: Date.now() + 20 };
    throw new Error('Unexpected request');
  });
  t.after(() => store.dispose());
  await store.refresh('notes');
  await store.unlockNote('n1', '4321');
  assert.equal(store.getSnapshot().notes[0].html, 'short-lived secret');
  await new Promise((resolve) => setTimeout(resolve, 35));
  assert.equal(store.getSnapshot().notes[0].html, '');
  assert.equal(store.getSnapshot().unlockedNotes.n1, undefined);
});

async function fixture(t, handler = async () => { throw new Error('Unexpected request'); }) {
  const calls = [];
  const store = new WorkspaceStore(async (method, path, body, signal) => {
    calls.push({ method, path, body, signal });
    if (method === 'GET' && path === '/notes') return { notes: [{ ...note }] };
    return handler(method, path, body, signal);
  }, 60_000);
  t.after(() => store.dispose());
  await store.refresh('notes');
  return { store, calls };
}

test('coalesces content and metadata and resolves only after persistence', async (t) => {
  const gate = defer();
  const { store, calls } = await fixture(t, async (_method, _path, patch) => { await gate.promise; return { note: { ...note, ...patch } }; });
  const notices = [];
  store.subscribeMutations((key) => notices.push(key));
  let resolved = false;
  const first = store.updateNote('n1', { html: 'new' }); first.then(() => { resolved = true; });
  const second = store.updateNote('n1', { title: 'Renamed' });
  const flush = store.flushNote('n1'); await tick();
  assert.equal(resolved, false);
  assert.deepEqual(calls.at(-1).body, { html: 'new', title: 'Renamed' });
  assert.equal(store.getSnapshot().noteSaves.n1.status, 'saving');
  gate.resolve(); await Promise.all([first, second, flush]);
  assert.equal(store.getSnapshot().notes[0].title, 'Renamed');
  assert.equal(store.getSnapshot().noteSaves.n1.status, 'saved');
  assert.equal(store.hasUnsavedChanges(), false);
  assert.deepEqual(notices, []);
});

test('serializes edits made while a save is in flight and keeps newer text visible', async (t) => {
  const gate = defer(); const laterGate = defer(); let writes = 0;
  const { store, calls } = await fixture(t, async (_method, _path, patch) => {
    if (++writes === 1) await gate.promise;
    else await laterGate.promise;
    return { note: { ...note, ...patch } };
  });
  const notices = [];
  store.subscribeMutations((key) => notices.push(key));
  const first = store.updateNote('n1', { html: 'first' });
  const flush = store.flushNote('n1'); await tick();
  const second = store.updateNote('n1', { html: 'latest' });
  assert.equal(store.getSnapshot().notes[0].html, 'latest');
  assert.equal(writes, 1);
  gate.resolve(); await tick();
  assert.deepEqual(notices, [], 'the first write is not the final saved draft');
  laterGate.resolve(); await Promise.all([first, second, flush]);
  assert.deepEqual(calls.filter((c) => c.method === 'PATCH').map((c) => c.body.html), ['first', 'latest']);
  assert.equal(store.getSnapshot().notes[0].html, 'latest');
  assert.equal(store.getSnapshot().noteSaves.n1.status, 'saved');
  assert.deepEqual(notices, [], 'autosaving a note does not show a success toast');
});

test('failed save retains both old and newer patches for an explicit retry', async (t) => {
  const gate = defer(); let writes = 0;
  const { store, calls } = await fixture(t, async (_method, _path, patch) => {
    if (++writes === 1) await gate.promise;
    return { note: { ...note, ...patch } };
  });
  const first = store.updateNote('n1', { title: 'Draft title', html: 'first' });
  const flush = store.flushNote('n1'); await tick();
  const second = store.updateNote('n1', { html: 'latest' });
  gate.reject(new Error('Offline'));
  await Promise.all([assert.rejects(first, /Offline/), assert.rejects(second, /Offline/), assert.rejects(flush, /Offline/)]);
  assert.equal(store.getSnapshot().noteSaves.n1.status, 'error');
  assert.equal(store.getSnapshot().notes[0].html, 'latest');
  assert.equal(store.hasUnsavedChanges(), true);
  await store.refresh('notes');
  assert.equal(store.getSnapshot().notes[0].html, 'latest', 'refresh must not discard failed drafts');
  await store.flushNote('n1');
  assert.deepEqual(calls.at(-1).body, { title: 'Draft title', html: 'latest' });
  assert.equal(store.getSnapshot().noteSaves.n1.status, 'saved');
  assert.deepEqual(store.getSnapshot().errors, {});
});

test('failed delete leaves saved data visible and rejects to the caller', async (t) => {
  const { store } = await fixture(t, async () => { throw new Error('Server unavailable'); });
  await assert.rejects(store.delete('notes', 'n1'), /Server unavailable/);
  assert.equal(store.getSnapshot().notes.length, 1);
  assert.match(Object.values(store.getSnapshot().errors)[0], /Server unavailable/);
});

test('delete waits for autosave and does not leave a delayed write to a deleted note', async (t) => {
  const { store, calls } = await fixture(t, async (method, _path, patch) => method === 'PATCH' ? { note: { ...note, ...patch } } : undefined);
  const edit = store.updateNote('n1', { html: 'pending' });
  await store.delete('notes', 'n1'); await edit;
  assert.deepEqual(calls.map((c) => c.method), ['GET', 'PATCH', 'DELETE']);
  assert.equal(store.getSnapshot().notes.length, 0);
  assert.equal(store.hasUnsavedChanges(), false);
});

test('duplicate create submissions share a request and return the persisted ID', async (t) => {
  const gate = defer(); let writes = 0;
  const { store } = await fixture(t, async (_method, _path, body) => { writes++; await gate.promise; return { board: { id: 'real-id', ...body, columns: [{ id: 'real-column' }], labels: [] } }; });
  const first = store.create('boards', 'board', { name: 'Board' });
  const duplicate = store.create('boards', 'board', { name: 'Board' });
  assert.equal(first, duplicate);
  await tick(); assert.equal(store.getSnapshot().boards.length, 0);
  gate.resolve();
  assert.equal((await first).id, 'real-id');
  assert.equal(writes, 1);
});

test('a failed earlier mutation cannot roll back a later successful mutation', async (t) => {
  let writes = 0;
  const { store } = await fixture(t, async (_method, _path, patch) => {
    if (++writes === 1) throw new Error('Validation failed');
    return { note: { ...note, ...patch } };
  });
  const first = store.patch('notes', 'note', 'n1', { title: '' });
  const second = store.patch('notes', 'note', 'n1', { title: 'Valid' });
  await assert.rejects(first, /Validation failed/); await second;
  assert.equal(store.getSnapshot().notes[0].title, 'Valid');
  assert.deepEqual(store.getSnapshot().errors, {});
});

test('late responses from disposed sessions are ignored, queued requests never start', async (t) => {
  const gate = defer(); let requests = 0;
  const { store } = await fixture(t, async () => { requests++; await gate.promise; return { board: { id: 'old-session' } }; });
  const old = store.create('boards', 'board', { name: 'Old' });
  const queued = store.create('boards', 'board', { name: 'Queued' });
  await tick(); store.dispose(); gate.resolve();
  await assert.rejects(old, /session has ended/); await assert.rejects(queued, /session has ended/);
  assert.equal(store.getSnapshot().boards.length, 0);
  assert.equal(requests, 1);
});

test('load errors are retained per resource and a retry clears only that failure', async (t) => {
  let fail = true;
  const store = new WorkspaceStore(async () => { if (fail) throw new Error('Offline'); return { boards: [] }; });
  t.after(() => store.dispose());
  await store.refresh('boards');
  assert.equal(store.getSnapshot().resources.boards.error, 'Offline');
  fail = false; await store.refresh('boards');
  assert.deepEqual(store.getSnapshot().resources.boards, { loading: false });
});

test('sign out flushes pending note edits and fails when they cannot be saved', async (t) => {
  let fail = true;
  const { store } = await fixture(t, async (_method, _path, patch) => {
    if (fail) throw new Error('Offline');
    return { note: { ...note, ...patch } };
  });
  const edit = store.updateNote('n1', { html: 'unsaved' });
  await assert.rejects(store.prepareSignOut(), /Offline/); await assert.rejects(edit, /Offline/);
  assert.equal(store.getSnapshot().notes[0].html, 'unsaved');
  fail = false; await store.prepareSignOut();
  assert.equal(store.hasUnsavedChanges(), false);
});

test('column deletion reconciles server board and scopes card removal to its board', async (t) => {
  const store = new WorkspaceStore(async (method, path) => {
    if (method === 'DELETE') return { board: { id: 'b1', columns: [] }, events: [] };
    if (path === '/boards') return { boards: [{ id: 'b1', columns: [{ id: 'shared' }] }, { id: 'b2', columns: [{ id: 'shared' }] }] };
    if (path === '/cards') return { cards: [{ id: 'c1', boardId: 'b1', columnId: 'shared' }, { id: 'c2', boardId: 'b2', columnId: 'shared' }] };
    throw new Error('Unexpected request');
  });
  t.after(() => store.dispose());
  await store.refresh('boards'); await store.refresh('cards');
  await store.boardAction('b1', 'DELETE', 'columns/shared');
  assert.deepEqual(store.getSnapshot().boards[0].columns, []);
  assert.deepEqual(store.getSnapshot().cards.map((card) => card.id), ['c2']);
});

test('deleting a linked event applies the server card update', async (t) => {
  const store = new WorkspaceStore(async (method, path) => {
    if (path === '/events' && method === 'GET') return { events: [{ id: 'e1', calendarId: 'cal', linkedCardId: 'c1' }] };
    if (path === '/cards' && method === 'GET') return { cards: [{ id: 'c1', boardId: 'b1', linkedEventId: 'e1' }] };
    if (path === '/events/e1' && method === 'DELETE') return { deletedEventId: 'e1', cards: [{ id: 'c1', linkedEventId: null }] };
    throw new Error('Unexpected request');
  });
  t.after(() => store.dispose());
  await store.refresh('events'); await store.refresh('cards');
  await store.delete('events', 'e1');
  assert.equal(store.getSnapshot().events.length, 0);
  assert.equal(store.getSnapshot().cards[0].linkedEventId, null);
});

test('calendar create and edit apply both sides of card links from server responses', async (t) => {
  const store = new WorkspaceStore(async (method, path, body) => {
    if (path === '/cards' && method === 'GET') return { cards: [
      { id: 'c1', linkedEventId: null }, { id: 'c2', linkedEventId: null },
    ] };
    if (path === '/events' && method === 'POST') return {
      event: { id: 'e1', title: body.title, linkedCardId: 'c1' },
      card: { id: 'c1', linkedEventId: 'e1' },
    };
    if (path === '/events/e1' && method === 'PATCH') return {
      event: { id: 'e1', title: body.title, linkedCardId: 'c2' },
      card: { id: 'c2', linkedEventId: 'e1' },
      previousCard: { id: 'c1', linkedEventId: null },
    };
    throw new Error('Unexpected request');
  });
  t.after(() => store.dispose());
  await store.refresh('cards');
  await store.create('events', 'event', { title: 'Schedule', linkedCardId: 'c1' });
  assert.equal(store.getSnapshot().cards.find((card) => card.id === 'c1').linkedEventId, 'e1');
  await store.patch('events', 'event', 'e1', { title: 'Rescheduled', linkedCardId: 'c2' });
  assert.equal(store.getSnapshot().events[0].linkedCardId, 'c2');
  assert.equal(store.getSnapshot().cards.find((card) => card.id === 'c1').linkedEventId, null);
  assert.equal(store.getSnapshot().cards.find((card) => card.id === 'c2').linkedEventId, 'e1');
});

test('deleting a board preserves events and clears their links', async (t) => {
  const store = new WorkspaceStore(async (method, path) => {
    if (path === '/boards' && method === 'GET') return { boards: [{ id: 'b1', columns: [] }] };
    if (path === '/cards' && method === 'GET') return { cards: [{ id: 'c1', boardId: 'b1', linkedEventId: 'e1' }] };
    if (path === '/events' && method === 'GET') return { events: [{ id: 'e1', linkedCardId: 'c1' }] };
    if (path === '/boards/b1' && method === 'DELETE') return { deletedBoardId: 'b1', events: [{ id: 'e1', linkedCardId: null }] };
    throw new Error('Unexpected request');
  });
  t.after(() => store.dispose());
  await store.refresh('boards'); await store.refresh('cards'); await store.refresh('events');
  await store.delete('boards', 'b1');
  assert.equal(store.getSnapshot().cards.length, 0);
  assert.equal(store.getSnapshot().events[0].linkedCardId, null);
});

test('a late workspace load cannot publish after session disposal', async (t) => {
  const gate = defer();
  const store = new WorkspaceStore(async () => { await gate.promise; return { notes: [note] }; });
  t.after(() => store.dispose());
  const load = store.refresh('notes'); await tick();
  store.dispose(); gate.resolve();
  await assert.rejects(load, /session has ended/);
  assert.equal(store.getSnapshot().notes.length, 0);
});

test('dependent creates use the actual persisted parent and column IDs', async (t) => {
  const { store, calls } = await fixture(t, async (_method, path, body) => {
    if (path === '/boards') return { board: { id: 'persisted-board', columns: [{ id: 'persisted-column' }], ...body } };
    assert.equal(body.boardId, 'persisted-board');
    assert.equal(body.columnId, 'persisted-column');
    return { card: { id: 'persisted-card', ...body } };
  });
  const board = await store.create('boards', 'board', { name: 'Parent' });
  const card = await store.create('cards', 'card', { boardId: board.id, columnId: board.columns[0].id, title: 'Child' });
  assert.equal(card.id, 'persisted-card');
  assert.deepEqual(calls.filter((call) => call.method === 'POST').map((call) => call.path), ['/boards', '/cards']);
});
