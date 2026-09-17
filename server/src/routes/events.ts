import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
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
  linkedCardId: z.string().nullable().optional(),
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

    const cal = await prisma.calendarSource.findFirst({
      where: { id: data.calendarId, userId: req.user!.sub },
    });
    if (!cal) return next(createError('Calendar not found.', 404, 'NOT_FOUND'));

    const event = await prisma.calendarEvent.create({
      data: {
        userId: req.user!.sub,
        calendarId: data.calendarId,
        title: data.title,
        notes: data.notes,
        location: data.location,
        start: data.start,
        end: data.end,
        allDay: data.allDay,
        timeZone: data.timeZone,
        recurrence: data.recurrence,
        reminderMinutes: data.reminderMinutes ?? null,
        linkedCardId: data.linkedCardId ?? null,
      },
    });

    res.status(201).json({ event: eventToFrontend(event) });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /events/:id ────────────────────────────────────────────────────────
// Phase 7: propagates title and start-date changes to the linked KanbanCard.

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const patch = patchEventSchema.parse(req.body);

    const existing = await prisma.calendarEvent.findFirst({
      where: { id: req.params.id, userId: req.user!.sub },
    });
    if (!existing) return next(createError('Event not found.', 404, 'NOT_FOUND'));

    if (patch.calendarId && patch.calendarId !== existing.calendarId) {
      const cal = await prisma.calendarSource.findFirst({
        where: { id: patch.calendarId, userId: req.user!.sub },
      });
      if (!cal) return next(createError('Calendar not found.', 404, 'NOT_FOUND'));
    }

    const updatedEvent = await prisma.calendarEvent.update({
      where: { id: req.params.id },
      data: {
        ...patch,
        recurrence: patch.recurrence as object | undefined,
      },
    });

    // ─── Phase 7: propagate to linked card ───────────────────────────────────
    let updatedCard = null;
    if (existing.linkedCardId) {
      const cardPatch: Record<string, unknown> = {};

      if (patch.title !== undefined) {
        cardPatch.title = patch.title;
      }
      if (patch.start !== undefined) {
        // Extract yyyy-MM-dd from the event start string
        cardPatch.dueDate = patch.start.split('T')[0];
      }

      if (Object.keys(cardPatch).length > 0) {
        updatedCard = await prisma.kanbanCard.updateMany({
          where: { id: existing.linkedCardId, userId: req.user!.sub },
          data: cardPatch,
        });
        // Re-fetch to get the updated card for the response
        updatedCard = await prisma.kanbanCard.findFirst({
          where: { id: existing.linkedCardId, userId: req.user!.sub },
        });
      }
    }

    const response: Record<string, unknown> = { event: eventToFrontend(updatedEvent) };
    if (updatedCard) response.card = cardToFrontend(updatedCard);
    res.json(response);
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /events/:id ───────────────────────────────────────────────────────
// Phase 7: clears KanbanCard.linkedEventId before deleting.

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const existing = await prisma.calendarEvent.findFirst({
      where: { id: req.params.id, userId },
    });
    if (!existing) return next(createError('Event not found.', 404, 'NOT_FOUND'));

    // If this event is linked to a card, clear the card's FK first
    if (existing.linkedCardId) {
      await prisma.kanbanCard.updateMany({
        where: { id: existing.linkedCardId, userId },
        data: { linkedEventId: null },
      });
    }

    await prisma.calendarEvent.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export { router as eventsRouter };
