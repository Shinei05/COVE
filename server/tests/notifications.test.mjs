import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const devices = [], events = [], jobs = new Map();
let sent = [], revokedBeforeSend = false;
const device = { id: '11111111-1111-4111-8111-111111111111', userId: 'u', token: 'ExpoPushToken[test]', enabled: true, starts: false, ends: false, expiresAt: new Date('2027-01-01'), secretHash: createHash('sha256').update('a'.repeat(64)).digest('hex') };
const prisma = {
  pushDevice: {
    findMany: async args => args.cursor ? [] : devices.filter(item => item.enabled),
    findUnique: async ({ where }) => devices.find(item => where.id ? item.id === where.id : item.token === where.token),
    findFirst: async () => revokedBeforeSend ? null : devices[0],
    count: async () => devices.length,
    update: async ({ where, data }) => Object.assign(devices.find(item => item.id === where.id), data),
    create: async ({ data }) => { devices.push(data); return data; },
  },
  calendarEvent: { findMany: async () => events, findFirst: async ({ where }) => events.find(event => event.id === where.id && event.userId === where.userId) },
  pushDelivery: {
    create: async ({ data }) => { if (jobs.has(data.id)) { const { Prisma } = require('@prisma/client'); throw new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: 'test' }); } jobs.set(data.id, { ...data, status: 'pending', attempts: 0 }); },
    updateMany: async ({ where, data }) => { const job = jobs.get(where.id); if (!job || job.status !== where.status || job.attempts >= 3 || job.leaseUntil > where.OR[1].leaseUntil.lt) return { count: 0 }; Object.assign(job, { leaseUntil: data.leaseUntil, attempts: job.attempts + 1 }); return { count: 1 }; },
    update: async ({ where, data }) => Object.assign(jobs.get(where.id), data),
    findMany: async () => [], deleteMany: async () => ({ count: 0 }),
  },
};
for (const [path, exports] of [['../dist/db.js', { prisma }], ['../dist/config.js', { config: { PUSH_REMINDERS_ENABLED: true, JWT_SECRET: 'test-secret'.repeat(8) } }], ['../dist/logger.js', { logger: { warn() {}, error() {} } }]]) {
  const id = require.resolve(path); require.cache[id] = { id, filename: id, loaded: true, exports };
}
const { runPushReminders } = require('../dist/lib/push-worker.js');
const { notificationsRouter } = require('../dist/routes/notifications.js');
const originalFetch = globalThis.fetch;
globalThis.fetch = async (_url, options) => { sent.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ data: { status: 'ok', id: 'ticket' } }) }; };
function reset() { devices.splice(0, devices.length, { ...device }); events.splice(0, events.length, { id: 'e', userId: 'u', title: 'Work', start: '2026-10-13T08:00', end: '2026-10-13T17:00', reminderMinutes: 60, timeZone: 'Asia/Manila', allDay: false, recurrence: { freq: 'none', interval: 1 } }); jobs.clear(); sent = []; revokedBeforeSend = false; }
test('worker delivers once across overlapping polling windows and includes the event route data', async () => {
  reset();
  await runPushReminders(new Date('2026-10-12T23:00Z'));
  await runPushReminders(new Date('2026-10-12T23:00:30Z'));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].title, 'Event in 1 hour');
  assert.equal(sent[0].data.ownerId, 'u');
  assert.equal(sent[0].data.occurrenceStart, '2026-10-13T08:00');
});
test('revoked devices cannot send an alert after a worker claims it', async () => {
  reset(); revokedBeforeSend = true;
  await runPushReminders(new Date('2026-10-12T23:00Z'));
  assert.equal(sent.length, 0);
});
test('events outside the timely reminder window send nothing', async () => {
  reset(); await runPushReminders(new Date('2026-10-13T12:00Z')); assert.equal(sent.length, 0);
});
async function route(path, body, userId = 'u') {
  const handler = notificationsRouter.stack.find(layer => layer.route?.path === path).route.stack[0].handle;
  let error, response;
  await handler({ body, user: { sub: userId } }, { json(value) { response = value; }, sendStatus(value) { response = value; } }, value => { error = value; });
  return { error, response };
}
test('another account cannot take over a device without its secret', async () => {
  reset();
  const { error } = await route('/devices', { id: device.id, token: device.token, secret: 'b'.repeat(64), starts: true, ends: false }, 'attacker');
  assert.equal(error.statusCode, 409);
  assert.equal(devices[0].userId, 'u');
});
test('only the correct capability can revoke a device, including after JWT expiry', async () => {
  reset();
  await route('/disable', { id: device.id, secret: 'b'.repeat(64) }); assert.equal(devices[0].enabled, true);
  await route('/disable', { id: device.id, secret: 'a'.repeat(64) }); assert.equal(devices[0].enabled, false);
});
test('registration rejects unrecognized fields and the router protects registration with JWT middleware', async () => {
  reset();
  const { error } = await route('/devices', { id: device.id, token: device.token, secret: 'a'.repeat(64), starts: true, ends: false, userId: 'attacker' });
  assert.equal(error.name, 'ZodError');
  const authIndex = notificationsRouter.stack.findIndex(layer => layer.handle.name === 'authenticateJWT');
  const registerIndex = notificationsRouter.stack.findIndex(layer => layer.route?.path === '/devices');
  assert.ok(authIndex >= 0 && authIndex < registerIndex);
});
test.after(() => { globalThis.fetch = originalFetch; });
