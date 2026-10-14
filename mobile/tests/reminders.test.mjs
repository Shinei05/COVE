import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { planReminders } from '../src/lib/reminder-plan.ts';
const require = createRequire(import.meta.url);

const event = { id: 'e', title: 'Work', start: '2026-10-13T08:00', end: '2026-10-13T17:00', timeZone: 'Asia/Manila', reminderMinutes: 60, allDay: false, recurrence: { freq: 'none', interval: 1 } };
const from = new Date('2026-10-11T00:00Z'), to = new Date('2026-10-15T00:00Z');
test('reminder offsets use the event time zone for 10/60 minutes and one day', () => {
  for (const [minutes, expected] of [[10, '2026-10-12T23:50:00.000Z'], [60, '2026-10-12T23:00:00.000Z'], [1440, '2026-10-12T00:00:00.000Z']]) {
    const [item] = planReminders([{ ...event, reminderMinutes: minutes }], from, to, { starts: false, ends: false });
    assert.equal(item.at.toISOString(), expected);
    assert.equal(item.occurrenceStart, '2026-10-13T08:00');
  }
});
test('zero-minute and start alerts deduplicate; no reminder sends no alerts', () => {
  const zero = planReminders([{ ...event, reminderMinutes: 0 }], from, to, { starts: true, ends: true });
  assert.deepEqual(zero.map(item => item.phase), ['reminder', 'end']);
  assert.equal(zero[1].at.toISOString(), '2026-10-13T09:00:00.000Z');
  assert.deepEqual(planReminders([{ ...event, reminderMinutes: null }], from, to, { starts: true, ends: true }), []);
});
test('recurring reminders retain 8 AM in New York across daylight saving changes', () => {
  const series = { ...event, start: '2026-03-06T08:00', end: '2026-03-06T17:00', timeZone: 'America/New_York', recurrence: { freq: 'daily', interval: 1, until: '2026-03-09' } };
  const items = planReminders([series], new Date('2026-03-06T00:00Z'), new Date('2026-03-11T00:00Z'), { starts: false, ends: false });
  assert.equal(items.length, 4);
  assert.equal(items[0].at.toISOString(), '2026-03-06T12:00:00.000Z');
  assert.equal(items[3].at.toISOString(), '2026-03-09T11:00:00.000Z');
});
test('the backend and phone execute the same planner', async () => {
  assert.equal(await readFile(new URL('../src/lib/reminder-plan.ts', import.meta.url), 'utf8'), await readFile(new URL('../../server/src/lib/reminder-plan.ts', import.meta.url), 'utf8'));
});

test('phone scheduling cancels stale alerts, respects permission, and avoids remote duplicates', async () => {
  const { build } = require('esbuild');
  let alerts = [], cancelled = [], permitted = true;
  const mock = {
    AndroidImportance: { HIGH: 4 }, SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
    getAllScheduledNotificationsAsync: async () => alerts,
    getPermissionsAsync: async () => ({ granted: permitted }),
    setNotificationChannelAsync: async () => {},
    cancelScheduledNotificationAsync: async id => { cancelled.push(id); alerts = alerts.filter(item => item.identifier !== id); },
    scheduleNotificationAsync: async item => { alerts.push(item); },
  };
  globalThis.__reminderMocks = { notifications: mock, platform: { Platform: { OS: 'android' } }, preferences: {} };
  const bundle = await build({ entryPoints: [fileURLToPath(new URL('../src/lib/reminders.ts', import.meta.url))], bundle: true, platform: 'node', format: 'cjs', write: false, plugins: [{ name: 'native-mocks', setup(api) {
    api.onResolve({ filter: /^(react-native|\.\/local-notifications|\.\/push-device)$/ }, args => ({ path: args.path === 'react-native' ? 'platform' : args.path.includes('local-notifications') ? 'notifications' : 'preferences', namespace: 'mock' }));
    api.onLoad({ filter: /.*/, namespace: 'mock' }, args => ({ contents: `module.exports=globalThis.__reminderMocks.${args.path};`, loader: 'js' }));
  } }] });
  const { Module } = require('node:module');
  const compiled = new Module('reminders-unit'); compiled._compile(bundle.outputFiles[0].text, 'reminders-unit.cjs');
  const { syncReminders } = compiled.exports;
  const future = { ...event, start: new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 16), end: new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 16), timeZone: 'UTC' };
  const preferences = { enabled: true, mode: 'local', starts: true, ends: true };
  await syncReminders('account', [future], preferences);
  assert.equal(alerts.length, 3);
  assert.ok(alerts.every(item => item.content.sound === 'default' && item.trigger.channelId === 'cove-events-v2'));
  await syncReminders('account', [{ ...future, title: 'Renamed' }], preferences);
  assert.equal(alerts.length, 3);
  assert.ok(alerts.every(item => item.content.body === 'Renamed'));
  assert.equal(cancelled.length, 3);
  await syncReminders('account', [future], { ...preferences, mode: 'remote' });
  assert.equal(alerts.length, 0);
  permitted = false;
  await assert.rejects(syncReminders('account', [future], preferences), /blocked/);
  await syncReminders('account', [], { ...preferences, enabled: false });
  assert.equal(alerts.length, 0);
  delete globalThis.__reminderMocks;
});
