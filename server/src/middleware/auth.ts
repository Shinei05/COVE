import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../lib/jwt';
import { prisma } from '../db';
import { createError } from './errorHandler';

// Extend Express Request to carry the decoded token payload
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export async function authenticateJWT(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return next(createError('Missing or malformed Authorization header.', 401, 'UNAUTHORIZED'));
  }

  const token = header.slice(7);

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
  next();
}
