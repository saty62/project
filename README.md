# EventVerse

EventVerse is an Incubyte TDD assessment for an event marketplace. Attendees should be able to find upcoming events, reserve tickets and cancel their own bookings. Admins should manage events and inventory.

**Current review stage — registration form Green.** The working flow creates a regular account in PostgreSQL and confirms creation in the browser. Login, JWTs, event management, discovery and booking are missing. Registration still has server-side validation and error handling defects. Use disposable accounts on localhost only. This revision is unsuitable for deployment or submission.

[Assessment audit](docs/assessment-audit.md) · [Test results](reports/README.md) · [Plan](PLAN.md) · [Review process](AGENTS.md) · [Target HTTP contract](docs/api-contract.md) · [Data model](docs/data-model.md)

## Run locally

Use Node.js 24, npm 11, a running Docker engine with permission to pull images, Bash and OpenSSL. Run commands from the repository root. Linux with Node 24.22.3, npm 11.19.1, Docker 29.9.2 and PostgreSQL 17.12 was used for the audit. The app has no seed or admin account. It needs an empty development database. Keep secrets in the local shell.

### 1. Install and build both workspaces

```bash
npm ci
npm run build
```

The API build generates the Prisma client and compiles TypeScript into `apps/api/dist`. Vite writes the SPA to `apps/web/dist`. If npm warns about install scripts, review the package names with `npm install-scripts ls`. Avoid granting blanket permissions. The audit used the locked packages without changing the allow list.

### 2. Start PostgreSQL and Express in terminal A

This example creates a **disposable** local database. Stopping this container discards its data. For persistence, supply a private development PostgreSQL URL instead of running the Docker block.

```bash
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
docker run -d --rm --name eventverse-local \
  -e POSTGRES_PASSWORD -e POSTGRES_DB=eventverse \
  -p 127.0.0.1:54329:5432 postgres:17-alpine

until docker exec eventverse-local pg_isready -h 127.0.0.1 -U postgres -d eventverse
do
  sleep 1
done

export DATABASE_URL="postgresql://postgres:${POSTGRES_PASSWORD}@127.0.0.1:54329/eventverse"
unset POSTGRES_PASSWORD
```

Apply the migration and start the built app on the Vite proxy target. The current API exports an Express app factory and has no standalone launcher.

```bash
npm exec --workspace @eventverse/api -- prisma migrate deploy
node --input-type=module --eval 'import { createApp } from "./apps/api/dist/app.js"; createApp().listen(3001, "127.0.0.1")'
```

A quiet foreground process is expected. Keep `DATABASE_URL` out of frontend environment variables. No signing key is needed for registration.

### 3. Start Vite in terminal B

```bash
npm run dev --workspace @eventverse/web -- --host 127.0.0.1 --port 5173 --strictPort
```

Visit `http://127.0.0.1:5173/register`. The root also shows registration until discovery is available. Submit a new test email and a disposable password of at least 12 characters and at most 72 UTF-8 bytes. The form sends JSON to `POST /api/auth/register`. Vite proxies `/api` to Express on port 3001. A successful request shows **Account created**. No session is established.

To verify the role and count without displaying private data, use this command against the example database.

```bash
docker exec eventverse-local psql -U postgres -d eventverse \
  -c 'SELECT role, count(*) FROM users GROUP BY role'
```

Stop the two foreground processes with Ctrl+C. In terminal A, run `docker stop eventverse-local` if using the disposable container, then `unset DATABASE_URL`. To troubleshoot, check `docker info`, available ports 54329, 3001 and 5173, migration output and that the API process inherited the URL. An exact duplicate address currently produces a generic 500. A proxy connection refusal means the API listener is unavailable.

## Current application screenshots

These Chromium captures show the implemented registration flow before input. The form follows the system color scheme. Final marketplace screenshots are outstanding.

![Desktop registration with labelled email and password fields, light mode](docs/screenshots/register-1440.png)

[Mobile, dark mode at 390 px](docs/screenshots/register-390.png) · [Small screen, light mode at 320 px](docs/screenshots/register-320.png)

The [marketplace concept](docs/marketplace-concept.png) is generated design artwork with illustrative listings. It is separate from the running app and database.

## How the code fits together

- `apps/web/src/Registration.tsx` renders the labelled form, password visibility control, pending state, error alert and live confirmation. Vite serves React, Tailwind, Manrope and local artwork. The [shadcn/ui Input](https://ui.shadcn.com/r/styles/new-york-v4/input.json) is adapted for the form under its [MIT license](apps/web/src/components/ui/LICENSE.md). Icons come from Lucide.
- `apps/api/src/app.ts` composes Express and registers the single route. In `apps/api/src/modules/auth/`, the controller parses input with Zod, the service hashes the password using bcrypt and the repository writes via Prisma. The public response contains only `data.id`, `data.email` and `data.role`.
- `apps/api/prisma/` owns the user migration. The test-only tables in `apps/api/test/support/booking-fixture.sql` are absent from production migrations. The [transaction design](docs/data-model.md#inventory-and-transaction-boundaries) and [soft deletion policy](docs/data-model.md#event-deletion-policy) remain planned.
- `scripts/inspect-runtime.mjs` exercises the built app against an isolated PostgreSQL container. It records HTTP metadata, database counts, keyboard order, axe results and browser coverage without exporting passwords or tokens.

## Test and audit

Install Playwright Chromium after `npm ci` with `npm exec --workspace @eventverse/web -- playwright install chromium`. Alternatively set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to a compatible local Chromium binary. The audit used `/usr/bin/chromium`. Tests use disposable Docker databases and ephemeral loopback listeners. They require neither the manual development server nor a user-provided database.

| Command | Scope |
|---|---|
| `npm test` | API Vitest and Supertest suite |
| `npm run test:web` | Builds React and runs Playwright through Vitest with Express and PostgreSQL |
| `npm run test:all` | Both workspaces |
| `npm run coverage:api` and `npm run coverage:web` | Run each independently, including failures, with V8 summaries and JUnit XML |
| `npm run lint`, `npm run typecheck`, `npm run build` | ESLint, strict TypeScript checks, API and web builds |
| `npm run --silent audit:runtime` | After building, emit JSON observations and refresh the screenshots |

The [report](reports/README.md) distinguishes the passing registration cases, seven failing API cases and diagnostic observations. The event and booking tests intentionally remain at Red pending individual review. Do not skip or weaken them to produce a green build.

## My AI Usage

**Tools and scope.** OpenAI Codex worked from the supplied assessment and the user's directions. It drafted the plan, contract and schema, wrote tests and registration code, ran Docker, PostgreSQL and Playwright, investigated failures and produced these docs and reports. OpenAI image generation supplied the concert portrait and marketplace concept. Chromium produced the three application screenshots. No existing assessment implementation was used.

**Examples and impact.** The registration API test compares the returned ID with a migrated database row and verifies its private hash using bcrypt. The first frontend check initially timed out waiting for an empty landmark to be visible. Changing the harness to wait for attachment exposed the actual missing form. That failing assertion stayed in place through Green. For booking, the observer can see contending database sessions, but the two application requests both returned 404. Keeping that failure visible prevented a false claim of overselling protection.

**Workflow reflection.** Automation shortened the feedback loop across the browser, HTTP response and database. It also produced a misleadingly high API line percentage for a single endpoint. Comparing the route inventory with the PDF was essential. Switching features between reviews left two unfinished backend cycles. A useful interview topic is how to balance per-stage review with finishing one feature at a time. This records the observed workflow. The candidate's own reflection and interview preparation are still required before submission.

**Records.** The [visible session transcript](prompts/2026-12-12-codex.txt) uses the assessment's copy fallback. Verify it against any native export and include any sessions outside this workspace. The review rules require an AI co-author on every assisted commit. Preserve the original history, including failures.

## Submission status

The [public GitHub repository](https://github.com/saty62/project) contains the project history. The assessment is still in progress. No submission or deployment has been made. Review the [delivery checklist](docs/assessment-audit.md#process-and-delivery) before sending the repository link. For the alternative Git bundle option, substitute the candidate's full name for the filename below.

```bash
git status --short
git bundle create "Full Name.bundle" --all
git bundle verify "Full Name.bundle"
```

A bundle omits uncommitted files. Obtain the actual destination from the assessment sender before uploading. The supplied document contains the literal placeholder `[upload link]`.
