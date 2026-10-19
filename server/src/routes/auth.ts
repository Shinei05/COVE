import crypto from 'node:crypto';
import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../db';
import { signUserToken } from '../lib/jwt';
import { authenticateJWT } from '../middleware/auth';
import { setAuthCookies, clearAuthCookies, CSRF_COOKIE_NAME, getCsrfCookieOptions } from '../middleware/cookies';
import { createError } from '../middleware/errorHandler';
import { logger } from '../logger';
import {
  sendVerificationEmail,
  sendPasswordSecurityEmail,
  sendPasswordChangeAlertEmail,
} from '../lib/mailer';

const router = Router();

const SALT_ROUNDS = 12;
const timeZoneSchema = z.string().max(100).refine((zone) => {
  try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); return true; }
  catch { return false; }
}, 'Invalid time zone');

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Strip passwordHash and sensitive tokens before sending to the client. */
function safeUser(u: {
  id: string;
  name: string;
  email: string;
  timeZone: string;
  weekStartsOn: number;
  onboarded: boolean;
  emailVerified?: boolean;
  emailVerifiedAt?: Date | null;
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
    emailVerified: Boolean(u.emailVerified),
    emailVerifiedAt: u.emailVerifiedAt ? u.emailVerifiedAt.toISOString() : null,
  };
}

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

const signUpSchema = z.object({
  name: z.string().min(1, 'Name is required').max(80),
  email: z.string().email('Invalid email address'),
  password: passwordSchema,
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
  newPassword: passwordSchema,
});

const verifyEmailSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
});

const requestPasswordResetSchema = z.object({
  email: z.string().email('Invalid email address'),
});

const resetPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
  code: z.string().trim().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
  newPassword: passwordSchema,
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

    const token = signUserToken(user);
    setAuthCookies(res, token);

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

    const token = signUserToken(user);
    setAuthCookies(res, token);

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
    if (req.cookies?.cove_session && !req.cookies?.cove_csrf) {
      const csrfToken = crypto.randomBytes(32).toString('hex');
      res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());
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

    const updateData: Record<string, unknown> = { ...patch };
    let revokeSessions = false;

    // If email is changing, check it isn't already taken and reset verification status
    if (patch.email) {
      const newEmail = patch.email.toLowerCase();
      const currentUser = await prisma.user.findUnique({ where: { id: req.user!.sub } });
      if (currentUser && currentUser.email !== newEmail) {
        const taken = await prisma.user.findFirst({
          where: { email: newEmail, NOT: { id: req.user!.sub } },
        });
        if (taken) {
          return next(createError('That email address is already in use.', 409, 'EMAIL_TAKEN'));
        }
        updateData.email = newEmail;
        updateData.emailVerified = false;
        updateData.emailVerifiedAt = null;
        updateData.verificationToken = null;
        updateData.verificationTokenExpires = null;
        // Email is an identity change: revoke every existing session.
        updateData.tokenVersion = { increment: 1 };
        revokeSessions = true;
      } else {
        delete updateData.email;
      }
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.sub },
      data: updateData,
    });

    let freshToken: string | undefined;
    if (revokeSessions) {
      freshToken = signUserToken(updated);
      setAuthCookies(res, freshToken);
    }

    // When sessions were revoked, hand the current device a fresh token.
    res.json({
      user: safeUser(updated),
      ...(freshToken ? { token: freshToken } : {}),
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /auth/send-verification ─────────────────────────────────────────────

router.post('/send-verification', authenticateJWT, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.sub } });
    if (!user) return next(createError('User not found.', 404, 'NOT_FOUND'));

    if (user.emailVerified) {
      return res.json({ message: 'Email is already verified.', alreadyVerified: true, user: safeUser(user) });
    }

    // 6-digit numeric verification code
    const rawCode = crypto.randomInt(100000, 1000000).toString();
    const tokenHash = crypto.createHash('sha256').update(rawCode).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await prisma.user.update({
      where: { id: user.id },
      data: {
        verificationToken: tokenHash,
        verificationTokenExpires: expiresAt,
      },
    });

    try {
      await sendVerificationEmail(user.email, user.name, rawCode);
    } catch (mailErr) {
      logger.error({ err: mailErr, userId: user.id }, '[AUTH] Failed to dispatch verification email');
    }

    logger.info(
      {
        userId: user.id,
        ...(process.env.NODE_ENV !== 'production' ? { devCode: rawCode } : {}),
      },
      '[AUTH] Email verification code generated'
    );

    res.json({
      message: 'Verification code sent.',
      expiresAt: expiresAt.toISOString(),
      ...(process.env.NODE_ENV !== 'production' ? { devCode: rawCode } : {}),
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /auth/verify-email ──────────────────────────────────────────────────

router.post('/verify-email', authenticateJWT, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { code } = verifyEmailSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { id: req.user!.sub } });
    if (!user) return next(createError('User not found.', 404, 'NOT_FOUND'));

    if (user.emailVerified) {
      return res.json({ message: 'Email is already verified.', user: safeUser(user) });
    }

    if (!user.verificationToken || !user.verificationTokenExpires) {
      return next(createError('No active verification code. Please request a new code.', 400, 'NO_CODE'));
    }

    if (new Date() > user.verificationTokenExpires) {
      return next(createError('Verification code has expired. Please request a new code.', 400, 'EXPIRED_CODE'));
    }

    const providedHash = crypto.createHash('sha256').update(code).digest('hex');
    const isValid = crypto.timingSafeEqual(
      Buffer.from(providedHash),
      Buffer.from(user.verificationToken)
    );

    if (!isValid) {
      return next(createError('Invalid verification code.', 400, 'INVALID_CODE'));
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerifiedAt: new Date(),
        verificationToken: null,
        verificationTokenExpires: null,
      },
    });

    logger.info({ userId: updated.id }, '[AUTH] Email verified successfully');

    res.json({ message: 'Email successfully verified.', user: safeUser(updated) });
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
    // Bump tokenVersion so every other device/session is signed out.
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });

    try {
      await sendPasswordChangeAlertEmail(user.email, user.name);
    } catch (mailErr) {
      logger.error({ err: mailErr, userId: user.id }, '[AUTH] Failed to dispatch password change alert email');
    }

    const freshToken = signUserToken(updated);
    setAuthCookies(res, freshToken);
    res.json({ token: freshToken });
  } catch (err) {
    next(err);
  }
});

// ─── POST /auth/request-password-reset ────────────────────────────────────────

router.post('/request-password-reset', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = requestPasswordResetSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

    if (user) {
      const rawCode = crypto.randomInt(100000, 1000000).toString();
      const tokenHash = crypto.createHash('sha256').update(rawCode).digest('hex');
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await prisma.user.update({
        where: { id: user.id },
        data: {
          verificationToken: tokenHash,
          verificationTokenExpires: expiresAt,
        },
      });

      try {
        await sendPasswordSecurityEmail(user.email, user.name, rawCode);
      } catch (mailErr) {
        logger.error({ err: mailErr, userId: user.id }, '[AUTH] Failed to dispatch password reset email');
      }

      logger.info(
        {
          userId: user.id,
          ...(process.env.NODE_ENV !== 'production' ? { devCode: rawCode } : {}),
        },
        '[AUTH] Password reset verification code generated'
      );
    }

    res.json({
      message: 'If an account exists with that email, a verification code has been sent.',
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /auth/reset-password ────────────────────────────────────────────────

router.post('/reset-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, code, newPassword } = resetPasswordSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

    if (!user || !user.verificationToken || !user.verificationTokenExpires) {
      return next(createError('Invalid or expired verification code.', 400, 'INVALID_CODE'));
    }

    if (new Date() > user.verificationTokenExpires) {
      return next(createError('Verification code has expired. Please request a new code.', 400, 'EXPIRED_CODE'));
    }

    const providedHash = crypto.createHash('sha256').update(code).digest('hex');
    const isValid = crypto.timingSafeEqual(
      Buffer.from(providedHash),
      Buffer.from(user.verificationToken)
    );

    if (!isValid) {
      return next(createError('Invalid verification code.', 400, 'INVALID_CODE'));
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
        verificationToken: null,
        verificationTokenExpires: null,
      },
    });

    try {
      await sendPasswordChangeAlertEmail(updated.email, updated.name);
    } catch (mailErr) {
      logger.error({ err: mailErr, userId: updated.id }, '[AUTH] Failed to send password change alert email');
    }

    res.json({ message: 'Password has been reset successfully. Please sign in.' });
  } catch (err) {
    next(err);
  }
});

// ─── POST /auth/sign-out ─────────────────────────────────────────────────────────────
// Clears session and CSRF cookies on the client for this device.

router.post('/sign-out', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    clearAuthCookies(res);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// ─── POST /auth/sign-out-all ─────────────────────────────────────────────────────────
// Revokes every token for this user, including the one used for this request.

router.post('/sign-out-all', authenticateJWT, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await prisma.user.update({
      where: { id: req.user!.sub },
      data: { tokenVersion: { increment: 1 } },
    });
    clearAuthCookies(res);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export { router as authRouter };
