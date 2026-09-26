# Cove improvement workflow

Draft date: 2026-09-20

## Purpose and scope

Make the existing workspace dependable before expanding its feature set. This document proposes implementation steps and completion criteria; unchecked items are planned work, not completed changes.

**File storage is intentionally deferred because a suitable storage bucket/provider has not been selected.** Persisted document metadata and temporary browser file URLs are the current interim implementation. Bucket selection is an external dependency, not a prerequisite for the other improvements in this workflow. Existing documentation mentions Supabase Storage, but this draft does not assume that it will be the final choice.

This supplements [BACKEND_ROADMAP.md](BACKEND_ROADMAP.md). Its earlier completion labels describe the initial implementation; the work below addresses reliability and privacy gaps found during the codebase scan.

## Starting baseline

- Frontend production bundling passes, with a large-chunk warning.
- Backend TypeScript checking passes.
- Frontend TypeScript checking fails on unused imports and several substantive type errors.
- CI bundles the frontend but does not explicitly type-check it. Its deployment command is a placeholder after migrations.
- API smoke scripts exist under `server/scripts`, but were not executed against a live database during the scan.
- The working tree contains existing changes, including AI integration. Preserve them and establish the intended baseline before implementation.

## Sequence and dependencies

| Stage | Work | Dependency | Completion gate |
|---|---|---|---|
| 1 | Type checks and validation baseline | None | Frontend and backend checks pass in CI |
| 2 | Reliable mutations and autosave | Stage 1 | Failed saves are visible and recoverable |
| 3 | Locked-note protection | Can begin after Stage 1 | Protected content is withheld without unlock authorization |
| 4 | Atomic card–event operations | Stage 1; Stage 2 for UI handling | Failure and concurrent requests cannot leave broken links |
| 5 | Reliable AI execution | Stages 2–4 | Validated actions report actual persistence outcomes |
| 6 | Domain state extraction | Stage 2; preferably after Stage 5 | Smaller modules preserve established behavior |
| S | Durable file storage | Suitable provider/bucket selected | File contents survive reload and access is authorized |

Stages 2–6 can proceed while storage remains blocked. Add focused regression tests within each stage rather than postponing all testing until the end.

## Stage 1 — Establish a trustworthy validation baseline

Primary files: `package.json`, `tsconfig.json`, `.github/workflows/ci.yml`, frontend files reported by TypeScript.

- [x] Add an explicit frontend `typecheck` script using `tsc --noEmit`.
- [x] Fix AI action union access, icon component types, Vite environment types, stale demo account types, and unused imports/variables without weakening TypeScript settings.
- [x] Run frontend type-checking separately from the Vite build in CI.
- [x] Retain backend type-checking and Prisma client generation in CI.
- [x] Establish isolated API integration tests using a disposable PostgreSQL database or dedicated test schema. Never point tests at production data.
- [ ] Verify test failures produce a nonzero exit code and test records are cleaned up against a live disposable database. Cleanup and assertions are implemented; live verification is pending.
- [x] Document the actual local checks and distinguish migration execution from application deployment.

Acceptance criteria:

- [x] A separate frontend type-check command is required by CI before bundling.
- [x] Both TypeScript checks and the production build pass locally.
- [ ] An integration test creates and cleans up its own fixtures without affecting user data (live run pending).

Implementation evidence (2026-09-20): frontend and backend type checks pass, the production bundle passes with its existing size warning, and all three database-safety tests pass. The integration command builds the backend and exits nonzero when `TEST_DATABASE_URL` is missing, as intended. No local test database is configured and Docker/PostgreSQL tools were not found on PATH, so API assertions and schema cleanup have not yet been exercised against PostgreSQL. CI is configured with a disposable PostgreSQL service but has not been run from this checkout. See [server/TESTING.md](server/TESTING.md) for commands and database setup. Stage 1's implementation is in place; its live database acceptance gate remains open.

## Stage 2 — Make saves and mutations dependable

Primary files: `src/contexts/WorkspaceContext.tsx`, `src/lib/api.ts`, affected pages/editors, toast components.

- [x] Give mutation methods explicit asynchronous contracts: resolve with persisted records or reject with actionable errors.
- [x] Audit callers when changing those contracts; await creation before using server-assigned IDs in dependent operations.
- [x] Replace silent error catches with deliberate behavior: rollback, retain a retryable draft, or refresh authoritative state, depending on the operation.
- [x] Prevent stale rollback responses from overwriting newer successful edits.
- [x] Expose loading and failure states per affected resource; allow failed workspace loads to be retried.
- [x] Cancel or ignore requests from a previous session so delayed responses cannot repopulate state after logout or account changes.
- [x] Add note states such as `Saving`, `Saved`, and `Save failed`, preserving unsaved content for retry.
- [x] Coalesce pending note edits and serialize/version writes so older requests cannot overwrite newer content.
- [x] Handle pending autosave when switching notes, deleting a note, or signing out. Define recovery for interrupted sessions; browser shutdown cannot guarantee an async save finishes.
- [x] Keep drafts in memory within one account session; no note contents or passcodes are written to local draft storage.
- [x] Prevent accidental duplicate submissions while a mutation is pending.

Acceptance criteria:

- Simulated offline, validation-error, and server-error responses never produce a false saved state.
- Rapid note edits persist the newest intended content, including edits made while a previous save is in flight.
- Creating a parent and then a child uses the persisted parent ID.
- A delayed response from an old session cannot appear in the current workspace.
- Failed destructive operations leave the UI consistent with server state or clearly indicate reconciliation is needed.

Implementation evidence (2026-09-23): central session-scoped mutation ordering and note draft queues are implemented in `src/lib/workspaceStore.ts`; the React context exposes their asynchronous contracts. Creates/deletes update the UI only after server confirmation, while note edits stay responsive. Forms retain input on errors, dependent creates await real IDs, and AI execution stops on failed persistence. Resource load failures can be retried individually. Sign-out flushes notes and waits for queued operations; failure retains the session, and input is blocked during the attempt.

Validation: 13 workspace regression tests pass, along with frontend/backend type checks and the server safety tests. Browser verification against a disposable local HTTP fixture confirmed note failure/retry status and board creation failure/input retention followed by navigation to the persisted ID. This is not a live PostgreSQL integration run; Stage 1's database acceptance gate remains open.

Recovery limits: switching notes/pages retains session drafts; note/folder deletion first flushes affected drafts. Reload/close warns when work is unsaved, but crashes and forced shutdowns cannot recover in-memory drafts. Cross-tab/concurrent-device editing, server-side idempotency, and atomic cross-feature writes are not provided by this client queue. Requests have a 30-second timeout; after an ambiguous response, refresh saved data before repeating a create/delete. File storage still awaits bucket selection. Stage 3's locked-content access rules remain separate work.

## Stage 3 — Define and enforce locked-note protection

Primary files: `server/src/routes/notes.ts`, `src/components/notes/NoteEditor.tsx`, `src/lib/aiPrompt.ts`, note types and workspace loading.

Proposed behavior: locking requires passcode verification before note content can be read or changed. Unlocking for viewing is temporary; removing the lock is a separate explicit operation. This is application-level access control and does not imply encryption at rest or end-to-end encryption.

- [x] Define which metadata remains visible while locked, how long unlock authorization lasts, and when it is revoked.
- [x] Return only permitted metadata for locked notes in list responses; withhold HTML and checklist contents.
- [x] Enforce ownership plus unlock authorization on content reads and writes. Decide explicitly whether deletion needs passcode verification.
- [x] Separate temporary unlock from permanent lock removal, which currently share behavior.
- [x] Scope unlock authorization to the user and note; expire it and clear cached content on relock/logout.
- [x] Apply attempt limiting to passcode verification.
- [x] Exclude locked notes from global AI context by default, even if their contents are already cached.
- [x] Require an explicit note-level action to send protected content to AI after unlocking, with the configured destination made clear.
- [x] Avoid storing protected content in logs, error payloads, or unprotected draft caches.

Acceptance criteria:

- An authenticated list request cannot retrieve locked note contents.
- Incorrect or expired unlock authorization cannot read or edit protected content.
- Unlocking to view does not permanently remove protection.
- Global AI prompts contain no protected note contents.
- Tests cover cross-user access, incorrect passcodes, expiration, relocking, and AI exclusion.

Implementation evidence (2026-09-24): locked lists expose ID, folder, title, kind, pin state, lock state, and timestamps; title remains visible for navigation. HTML and checklist items are omitted. A passcode grants 10-minute access to one note for one user and login token. It expires, ends on manual relock/sign-out, and is invalidated by passcode removal/replacement. Protected-note deletion requires temporary access; folder deletion is refused while it contains protected notes. The browser keeps unlock tokens and protected content only in session memory. Passcode verification is limited to five attempts per IP per 15 minutes. Each protected-note AI action asks before sending its content to the configured Ollama URL. This is access control, not database encryption.

Validation: frontend/backend type checks, 16 frontend tests, the protected-note token test, database-safety tests, and the production bundle pass. API integration assertions now cover list redaction, ownership, wrong passcodes, protected edits/deletion, separate lock removal, and token revocation on relock. Those HTTP assertions remain unexecuted locally because no disposable PostgreSQL database is configured; CI runs them with its PostgreSQL service. The pre-existing Stage 1 live-database gate remains open.

## Stage 4 — Make card–event relationships consistent

Primary files: `server/src/routes/cards.ts`, `server/src/routes/events.ts`, parent deletion routes, `server/prisma/schema.prisma`, `server/scripts/test-crosslink.mjs`.

- [x] Create the event and write the card's event ID inside one complete transaction.
- [x] Make linked title/date propagation, unlinking, and deletion atomic where multiple records change.
- [x] Define concurrent link behavior and enforce the intended one-to-one relationship with appropriate database constraints and transaction/conflict handling.
- [x] Prevent general patch endpoints from assigning arbitrary link IDs outside the validated linking operation.
- [x] Verify ownership of both sides of every relationship operation.
- [x] Audit board, column, and calendar deletion paths for dangling counterpart IDs.
- [x] Return authoritative changed records so the frontend can reconcile both domains together.

Acceptance criteria:

- An injected failure between writes leaves neither a partial link nor an orphan event.
- Concurrent link requests cannot create multiple linked events for one card.
- Updating or deleting either side preserves the documented relationship behavior.
- Deleting parent containers leaves no dangling cross-feature references.
- Cross-user IDs are rejected.

Implementation evidence (2026-09-24): link creation now locks the card and writes both directions in one serializable transaction, retrying serialization conflicts. A concurrent second request sees the established link and receives `409`. Nullable unique indexes enforce one-to-one references. The migration clears legacy dangling, one-sided, or cross-user soft links before adding those indexes. Card/event updates, unlinking, direct deletion, and board/column/calendar cascades update counterpart IDs in the same transaction. General card and event endpoints reject direct link-ID assignment. Changed counterpart records or link-clearing patches are returned and applied to the frontend workspace store. Clearing a card due date leaves the existing calendar event scheduled; changing a non-null due date moves the event while preserving its times of day.

Validation: Prisma schema generation and validation, frontend/backend type checks, backend build, and 18 frontend tests pass. The disposable-database API test now asserts concurrent requests, cross-user rejection, direct link-ID rejection, propagation, all deletion paths, and rollback after injected link and propagation failures. These PostgreSQL assertions have not been executed locally because no disposable database is configured; CI runs them against its PostgreSQL service. Applying the new migration and executing the integration test are the remaining Stage 4 validation gates.

## Stage 5 — Make AI actions verifiable

Primary files: `src/lib/aiPrompt.ts`, `src/types/ai.ts`, `src/contexts/AiContext.tsx`, `src/components/ai/AiCommandBar.tsx`, note transformation utilities.

- [x] Validate AI responses with runtime schemas for every action, including required fields, dates, and referenced IDs. Filtering action type names alone is insufficient.
- [x] Keep the editable preview and explicit confirmation before executing changes.
- [x] Await persistence and show per-action pending, successful, or failed results.
- [x] Execute dependent actions in order using returned records, including actual board and column IDs.
- [x] Stop dependent actions when their prerequisite fails; report partial completion accurately.
- [x] Define safe retry behavior so retrying failed actions does not repeat already successful creates or deletes.
- [x] Use the user's selected time zone when creating events rather than hard-coding UTC.
- [x] Add request timeout/cancellation and prevent results from a closed or superseded request from updating the active UI.
- [x] Sanitize generated HTML before insertion and escape plain-text responses converted into HTML. Apply the same content boundary to pasted/imported rich text.
- [x] Apply Stage 3's protected-note exclusions to every relevant prompt builder.

Acceptance criteria:

- Malformed actions are rejected before execution.
- Creating a board with initial cards persists the complete intended result.
- One failed action produces an accurate partial-result view and a safe retry path.
- A successful AI response is not labeled as a successful save until the API confirms persistence.
- Generated note content cannot introduce executable markup into the editor.

Implementation evidence (2026-09-25): all proposed actions are validated as structured data against their required fields, valid dates, URLs, and current workspace IDs before preview and again after edits before execution. The command bar awaits each save and shows pending, saving, successful, failed, and skipped results. A retry skips acknowledged successes. Board creation retains its saved board ID and completed-card indexes so a partial failure resumes with the persisted columns and cards. AI-created events use the selected zone, and Ollama requests have timeouts and cancellation guards. Generated rich text, existing editor content, paste, and drop input pass through the same HTML allowlist; plain-text-to-HTML paths escape markup. Locked notes remain excluded from global prompts, while direct protected-note actions require an explicit disclosure confirmation. Focused tests cover malformed actions, protected references, persisted board IDs, partial retry, time zone, and text escaping.

Validation: frontend typecheck, 23 frontend tests, targeted lint, and production build pass. A live Ollama request was not run locally. The repository-wide lint command still reports existing server lint errors unrelated to this stage. Retries skip operations whose success was acknowledged. When a create fails without a definitive client-error response, automatic retry is withheld because a connection loss after a server commit could otherwise duplicate it; the UI asks the user to inspect the workspace first. Delete previews now resolve names and details from saved workspace records, so generic model-generated labels cannot hide which card or other item will be removed.

## Stage 6 — Reduce state-management coupling

Primary files: `src/contexts/WorkspaceContext.tsx`, domain hooks/modules, consuming pages.

- [ ] Extract one domain at a time: notes, bookmarks/library, boards/cards, then calendars as appropriate.
- [ ] Separate HTTP operations from UI state and expose consistent loading, mutation, and error contracts.
- [ ] Keep cross-domain reconciliation explicit for linked cards and events.
- [ ] Preserve the existing consumer interface temporarily where that reduces migration risk.
- [ ] Consider a server-state library only if it materially simplifies caching, invalidation, and retries; a new dependency is not a requirement.
- [ ] Assess route-level code splitting after correctness work, using the current bundle warning as a measurement baseline.

Acceptance criteria:

- Each extracted domain can be maintained without editing unrelated data logic.
- Mutation, autosave, privacy, and cross-link regression tests continue to pass.
- State changes do not cause unnecessary reloads of the entire workspace.

## Storage track — Resume when a suitable bucket is available

Status: **Blocked on provider/bucket selection.** This is an acknowledged infrastructure dependency. No provider purchase, bucket provisioning, or upload implementation is implied by this draft.

### Work possible before selection

- [ ] Make the interim UI clear: file previews are temporary and file contents are not yet uploaded to durable storage.
- [ ] Handle metadata records with unavailable file contents without presenting a broken download as a working file.
- [ ] Revoke browser object URLs when their previews are no longer used.
- [ ] Record selection requirements: private access, expected capacity, maximum file size, region, recurring/storage/egress costs, upload support, and deletion lifecycle.
- [ ] Sketch the application-facing storage contract without building an unused provider abstraction.

### Work after selection

- [ ] Record the provider decision and provision development/test storage separately from production.
- [ ] Store durable object keys and metadata; generate authorized access URLs when needed rather than persisting expiring signed URLs as the source of truth.
- [ ] Implement authenticated uploads for library documents and card attachments, with size/type limits, progress, cancellation, and retry handling.
- [ ] Keep storage credentials on the server and authorize every upload/download/delete against ownership.
- [ ] Handle partial failures between object storage and database writes with cleanup or reconciliation; these systems do not share a database transaction.
- [ ] Implement deletion cleanup and expired-link refresh.
- [ ] Provide a re-upload path for existing metadata-only records. Browser files from ended sessions cannot be recovered from metadata alone.

Acceptance criteria:

- Uploaded files reopen after reload and in a fresh browser session.
- Another user's object cannot be downloaded, replaced, or deleted.
- Failed or canceled uploads do not leave permanent orphan objects or misleading document records.
- Expired access URLs can be refreshed through an authorized request.

## Workflow for each implementation slice

1. Select one unchecked outcome and identify affected callers, API contracts, and data migrations.
2. Reproduce the current behavior and define the expected failure behavior before editing.
3. Implement a bounded change, preserving unrelated work already in the checkout.
4. Add focused tests for meaningful failure paths and domain invariants.
5. Run frontend/backend type checks, the production build, and relevant integration tests.
6. Manually exercise the affected flow, including at least one failed request where persistence is involved.
7. Record evidence, remaining limitations, and migration requirements; then check off the completed items here.

Suggested first slice: Stage 1's frontend type-check fixes and CI enforcement, followed by note autosave reliability in Stage 2. Durable storage remains a separate track until a suitable bucket is selected.
