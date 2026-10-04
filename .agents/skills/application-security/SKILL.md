---
name: application-security
description: >
  Apply secure coding and application security practices when designing,
  implementing, reviewing, or modifying code involving authentication,
  authorization, user input, APIs, databases, file uploads, sessions,
  cryptography, secrets, or sensitive data.
---

# Application Security

Security is a first-class requirement.

Apply this skill whenever code interacts with:

- authentication
- authorization
- user-controlled input
- databases
- APIs
- sessions and cookies
- file uploads
- network requests
- secrets
- sensitive data
- cryptography
- access control

## Core Standards

Use the following as primary references:

- OWASP ASVS
- OWASP Top 10
- OWASP API Security Top 10
- principle of least privilege
- defense in depth
- secure-by-default configuration

## Development Workflow

Before implementing security-sensitive code:

1. Identify trust boundaries.
2. Identify attacker-controlled input.
3. Identify sensitive assets.
4. Determine authentication requirements.
5. Determine authorization requirements.
6. Validate and sanitize input appropriately.
7. Use secure framework APIs rather than custom security mechanisms.
8. Prevent secrets from being committed to source control.
9. Avoid exposing sensitive information in logs or errors.
10. Verify the implementation after changes.

## Reference Loading

Load the relevant reference files before implementing or reviewing security-sensitive code.

- Authentication, login, OAuth, sessions, password reset:
  `references/authentication.md`

- Roles, permissions, ownership, admin functionality:
  `references/authorization.md`

- REST APIs, GraphQL, webhooks, server endpoints:
  `references/api-security.md`

- SQL, MongoDB, Supabase, Prisma, Eloquent, database access:
  `references/database-security.md`

- File uploads, images, documents, object storage:
  `references/file-upload-security.md`

- Forms, request parameters, URLs, headers, user input:
  `references/input-validation.md`

- API keys, tokens, credentials, environment variables:
  `references/secrets-management.md`

Multiple references may be loaded when a task spans multiple security domains.

Only load references relevant to the current task.

## Security Review

Whenever modifying sensitive code, review for:

- authentication bypass
- authorization bypass
- IDOR
- SQL/NoSQL injection
- XSS
- CSRF
- SSRF
- path traversal
- command injection
- insecure deserialization
- secrets exposure
- weak session handling
- insecure CORS
- unsafe file upload
- excessive data exposure

## Final Verification

Before completing the task:

1. Re-read security-sensitive changes.
2. Check authorization separately from authentication.
3. Check all attacker-controlled inputs.
4. Check secrets and logging.
5. Check framework security defaults.
6. Run relevant tests when available.
7. Report significant security concerns to the user.
