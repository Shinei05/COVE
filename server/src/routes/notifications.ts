import { Router } from 'express';
import { createHash, timingSafeEqual } from 'crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { config } from '../config';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

export const notificationsRouter = Router();
const secretSchema = z.string().regex(/^[a-f0-9]{64}$/);
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
export function matchesDeviceSecret(secret: string, stored: string) {
  const actual = Buffer.from(hash(secret), 'hex'), expected = Buffer.from(stored, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Revocation has its own narrow device capability so it still works after
// JWT expiry. It can only disable that device, never read account data.
notificationsRouter.post('/disable', async (req, res, next) => {
  try {
    const body = z.object({ id: z.string().min(1).max(100), secret: secretSchema }).strict().parse(req.body);
    const device = await prisma.pushDevice.findUnique({ where: { id: body.id } });
    if (device && matchesDeviceSecret(body.secret, device.secretHash)) await prisma.pushDevice.update({ where: { id: device.id }, data: { enabled: false } });
    res.sendStatus(204);
  } catch (error) {
    // Before the additive migration exists there cannot be a registered
    // device. Otherwise revoke even if the worker is temporarily disabled.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2021') { res.sendStatus(204); return; }
    next(error);
  }
});
notificationsRouter.use(authenticateJWT);
notificationsRouter.post('/devices', async (req, res, next) => {
  try {
    if (!config.PUSH_REMINDERS_ENABLED) throw createError('Remote reminders are not enabled on this server.', 503, 'PUSH_DISABLED');
    const body = z.object({ id: z.string().uuid(), token: z.string().regex(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/).max(200), secret: secretSchema, starts: z.boolean(), ends: z.boolean() }).strict().parse(req.body);
    const userId = req.user?.sub;
    if (!userId) throw createError('Sign in to register a device.', 401, 'UNAUTHORIZED');
    const existing = await prisma.pushDevice.findUnique({ where: { id: body.id } });
    const tokenOwner = await prisma.pushDevice.findUnique({ where: { token: body.token } });
    if ((existing && !matchesDeviceSecret(body.secret, existing.secretHash)) || (tokenOwner && tokenOwner.id !== body.id)) throw createError('This installation could not be verified.', 409, 'DEVICE_PROOF_REQUIRED');
    if (!existing && await prisma.pushDevice.count({ where: { userId, enabled: true } }) >= 10) throw createError('Too many registered devices.', 409, 'DEVICE_LIMIT');
    const secret = body.secret;
    const data = { userId, token: body.token, secretHash: hash(secret), starts: body.starts, ends: body.ends, enabled: true, expiresAt: new Date(Date.now() + 30 * 86400000) };
    const device = existing ? await prisma.pushDevice.update({ where: { id: existing.id }, data }) : await prisma.pushDevice.create({ data: { ...data, id: body.id } });
    res.json({ id: device.id });
  } catch (error) { next(error); }
});
