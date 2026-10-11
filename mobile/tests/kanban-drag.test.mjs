import assert from 'node:assert/strict';
import test from 'node:test';
import { edgeScrollVelocity, isUnchangedDrop, locateDropTarget, sameDropTarget } from '../src/lib/kanban-drag.ts';

const geometry = {
  frame: { x: 20, y: 100, width: 360, height: 500 }, offset: 0, width: 288,
  columns: [{ id: 'todo' }, { id: 'doing' }],
  cards: { todo: [{ id: 'first' }, { id: 'moving' }, { id: 'last' }], doing: [{ id: 'other' }] },
  movingId: 'moving',
  listFrames: { todo: { x: 0, y: 52, width: 288, height: 400 }, doing: { x: 0, y: 52, width: 288, height: 400 } },
  listOffsets: { todo: 0, doing: 0 },
  cardFrames: { first: { x: 10, y: 0, width: 268, height: 64 }, moving: { x: 10, y: 72, width: 268, height: 64 }, last: { x: 10, y: 144, width: 268, height: 64 }, other: { x: 10, y: 0, width: 268, height: 64 } },
};

test('hit testing respects the viewport origin and excludes the lifted card', () => {
  assert.deepEqual(locateDropTarget({ ...geometry, x: 60, y: 170 }), { columnId: 'todo', beforeId: 'first' });
  assert.deepEqual(locateDropTarget({ ...geometry, x: 60, y: 252 }), { columnId: 'todo', beforeId: 'last' });
});

test('horizontal and vertical scrolling are both included in insertion geometry', () => {
  assert.deepEqual(locateDropTarget({ ...geometry, offset: 300, x: 60, y: 170 }), { columnId: 'doing', beforeId: 'other' });
  assert.deepEqual(locateDropTarget({ ...geometry, listOffsets: { todo: 200 }, x: 60, y: 170 }), { columnId: 'todo', beforeId: null });
});

test('gaps, unmeasured columns, and releases outside the board cannot accept a drop', () => {
  for (const [x, y] of [[19, 200], [381, 200], [60, 99], [60, 601], [326, 200]]) {
    assert.equal(locateDropTarget({ ...geometry, x, y }), null);
  }
  assert.equal(locateDropTarget({ ...geometry, listFrames: {}, x: 60, y: 170 }), null);
});

test('same-position drops are detected without suppressing actual reorders', () => {
  const cards = [{ id: 'first', columnId: 'todo' }, { id: 'other', columnId: 'doing' }, { id: 'moving', columnId: 'todo' }, { id: 'last', columnId: 'todo' }];
  assert.equal(isUnchangedDrop(cards, 'moving', { columnId: 'todo', beforeId: 'last' }), true);
  assert.equal(isUnchangedDrop(cards, 'last', { columnId: 'todo', beforeId: null }), true);
  assert.equal(isUnchangedDrop(cards, 'moving', { columnId: 'todo', beforeId: 'first' }), false);
  assert.equal(isUnchangedDrop(cards, 'moving', { columnId: 'doing', beforeId: null }), false);
  assert.equal(sameDropTarget(null, null), true);
  assert.equal(sameDropTarget({ columnId: 'todo', beforeId: null }, { columnId: 'todo', beforeId: 'last' }), false);
});

test('edge scrolling ramps with proximity and stops outside the viewport', () => {
  assert.equal(edgeScrollVelocity(180, 360), 0);
  assert.equal(edgeScrollVelocity(0, 360), -320);
  assert.equal(edgeScrollVelocity(20, 360), -160);
  assert.equal(edgeScrollVelocity(360, 360), 320);
  assert.equal(edgeScrollVelocity(-1, 360), 0);
  assert.equal(edgeScrollVelocity(361, 360), 0);
  const velocity = edgeScrollVelocity(350, 360);
  assert.ok(Math.abs(60 * velocity / 60 - 120 * velocity / 120) < 0.001);
});
