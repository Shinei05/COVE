import { CookieOptions, Response } from 'express';
import crypto from 'node:crypto';
import { config } from '../config';

export const SESSION_COOKIE_NAME = 'cove_session';
export const CSRF_COOKIE_NAME = 'cove_csrf';

export function getSessionCookieOptions(): CookieOptions {
  const isProd = config.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  };
}

export function getCsrfCookieOptions(): CookieOptions {
  const isProd = config.NODE_ENV === 'production';
  return {
    httpOnly: false, // Accessible to JavaScript so it can read and send in X-CSRF-Token header
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

/** Set both the HttpOnly session cookie and the client-readable CSRF cookie. */
export function setAuthCookies(res: Response, token: string): string {
  res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  const csrfToken = crypto.randomBytes(32).toString('hex');
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());
  return csrfToken;
}

/** Clear session and CSRF cookies on sign-out. */
export function clearAuthCookies(res: Response): void {
  const sessionOpts = getSessionCookieOptions();
  res.clearCookie(SESSION_COOKIE_NAME, { ...sessionOpts, maxAge: undefined });
  const csrfOpts = getCsrfCookieOptions();
  res.clearCookie(CSRF_COOKIE_NAME, { ...csrfOpts, maxAge: undefined });
}
