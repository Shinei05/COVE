import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { crossLinkTransaction, detachEventsForCards } from '../lib/crossLinks';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticateJWT);

// ─── Types ────────────────────────────────────────────────────────────────────

interface BoardColumn { id: string; title: string; }
interface BoardLabel  { id: string; name: string; color: string; }

// ─── Helpers ─────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toFrontend(b: any) {
  return {
    id: b.id,
    name: b.name,
    description: b.description,
    starred: b.starred,
    columns: b.columns as BoardColumn[],
    labels: b.labels as BoardLabel[],
  };
}

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const createBoardSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(300).default(''),
});

const patchBoardSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  description: z.string().max(300).optional(),
  starred: z.boolean().optional(),
});

const addColumnSchema = z.object({
  title: z.string().min(1).max(60),
});

const patchColumnSchema = z.object({
  title: z.string().min(1).max(60),
});

const addLabelSchema = z.object({
  name: z.string().min(1).max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

const uid = () => Math.random().toString(36).slice(2, 10);

// ─── GET /boards ──────────────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    let boards = await prisma.board.findMany({
      where: { userId: req.user!.sub },
      orderBy: { createdAt: 'asc' },
    });

    if (boards.length === 0) {
      const defaultBoard = await prisma.board.create({
        data: {
          userId: req.user!.sub,
          name: 'Main Board',
          description: 'Default board for tasks',
          columns: [
            { id: 'col_todo', title: 'To do' },
            { id: 'col_inprogress', title: 'In progress' },
            { id: 'col_done', title: 'Done' },
          ],
          labels: [
            { id: 'lbl_prio', name: 'Priority', color: '#c0392f' },
            { id: 'lbl_task', name: 'Task', color: '#2563c9' },
          ],
        },
      });
      boards = [defaultBoard];
    }

    res.json({ boards: boards.map(toFrontend) });
  } catch (err) { next(err); }
});

// ─── POST /boards ─────────────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, description } = createBoardSchema.parse(req.body);
    const board = await prisma.board.create({
      data: {
        userId: req.user!.sub,
        name,
        description,
        columns: [
          { id: `col_${uid()}`, title: 'To do' },
          { id: `col_${uid()}`, title: 'In progress' },
          { id: `col_${uid()}`, title: 'Done' },
        ],
        labels: [
          { id: `lbl_${uid()}`, name: 'Priority', color: '#c0392f' },
          { id: `lbl_${uid()}`, name: 'Nice to have', color: '#2563c9' },
        ],
      },
    });
    res.status(201).json({ board: toFrontend(board) });
  } catch (err) { next(err); }
});

// ─── PATCH /boards/:id ────────────────────────────────────────────────────────

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const patch = patchBoardSchema.parse(req.body);
    const existing = await prisma.board.findFirst({ where: { id: req.params.id, userId: req.user!.sub } });
    if (!existing) return next(createError('Board not found.', 404, 'NOT_FOUND'));

    const updated = await prisma.board.update({ where: { id: req.params.id }, data: patch });
    res.json({ board: toFrontend(updated) });
  } catch (err) { next(err); }
});

// ─── DELETE /boards/:id ───────────────────────────────────────────────────────

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.board.findFirst({ where: { id: req.params.id, userId: req.user!.sub } });
    if (!existing) return next(createError('Board not found.', 404, 'NOT_FOUND'));
    const events = await crossLinkTransaction(async (tx) => {
      const cards = await tx.kanbanCard.findMany({ where: { boardId: existing.id, userId: req.user!.sub }, select: { id: true } });
      const events = await detachEventsForCards(tx, req.user!.sub, cards.map((card) => card.id));
      await tx.board.delete({ where: { id: existing.id } });
      return events;
    });
    res.json({ deletedBoardId: existing.id, events: events.map((event) => ({ id: event.id, linkedCardId: null })) });
  } catch (err) { next(err); }
});

// ─── POST /boards/:id/columns ─────────────────────────────────────────────────

router.post('/:id/columns', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title } = addColumnSchema.parse(req.body);
    const board = await prisma.board.findFirst({ where: { id: req.params.id, userId: req.user!.sub } });
    if (!board) return next(createError('Board not found.', 404, 'NOT_FOUND'));

    const newCol: BoardColumn = { id: `col_${uid()}`, title };
    const columns = [...(board.columns as unknown as BoardColumn[]), newCol];
    const updated = await prisma.board.update({ where: { id: board.id }, data: { columns: columns as unknown as object[] } });
    res.status(201).json({ board: toFrontend(updated), column: newCol });
  } catch (err) { next(err); }
});

// ─── PATCH /boards/:id/columns/:colId ────────────────────────────────────────

router.patch('/:id/columns/:colId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title } = patchColumnSchema.parse(req.body);
    const board = await prisma.board.findFirst({ where: { id: req.params.id, userId: req.user!.sub } });
    if (!board) return next(createError('Board not found.', 404, 'NOT_FOUND'));

    const columns = (board.columns as unknown as BoardColumn[]).map((c) =>
      c.id === req.params.colId ? { ...c, title } : c
    );
    const updated = await prisma.board.update({ where: { id: board.id }, data: { columns: columns as unknown as object[] } });
    res.json({ board: toFrontend(updated) });
  } catch (err) { next(err); }
});

// ─── DELETE /boards/:id/columns/:colId ───────────────────────────────────────

router.delete('/:id/columns/:colId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const board = await prisma.board.findFirst({ where: { id: req.params.id, userId: req.user!.sub } });
    if (!board) return next(createError('Board not found.', 404, 'NOT_FOUND'));

    const columns = (board.columns as unknown as BoardColumn[]).filter((c) => c.id !== req.params.colId);
    const result = await crossLinkTransaction(async (tx) => {
      const updated = await tx.board.update({ where: { id: board.id }, data: { columns: columns as unknown as object[] } });
      const cards = await tx.kanbanCard.findMany({ where: { boardId: board.id, columnId: req.params.colId, userId: req.user!.sub }, select: { id: true } });
      const events = await detachEventsForCards(tx, req.user!.sub, cards.map((card) => card.id));
      await tx.kanbanCard.deleteMany({ where: { boardId: board.id, columnId: req.params.colId, userId: req.user!.sub } });
      return { board: updated, events };
    });
    res.json({ board: toFrontend(result.board), events: result.events.map((event) => ({ id: event.id, linkedCardId: null })) });
  } catch (err) { next(err); }
});

// ─── POST /boards/:id/labels ──────────────────────────────────────────────────

router.post('/:id/labels', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, color } = addLabelSchema.parse(req.body);
    const board = await prisma.board.findFirst({ where: { id: req.params.id, userId: req.user!.sub } });
    if (!board) return next(createError('Board not found.', 404, 'NOT_FOUND'));

    const newLabel: BoardLabel = { id: `lbl_${uid()}`, name, color };
    const labels = [...(board.labels as unknown as BoardLabel[]), newLabel];
    const updated = await prisma.board.update({ where: { id: board.id }, data: { labels: labels as unknown as object[] } });
    res.status(201).json({ board: toFrontend(updated), label: newLabel });
  } catch (err) { next(err); }
});

export { router as boardsRouter };
