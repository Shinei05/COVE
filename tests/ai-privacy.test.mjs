import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const result = await build({ entryPoints: [fileURLToPath(new URL('../src/lib/aiPrompt.ts', import.meta.url))],
  bundle: true, platform: 'node', format: 'esm', write: false });
const { buildSystemPrompt } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

test('global AI prompt excludes locked note metadata and content even after unlock', () => {
  const ordinary = { id: 'public', folderId: 'folder', kind: 'doc', title: 'Ordinary',
    html: '<p>ordinary content</p>', items: [], locked: false };
  const protectedNote = { ...ordinary, id: 'secret', title: 'Private title',
    html: '<p>private content</p>', locked: true };
  const prompt = buildSystemPrompt({ calendars: [], events: [], boards: [], cards: [],
    noteFolders: [], notes: [ordinary, protectedNote], bookmarkGroups: [], bookmarks: [], timeZone: 'UTC' });
  assert.match(prompt, /ordinary content/);
  assert.doesNotMatch(prompt, /Private title|private content|secret/);
});
