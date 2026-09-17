import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticateJWT);

// ─── Helpers ─────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toFrontend(d: any) {
  return {
    id: d.id,
    shelfId: d.shelfId,
    name: d.name,
    ext: d.ext,
    size: d.size,
    uploadedAt: d.uploadedAt,
    url: d.url,
    starred: d.starred,
  };
}

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const createDocumentSchema = z.object({
  shelfId: z.string().min(1),
  name: z.string().min(1).max(300),
  ext: z.string().max(20).default(''),
  size: z.number().int().min(0).default(0),
  uploadedAt: z.string().min(1),
  url: z.string().max(2000).default(''),
  starred: z.boolean().default(false),
});

const patchDocumentSchema = z.object({
  name: z.string().min(1).max(300).optional(),
  ext: z.string().max(20).optional(),
  starred: z.boolean().optional(),
  url: z.string().max(2000).optional(),
});

// ─── GET /documents ───────────────────────────────────────────────────────────
// Optional ?shelfId= to filter by shelf

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const { shelfId } = req.query as { shelfId?: string };

    const documents = await prisma.libraryDocument.findMany({
      where: { userId, ...(shelfId ? { shelfId } : {}) },
      orderBy: { uploadedAt: 'desc' },
    });
    res.json({ documents: documents.map(toFrontend) });
  } catch (err) {
    next(err);
  }
});

// ─── POST /documents ──────────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const body = createDocumentSchema.parse(req.body);

    // Verify shelf belongs to user
    const shelf = await prisma.libraryShelf.findUnique({ where: { id: body.shelfId } });
    if (!shelf || shelf.userId !== userId) {
      return next(createError('Shelf not found.', 404, 'NOT_FOUND'));
    }

    const document = await prisma.libraryDocument.create({
      data: { userId, ...body },
    });
    res.status(201).json({ document: toFrontend(document) });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /documents/:id ────────────────────────────────────────────────────

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const existing = await prisma.libraryDocument.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== userId) {
      return next(createError('Document not found.', 404, 'NOT_FOUND'));
    }

    const patch = patchDocumentSchema.parse(req.body);
    const updated = await prisma.libraryDocument.update({
      where: { id: req.params.id },
      data: patch,
    });
    res.json({ document: toFrontend(updated) });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /documents/:id ───────────────────────────────────────────────────

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const existing = await prisma.libraryDocument.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== userId) {
      return next(createError('Document not found.', 404, 'NOT_FOUND'));
    }

    // Phase 5: also remove from Supabase Storage bucket here
    await prisma.libraryDocument.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export { router as documentsRouter };
