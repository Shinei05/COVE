import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { crossLinkTransaction, detachCardsForEvents } from '../lib/crossLinks';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';
import type { Recurrence } from '../types/calendar';

const router = Router();

// All calendar routes require authentication
router.use(authenticateJWT);

// ─── Helpers ─────────────────────────────────────────────────────────────────

function toFrontend(src: {
  id: string;
  name: string;
  color: string;
  visible: boolean;
}) {
  return { id: src.id, name: src.name, color: src.color, visible: src.visible };
}

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const createCalendarSchema = z.object({
  name: z.string().min(1).max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex e.g. #2563c9'),
});

const patchCalendarSchema = z.object({
  name: z.string().min(1).max(60).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  visible: z.boolean().optional(),
});

// ─── GET /calendars ───────────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    let sources = await prisma.calendarSource.findMany({
      where: { userId: req.user!.sub },
      orderBy: { createdAt: 'asc' },
    });

    if (sources.length === 0) {
      const defaultCal = await prisma.calendarSource.create({
        data: {
          userId: req.user!.sub,
          name: 'Personal',
          color: '#2563c9',
          visible: true,
        },
      });
      sources = [defaultCal];
    }

    res.json({ calendars: sources.map(toFrontend) });
  } catch (err) {
    next(err);
  }
});

// ─── POST /calendars ──────────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, color } = createCalendarSchema.parse(req.body);
    const source = await prisma.calendarSource.create({
      data: { userId: req.user!.sub, name, color },
    });
    res.status(201).json({ calendar: toFrontend(source) });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /calendars/:id ─────────────────────────────────────────────────────

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const patch = patchCalendarSchema.parse(req.body);

    const existing = await prisma.calendarSource.findFirst({
      where: { id: req.params.id, userId: req.user!.sub },
    });
    if (!existing) return next(createError('Calendar not found.', 404, 'NOT_FOUND'));

    const updated = await prisma.calendarSource.update({
      where: { id: req.params.id },
      data: patch,
    });
    res.json({ calendar: toFrontend(updated) });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /calendars/:id ────────────────────────────────────────────────────

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.calendarSource.findFirst({
      where: { id: req.params.id, userId: req.user!.sub },
    });
    if (!existing) return next(createError('Calendar not found.', 404, 'NOT_FOUND'));

    const cards = await crossLinkTransaction(async (tx) => {
      const events = await tx.calendarEvent.findMany({ where: { calendarId: existing.id, userId: req.user!.sub }, select: { id: true } });
      const cards = await detachCardsForEvents(tx, req.user!.sub, events.map((event) => event.id));
      await tx.calendarSource.delete({ where: { id: existing.id } });
      return cards;
    });
    res.json({ deletedCalendarId: existing.id, cards: cards.map((card) => ({ id: card.id, linkedEventId: null })) });
  } catch (err) {
    next(err);
  }
});

export { router as calendarsRouter };
