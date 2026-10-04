# Authorization Security

Use this guidance whenever handling roles, permissions, ownership, protected resources, or privileged actions.

Authentication answers:

"Who is the user?"

Authorization answers:

"Is this user allowed to perform this action?"

Never treat authentication alone as authorization.

## Server-Side Enforcement

Authorization must always be enforced on the server.

Frontend checks may improve UX but are not security controls.

Bad:

```text
Hide the delete button from normal users.
```

Good:

```text
Hide the delete button AND reject unauthorized delete requests server-side.
```

## Object-Level Authorization

Every request accessing a specific resource must verify that the authenticated user is authorized to access that resource.

Example:

```text
GET /api/documents/123
```

Do not assume that knowing ID `123` gives the user access to it.

Protect against IDOR / Broken Object Level Authorization.

## Role-Based Access Control

When using roles such as:

- user
- staff
- admin
- superAdmin

define permissions explicitly.

Prefer:

```text
canManageUsers
canDeletePosts
canViewAuditLogs
```

over scattered checks such as:

```text
if role === "admin"
```

when the application becomes complex.

## Least Privilege

Grant users and services only the permissions required.

Avoid broad permissions such as:

```text
admin can do everything
```

unless that is explicitly intended.

## Privileged Operations

Sensitive actions should require stronger checks.

Examples:

- changing email
- changing password
- deleting accounts
- modifying roles
- accessing financial data
- downloading private files

Consider requiring recent authentication.

## Prevent Privilege Escalation

Never allow users to control fields such as:

```text
role
isAdmin
permissions
accountType
verified
```

unless explicitly authorized.

Protect against mass assignment.

## Multi-Tenant Applications

Always scope database queries by tenant or organization.

Bad:

```text
findProject(projectId)
```

Better:

```text
findProject({
  projectId,
  organizationId: currentUser.organizationId
})
```

## Security Review

Check for:

- IDOR
- horizontal privilege escalation
- vertical privilege escalation
- missing server-side checks
- insecure role changes
- mass assignment
- tenant isolation failures
