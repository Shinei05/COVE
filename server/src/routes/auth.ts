import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../db';
import { signToken } from '../lib/jwt';
import { authenticateJWT } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

const router = Router();

const SALT_ROUNDS = 12;
const timeZoneSchema = z.string().max(100).refine((zone) => {
  try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); return true; }
  catch { return false; }
}, 'Invalid time zone');

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Strip passwordHash before sending to the client. */
function safeUser(u: {
  id: string;
  name: string;
  email: string;
  timeZone: string;
  weekStartsOn: number;
  onboarded: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    timeZone: u.timeZone,
    weekStartsOn: u.weekStartsOn,
    onboarded: u.onboarded,
  };
}

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const signUpSchema = z.object({
  name: z.string().min(1, 'Name is required').max(80),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  timeZone: timeZoneSchema.optional(),
});

const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  email: z.string().email().optional(),
  timeZone: timeZoneSchema.optional(),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

// ─── POST /auth/sign-up ───────────────────────────────────────────────────────

router.post('/sign-up', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email, password, timeZone } = signUpSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      return next(createError('An account already uses that email address.', 409, 'EMAIL_TAKEN'));
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: email.toLowerCase(),
        passwordHash,
        timeZone: timeZone ?? 'UTC',
        onboarded: false,
      },
    });

    // Provision default starter workspace items
    await Promise.all([
      prisma.calendarSource.create({
        data: { userId: user.id, name: 'Personal', color: '#2563c9', visible: true },
      }),
      prisma.board.create({
        data: {
          userId: user.id,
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
      }),
      prisma.noteFolder.create({
        data: { userId: user.id, name: 'General' },
      }),
      prisma.bookmarkGroup.create({
        data: { userId: user.id, name: 'Reading list', position: 0 },
      }),
    ]);

    const token = signToken({ sub: user.id, email: user.email });

    res.status(201).json({ token, user: safeUser(user) });
  } catch (err) {
    next(err);
  }
});

// ─── POST /auth/sign-in ───────────────────────────────────────────────────────

router.post('/sign-in', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = signInSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      return next(createError('Invalid credentials', 401, 'INVALID_CREDENTIALS'));
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      return next(createError('Invalid credentials', 401, 'INVALID_CREDENTIALS'));
    }

    const token = signToken({ sub: user.id, email: user.email });

    res.json({ token, user: safeUser(user) });
  } catch (err) {
    next(err);
  }
});

// ─── GET /auth/me ─────────────────────────────────────────────────────────────

router.get('/me', authenticateJWT, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.sub } });
    if (!user) {
      return next(createError('User not found.', 404, 'NOT_FOUND'));
    }
    res.json({ user: safeUser(user) });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /auth/profile ──────────────────────────────────────────────────────

router.patch('/profile', authenticateJWT, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const patch = updateProfileSchema.parse(req.body);

    // If email is changing, check it isn't already taken
    if (patch.email) {
      const taken = await prisma.user.findFirst({
        where: { email: patch.email.toLowerCase(), NOT: { id: req.user!.sub } },
      });
      if (taken) {
        return next(createError('That email address is already in use.', 409, 'EMAIL_TAKEN'));
      }
      patch.email = patch.email.toLowerCase();
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.sub },
      data: patch,
    });

    res.json({ user: safeUser(updated) });
  } catch (err) {
    next(err);
  }
});

// ─── POST /auth/complete-onboarding ──────────────────────────────────────────

router.post('/complete-onboarding', authenticateJWT, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await prisma.user.update({
      where: { id: req.user!.sub },
      data: { onboarded: true },
    });
    res.json({ user: safeUser(updated) });
  } catch (err) {
    next(err);
  }
});

// ─── POST /auth/change-password ───────────────────────────────────────────────

router.post('/change-password', authenticateJWT, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { id: req.user!.sub } });
    if (!user) return next(createError('User not found.', 404, 'NOT_FOUND'));

    const match = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!match) {
      return next(createError('Your current password is incorrect.', 401, 'INVALID_CREDENTIALS'));
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export { router as authRouter };
