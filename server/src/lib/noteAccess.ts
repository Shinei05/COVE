import { createHmac, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config';

export const NOTE_ACCESS_SECONDS = 10 * 60;
const secret = createHmac('sha256', config.JWT_SECRET).update('cove-note-access-v1').digest('hex');
const fingerprint = (value: string) => createHmac('sha256', secret).update(value).digest('hex');

export function issueNoteAccess(userId: string, noteId: string, passcodeHash: string, bearer: string) {
  const accessToken = jwt.sign({ purpose: 'note-access', userId, noteId,
    passcodeVersion: fingerprint(passcodeHash), session: fingerprint(bearer) }, secret,
    { expiresIn: NOTE_ACCESS_SECONDS });
  return { accessToken, expiresAt: Date.now() + NOTE_ACCESS_SECONDS * 1000 };
}

export function hasNoteAccess(token: string | undefined, userId: string, noteId: string,
  passcodeHash: string | null, bearer: string): boolean {
  if (!token || !passcodeHash) return false;
  try {
    const claims = jwt.verify(token, secret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    if (claims.purpose !== 'note-access' || claims.userId !== userId || claims.noteId !== noteId) return false;
    const expected = `${fingerprint(passcodeHash)}:${fingerprint(bearer)}`;
    const actual = `${claims.passcodeVersion}:${claims.session}`;
    return timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
  } catch { return false; }
}
