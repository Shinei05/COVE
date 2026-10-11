import test from 'node:test';
import assert from 'node:assert/strict';
import { workspaceActivity, activityHeatmap } from '../src/lib/activity.ts';

const base = { occurrences: [], cards: [], boards: [], notes: [], from: new Date('2026-10-01T00:00'), now: new Date('2026-10-12T12:00'), timeZone: 'Asia/Manila' };
test('protected checklist contents never appear in activity', () => {
  const note = { id: 'n', title: 'Private', kind: 'checklist', locked: true, updatedAt: '2026-10-11T09:00:00Z', items: [{ id: 'i', text: 'secret', done: true }] };
  assert.deepEqual(workspaceActivity({ ...base, notes: [note] }), []);
});
test('matches web dates for completed cards, Done columns, and checklist items', () => {
  const boards = [{ id: 'b', name: 'Work', columns: [{ id: 'done', title: 'Done' }] }];
  const cards = [{ id: 'c', boardId: 'b', columnId: 'done', completed: false, title: 'Ship', dueDate: '2026-10-10', createdAt: '2026-10-01', checklists: [{ items: [{ id: 'i', text: 'Review', done: true }] }] }];
  const entries = workspaceActivity({ ...base, boards, cards });
  assert.equal(entries.length, 2);
  assert.ok(entries.every(item => item.date === '2026-10-10' && item.targetId === 'c'));
});
test('excludes future and out-of-range entries', () => {
  const cards = ['2026-09-30', '2026-10-13'].map((dueDate, i) => ({ id: String(i), completed: true, dueDate, title: 'Task' }));
  assert.deepEqual(workspaceActivity({ ...base, cards }), []);
});

test('heatmap aligns seven-day weeks and marks padded days outside the range', () => {
  const grid = activityHeatmap(new Date('2026-10-01T12:00'), new Date('2026-11-03T12:00'), 1);
  assert.ok(grid.weeks.every(week => week.length === 7));
  assert.equal(grid.weeks[0][0].date, '2026-09-28');
  assert.equal(grid.weeks[0][0].inRange, false);
  assert.equal(grid.weeks.flat().filter(day => day.inRange).length, 34);
  assert.deepEqual(grid.months.map(month => month.label), ['Oct', 'Nov']);
  assert.equal(grid.weeks.at(-1).at(-1).inRange, false);
});
