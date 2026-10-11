import assert from 'node:assert/strict';
import test from 'node:test';
import { insertionPosition } from '../src/lib/kanban.ts';

const card = (id, position, columnId = 'todo', boardId = 'board') => ({ id, position, columnId, boardId });

test('moving within a column ignores the moving card when calculating its new position', () => {
  const moving = card('moving', 2000);
  const cards = [card('first', 1000), moving, card('last', 3000)];
  const newPosition = insertionPosition(cards, moving, 'todo', 'first');
  assert.ok(newPosition < 1000);
  assert.equal(insertionPosition(cards, moving, 'todo', 'last'), 2000);
  assert.equal(insertionPosition(cards, moving, 'todo'), 4000);
});

test('a cross-column drop goes between its neighbours and ignores other boards', () => {
  const moving = card('moving', 1000);
  const cards = [moving, card('one', 1000, 'doing'), card('two', 2000, 'doing'), card('other', 999999, 'doing', 'another-board')];
  const position = insertionPosition(cards, moving, 'doing', 'two');
  assert.ok(position > 1000 && position < 2000);
  assert.equal(insertionPosition(cards, moving, 'doing'), 3000);
  assert.equal(insertionPosition(cards, moving, 'empty'), 1000);
});

test('stale drop targets and positions with no available gap fail instead of corrupting order', () => {
  const moving = card('moving', 1000);
  assert.throws(() => insertionPosition([moving], moving, 'doing', 'deleted'), /destination card changed/);
  assert.throws(() => insertionPosition([moving, card('one', 2000, 'doing'), card('two', 2000, 'doing')], moving, 'doing', 'two'), /card order changed/);
});
