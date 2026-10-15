import test from 'node:test';
import assert from 'node:assert/strict';
import { initialEventSchedule, moveEventStart, wallMinutes, eventColors } from '../src/lib/event-form.ts';

test('late-night creation defaults to an hour and crosses the year boundary', () => {
  assert.deepEqual(initialEventSchedule('2026-12-31', 23), { start: '2026-12-31T23:00', end: '2027-01-01T00:00' });
});

test('moving the start retains a multi-day wall-clock duration', () => {
  assert.deepEqual(moveEventStart('2026-10-01T23:30', '2026-10-03T01:00', '2026-10-15T10:00'), { start: '2026-10-15T10:00', end: '2026-10-16T11:30' });
});

test('wall-clock duration is unaffected by the phone time zone at DST transitions', () => {
  assert.equal(wallMinutes('2026-03-08T03:30') - wallMinutes('2026-03-08T01:30'), 120);
  assert.ok(Number.isNaN(wallMinutes('2026-02-30T09:00')));
  assert.ok(Number.isNaN(wallMinutes('2026-10-01T24:00')));
});

test('the mobile color dropdown retains the web calendar palette', async () => {
  const { readFile } = await import('node:fs/promises');
  const web = await readFile(new URL('../../src/utils/eventColor.ts', import.meta.url), 'utf8');
  for (const color of eventColors) {
    assert.ok(web.includes(color.id));
    assert.ok(web.includes(`name: '${color.name}'`));
  }
});
