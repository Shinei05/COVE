# API Security

Use this guidance whenever creating or modifying REST APIs, GraphQL APIs, server actions, RPC endpoints, webhooks, or external integrations.

## Authentication

Sensitive endpoints must require authentication.

Public endpoints should be explicitly designed as public.

Never assume that an endpoint is protected because the frontend normally requires login.

## Authorization

Verify authorization for every protected operation.

Check:

- user identity
- resource ownership
- required role or permission
- tenant boundaries

## Input Validation

Validate:

- route parameters
- query parameters
- request bodies
- headers
- uploaded files

Reject unexpected fields when possible.

Use schemas such as:

- Zod
- Joi
- Valibot
- Laravel Form Requests
- framework-native validators

## Response Security

Return only the fields required by the client.

Avoid exposing:

- password hashes
- internal IDs when unnecessary
- secrets
- access tokens
- internal metadata
- private user information

Protect against excessive data exposure.

## Rate Limiting

Rate-limit sensitive endpoints such as:

- login
- registration
- password reset
- OTP verification
- search
- file uploads
- expensive AI endpoints

## CORS

Do not use:

```text
Access-Control-Allow-Origin: *
```

for authenticated APIs unless intentionally designed that way.

Restrict origins appropriately.

## Webhooks

Webhook endpoints should:

- verify signatures
- validate timestamps where supported
- prevent replay attacks
- validate payload structure
- use secrets stored securely

Never trust a webhook only because it came from a known URL.

## Error Handling

Avoid returning:

- stack traces
- SQL errors
- environment variables
- internal file paths
- secret values

Use safe error responses.

## Pagination

Paginate large collections.

Do not allow clients to request arbitrarily huge result sets.

## GraphQL

When using GraphQL:

- enforce authorization at resolver level
- limit query depth
- limit query complexity
- protect against expensive nested queries
- avoid unrestricted introspection in sensitive environments when appropriate

## Security Review

Check for:

- broken authentication
- broken object-level authorization
- excessive data exposure
- unrestricted resource consumption
- insecure CORS
- webhook spoofing
- injection
- mass assignment
