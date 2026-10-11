import assert from 'node:assert/strict';
import test from 'node:test';
import { placeDropdown } from '../src/lib/dropdown-placement.ts';

const viewport = { x: 0, y: 0, width: 360, height: 800 };

test('opens directly below the field when there is space', () => {
  const anchor = { x: 20, y: 100, width: 320, height: 48 };
  const menu = placeDropdown(anchor, viewport, 242, 24, 34);
  assert.equal(menu.top, 152);
  assert.equal(menu.left, anchor.x);
  assert.equal(menu.width, anchor.width);
  assert.equal(menu.maxHeight, 242);
});

test('opens above a field near the bottom without crossing safe areas', () => {
  const anchor = { x: 20, y: 700, width: 320, height: 48 };
  const menu = placeDropdown(anchor, viewport, 242, 24, 34);
  assert.equal(menu.top + menu.maxHeight, anchor.y - 4);
  assert.ok(menu.top >= 32);
  assert.ok(menu.top + menu.maxHeight <= 758);
});

test('uses host-local coordinates inside a sheet and clamps the right edge', () => {
  const host = { x: 10, y: 100, width: 320, height: 600 };
  const menu = placeDropdown({ x: 100, y: 200, width: 300, height: 48 }, host, 200, 0, 0);
  assert.equal(menu.top, 152);
  assert.ok(menu.left >= 8);
  assert.ok(menu.left + menu.width <= host.width - 8);
});

test('keeps the menu above the keyboard even when the anchor is obscured', () => {
  const menu = placeDropdown({ x: 20, y: 520, width: 320, height: 48 }, viewport, 330, 24, 34, 400);
  assert.ok(menu.top >= 32);
  assert.ok(menu.top + menu.maxHeight <= 392);
});

test('reduces menu height to fit a constrained window', () => {
  const host = { x: 0, y: 0, width: 320, height: 220 };
  const menu = placeDropdown({ x: 16, y: 90, width: 288, height: 48 }, host, 330, 24, 24);
  assert.ok(menu.top >= 32);
  assert.ok(menu.top + menu.maxHeight <= 188);
  assert.ok(menu.maxHeight < 330);
});
