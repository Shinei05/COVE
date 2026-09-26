import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: 'postgresql://test:test@localhost:5432/cove_test',
  DB_SCHEMA: 'test', JWT_SECRET: 'cove-note-access-test-secret-not-for-production' });
const require = createRequire(import.meta.url);
const { issueNoteAccess, hasNoteAccess, NOTE_ACCESS_SECONDS } = require('../dist/lib/noteAccess.js');
const { verifyToken } = require('../dist/lib/jwt.js');

test('note access is bound to user, note, login token, passcode version, and expiry', () => {
  const now = Date.now;
  const start = now();
  Date.now = () => start;
  try {
    const { accessToken, expiresAt } = issueNoteAccess('owner', 'note-1', 'hash-one', 'login-one');
    assert.equal(expiresAt, start + NOTE_ACCESS_SECONDS * 1000);
    assert.equal(hasNoteAccess(accessToken, 'owner', 'note-1', 'hash-one', 'login-one'), true);
    assert.equal(hasNoteAccess(accessToken, 'other', 'note-1', 'hash-one', 'login-one'), false);
    assert.equal(hasNoteAccess(accessToken, 'owner', 'note-2', 'hash-one', 'login-one'), false);
    assert.equal(hasNoteAccess(accessToken, 'owner', 'note-1', 'hash-one', 'login-two'), false);
    assert.equal(hasNoteAccess(accessToken, 'owner', 'note-1', 'hash-two', 'login-one'), false);
    assert.throws(() => verifyToken(accessToken), /invalid signature/);
    Date.now = () => start + (NOTE_ACCESS_SECONDS + 1) * 1000;
    assert.equal(hasNoteAccess(accessToken, 'owner', 'note-1', 'hash-one', 'login-one'), false);
  } finally { Date.now = now; }
});
