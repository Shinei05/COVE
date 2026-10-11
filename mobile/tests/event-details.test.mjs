import test from 'node:test';
import assert from 'node:assert/strict';
import { eventSchedule, repeatDescription } from '../src/lib/event-details.ts';

const event = { start: '2026-10-01T09:00', end: '2026-10-01T10:30', allDay: false };

test('shows the selected recurring occurrence with the original duration', () => {
  const result = eventSchedule(event, '2026-10-15T09:00');
  assert.match(result.date, /15 October 2026/);
  assert.match(result.time, /9:00.*10:30/);
});

test('all-day and overnight events preserve their date span', () => {
  const result = eventSchedule({ ...event, start: '2026-10-01T23:00', end: '2026-10-02T01:00' });
  assert.match(result.date, /1 October 2026.*2 October 2026/);
  assert.equal(eventSchedule({ ...event, allDay: true }).time, 'All day');
});

test('repeat summary describes interval, weekdays and end date without changing weekdays', () => {
  const rule = { freq: 'weekly', interval: 2, weekdays: [5, 1], until: '2026-12-31' };
  assert.equal(repeatDescription(rule), 'Every 2 weeks on Mon, Fri · Until 31 Dec 2026');
  assert.deepEqual(rule.weekdays, [5, 1]);
});
