# Input Validation

Use this guidance whenever handling data supplied by users, APIs, files, forms, URLs, cookies, headers, or external services.

All external input is untrusted.

## Server-Side Validation

Always validate input on the server.

Frontend validation is useful for UX but is not a security control.

## Allowlist Validation

Prefer defining what is valid.

Example:

```text
role must be one of:
user
staff
admin
```

instead of attempting to identify every invalid value.

## Validate Type

Confirm that values have the expected type.

Examples:

- strings
- integers
- booleans
- arrays
- UUIDs
- dates
- email addresses

Do not rely on automatic type coercion.

## Validate Length

Apply reasonable maximum lengths.

Example:

```text
displayName: 1-100 characters
```

This can reduce abuse and resource exhaustion.

## Validate Structure

Use schemas where appropriate.

Examples:

```text
Zod
Joi
Valibot
JSON Schema
Laravel validation
```

## SQL Injection

Never concatenate user input into SQL.

Use parameterized queries.

## Command Injection

Never place untrusted input directly into shell commands.

Avoid shell execution where possible.

Prefer APIs over command-line calls.

## XSS

Escape output according to context.

Be careful when rendering:

- HTML
- URLs
- JavaScript
- CSS

Avoid APIs equivalent to:

```text
innerHTML
dangerouslySetInnerHTML
```

unless the content is sanitized.

## SSRF

When the server accepts URLs:

- restrict allowed protocols
- validate hosts
- block private/internal addresses where appropriate
- prevent access to metadata endpoints

## Path Traversal

Do not allow user-controlled paths to escape intended directories.

Reject input containing unsafe traversal sequences where appropriate.

## Deserialization

Avoid unsafe deserialization of untrusted data.

Never deserialize arbitrary objects that may execute code.

## Security Review

Check for:

- SQL injection
- NoSQL injection
- XSS
- command injection
- SSRF
- path traversal
- unsafe deserialization
- unexpected object fields
