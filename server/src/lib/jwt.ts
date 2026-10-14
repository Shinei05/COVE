import jwt from 'jsonwebtoken';
import { config } from '../config';

export const JWT_ISSUER = 'cove-api';
export const JWT_AUDIENCE = 'cove-app';

export interface JwtPayload {
  sub: string;   // user id
  email: string;
  ver: number;   // must match User.tokenVersion — bumping it revokes the token
  iss?: string;
  aud?: string;
  iat?: number;
  exp?: number;
}

export function signToken(payload: Omit<JwtPayload, 'iat' | 'exp' | 'iss' | 'aud'>): string {
  return jwt.sign(payload, config.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: config.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

/** Issue a session token for a user row (always embeds the current tokenVersion). */
export function signUserToken(user: { id: string; email: string; tokenVersion: number }): string {
  return signToken({ sub: user.id, email: user.email, ver: user.tokenVersion });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, config.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  }) as JwtPayload;
}
