-- Server-side JWT revocation: every token carries the user's tokenVersion as `ver`.
-- Incrementing this column invalidates all previously issued tokens for that user.
ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;
