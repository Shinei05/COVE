import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticateJWT);

// ─── Helpers ─────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toFrontend(s: any) {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
  };
}

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const createShelfSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(300).default(''),
});

const patchShelfSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(300).optional(),
});

// ─── GET /shelves ─────────────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const shelves = await prisma.libraryShelf.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ shelves: shelves.map(toFrontend) });
  } catch (err) {
    next(err);
  }
});

// ─── POST /shelves ────────────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const body = createShelfSchema.parse(req.body);
    const shelf = await prisma.libraryShelf.create({
      data: { userId, name: body.name, description: body.description },
    });
    res.status(201).json({ shelf: toFrontend(shelf) });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /shelves/:id ───────────────────────────────────────────────────────

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const existing = await prisma.libraryShelf.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== userId) {
      return next(createError('Shelf not found.', 404, 'NOT_FOUND'));
    }

    const patch = patchShelfSchema.parse(req.body);
    const updated = await prisma.libraryShelf.update({
      where: { id: req.params.id },
      data: patch,
    });
    res.json({ shelf: toFrontend(updated) });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /shelves/:id ──────────────────────────────────────────────────────

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const existing = await prisma.libraryShelf.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== userId) {
      return next(createError('Shelf not found.', 404, 'NOT_FOUND'));
    }

    // Cascades documents via onDelete: Cascade
    await prisma.libraryShelf.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export { router as shelvesRouter };
