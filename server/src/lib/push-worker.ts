import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { config } from '../config';
import { logger } from '../logger';
import { planReminders, type ReminderEvent } from './reminder-plan';

async function expoRequest(path: 'send' | 'getReceipts', body: unknown) {
  const response = await fetch(`https://exp.host/--/api/v2/push/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(config.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${config.EXPO_ACCESS_TOKEN}` } : {}) },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Push service request failed');
  return response.json() as Promise<{ data?: unknown }>;
}

export async function runPushReminders(now = new Date()) {
  // Always read current events: edits/deletions made on either client change
  // future alerts without needing the mobile application to wake up.
  let cursor: string | undefined;
  for (;;) {
    const devices = await prisma.pushDevice.findMany({ where: { enabled: true, expiresAt: { gt: now } }, take: 100, orderBy: { id: 'asc' }, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });
    if (!devices.length) break;
    const events = await prisma.calendarEvent.findMany({ where: { userId: { in: [...new Set(devices.map(device => device.userId))] }, reminderMinutes: { not: null } } });
    for (const device of devices) {
      const owned = events.filter(event => event.userId === device.userId).map(event => ({ ...event, recurrence: event.recurrence as ReminderEvent['recurrence'] }));
      const pending = planReminders(owned, new Date(now.getTime() - 5 * 60000), now, { starts: device.starts, ends: device.ends });
      for (const reminder of pending) {
        const id = createHash('sha256').update(`${device.id}:${reminder.eventId}:${reminder.occurrenceStart}:${reminder.phase}:${reminder.at.toISOString()}`).digest('hex');
        try { await prisma.pushDelivery.create({ data: { id, deviceId: device.id, eventId: reminder.eventId, dueAt: reminder.at } }); }
        catch (error) { if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error; }
        const claim = await prisma.pushDelivery.updateMany({ where: { id, status: 'pending', attempts: { lt: 3 }, OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }] }, data: { leaseUntil: new Date(now.getTime() + 60000), attempts: { increment: 1 } } });
        if (!claim.count) continue;
        // Recheck revocation and ownership immediately before delivery.
        if (!await prisma.pushDevice.findFirst({ where: { id: device.id, token: device.token, enabled: true, starts: device.starts, ends: device.ends, userId: device.userId, expiresAt: { gt: now } } })) continue;
        const current = await prisma.calendarEvent.findFirst({ where: { id: reminder.eventId, userId: device.userId } });
        const snapshot = owned.find(event => event.id === reminder.eventId);
        if (!current || !snapshot || current.start !== snapshot.start || current.end !== snapshot.end || current.title !== snapshot.title || current.timeZone !== snapshot.timeZone || current.reminderMinutes !== snapshot.reminderMinutes || JSON.stringify(current.recurrence) !== JSON.stringify(snapshot.recurrence)) continue;
        try {
          const response = await expoRequest('send', { to: device.token, title: reminder.title, body: reminder.body, sound: 'default', priority: 'high', channelId: 'cove-events-v2', ttl: 300, data: { coveReminder: true, ownerId: device.userId, eventId: reminder.eventId, occurrenceStart: reminder.occurrenceStart, baseStart: reminder.baseStart, phase: reminder.phase } });
          const ticket = response.data as { status?: string; id?: string; details?: { error?: string } } | undefined;
          if (ticket?.status === 'ok' && ticket.id) await prisma.pushDelivery.update({ where: { id }, data: { status: 'accepted', ticketId: ticket.id } });
          else if (ticket?.details?.error === 'DeviceNotRegistered') {
            await prisma.pushDevice.update({ where: { id: device.id }, data: { enabled: false } });
            await prisma.pushDelivery.update({ where: { id }, data: { status: 'failed' } });
          } else throw new Error('Push ticket rejected');
        } catch {
          // Lease expiry retries transient failures without logging tokens or titles.
          logger.warn('A reminder delivery will be retried');
        }
      }
    }
    cursor = devices[devices.length - 1].id;
  }
  const awaiting = await prisma.pushDelivery.findMany({ where: { status: 'accepted', ticketId: { not: null }, updatedAt: { lt: new Date(now.getTime() - 60000) } }, take: 100 });
  if (awaiting.length) {
    const response = await expoRequest('getReceipts', { ids: awaiting.map(item => item.ticketId) });
    const receipts = response.data as Record<string, { status?: string; details?: { error?: string } }> | undefined;
    for (const job of awaiting) {
      if (!job.ticketId) continue;
      const receipt = receipts?.[job.ticketId];
      if (!receipt) {
        if (now.getTime() - job.updatedAt.getTime() > 24 * 3600000) await prisma.pushDelivery.update({ where: { id: job.id }, data: { status: 'receipt-unavailable' } });
        continue;
      }
      await prisma.pushDelivery.update({ where: { id: job.id }, data: { status: receipt.status === 'ok' ? 'delivered' : 'failed' } });
      if (receipt.details?.error === 'DeviceNotRegistered') await prisma.pushDevice.update({ where: { id: job.deviceId }, data: { enabled: false } });
      if (receipt.status !== 'ok') logger.warn('Push delivery receipt reported a failure; check EAS push credentials');
    }
  }
  await prisma.pushDelivery.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 90 * 86400000) } } });
}

export function startPushReminderWorker() {
  if (!config.PUSH_REMINDERS_ENABLED) return;
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try { await runPushReminders(); }
    catch { logger.error('Reminder worker failed; check database migrations and push service configuration'); }
    finally { running = false; }
  };
  void tick();
  const timer = setInterval(() => { void tick(); }, 30000);
  timer.unref();
}
