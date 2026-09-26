# Validation and isolated API tests

## Local checks

From the repository root:

```sh
npm run typecheck
npm test
npm run build
```

From `server/`:

```sh
npm run generate
npm run typecheck
npm run test:safety
npm run test:integration
```

The integration command requires the explicit `TEST_DATABASE_URL` described below. It compiles the server before testing; there is no need to start the development server. `test:safety` needs no database. Vite bundling and TypeScript checking are separate checks; a successful bundle alone does not establish type correctness.

The root `npm test` command runs 13 workspace regression tests using Node and the actual TypeScript store with a controlled HTTP transport. They cover note coalescing, overlapping writes, failure/retry, deletion ordering, duplicate creates, persisted parent IDs, session isolation, resource loading failures, and sign-out flushing. They require no database. CI runs them after frontend type-checking. Browser checks against a disposable local HTTP fixture also verified failed note saves and board creates retain input, and successful retries show confirmed status/use persisted IDs. These checks do not substitute for the PostgreSQL API integration suite.

## Disposable PostgreSQL

Use a dedicated local database named `cove_test`. The harness rejects missing URLs, non-PostgreSQL URLs, non-loopback hosts, other database names, and query/fragment overrides. It does not fall back to `DATABASE_URL` or read test credentials from `.env`.

For example, if Docker is available, start a temporary instance on a separate local port:

```sh
docker run --rm --name cove-test-db -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=cove_test -p 127.0.0.1:55432:5432 -d postgres:16
```

Wait until `docker exec cove-test-db pg_isready -U postgres -d cove_test` reports that PostgreSQL accepts connections. Then, from `server/`, run:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:55432/cove_test'
npm run test:integration
```

For a POSIX shell:

```sh
TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:55432/cove_test npm run test:integration
```

Stop the disposable instance afterwards with `docker stop cove-test-db`. A locally installed PostgreSQL instance also works with a dedicated `cove_test` database and a role permitted to create/drop schemas. Do not route this connection to production through a local tunnel.

## Isolation, coverage, and cleanup

Each run generates a unique `cove_test_<random-id>` schema, applies checked-in Prisma migrations there, and starts the real Express application on an ephemeral loopback port. The harness explicitly sets its database URL, schema, test JWT secret, and environment before importing application modules. `src/app.ts` assembles the application without opening a listener; `src/index.ts` retains production/development startup.

The baseline checks real HTTP authentication, invalid-input responses, starter folder provisioning, note creation/update/read/delete, direct database persistence, and cross-user read/write/delete isolation. It keeps production middleware, including rate limiting, enabled.

The `finally` block closes the listener, disconnects the application client, drops only the generated schema, and verifies its removal. Assertions, setup failures, and cleanup failures return a nonzero exit code through Node's test runner. A forcibly terminated process cannot guarantee cleanup; discard the disposable database/container after an interrupted run.

Existing `scripts/test-*.mjs` scripts are legacy manual diagnostics. Some assume shared accounts or print results without assertions. They are not the isolated test suite and are not CI gates. Use the new commands above for validation; add future regression cases to the isolated suite.

## CI and deployment

The build job provides a disposable PostgreSQL 16 service, explicitly type-checks the frontend and backend, builds the frontend, generates Prisma Client, and runs the safety and API tests. Integration tests receive only the local service URL and need no production secrets.

The subsequent main-branch job still applies production migrations using repository secrets. Its hosting step is a labeled placeholder: passing this workflow does not deploy the application. Configure a real hosting deployment separately when a provider is selected.
