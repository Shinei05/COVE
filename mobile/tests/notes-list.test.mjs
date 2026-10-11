import assert from 'node:assert/strict';
import test from 'node:test';
import { notePreview, visibleNotes } from '../src/lib/notes-list.ts';

const note = (id, extra = {}) => ({ id, title: id, kind: 'doc', folderId: 'work', pinned: false, locked: false, updatedAt: '2026-10-11T09:00:00Z', html: '<p>Planning &amp; ideas</p>', ...extra });
const options = { folder: 'all', kind: 'all', pinned: false, query: '', sort: 'updated' };

test('locked note content cannot appear in previews or search matches', () => {
  const locked = note('Private', { locked: true, html: '<p>secret phrase</p>', items: [{ text: 'private checklist entry' }] });
  assert.equal(notePreview(locked), 'Protected note');
  assert.deepEqual(visibleNotes([locked], { ...options, query: 'secret phrase' }), []);
  assert.deepEqual(visibleNotes([locked], { ...options, query: 'private checklist' }), []);
  assert.equal(visibleNotes([locked], { ...options, query: 'Private' }).length, 1);
});

test('folder, note type, pinned view, and trimmed search combine correctly', () => {
  const notes = [note('Project', { pinned: true }), note('Tasks', { kind: 'checklist', pinned: true, items: [{ text: 'Call team', done: false }] }), note('Home', { folderId: 'home', pinned: true })];
  assert.deepEqual(visibleNotes(notes, { ...options, folder: 'work', pinned: true, kind: 'checklist', query: ' CALL ' }).map(item => item.id), ['Tasks']);
  assert.equal(notePreview(notes[0]), 'Planning & ideas');
});

test('both sort orders keep pinned notes first without mutating server order', () => {
  const notes = [note('Zulu', { pinned: true, updatedAt: '2026-10-09' }), note('Beta', { updatedAt: '2026-10-11' }), note('Alpha', { updatedAt: '2026-10-10' })];
  assert.deepEqual(visibleNotes(notes, { ...options, sort: 'title' }).map(item => item.id), ['Zulu', 'Alpha', 'Beta']);
  assert.deepEqual(visibleNotes(notes, options).map(item => item.id), ['Zulu', 'Beta', 'Alpha']);
  assert.deepEqual(notes.map(item => item.id), ['Zulu', 'Beta', 'Alpha']);
});
