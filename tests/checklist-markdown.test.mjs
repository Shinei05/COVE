import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

async function load(path) {
  const result = await build({ entryPoints: [fileURLToPath(new URL(path, import.meta.url))],
    bundle: true, platform: 'node', format: 'esm', write: false });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const { parseChecklistItems, extractPlainTextFromNote } = await load('../src/utils/aiNoteTransform.ts');
const { stripChecklistMarker, checklistMarkerIsChecked } = await load('../src/utils/checklistText.ts');

test('Markdown checklist markers become checkbox state, not item labels', () => {
  const items = parseChecklistItems('[ ] First\n- [x] Second\n* [ ] Third\n1. [X] Fourth\n- Plain item');
  assert.deepEqual(items.map(({ text, done }) => ({ text, done })), [
    { text: 'First', done: false },
    { text: 'Second', done: true },
    { text: 'Third', done: false },
    { text: 'Fourth', done: true },
    { text: 'Plain item', done: false },
  ]);
});

test('older saved labels display without duplicate checkbox markers', () => {
  assert.equal(stripChecklistMarker('[ ] Test for warnings'), 'Test for warnings');
  assert.equal(stripChecklistMarker('- [x] Finish report'), 'Finish report');
  assert.equal(checklistMarkerIsChecked('[X] Finish report'), true);
  assert.equal(stripChecklistMarker('Review [ ] syntax'), 'Review [ ] syntax');
  const note = { kind: 'checklist', items: [{ text: '[ ] First', done: false }, { text: '[x] Second', done: false }] };
  assert.equal(extractPlainTextFromNote(note), '[ ] First\n[x] Second');
});
