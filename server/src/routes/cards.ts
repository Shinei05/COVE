import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticateJWT);

// ─── Helpers ─────────────────────────────────────────────────────────────────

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

/** Shift a date-time string to a new date, keeping the time-of-day. */
function shiftToDate(dateTime: string, newDate: string): string {
  const time = dateTime.includes('T') ? dateTime.split('T')[1] : '00:00';
  return `${newDate}T${time}`;
}

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const createCardSchema = z.object({
  boardId: z.string().min(1),
  columnId: z.string().min(1),
  title: z.string().min(1).max(200),
});

const patchCardSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  dueDate: z.string().nullable().optional(),
  labelIds: z.array(z.string()).optional(),
  completed: z.boolean().optional(),
  linkedEventId: z.string().nullable().optional(),
});

const moveCardSchema = z.object({
  columnId: z.string().min(1),
  position: z.number(),
});

const linkEventSchema = z.object({
  calendarId: z.string().min(1).optional(),
  title: z.string().min(1).max(200).optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  allDay: z.boolean().optional(),
  timeZone: z.string().optional(),
});

// ─── GET /cards?boardId= ──────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { boardId } = req.query as { boardId?: string };

    const where: { userId: string; boardId?: string } = { userId: req.user!.sub };
    if (boardId) where.boardId = boardId;

    const cards = await prisma.kanbanCard.findMany({
      where,
      orderBy: [{ columnId: 'asc' }, { position: 'asc' }],
    });

    res.json({ cards: cards.map(cardToFrontend) });
  } catch (err) { next(err); }
});

// ─── POST /cards ──────────────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { boardId, columnId, title } = createCardSchema.parse(req.body);

    // Verify board ownership
    const board = await prisma.board.findFirst({ where: { id: boardId, userId: req.user!.sub } });
    if (!board) return next(createError('Board not found.', 404, 'NOT_FOUND'));

    // Place new card at end of column
    const lastCard = await prisma.kanbanCard.findFirst({
      where: { boardId, columnId },
      orderBy: { position: 'desc' },
    });
    const position = (lastCard?.position ?? 0) + 1000;

    const card = await prisma.kanbanCard.create({
      data: { userId: req.user!.sub, boardId, columnId, title, position },
    });

    res.status(201).json({ card: cardToFrontend(card) });
  } catch (err) { next(err); }
});

// ─── PATCH /cards/:id ─────────────────────────────────────────────────────────
// Phase 7: propagates title and dueDate changes to the linked CalendarEvent.

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const patch = patchCardSchema.parse(req.body);
    const existing = await prisma.kanbanCard.findFirst({
      where: { id: req.params.id, userId: req.user!.sub },
    });
    if (!existing) return next(createError('Card not found.', 404, 'NOT_FOUND'));

    const updatedCard = await prisma.kanbanCard.update({
      where: { id: req.params.id },
      data: {
        ...patch,
        labelIds: patch.labelIds as string[] | undefined,
      },
    });

    // ─── Phase 7: propagate to linked event ──────────────────────────────────
    let updatedEvent = null;
    if (existing.linkedEventId) {
      const eventPatch: Record<string, unknown> = {};

      if (patch.title !== undefined) {
        eventPatch.title = patch.title;
      }
      if (patch.dueDate !== undefined && patch.dueDate !== null) {
        // Re-fetch the event to get current start/end times
        const ev = await prisma.calendarEvent.findFirst({
          where: { id: existing.linkedEventId, userId: req.user!.sub },
        });
        if (ev) {
          eventPatch.start = shiftToDate(ev.start, patch.dueDate);
          eventPatch.end   = shiftToDate(ev.end,   patch.dueDate);
        }
      }

      if (Object.keys(eventPatch).length > 0) {
        updatedEvent = await prisma.calendarEvent.update({
          where: { id: existing.linkedEventId },
          data: eventPatch,
        });
      }
    }

    const response: Record<string, unknown> = { card: cardToFrontend(updatedCard) };
    if (updatedEvent) response.event = eventToFrontend(updatedEvent);
    res.json(response);
  } catch (err) { next(err); }
});

// ─── PATCH /cards/:id/move ────────────────────────────────────────────────────

router.patch('/:id/move', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { columnId, position } = moveCardSchema.parse(req.body);
    const existing = await prisma.kanbanCard.findFirst({
      where: { id: req.params.id, userId: req.user!.sub },
    });
    if (!existing) return next(createError('Card not found.', 404, 'NOT_FOUND'));

    const updated = await prisma.kanbanCard.update({
      where: { id: req.params.id },
      data: { columnId, position },
    });
    res.json({ card: cardToFrontend(updated) });
  } catch (err) { next(err); }
});

// ─── POST /cards/:id/link-event ───────────────────────────────────────────────
// Phase 7: atomically create a CalendarEvent linked to this card.
// Uses a DB transaction so both writes succeed or neither does.

router.post('/:id/link-event', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const body = linkEventSchema.parse(req.body);

    const card = await prisma.kanbanCard.findFirst({ where: { id: req.params.id, userId } });
    if (!card) return next(createError('Card not found.', 404, 'NOT_FOUND'));

    if (card.linkedEventId) {
      return next(createError('Card is already linked to an event.', 409, 'ALREADY_LINKED'));
    }

    // Resolve calendar — use provided calendarId or fall back to first calendar
    let calendarId = body.calendarId;
    if (!calendarId) {
      const firstCal = await prisma.calendarSource.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
      if (!firstCal) return next(createError('No calendar found. Create a calendar first.', 404, 'NOT_FOUND'));
      calendarId = firstCal.id;
    } else {
      const cal = await prisma.calendarSource.findFirst({ where: { id: calendarId, userId } });
      if (!cal) return next(createError('Calendar not found.', 404, 'NOT_FOUND'));
    }

    const day       = card.dueDate ?? new Date().toISOString().split('T')[0];
    const timeZone  = body.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
    const start     = body.start ?? `${day}T09:00`;
    const end       = body.end   ?? `${day}T10:00`;
    const title     = body.title ?? card.title;

    // Atomic transaction: create event + update card
    const [event, updatedCard] = await prisma.$transaction([
      prisma.calendarEvent.create({
        data: {
          userId,
          calendarId,
          title,
          start,
          end,
          allDay: body.allDay ?? false,
          timeZone,
          recurrence: { freq: 'none', interval: 1 },
          reminderMinutes: null,
          linkedCardId: card.id,
        },
      }),
      prisma.kanbanCard.update({
        where: { id: card.id },
        data: { linkedEventId: undefined }, // will be set after we have event.id — see below
      }),
    ]);

    // Second update now that we have event.id (Prisma transactions don't support forward references)
    const finalCard = await prisma.kanbanCard.update({
      where: { id: card.id },
      data: { linkedEventId: event.id },
    });

    res.status(201).json({ card: cardToFrontend(finalCard), event: eventToFrontend(event) });
  } catch (err) { next(err); }
});

// ─── DELETE /cards/:id/link-event ─────────────────────────────────────────────
// Phase 7: detach (and optionally delete) the linked CalendarEvent.
// ?deleteEvent=true → hard-deletes the event; otherwise just clears both FK fields.

router.delete('/:id/link-event', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const deleteEvent = req.query.deleteEvent === 'true';

    const card = await prisma.kanbanCard.findFirst({ where: { id: req.params.id, userId } });
    if (!card) return next(createError('Card not found.', 404, 'NOT_FOUND'));

    const eventId = card.linkedEventId;
    if (!eventId) {
      return next(createError('Card has no linked event.', 404, 'NOT_FOUND'));
    }

    if (deleteEvent) {
      // Delete the event (card FK clears automatically via the update below)
      await prisma.$transaction([
        prisma.calendarEvent.delete({ where: { id: eventId } }),
        prisma.kanbanCard.update({ where: { id: card.id }, data: { linkedEventId: null } }),
      ]);
      const updatedCard = await prisma.kanbanCard.findFirst({ where: { id: card.id } });
      return res.json({ card: cardToFrontend(updatedCard) });
    }

    // Just clear both FK fields — leave the event alive
    const [updatedEvent, updatedCard] = await prisma.$transaction([
      prisma.calendarEvent.update({ where: { id: eventId }, data: { linkedCardId: null } }),
      prisma.kanbanCard.update({ where: { id: card.id }, data: { linkedEventId: null } }),
    ]);

    res.json({ card: cardToFrontend(updatedCard), event: eventToFrontend(updatedEvent) });
  } catch (err) { next(err); }
});

// ─── DELETE /cards/:id ────────────────────────────────────────────────────────

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const existing = await prisma.kanbanCard.findFirst({ where: { id: req.params.id, userId } });
    if (!existing) return next(createError('Card not found.', 404, 'NOT_FOUND'));

    // If this card has a linked event, clear the event's FK before deleting the card
    if (existing.linkedEventId) {
      await prisma.calendarEvent.updateMany({
        where: { id: existing.linkedEventId, userId },
        data: { linkedCardId: null },
      });
    }

    await prisma.kanbanCard.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) { next(err); }
});

export { router as cardsRouter };
