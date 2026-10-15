import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../lib/jwt';
import { prisma } from '../db';
import { createError } from './errorHandler';
import { SESSION_COOKIE_NAME } from './cookies';

// Extend Express Request to carry the decoded token payload and raw token
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      token?: string;
    }
  }
}

export async function authenticateJWT(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  let token: string | undefined;

  if (header && header.startsWith('Bearer ')) {
    token = header.slice(7);
  } else if (req.cookies && req.cookies[SESSION_COOKIE_NAME]) {
    token = req.cookies[SESSION_COOKIE_NAME];
  }

  if (!token) {
    return next(createError('Missing or malformed Authorization header or session cookie.', 401, 'UNAUTHORIZED'));
  }

  let payload: JwtPayload;
  try {
    payload = verifyToken(token);
  } catch {
    return next(createError('Token is invalid or has expired.', 401, 'TOKEN_EXPIRED'));
  }

  try {
    // Server-side revocation: the token's version must match the user's current
    // tokenVersion. Tokens issued before versioning (no `ver`) are rejected.
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { tokenVersion: true },
    });
    if (!user || typeof payload.ver !== 'number' || payload.ver !== user.tokenVersion) {
      return next(createError('Token is invalid or has expired.', 401, 'TOKEN_EXPIRED'));
    }
  } catch (err) {
    return next(err);
  }

  req.user = payload;
  req.token = token;
  next();
}
