import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticateJWT } from '../middleware/auth';

const router = Router();

// All AI config routes require authentication
router.use(authenticateJWT);

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const upsertSchema = z.object({
  enabled: z.boolean().optional(),
  provider: z.string().min(1).max(30).optional(),
  ollamaUrl: z.string().url().max(200).optional(),
  ollamaModel: z.string().max(100).optional(),
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

const DEFAULTS = {
  enabled: false,
  provider: 'ollama',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: '',
};

function toFrontend(row: {
  enabled: boolean;
  provider: string;
  ollamaUrl: string;
  ollamaModel: string;
}) {
  return {
    enabled: row.enabled,
    provider: row.provider,
    ollamaUrl: row.ollamaUrl,
    ollamaModel: row.ollamaModel,
  };
}

// ─── GET /ai-config ──────────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const row = await prisma.userAiConfig.findUnique({ where: { userId } });
    res.json(row ? toFrontend(row) : DEFAULTS);
  } catch (err) {
    next(err);
  }
});

// ─── PUT /ai-config ──────────────────────────────────────────────────────────

router.put('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    const data = upsertSchema.parse(req.body);

    const row = await prisma.userAiConfig.upsert({
      where: { userId },
      create: { userId, ...DEFAULTS, ...data },
      update: data,
    });

    res.json(toFrontend(row));
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /ai-config ───────────────────────────────────────────────────────

router.delete('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.sub;
    await prisma.userAiConfig.deleteMany({ where: { userId } });
    res.json(DEFAULTS);
  } catch (err) {
    next(err);
  }
});

export { router as aiConfigRouter };
