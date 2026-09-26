import { Router, Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db';
import { crossLinkTransaction, detachCardsForEvents, lockCard } from '../lib/crossLinks';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

const router = Router();

router.use(authenticateJWT);

// ─── Helpers ─────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function eventToFrontend(e: any) {
  return {
    id: e.id,
    calendarId: e.calendarId,
    title: e.title,
    notes: e.notes ?? undefined,
    location: e.location ?? undefined,
    start: e.start,
    end: e.end,
    allDay: e.allDay,
    timeZone: e.timeZone,
    recurrence: e.recurrence,
    reminderMinutes: e.reminderMinutes ?? null,
    color: e.color ?? null,
    linkedCardId: e.linkedCardId ?? null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function cardToFrontend(c: any) {
  return {
    id: c.id,
    boardId: c.boardId,
    columnId: c.columnId,
    title: c.title,
    description: c.description,
    dueDate: c.dueDate ?? null,
    labelIds: c.labelIds as string[],
    attachments: [],           // Phase 5: file storage
    linkedEventId: c.linkedEventId ?? null,
    completed: c.completed,
    createdAt: c.createdAt.toISOString(),
  };
}

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const recurrenceSchema = z.object({
  freq: z.enum(['none', 'daily', 'weekly', 'monthly', 'custom']),
  interval: z.number().int().min(1),
  unit: z.enum(['day', 'week', 'month']).optional(),
  weekdays: z.array(z.number().int().min(0).max(6)).optional(),
  until: z.string().nullable().optional(),
});

const createEventSchema = z.object({
  calendarId: z.string().min(1),
  title: z.string().min(1).max(200),
  notes: z.string().max(2000).optional(),
  location: z.string().max(200).optional(),
  start: z.string().min(1),
  end: z.string().min(1),
  allDay: z.boolean().default(false),
  timeZone: z.string().default('UTC'),
  recurrence: recurrenceSchema,
  reminderMinutes: z.number().int().min(0).nullable().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  linkedCardId: z.string().min(1).nullable().optional(),
});

const patchEventSchema = createEventSchema.partial();

// ─── GET /events?from=&to= ────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { from, to } = req.query as { from?: string; to?: string };

    const where: {
      userId: string;
      start?: { gte?: string; lte?: string };
    } = { userId: req.user!.sub };

    if (from || to) {
      where.start = {};
      if (from) where.start.gte = from;
      if (to)   where.start.lte = to;
    }

    const events = await prisma.calendarEvent.findMany({
      where,
      orderBy: { start: 'asc' },
    });

    res.json({ events: events.map(eventToFrontend) });
  } catch (err) {
    next(err);
  }
});

// ─── POST /events ─────────────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createEventSchema.parse(req.body);
    const { linkedCardId, ...fields } = data;
    const { event, card } = await crossLinkTransaction(async (tx) => {
      const cal = await tx.calendarSource.findFirst({
        where: { id: data.calendarId, userId: req.user!.sub },
      });
      if (!cal) throw createError('Calendar not found.', 404, 'NOT_FOUND');
      const linkedCard = linkedCardId ? await lockCard(tx, linkedCardId, req.user!.sub) : null;
      if (linkedCardId && !linkedCard) throw createError('Card not found.', 404, 'NOT_FOUND');
      if (linkedCard?.linkedEventId) throw createError('Card is already linked to an event.', 409, 'ALREADY_LINKED');
      const event = await tx.calendarEvent.create({ data: {
        userId: req.user!.sub,
        ...fields,
        recurrence: fields.recurrence as object,
        reminderMinutes: fields.reminderMinutes ?? null,
        linkedCardId: linkedCardId ?? null,
      } });
      const card = linkedCard ? await tx.kanbanCard.update({
        where: { id: linkedCard.id },
        data: { linkedEventId: event.id, title: event.title, dueDate: event.start.split('T')[0] },
      }) : null;
      return { event, card };
    });
    res.status(201).json({ event: eventToFrontend(event), ...(card ? { card: cardToFrontend(card) } : {}) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')
      return next(createError('Card is already linked to an event.', 409, 'ALREADY_LINKED'));
    next(err);
  }
});

// ─── PATCH /events/:id ────────────────────────────────────────────────────────
// Propagate linked title and date within the same transaction.

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const patch = patchEventSchema.parse(req.body);
    const { linkedCardId, ...eventPatch } = patch;
    const snapshot = await prisma.calendarEvent.findFirst({ where: { id: req.params.id, userId: req.user!.sub } });
    if (!snapshot) return next(createError('Event not found.', 404, 'NOT_FOUND'));
    const targetCardId = linkedCardId === undefined ? snapshot.linkedCardId : linkedCardId;
    const { event, card, previousCard } = await crossLinkTransaction(async (tx) => {
      const lockedCards = new Map<string, NonNullable<Awaited<ReturnType<typeof lockCard>>>>();
      for (const id of [...new Set([snapshot.linkedCardId, targetCardId].filter((id): id is string => Boolean(id)))].sort()) {
        const card = await lockCard(tx, id, req.user!.sub);
        if (card) lockedCards.set(id, card);
      }
      const existing = await tx.calendarEvent.findFirst({ where: { id: req.params.id, userId: req.user!.sub } });
      if (!existing) throw createError('Event not found.', 404, 'NOT_FOUND');
      const linkedCard = existing.linkedCardId ? lockedCards.get(existing.linkedCardId) : null;
      if (existing.linkedCardId !== snapshot.linkedCardId ||
        (existing.linkedCardId && linkedCard?.linkedEventId !== existing.id))
        throw createError('Event link changed. Refresh and retry.', 409, 'LINK_CHANGED');
      const targetCard = targetCardId ? lockedCards.get(targetCardId) : null;
      if (targetCardId && !targetCard) throw createError('Card not found.', 404, 'NOT_FOUND');
      if (targetCardId !== existing.linkedCardId && targetCard?.linkedEventId)
        throw createError('Card is already linked to an event.', 409, 'ALREADY_LINKED');
      if (eventPatch.calendarId && eventPatch.calendarId !== existing.calendarId) {
        const cal = await tx.calendarSource.findFirst({ where: { id: eventPatch.calendarId, userId: req.user!.sub } });
        if (!cal) throw createError('Calendar not found.', 404, 'NOT_FOUND');
      }
      const event = await tx.calendarEvent.update({ where: { id: existing.id }, data: {
        ...eventPatch, recurrence: eventPatch.recurrence as object | undefined,
        ...(linkedCardId !== undefined ? { linkedCardId } : {}),
      } });
      const previousCard = linkedCard && targetCardId !== linkedCard.id
        ? await tx.kanbanCard.update({ where: { id: linkedCard.id }, data: { linkedEventId: null } }) : null;
      const cardPatch: { linkedEventId?: string; title?: string; dueDate?: string } = {};
      if (targetCard && targetCardId !== existing.linkedCardId) cardPatch.linkedEventId = event.id;
      if (targetCard && (eventPatch.title !== undefined || targetCardId !== existing.linkedCardId)) cardPatch.title = event.title;
      if (targetCard && (eventPatch.start !== undefined || targetCardId !== existing.linkedCardId))
        cardPatch.dueDate = event.start.split('T')[0];
      const card = targetCard && Object.keys(cardPatch).length
        ? await tx.kanbanCard.update({ where: { id: targetCard.id }, data: cardPatch }) : null;
      return { event, card, previousCard };
    });
    res.json({ event: eventToFrontend(event), ...(card ? { card: cardToFrontend(card) } : {}),
      ...(previousCard ? { previousCard: cardToFrontend(previousCard) } : {}) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')
      return next(createError('Card is already linked to an event.', 409, 'ALREADY_LINKED'));
    next(err);
  }
});

// ─── DELETE /events/:id ───────────────────────────────────────────────────────
// Clear the counterpart and delete the event atomically.

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const snapshot = await prisma.calendarEvent.findFirst({ where: { id: req.params.id, userId } });
    if (!snapshot) return next(createError('Event not found.', 404, 'NOT_FOUND'));
    const cards = await crossLinkTransaction(async (tx) => {
      if (snapshot.linkedCardId) await lockCard(tx, snapshot.linkedCardId, userId);
      const existing = await tx.calendarEvent.findFirst({ where: { id: req.params.id, userId } });
      if (!existing) throw createError('Event not found.', 404, 'NOT_FOUND');
      if (existing.linkedCardId !== snapshot.linkedCardId) throw createError('Event link changed. Refresh and retry.', 409, 'LINK_CHANGED');
      const cards = await detachCardsForEvents(tx, userId, [existing.id]);
      await tx.calendarEvent.delete({ where: { id: existing.id } });
      return cards;
    });
    res.json({ deletedEventId: req.params.id, cards: cards.map(cardToFrontend) });
  } catch (err) {
    next(err);
  }
});

export { router as eventsRouter };
