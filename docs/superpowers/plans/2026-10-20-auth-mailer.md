# Authentication & Verification Mailer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a production-ready, development-friendly mailer service using Nodemailer to send 6-digit verification codes for email verification and password changes.

**Architecture:** A centralized `mailer.ts` service in `server/src/lib/mailer.ts` that dynamically selects a secure SMTP transport when credentials are configured (for production and staging) or falls back to console logging / dev previews when credentials are absent (for local development and CI). Clean responsive HTML and text templates for email verification and password security codes. Integration into `server/src/routes/auth.ts`.

**Tech Stack:** Node.js, Express, TypeScript, Nodemailer, Zod, Pino logger.

**Spec:** Mailer for email verification codes and password changes.

## Global Constraints
- Must not break local development or CI if SMTP credentials are omitted from `.env`.
- Verification codes are 6-digit numeric codes with 15-minute validity.
- Sensitive email credentials (passwords, tokens) must never be logged.
- Must compile under `tsc --project tsconfig.json` with strict type checking.

## Review Focus
1. **Missing SMTP Credentials**: When no SMTP configuration exists, email dispatch must gracefully log the dev code via Pino logger without throwing an unhandled exception or crashing the server.
2. **Invalid Email Address**: Malformed recipient addresses must return an error without causing unhandled promise rejections.
3. **Template Rendering**: HTML emails must be responsive, modern, contain plain-text fallbacks, and clearly state expiration time.
4. **Rate Limiting / Timeout Protection**: SMTP transport must have connection timeouts configured so slow or hanging SMTP servers do not tie up request handlers.
5. **Security & Timing**: Verification tokens in DB remain SHA-256 hashed; raw codes are only sent in the email (and dev log in non-prod).

---

### Task 1: Scaffolding Dependencies & Configuration

**Files:**
- Modify: `server/package.json`
- Modify: `server/src/config.ts`
- Modify: `server/.env.example`

**Interfaces:**
- Produces: `env.SMTP_HOST`, `env.SMTP_PORT`, `env.SMTP_SECURE`, `env.SMTP_USER`, `env.SMTP_PASS`, `env.FROM_EMAIL`, `env.FROM_NAME` in `server/src/config.ts`.

- [ ] **Step 1: Install `nodemailer` and `@types/nodemailer` in `server`**
Run: `npm install nodemailer && npm install -D @types/nodemailer` inside `server/`.

- [ ] **Step 2: Add SMTP environment variables to `server/src/config.ts`**
Update `envSchema` in `server/src/config.ts` to include optional `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `FROM_EMAIL`, `FROM_NAME`.

- [ ] **Step 3: Document SMTP configuration in `server/.env.example`**
Add an annotated `# Mailer (SMTP)` section to `server/.env.example`.

- [ ] **Step 4: Verify typecheck passes**
Run: `npm run typecheck` in `server/`.
Expected: PASS.

---

### Task 2: Core Mailer Service & Templates

**Files:**
- Create: `server/src/lib/mailer.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface SendMailOptions {
    to: string;
    subject: string;
    text: string;
    html: string;
  }
  export function sendMail(options: SendMailOptions): Promise<{ sent: boolean; messageId?: string; previewUrl?: string | false }>;
  export function sendVerificationEmail(to: string, name: string, code: string): Promise<boolean>;
  export function sendPasswordSecurityEmail(to: string, name: string, code: string): Promise<boolean>;
  ```

- [ ] **Step 1: Implement `server/src/lib/mailer.ts`**
  - Read SMTP settings from `config`.
  - Set connection timeout (e.g., 5 seconds) to prevent hanging.
  - Create transport if `SMTP_HOST` and `SMTP_USER` exist.
  - If SMTP is not configured, fall back to dev mode: log verification code securely with `logger.info` and return `{ sent: true }`.
  - Implement HTML templates for verification code and password security code with Cove branding, expiration notes, and plain text fallbacks.

- [ ] **Step 2: Verify typecheck passes**
Run: `npm run typecheck` in `server/`.
Expected: PASS.

---

### Task 3: Unit Tests for Mailer Service

**Files:**
- Create: `server/tests/mailer.test.mjs`
- Modify: `server/package.json` (add `test:mailer` script)

- [ ] **Step 1: Write mailer test in `server/tests/mailer.test.mjs`**
Test that:
1. `sendVerificationEmail` formats subject, HTML with 6-digit code, and plain text.
2. In dev/test mode without SMTP configured, it logs the code and resolves successfully without throwing.
3. `sendPasswordSecurityEmail` includes the code and security warnings.

- [ ] **Step 2: Run test suite to verify it passes**
Run: `npm run build && node --test tests/mailer.test.mjs` inside `server/`.
Expected: PASS.

---

### Task 4: Integrate Mailer into Auth Routes

**Files:**
- Modify: `server/src/routes/auth.ts`

**Interfaces:**
- Consumes: `sendVerificationEmail`, `sendPasswordSecurityEmail` from `../lib/mailer`.

- [ ] **Step 1: Call `sendVerificationEmail` in `POST /auth/send-verification`**
  - When raw 6-digit code is generated, call `await sendVerificationEmail(user.email, user.name, rawCode)`.
  - Ensure any mailer failure is caught and handled gracefully (e.g. logging error without corrupting user state).

- [ ] **Step 2: Add password change verification / security alert in `POST /auth/change-password`**
  - When password is changed, send security confirmation email to `user.email`.

- [ ] **Step 3: Run existing server test suite**
Run: `npm run test:integration` or `npm test` in `server/`.
Expected: PASS.

---

### Task 5: End-to-End Verification & Verification Report

- [ ] **Step 1: Run full frontend and backend typechecks**
Run: `npm run typecheck` in root and `npm run typecheck` in `server/`.

- [ ] **Step 2: Run all backend and frontend unit tests**
Run: `npm test` in root and server tests in `server/`.

- [ ] **Step 3: Document configuration steps for user in final summary**
Explain how to configure Gmail App Password or Brevo/SendGrid in `server/.env` when they are ready for production.
