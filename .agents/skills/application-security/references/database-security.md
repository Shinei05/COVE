# Database Security

Use this guidance whenever interacting with SQL, NoSQL, ORMs, Supabase, Firebase, MongoDB, PostgreSQL, MySQL, or other persistent storage.

## Query Safety

Always use parameterized queries or ORM APIs.

Never build SQL using string concatenation.

Bad:

```text
SELECT * FROM users WHERE email = '${email}'
```

Good:

```text
SELECT * FROM users WHERE email = ?
```

## ORM Safety

ORMs reduce SQL injection risk but do not eliminate every database security issue.

Still validate:

- dynamic filters
- sort fields
- raw queries
- aggregation pipelines
- mass assignment

Avoid raw queries unless necessary.

## NoSQL Injection

Never insert unvalidated user input directly into query objects.

Example dangerous payload:

```json
{
  "$ne": null
}
```

Validate expected types before database use.

## Mass Assignment

Do not allow arbitrary request fields to update database models.

Bad:

```text
updateUser(req.body)
```

Prefer explicit fields:

```text
updateUser({
  displayName,
  avatar
})
```

## Least Privilege

Database users should have only the permissions they need.

Avoid using root or superuser credentials from the application.

Separate privileges where appropriate.

## Sensitive Data

Do not store sensitive information unless necessary.

Protect:

- password hashes
- authentication tokens
- personal information
- financial information
- API keys

Encrypt sensitive values at rest when required.

## Row-Level Security

If the platform supports RLS, use it where appropriate.

RLS should not replace application-level authorization blindly.

Verify policies for:

- SELECT
- INSERT
- UPDATE
- DELETE

Never assume "RLS enabled" automatically means the database is secure.

## Backups

Backups may contain sensitive production data.

Secure:

- backup storage
- access permissions
- retention policies
- encryption

## Migrations

Review migrations for accidental:

- destructive changes
- public exposure
- weak defaults
- missing constraints

## Security Review

Check for:

- SQL injection
- NoSQL injection
- weak RLS
- mass assignment
- excessive database privileges
- exposed database credentials
- insecure backups
