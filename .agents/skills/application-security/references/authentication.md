# Authentication Security

Use this guidance whenever implementing or reviewing login, registration, password reset, MFA, OAuth, sessions, or identity verification.

## Password Storage

Never store plaintext passwords.

Prefer:

- Argon2id
- bcrypt

Do not use:

- MD5
- SHA-1
- SHA-256 alone for password storage
- reversible encryption for passwords

Use framework-provided password hashing APIs whenever available.

## Login Security

Authentication endpoints should:

- use generic error messages
- avoid revealing whether an account exists
- rate-limit repeated login attempts
- protect against credential stuffing
- validate credentials server-side
- log suspicious authentication activity without logging passwords

Example safe response:

```text
Invalid email or password.
```

Avoid:

```text
No account exists for this email.
```

## Sessions

Prefer secure server-managed sessions or securely implemented token-based authentication.

For cookies:

- use `HttpOnly`
- use `Secure` in production
- use an appropriate `SameSite` setting
- rotate session identifiers after login
- invalidate sessions after logout
- invalidate sessions after password changes when appropriate

Never store sensitive authentication tokens in `localStorage` unless there is a strong architectural reason.

## Password Reset

Password reset tokens must:

- use cryptographically secure randomness
- expire after a short period
- be single-use
- not expose account existence unnecessarily
- be invalidated after successful reset

Never send a user's existing password by email.

## OAuth

For OAuth or OpenID Connect:

- validate `state`
- validate redirect URIs
- validate issuer and audience
- verify token signatures
- use PKCE where appropriate
- never trust identity information from the frontend without server verification

Do not expose OAuth client secrets in frontend code.

## MFA

When MFA is supported:

- protect enrollment
- require re-authentication for sensitive changes
- provide secure recovery mechanisms
- prevent MFA bypass through alternate login flows

## Security Review

Check for:

- account enumeration
- brute-force attacks
- credential stuffing
- session fixation
- weak password reset flows
- insecure cookies
- exposed tokens
- OAuth redirect abuse
- authentication bypasses
