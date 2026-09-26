# Deploying Cove

This guide describes the deployment supported by the current repository. Cove needs a static frontend, a long-running Node.js API, and PostgreSQL. There is no application hosting configured in this repo yet; choose hosts for the frontend and API before following the release steps.

Use a supported Node.js LTS release on both build hosts and the API host, and keep the versions consistent. The current GitHub workflow pins Node 20; update that pin before relying on it for a new production deployment.

## 1. Choose production URLs and a database

You need:

- A PostgreSQL database reachable from both the API host and the migration runner.
- An HTTPS URL for the frontend, for example `https://app.example.com`.
- An HTTPS URL for the API, for example `https://api.example.com`.
- A static host that serves the frontend's `dist/` directory and rewrites unknown page routes to `index.html`. Cove uses `BrowserRouter`, so a direct visit or refresh at `/notes` must load the app.
- A Node.js service that runs `server/dist/index.js` and forwards traffic to its `PORT`.

Do not use the root `npm run dev` or Vite's `preview` server as the production service. The root command is for local development; the deployed frontend is the built `dist/` directory.

## 2. Configure production environment variables

Configure these on the API host, using its secret/environment settings. See [`server/.env.example`](server/.env.example) for local examples. Do not commit real credentials or deploy a local `server/.env` with development values. Never copy secrets into the frontend build.

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | The port supplied by the API host, or `4000` if self-hosting |
| `DATABASE_URL` | PostgreSQL connection URI, including `?schema=public` (or the chosen production schema) |
| `DB_SCHEMA` | The same schema name as in `DATABASE_URL`, usually `public` |
| `JWT_SECRET` | A unique random secret of at least 32 characters; keep it stable across restarts and API instances |
| `JWT_EXPIRES_IN` | Optional; defaults to `7d` |
| `CORS_ORIGINS` | Exact frontend origin, such as `https://app.example.com`, with no trailing slash; comma-separate additional trusted origins |

`SUPABASE_URL` and `SUPABASE_SERVICE_KEY` are optional in the current server configuration. They do not enable persistent file uploads by themselves. Keep any service key on the API host only.

Set this **at frontend build time** on the static host:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | The public HTTPS API origin, such as `https://api.example.com`, with no trailing slash |

Vite embeds `VITE_API_URL` in the generated JavaScript. Rebuild the frontend if the API URL changes. Do not put database credentials, JWT secrets, or service keys in variables prefixed `VITE_`.

Generate a JWT secret locally, then copy its value into the API host's secret settings:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

## 3. Build and check the release

From the repository root:

```bash
npm ci --include=dev
npm run typecheck
npm test
npm run build
```

Then from `server/`:

```bash
npm ci --include=dev
npm run generate
npm run typecheck
npm run test:safety
npm run build
```

The isolated API integration suite needs its own test database; follow [`server/TESTING.md`](server/TESTING.md) if you run it before release. Do not point integration tests at production.

## 4. Apply database migrations

Back up the production database before deploying a release that changes its schema. Make sure the migration runner has the production `DATABASE_URL` and `DB_SCHEMA`, with matching schema names. From `server/` run:

```bash
npm run migrate:status
npm run migrate:deploy
```

Run `migrate:deploy` once per release, before starting code that needs the new schema. It applies committed pending migrations. Do **not** use `migrate:dev`, `db:push`, `prisma migrate reset`, or the development seed script against production. The seed script creates a known development account.

The existing [GitHub workflow](.github/workflows/ci.yml) already runs `migrate:deploy` on every push to `main` after CI passes, **if its production secrets are configured**. It does not deploy the API or frontend. Decide whether that workflow or your hosting release job owns migrations, and avoid two independent release sequences. Review the migration SQL and coordinate the API deployment before enabling the production secrets.

## 5. Deploy the API

Configure the API service with `server/` as its working directory. Its release commands are:

```bash
npm ci --include=dev
npm run generate
npm run build
npm start
```

The first three commands belong in the build/release phase; `npm start` is the long-running start command. The API requires a live database connection at startup. Set the host's health check to `GET /health`; a healthy response returns HTTP 200 and reports `database.status: "ok"`. A database failure returns HTTP 503.

Use HTTPS at the public API edge. The API's `CORS_ORIGINS` must include the exact deployed frontend origin. A request from any other browser origin is rejected.

## 6. Deploy the frontend

Configure the static host with the repository root as its working directory:

```bash
npm ci --include=dev
npm run build
```

Publish `dist/`. Set `VITE_API_URL` before the build, then configure an SPA fallback so paths such as `/calendar`, `/boards`, and `/notes` serve `index.html`. Use HTTPS for both frontend and API.

## 7. Verify the live app

1. Open `https://api.example.com/health` and confirm HTTP 200, the expected schema, and `database.status: "ok"`.
2. Open the frontend and check browser network requests go to the production API, not `localhost:4000`.
3. Register or sign in, create a note and card, refresh the page, and confirm they remain saved.
4. Open a nested frontend route directly in a new tab and refresh it; it should load rather than return 404.
5. Check the browser console and API logs for CORS, auth, and database errors.

## Current feature limits

- **Files and attachments:** Library files and card attachments currently use browser object URLs for their contents. File metadata may persist, but the bytes do not survive a reload or another device. Do not present file upload as durable until a storage bucket and upload/download flow are implemented.
- **AI:** The browser calls the user's configured Ollama endpoint directly. The default `http://localhost:11434` refers to **each visitor's computer**, not the deployed API server. A remote deployment therefore does not provide shared AI by default. Users need a reachable Ollama instance and compatible browser access, or the app needs a separately designed authenticated AI proxy. Do not expose an unauthenticated Ollama endpoint publicly.
- **Deployment automation:** `.github/workflows/ci.yml` builds and tests the app and can apply migrations, but its hosting step is a placeholder. Add the actual provider deploy step after choosing hosts.

## Subsequent releases and recovery

For each release: back up data when migrations change the schema, run CI, apply pending migrations once, deploy the API, deploy the frontend, then repeat the live checks. If only the UI changes, rebuild and deploy the frontend; if only API code changes, deploy the API. A frontend rollback can usually republish the previous `dist/` build. A database migration is not automatically reversible; use a reviewed forward-fix migration or restore a verified database backup when necessary.

Official references: [Vite static deployment](https://vite.dev/guide/static-deploy), [Vite environment variables](https://vite.dev/guide/env-and-mode), [Prisma production migrations](https://docs.prisma.io/docs/cli/migrate/deploy), [Node.js release status](https://nodejs.org/en/about/previous-releases).
