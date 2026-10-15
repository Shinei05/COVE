import { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { createError } from './errorHandler';
import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from './cookies';

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  // If the request uses an Authorization Bearer header (e.g. mobile app, cURL, integration tests),
  // it is not subject to ambient browser cookie CSRF.
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return next();
  }

  // Safe HTTP methods do not alter state.
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  // If there's no session cookie, there is no authenticated session to protect (e.g. sign-in/up).
  const sessionCookie = req.cookies?.[SESSION_COOKIE_NAME];
  if (!sessionCookie) {
    return next();
  }

  // The request is performing a state-changing operation with ambient session cookies.
  // Validate double-submit CSRF token.
  const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
  const csrfHeader = req.headers['x-csrf-token'];

  if (!csrfCookie || !csrfHeader || typeof csrfHeader !== 'string') {
    return next(createError('Invalid or missing CSRF token.', 403, 'CSRF_INVALID'));
  }

  const matches =
    csrfCookie.length === csrfHeader.length &&
    crypto.timingSafeEqual(Buffer.from(csrfCookie), Buffer.from(csrfHeader));

  if (!matches) {
    return next(createError('Invalid or missing CSRF token.', 403, 'CSRF_INVALID'));
  }

  next();
}
