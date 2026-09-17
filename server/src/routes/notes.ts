import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../db';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticateJWT);

// ─── Types ────────────────────────────────────────────────────────────────────

interface ChecklistItem { id: string; text: string; done: boolean; }

// ─── Helpers ─────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toFrontend(n: any) {
  return {
    id: n.id,
    folderId: n.folderId,
    title: n.title,
    kind: n.kind as 'doc' | 'checklist',
    html: n.html,
    items: n.items as ChecklistItem[],
    locked: n.locked,
    // Never send the passcode hash to the client — just a boolean
    passcode: n.locked ? '••••' : null,
    pinned: n.pinned,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
  };
}

const checklistItemSchema = z.object({
  id: z.string(),
  text: z.string(),
  done: z.boolean(),
});

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const createNoteSchema = z.object({
  folderId: z.string().min(1),
  kind: z.enum(['doc', 'checklist']),
  title: z.string().min(1).max(200).optional(),
});

const patchNoteSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  html: z.string().optional(),
  items: z.array(checklistItemSchema).optional(),
  pinned: z.boolean().optional(),
  folderId: z.string().optional(),
});

const lockNoteSchema = z.object({
  passcode: z.string().min(4).max(16),
});

const unlockNoteSchema = z.object({
  passcode: z.string(),
});

// ─── GET /notes?folderId= ─────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { folderId } = req.query as { folderId?: string };
    const where: { userId: string; folderId?: string } = { userId: req.user!.sub };
    if (folderId) where.folderId = folderId;

    const notes = await prisma.note.findMany({
      where,
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
    });
    res.json({ notes: notes.map(toFrontend) });
  } catch (err) { next(err); }
});

// ─── POST /notes ──────────────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { folderId, kind, title } = createNoteSchema.parse(req.body);

    // Verify folder ownership
    const folder = await prisma.noteFolder.findFirst({
      where: { id: folderId, userId: req.user!.sub },
    });
    if (!folder) return next(createError('Folder not found.', 404, 'NOT_FOUND'));

    const defaultTitle = kind === 'checklist' ? 'New checklist' : 'Untitled note';
    const defaultItems = kind === 'checklist'
      ? [{ id: `chk_${Math.random().toString(36).slice(2, 8)}`, text: '', done: false }]
      : [];

    const note = await prisma.note.create({
      data: {
        userId: req.user!.sub,
        folderId,
        kind,
        title: title ?? defaultTitle,
        items: defaultItems,
      },
    });
    res.status(201).json({ note: toFrontend(note) });
  } catch (err) { next(err); }
});

// ─── PATCH /notes/:id ─────────────────────────────────────────────────────────

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const patch = patchNoteSchema.parse(req.body);
    const existing = await prisma.note.findFirst({
      where: { id: req.params.id, userId: req.user!.sub },
    });
    if (!existing) return next(createError('Note not found.', 404, 'NOT_FOUND'));

    const updated = await prisma.note.update({
      where: { id: req.params.id },
      data: {
        ...patch,
        items: patch.items as unknown as object[] | undefined,
      },
    });
    res.json({ note: toFrontend(updated) });
  } catch (err) { next(err); }
});

// ─── POST /notes/:id/lock ──────────────────────────────────────────────────────
// Enables passcode protection. Stores bcrypt hash, never the raw passcode.

router.post('/:id/lock', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { passcode } = lockNoteSchema.parse(req.body);
    const existing = await prisma.note.findFirst({
      where: { id: req.params.id, userId: req.user!.sub },
    });
    if (!existing) return next(createError('Note not found.', 404, 'NOT_FOUND'));

    const passcodeHash = await bcrypt.hash(passcode, 10);
    const updated = await prisma.note.update({
      where: { id: req.params.id },
      data: { locked: true, passcodeHash },
    });
    res.json({ note: toFrontend(updated) });
  } catch (err) { next(err); }
});

// ─── POST /notes/:id/unlock ───────────────────────────────────────────────────
// Verifies passcode and removes protection.

router.post('/:id/unlock', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { passcode } = unlockNoteSchema.parse(req.body);
    const existing = await prisma.note.findFirst({
      where: { id: req.params.id, userId: req.user!.sub },
    });
    if (!existing) return next(createError('Note not found.', 404, 'NOT_FOUND'));
    if (!existing.passcodeHash) return next(createError('Note is not locked.', 400, 'BAD_REQUEST'));

    const match = await bcrypt.compare(passcode, existing.passcodeHash);
    if (!match) return next(createError('Incorrect passcode.', 401, 'UNAUTHORIZED'));

    const updated = await prisma.note.update({
      where: { id: req.params.id },
      data: { locked: false, passcodeHash: null },
    });
    res.json({ note: toFrontend(updated) });
  } catch (err) { next(err); }
});

// ─── DELETE /notes/:id ────────────────────────────────────────────────────────

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.note.findFirst({
      where: { id: req.params.id, userId: req.user!.sub },
    });
    if (!existing) return next(createError('Note not found.', 404, 'NOT_FOUND'));
    await prisma.note.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) { next(err); }
});

export { router as notesRouter };
