import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticateJWT);

// ─── Helpers ─────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toFrontend(g: any) {
  return {
    id: g.id,
    name: g.name,
    position: g.position,
  };
}

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const createGroupSchema = z.object({
  name: z.string().min(1).max(80),
  position: z.number().optional(),
});

const patchGroupSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  position: z.number().optional(),
});

// ─── GET /bookmark-groups ────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    let groups = await prisma.bookmarkGroup.findMany({
      where: { userId },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });

    if (groups.length === 0) {
      const defaultGroup = await prisma.bookmarkGroup.create({
        data: { userId, name: 'Reading list', position: 0 },
      });
      groups = [defaultGroup];
    }

    res.json({ groups: groups.map(toFrontend) });
  } catch (err) {
    next(err);
  }
});

// ─── POST /bookmark-groups ───────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const body = createGroupSchema.parse(req.body);

    // Default position = max existing position + 1
    let position = body.position;
    if (position === undefined) {
      const last = await prisma.bookmarkGroup.findFirst({
        where: { userId },
        orderBy: { position: 'desc' },
        select: { position: true },
      });
      position = (last?.position ?? 0) + 1;
    }

    const group = await prisma.bookmarkGroup.create({
      data: { userId, name: body.name, position },
    });
    res.status(201).json({ group: toFrontend(group) });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /bookmark-groups/:id ─────────────────────────────────────────────

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const existing = await prisma.bookmarkGroup.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== userId) {
      return next(createError('Bookmark group not found.', 404, 'NOT_FOUND'));
    }

    const patch = patchGroupSchema.parse(req.body);
    const updated = await prisma.bookmarkGroup.update({
      where: { id: req.params.id },
      data: patch,
    });
    res.json({ group: toFrontend(updated) });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /bookmark-groups/:id ─────────────────────────────────────────────

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const existing = await prisma.bookmarkGroup.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== userId) {
      return next(createError('Bookmark group not found.', 404, 'NOT_FOUND'));
    }

    // Cascade delete of bookmarks is handled by Prisma (onDelete: Cascade in schema)
    await prisma.bookmarkGroup.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export { router as bookmarkGroupsRouter };
