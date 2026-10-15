import './config'; // must be first — mutates DATABASE_URL
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { corsMiddleware, preflight } from './middleware/cors';
import { csrfProtection } from './middleware/csrf';
import { errorHandler } from './middleware/errorHandler';
import { healthRouter } from './routes/health';
import { authRouter } from './routes/auth';
import { calendarsRouter } from './routes/calendars';
import { eventsRouter } from './routes/events';
import { boardsRouter } from './routes/boards';
import { cardsRouter } from './routes/cards';
import { noteFoldersRouter } from './routes/noteFolders';
import { notesRouter } from './routes/notes';
import { bookmarkGroupsRouter } from './routes/bookmarkGroups';
import { bookmarksRouter } from './routes/bookmarks';
import { shelvesRouter } from './routes/shelves';
import { documentsRouter } from './routes/documents';
import { aiConfigRouter } from './routes/aiConfig';
import { notificationsRouter } from './routes/notifications';

export const app = express();

// ─── Global Middleware ────────────────────────────────────────────────────────

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use(corsMiddleware);
app.use(preflight);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(csrfProtection);

// ─── Rate Limiting ────────────────────────────────────────────────────────────

/** Strict limiter for auth endpoints — guards brute-force attacks. */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests',
    code: 'RATE_LIMITED',
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

/** Global limiter — guards against runaway / abusive clients. */
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests',
    code: 'RATE_LIMITED',
    message: 'Request limit reached. Please slow down.',
  },
});

app.use(globalLimiter);

// ─── Routes ──────────────────────────────────────────────────────────────────

app.use('/health', healthRouter);
app.use('/auth', authLimiter, authRouter);
app.use('/calendars', calendarsRouter);
app.use('/events', eventsRouter);
app.use('/boards', boardsRouter);
app.use('/cards', cardsRouter);
app.use('/note-folders', noteFoldersRouter);
app.use('/notes', notesRouter);
app.use('/bookmark-groups', bookmarkGroupsRouter);
app.use('/bookmarks',       bookmarksRouter);
app.use('/shelves',         shelvesRouter);
app.use('/documents',       documentsRouter);
app.use('/ai-config',       aiConfigRouter);
app.use('/notifications', notificationsRouter);

// ─── 404 ─────────────────────────────────────────────────────────────────────

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found', code: 'NOT_FOUND', message: 'Route not found.' });
});

// ─── Global Error Handler (must be last) ─────────────────────────────────────

app.use(errorHandler);
