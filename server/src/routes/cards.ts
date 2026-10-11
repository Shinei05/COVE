import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { crossLinkTransaction, detachEventsForCards, lockCard } from '../lib/crossLinks';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticateJWT);

// ─── Helpers ─────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function cardToFrontend(c: any) {
  return {
    id: c.id,
    position: c.position,
    boardId: c.boardId,
    columnId: c.columnId,
    title: c.title,
    description: c.description,
    color: c.color ?? null,
    checklists: c.checklists,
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
    color: e.color ?? null,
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
  description: z.string().max(5000).optional(),
  dueDate: z.string().nullable().optional(),
  labelIds: z.array(z.string()).optional(),
  completed: z.boolean().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
});

const checklistItemSchema = z.object({
  id: z.string().min(1).max(100),
  text: z.string().min(1).max(500),
  done: z.boolean(),
}).strict();

const checklistSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(100),
  items: z.array(checklistItemSchema).max(100),
}).strict();

const patchCardSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  dueDate: z.string().nullable().optional(),
  labelIds: z.array(z.string()).optional(),
  completed: z.boolean().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  checklists: z.array(checklistSchema).max(20).optional(),
}).strict();

const moveCardSchema = z.object({
  columnId: z.string().min(1),
  position: z.number().finite(),
}).strict();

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
    const { boardId, columnId, title, description, dueDate, labelIds, completed, color } = createCardSchema.parse(req.body);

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
      data: {
        userId: req.user!.sub,
        boardId,
        columnId,
        title,
        position,
        description: description ?? '',
        dueDate: dueDate ?? null,
        labelIds: labelIds ?? [],
        completed: completed ?? false,
        color: color ?? null,
      },
    });

    res.status(201).json({ card: cardToFrontend(card) });
  } catch (err) { next(err); }
});

// ─── PATCH /cards/:id ─────────────────────────────────────────────────────────
// Propagate both sides in one transaction.

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (req.body && 'linkedEventId' in req.body) return next(createError('Use the link-event endpoint to change links.', 422, 'VALIDATION_ERROR'));
    const patch = patchCardSchema.parse(req.body);
    const { card, event } = await crossLinkTransaction(async (tx) => {
      const existing = await lockCard(tx, req.params.id, req.user!.sub);
      if (!existing) throw createError('Card not found.', 404, 'NOT_FOUND');
      const linked = existing.linkedEventId ? await tx.calendarEvent.findFirst({
        where: { id: existing.linkedEventId, userId: req.user!.sub, linkedCardId: existing.id },
      }) : null;
      if (existing.linkedEventId && !linked) throw createError('Card link is inconsistent.', 409, 'LINK_INCONSISTENT');
      const card = await tx.kanbanCard.update({ where: { id: existing.id }, data: {
        ...patch, labelIds: patch.labelIds as string[] | undefined,
        checklists: patch.checklists as Prisma.InputJsonValue | undefined,
      } });
      const eventPatch: { title?: string; start?: string; end?: string } = {};
      if (patch.title !== undefined) eventPatch.title = patch.title;
      if (linked && patch.dueDate) {
        eventPatch.start = shiftToDate(linked.start, patch.dueDate);
        eventPatch.end = shiftToDate(linked.end, patch.dueDate);
      }
      const event = linked && Object.keys(eventPatch).length
        ? await tx.calendarEvent.update({ where: { id: linked.id }, data: eventPatch }) : null;
      return { card, event };
    });
    res.json({ card: cardToFrontend(card), ...(event ? { event: eventToFrontend(event) } : {}) });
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

    const board = await prisma.board.findFirst({ where: { id: existing.boardId, userId: req.user!.sub } });
    const columns = board?.columns as unknown as { id: string }[] | undefined;
    if (!columns?.some(column => column.id === columnId)) return next(createError('Destination column not found on this board.', 404, 'NOT_FOUND'));

    const updated = await prisma.kanbanCard.update({
      where: { id: req.params.id },
      data: { columnId, position },
    });
    res.json({ card: cardToFrontend(updated) });
  } catch (err) { next(err); }
});

// ─── POST /cards/:id/link-event ───────────────────────────────────────────────
// Create both directions atomically while holding a lock on the card.

router.post('/:id/link-event', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const body = linkEventSchema.parse(req.body);

    const { card, event } = await crossLinkTransaction(async (tx) => {
      const card = await lockCard(tx, req.params.id, userId);
      if (!card) throw createError('Card not found.', 404, 'NOT_FOUND');
      if (card.linkedEventId) throw createError('Card is already linked to an event.', 409, 'ALREADY_LINKED');
      const cal = body.calendarId
        ? await tx.calendarSource.findFirst({ where: { id: body.calendarId, userId } })
        : await tx.calendarSource.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
      if (!cal) throw createError('Calendar not found.', 404, 'NOT_FOUND');
      const day = card.dueDate ?? new Date().toISOString().split('T')[0];
      const event = await tx.calendarEvent.create({ data: {
        userId, calendarId: cal.id, title: body.title ?? card.title,
        start: body.start ?? `${day}T09:00`, end: body.end ?? `${day}T10:00`,
        allDay: body.allDay ?? false, timeZone: body.timeZone ?? 'UTC',
        recurrence: { freq: 'none', interval: 1 }, reminderMinutes: null, linkedCardId: card.id,
      } });
      const updated = await tx.kanbanCard.update({ where: { id: card.id }, data: { linkedEventId: event.id } });
      return { card: updated, event };
    });
    res.status(201).json({ card: cardToFrontend(card), event: eventToFrontend(event) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')
      return next(createError('Card is already linked to an event.', 409, 'ALREADY_LINKED'));
    next(err);
  }
});

// ─── DELETE /cards/:id/link-event ─────────────────────────────────────────────
// Phase 7: detach (and optionally delete) the linked CalendarEvent.
// ?deleteEvent=true → hard-deletes the event; otherwise just clears both FK fields.

router.delete('/:id/link-event', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const deleteEvent = req.query.deleteEvent === 'true';

    const { card, event, deletedEventId } = await crossLinkTransaction(async (tx) => {
      const card = await lockCard(tx, req.params.id, userId);
      if (!card) throw createError('Card not found.', 404, 'NOT_FOUND');
      if (!card.linkedEventId) throw createError('Card has no linked event.', 404, 'NOT_FOUND');
      const linked = await tx.calendarEvent.findFirst({ where: {
        id: card.linkedEventId, userId, linkedCardId: card.id,
      } });
      if (!linked) throw createError('Card link is inconsistent.', 409, 'LINK_INCONSISTENT');
      const updated = await tx.kanbanCard.update({ where: { id: card.id }, data: { linkedEventId: null } });
      if (deleteEvent) {
        await tx.calendarEvent.delete({ where: { id: linked.id } });
        return { card: updated, event: null, deletedEventId: linked.id };
      }
      const event = await tx.calendarEvent.update({ where: { id: linked.id }, data: { linkedCardId: null } });
      return { card: updated, event, deletedEventId: null };
    });
    res.json({ card: cardToFrontend(card), ...(event ? { event: eventToFrontend(event) } : {}),
      ...(deletedEventId ? { deletedEventId } : {}) });
  } catch (err) { next(err); }
});

// ─── DELETE /cards/:id ────────────────────────────────────────────────────────

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const events = await crossLinkTransaction(async (tx) => {
      const existing = await lockCard(tx, req.params.id, userId);
      if (!existing) throw createError('Card not found.', 404, 'NOT_FOUND');
      const events = await detachEventsForCards(tx, userId, [existing.id]);
      await tx.kanbanCard.delete({ where: { id: existing.id } });
      return events;
    });
    res.json({ deletedCardId: req.params.id, events: events.map(eventToFrontend) });
  } catch (err) { next(err); }
});

export { router as cardsRouter };
