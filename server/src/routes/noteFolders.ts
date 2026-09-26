import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticateJWT);

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const createFolderSchema = z.object({
  name: z.string().min(1).max(80),
});

const patchFolderSchema = z.object({
  name: z.string().min(1).max(80),
});

// ─── GET /note-folders ────────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    let folders = await prisma.noteFolder.findMany({
      where: { userId: req.user!.sub },
      orderBy: { createdAt: 'asc' },
    });

    if (folders.length === 0) {
      const defaultFolder = await prisma.noteFolder.create({
        data: { userId: req.user!.sub, name: 'General' },
      });
      folders = [defaultFolder];
    }

    res.json({ folders: folders.map(({ id, name }) => ({ id, name })) });
  } catch (err) { next(err); }
});

// ─── POST /note-folders ───────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name } = createFolderSchema.parse(req.body);
    const folder = await prisma.noteFolder.create({
      data: { userId: req.user!.sub, name },
    });
    res.status(201).json({ folder: { id: folder.id, name: folder.name } });
  } catch (err) { next(err); }
});

// ─── PATCH /note-folders/:id ──────────────────────────────────────────────────

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name } = patchFolderSchema.parse(req.body);
    const existing = await prisma.noteFolder.findFirst({
      where: { id: req.params.id, userId: req.user!.sub },
    });
    if (!existing) return next(createError('Folder not found.', 404, 'NOT_FOUND'));
    const updated = await prisma.noteFolder.update({
      where: { id: req.params.id },
      data: { name },
    });
    res.json({ folder: { id: updated.id, name: updated.name } });
  } catch (err) { next(err); }
});

// ─── DELETE /note-folders/:id ─────────────────────────────────────────────────
// Cascades to notes via FK onDelete: Cascade in schema.

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.noteFolder.findFirst({
      where: { id: req.params.id, userId: req.user!.sub },
    });
    if (!existing) return next(createError('Folder not found.', 404, 'NOT_FOUND'));
    const lockedCount = await prisma.note.count({ where: { folderId: existing.id, userId: req.user!.sub, locked: true } });
    if (lockedCount) return next(createError('Remove or delete protected notes before deleting this folder.', 409, 'FOLDER_HAS_LOCKED_NOTES'));
    await prisma.noteFolder.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) { next(err); }
});

export { router as noteFoldersRouter };
