import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticateJWT);

// ─── Helpers ─────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toFrontend(b: any) {
  return {
    id: b.id,
    groupId: b.groupId,
    url: b.url,
    title: b.title,
    autoTitle: b.autoTitle,
    customTitle: b.customTitle,
    favicon: b.favicon,
    note: b.note,
    addedAt: b.addedAt,
  };
}

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const createBookmarkSchema = z.object({
  groupId: z.string().min(1),
  url: z.string().url(),
  title: z.string().min(1).max(300),
  autoTitle: z.string().max(300).default(''),
  customTitle: z.boolean().default(false),
  favicon: z.string().max(500).default(''),
  note: z.string().max(1000).default(''),
  addedAt: z.string().min(1),
});

const patchBookmarkSchema = z.object({
  groupId: z.string().min(1).optional(),
  url: z.string().url().optional(),
  title: z.string().min(1).max(300).optional(),
  autoTitle: z.string().max(300).optional(),
  customTitle: z.boolean().optional(),
  favicon: z.string().max(500).optional(),
  note: z.string().max(1000).optional(),
});

// ─── GET /bookmarks ──────────────────────────────────────────────────────────
// Optional ?groupId= to filter by group

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const { groupId } = req.query as { groupId?: string };

    const bookmarks = await prisma.bookmark.findMany({
      where: { userId, ...(groupId ? { groupId } : {}) },
      orderBy: { addedAt: 'desc' },
    });
    res.json({ bookmarks: bookmarks.map(toFrontend) });
  } catch (err) {
    next(err);
  }
});

// ─── POST /bookmarks ─────────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const body = createBookmarkSchema.parse(req.body);

    // Verify group belongs to user
    const group = await prisma.bookmarkGroup.findUnique({ where: { id: body.groupId } });
    if (!group || group.userId !== userId) {
      return next(createError('Bookmark group not found.', 404, 'NOT_FOUND'));
    }

    const bookmark = await prisma.bookmark.create({
      data: { userId, ...body },
    });
    res.status(201).json({ bookmark: toFrontend(bookmark) });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /bookmarks/:id ────────────────────────────────────────────────────

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const existing = await prisma.bookmark.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== userId) {
      return next(createError('Bookmark not found.', 404, 'NOT_FOUND'));
    }

    const patch = patchBookmarkSchema.parse(req.body);

    // If changing groupId, verify the target group belongs to user
    if (patch.groupId) {
      const group = await prisma.bookmarkGroup.findUnique({ where: { id: patch.groupId } });
      if (!group || group.userId !== userId) {
        return next(createError('Target bookmark group not found.', 404, 'NOT_FOUND'));
      }
    }

    const updated = await prisma.bookmark.update({
      where: { id: req.params.id },
      data: patch,
    });
    res.json({ bookmark: toFrontend(updated) });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /bookmarks/:id ───────────────────────────────────────────────────

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const existing = await prisma.bookmark.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== userId) {
      return next(createError('Bookmark not found.', 404, 'NOT_FOUND'));
    }

    await prisma.bookmark.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export { router as bookmarksRouter };
