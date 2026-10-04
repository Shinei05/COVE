# Secrets Management

Use this guidance whenever handling credentials, API keys, encryption keys, tokens, passwords, or service credentials.

## Never Hardcode Secrets

Never place secrets directly in source code.

Examples:

```text
API_KEY
DATABASE_PASSWORD
JWT_SECRET
OAUTH_CLIENT_SECRET
PRIVATE_KEY
SMTP_PASSWORD
```

Bad:

```text
const secret = "my-production-secret";
```

Use:

- environment variables
- deployment platform secrets
- secret managers

## Environment Files

Production secrets should not be committed.

Add sensitive files such as:

```text
.env
.env.local
.env.production
```

to `.gitignore` when appropriate.

Provide safe templates such as:

```text
.env.example
```

without real values.

## Client vs Server

Never expose server secrets to browser code.

Be careful with frameworks where prefixes intentionally expose variables.

Examples:

```text
NEXT_PUBLIC_
VITE_
PUBLIC_
```

Anything exposed to the client must be treated as public.

## Logging

Never log:

- passwords
- API keys
- authorization headers
- refresh tokens
- session IDs
- private keys

Redact sensitive values.

## Error Messages

Do not expose secrets in exceptions or API responses.

## Secret Rotation

Design systems so credentials can be rotated without rewriting the application.

Rotate secrets when:

- they are exposed
- an employee loses access
- a key is suspected compromised
- organizational policy requires it

## Git Exposure

If a secret is committed to Git:

deleting it from the latest commit is not enough.

Assume the secret is compromised.

Rotate or revoke it immediately.

Then remove it from repository history when appropriate.

## CI/CD

Store secrets in CI/CD secret storage.

Do not print them during builds.

Be careful with debug output.

## Cryptographic Keys

Use cryptographically secure generation.

Never create production secrets using predictable values.

## Security Review

Check for:

- hardcoded credentials
- committed `.env` files
- secrets exposed to frontend bundles
- secrets in logs
- secrets in URLs
- leaked CI/CD credentials
- weak or reused secrets
