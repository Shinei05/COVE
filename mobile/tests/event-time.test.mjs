import test from 'node:test';
import assert from 'node:assert/strict';
import { expandOccurrences } from '../src/lib/calendar.ts';
import { eventSchedule } from '../src/lib/event-details.ts';
import { formatTime12 } from '../src/lib/time-format.ts';

const event = { id: 'work', title: 'Work', start: '2026-10-12T08:00', end: '2026-10-12T17:00', timeZone: 'UTC', allDay: false, recurrence: { freq: 'daily', interval: 1 } };

test('Monday and Tuesday details keep 8 AM to 5 PM despite a Manila display conversion', () => {
  const occurrences = expandOccurrences([event], new Date('2026-10-12T00:00'), new Date('2026-10-14T23:59'), 'Asia/Manila');
  for (const day of ['12', '13']) {
    const occurrence = occurrences.find(item => item.eventStart === `2026-10-${day}T08:00`);
    assert.ok(occurrence);
    // The calendar deliberately displays UTC 08:00 as Manila 16:00;
    // the detail route carries the source time and labels the event zone.
    assert.equal(occurrence.start.getHours(), 16);
    const details = eventSchedule(event, occurrence.eventStart);
    assert.equal(details.time, '8:00 AM – 5:00 PM');
    assert.match(details.date, new RegExp(`${day} October 2026`));
  }
});

test('source occurrence dates survive display-zone midnight rollover', () => {
  const overnight = { ...event, start: '2026-10-12T23:00', end: '2026-10-13T02:00', recurrence: { freq: 'none', interval: 1 } };
  const [occurrence] = expandOccurrences([overnight], new Date('2026-10-12T00:00'), new Date('2026-10-14T00:00'), 'Asia/Manila');
  assert.equal(occurrence.start.getDate(), 13);
  const details = eventSchedule(overnight, occurrence.eventStart);
  assert.match(details.date, /12 October 2026.*13 October 2026/);
  assert.equal(details.time, '11:00 PM – 2:00 AM');
});

test('time fields use AM/PM while retaining the API HH:mm value', () => {
  assert.equal(formatTime12('08:00'), '8:00 AM');
  assert.equal(formatTime12('17:00'), '5:00 PM');
  assert.equal(formatTime12('00:00'), '12:00 AM');
  assert.equal(formatTime12('12:00'), '12:00 PM');
  assert.equal(formatTime12('23:59'), '11:59 PM');
});
