import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { build } from 'esbuild';

async function load(path) {
  const result = await build({ entryPoints: [fileURLToPath(new URL(path, import.meta.url))],
    bundle: true, platform: 'node', format: 'esm', write: false });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const { parseAiResponse } = await load('../src/lib/aiPrompt.ts');
const { executeAiAction } = await load('../src/lib/aiExecution.ts');
const { markdownToHtml } = await load('../src/utils/aiNoteTransform.ts');
const { chatCompletion } = await load('../src/lib/ollamaClient.ts');
const { getDeletePreview } = await load('../src/lib/aiDeletePreview.ts');
const snapshot = { calendars: [{ id: 'cal1' }], events: [{ id: 'event1' }], boards: [{ id: 'board1', name: 'Launch', columns: [{ id: 'col1', title: 'To do' }] }],
  cards: [{ id: 'card1', title: 'Prepare launch checklist', description: 'Review every milestone', dueDate: '2026-09-30', boardId: 'board1', columnId: 'col1' }], noteFolders: [{ id: 'folder1' }],
  notes: [{ id: 'note1', locked: true }], bookmarkGroups: [{ id: 'group1' }], bookmarks: [{ id: 'link1' }], timeZone: 'Asia/Manila' };

test('AI parser rejects malformed actions, bad dates and unauthorized references before preview', () => {
  const invalid = [
    { type: 'create_event', title: 'Meeting', calendarId: 'cal1', start: '2026-02-30T09:00', end: '2026-02-30T10:00', allDay: false },
    { type: 'create_card', title: 'Task', boardId: 'board1', columnId: 'wrong' },
    { type: 'delete_note', noteId: 'note1', title: 'Secret' },
    { type: 'unsupported', title: 'Anything' },
  ];
  for (const action of invalid) {
    const result = parseAiResponse(JSON.stringify({ actions: [action] }), snapshot);
    assert.equal(result.ok, false);
    assert.match(result.error, /Action 1/);
  }
  assert.equal(parseAiResponse('{ "actions": [', snapshot).ok, false);
  assert.equal(parseAiResponse(JSON.stringify({ actions: [{ type: 'create_card', title: 'Valid', boardId: 'board1', columnId: 'col1' }] }), snapshot).ok, true);
});

test('delete-card preview uses the saved card, not generic or missing AI labels', () => {
  for (const proposed of [{ type: 'delete_card', cardId: 'card1', title: 'This card will be deleted' },
    { type: 'delete_card', cardId: 'card1' }]) {
    const result = parseAiResponse(JSON.stringify({ actions: [proposed] }), snapshot);
    assert.equal(result.ok, true);
    assert.equal(result.actions[0].title, 'Prepare launch checklist');
    assert.deepEqual(getDeletePreview(result.actions[0], snapshot), {
      title: 'Prepare launch checklist', context: 'Launch · To do', description: 'Review every milestone',
      details: 'Due 2026-09-30',
    });
  }
});

test('board retry resumes the saved board and successful cards without duplicating them', async () => {
  let boardCreates = 0;
  let failSecond = true;
  const createdCards = [];
  const ws = { boards: [], async createBoard() {
    boardCreates++;
    const board = { id: 'saved-board', columns: [
      { id: 'a', title: 'To do' }, { id: 'b', title: 'In progress' }, { id: 'c', title: 'Done' }] };
    this.boards = [board]; return board;
  }, async renameColumn(id, columnId, title) {
    const board = this.boards[0]; board.columns.find((column) => column.id === columnId).title = title;
    return board;
  }, async deleteColumn(id, columnId) {
    const board = this.boards[0]; board.columns = board.columns.filter((column) => column.id !== columnId); return board;
  }, async createCard(boardId, columnId, title) {
    if (title === 'Second' && failSecond) { failSecond = false; throw new Error('Temporary failure'); }
    createdCards.push({ boardId, columnId, title });
  } };
  const action = { type: 'create_board', name: 'Project', columns: ['Backlog', 'Done'],
    initialCards: [{ title: 'First', columnTitle: 'Backlog' }, { title: 'Second', columnTitle: 'Done' }] };
  const progress = {};
  await assert.rejects(executeAiAction(action, ws, 'Asia/Manila', progress), /Temporary failure/);
  assert.equal(boardCreates, 1);
  assert.deepEqual(progress.completedCards, [0]);
  await executeAiAction(action, ws, 'Asia/Manila', progress);
  assert.equal(boardCreates, 1);
  assert.deepEqual(ws.boards[0].columns.map((column) => column.title), ['Backlog', 'Done']);
  assert.deepEqual(createdCards.map((card) => card.title), ['First', 'Second']);
  assert.ok(createdCards.every((card) => card.boardId === 'saved-board'));
});

test('AI event execution uses selected zone and generated plain text is escaped', async () => {
  let draft;
  await executeAiAction({ type: 'create_event', title: 'Call', calendarId: 'cal1',
    start: '2026-09-25T09:00', end: '2026-09-25T10:00', allDay: false },
  { async createEvent(value) { draft = value; } }, 'Asia/Manila', {});
  assert.equal(draft.timeZone, 'Asia/Manila');
  assert.equal(markdownToHtml('Hello <img src=x onerror=alert(1)>'), '<p>Hello &lt;img src=x onerror=alert(1)&gt;</p>');
});

test('a cancelled AI request cannot return a stale response', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new DOMException('Cancelled', 'AbortError')), { once: true });
  });
  try {
    const controller = new AbortController();
    const request = chatCompletion('http://localhost:11434', 'test-model', 'system', 'question', controller.signal);
    controller.abort();
    await assert.rejects(request, { name: 'AbortError' });
  } finally { globalThis.fetch = originalFetch; }
});
