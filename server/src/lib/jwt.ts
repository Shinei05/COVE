import jwt from 'jsonwebtoken';
import { config } from '../config';

export interface JwtPayload {
  sub: string;   // user id
  email: string;
  ver: number;   // must match User.tokenVersion — bumping it revokes the token
  iat?: number;
  exp?: number;
}

export function signToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

/** Issue a session token for a user row (always embeds the current tokenVersion). */
export function signUserToken(user: { id: string; email: string; tokenVersion: number }): string {
  return signToken({ sub: user.id, email: user.email, ver: user.tokenVersion });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, config.JWT_SECRET) as JwtPayload;
}
