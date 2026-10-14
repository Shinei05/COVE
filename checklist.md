# Auth / Session Token Fixes — Checklist

Source: security review of JWT/session handling (2026-10-14).
Order: 🔴 High → 🟠 Medium → 🟡 Low. Suggested quick wins: **2, 4, 5**. Biggest payoff: **1**.

---

## 🔴 High

### 1. Server-side token revocation
Logout, password change, and email change currently leave old JWTs valid for up to 7 days.

- [x] Add `tokenVersion Int @default(0)` to `User` in `server/prisma/schema.prisma`
- [x] Create + apply migration (see `server/MIGRATIONS.md`)
- [x] `server/src/lib/jwt.ts`: add `ver: number` to `JwtPayload`; include it in `signToken`
- [x] `server/src/routes/auth.ts`: pass `ver: user.tokenVersion` on sign-up / sign-in
- [x] `server/src/middleware/auth.ts`: make `authenticateJWT` async, load the user's `tokenVersion` and reject with `401 TOKEN_EXPIRED` if missing user or `ver` mismatch
- [x] `POST /auth/change-password`: increment `tokenVersion`, return a fresh token for the current device
- [x] `PATCH /auth/profile`: increment `tokenVersion` when email changes, return a fresh token
- [x] Add `POST /auth/sign-out` (or `/auth/sign-out-all`) that increments `tokenVersion`
- [x] Web `src/contexts/SessionContext.tsx`: call sign-out endpoint in `signOut`; store refreshed tokens returned by password/email change
- [x] Mobile `mobile/src/contexts/session.tsx`: same as web
- [x] Tests: old token rejected after password change, email change, and sign-out

### 2. Stop logging verification codes
`server/src/routes/auth.ts` (≈L243) logs `{ email, code }` at info level in all environments.

- [x] Remove `code` from the log payload (or log it only when `NODE_ENV !== 'production'`)
- [x] Consider dropping/masking `email` in the log line (PII)
- [x] Grep logger calls for any other secrets (`code`, `token`, `password`, `passcode`)

### 3. Reduce XSS exposure of the web token (`localStorage`)
`src/lib/api.ts` stores the JWT in `localStorage['cove_token']`.

Pick one approach:
- [x] **Option A — HttpOnly cookie**
  - [x] Server sets `HttpOnly; Secure; SameSite=Lax|Strict` cookie on sign-in/up
  - [x] `authenticateJWT` reads cookie (keep Bearer for mobile)
  - [x] Add CSRF protection for state-changing routes
  - [x] Frontend uses `credentials: 'include'`, removes `localStorage` token code
- [ ] **Option B — Keep Bearer, shorten lifetime** (Skipped in favor of Option A)
  - [ ] Short-lived access token (e.g. 15 min) + rotating refresh token
  - [ ] Refresh endpoint + client auto-refresh on `TOKEN_EXPIRED`

Regardless of option:
- [x] Add `helmet` to `server/src/app.ts`
- [x] Add a strict Content-Security-Policy for the frontend (host config / meta tag)

---

## 🟠 Medium

### 4. Pin JWT algorithm and claims
- [x] `server/src/lib/jwt.ts` `verifyToken`: pass `{ algorithms: ['HS256'] }`
- [x] Add `issuer` / `audience` on sign and verify (e.g. `cove-api` / `cove-app`)

### 5. Narrow the strict auth rate limiter
`app.use('/auth', authLimiter, ...)` applies 10 req/15 min to `/auth/me`, `/profile`, etc.

- [ ] Remove `authLimiter` from the router mount in `server/src/app.ts`
- [ ] Apply it only to `POST /sign-in`, `/sign-up`, `/send-verification`, `/verify-email`
- [ ] Verify repeated page reloads (`GET /auth/me`) no longer hit 429

### 6. Configure `trust proxy`
- [ ] Add `TRUST_PROXY` env var to `server/src/config.ts` and `.env.example`
- [ ] `app.set('trust proxy', config.TRUST_PROXY)` in `server/src/app.ts`
- [ ] Document the correct value per host in `DEPLOYMENT.md`

### 7. Prevent sign-in timing enumeration
- [ ] In `POST /auth/sign-in`, when user is not found, run `bcrypt.compare` against a precomputed dummy hash before returning `INVALID_CREDENTIALS`

### 8. Per-account limit on verification attempts
- [ ] Add `verificationAttempts Int @default(0)` to `User` (+ migration)
- [ ] Increment on wrong code; after ~5 failures clear the code and require a new one
- [ ] Reset counter on new code issuance and on success
- [ ] Tests for lockout behavior

---

## 🟡 Low

### 9. Validate decoded JWT payload
- [ ] Parse `jwt.verify` result with a Zod schema (`sub: string`, `ver: number`, ...) instead of `as JwtPayload`

### 10. Remove stale `email` claim
- [ ] Drop `email` from `JwtPayload` / `signToken` (only `sub` is used), or ensure nothing relies on it

### 11. Distinguish token error types
- [ ] In `authenticateJWT`, return `TOKEN_EXPIRED` only for `TokenExpiredError`; use `TOKEN_INVALID` otherwise
- [ ] Update web/mobile clients to treat both as session end
- [ ] Log invalid-token events (without the token) for monitoring

### 12. Tighten CORS
- [ ] Remove `credentials: true` from `server/src/middleware/cors.ts` (unless Option A cookies are adopted)

---

## ✅ Final verification
- [ ] `npm run build` / type-check server and frontend
- [ ] Run `server/tests/api.test.mjs` and `server/tests/note-access.test.mjs`
- [ ] Manual: sign up → verify email → change password → old token rejected
- [ ] Manual: sign out on one device → token invalid on server
- [ ] Locked-note unlock still works after token refresh (note-access is bound to bearer fingerprint)
- [ ] Update `BACKEND_ROADMAP.md` / `TESTING.md` with the new behavior
