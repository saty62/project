# EventVerse

A ticket marketplace for discovering live events, reserving seats and managing bookings. Administrators can publish events, edit details, add inventory and remove events from sale. Members can filter by name, venue, category, dates and price, then book or cancel from a phone or desktop.

**[12 API tests and 2 browser tests passed locally](reports/README.md)** · [HTTP contract](docs/api-contract.md) · [Transaction design](docs/data-model.md) · [Assessment checklist](docs/assessment-audit.md)

![Upcoming shows in the running application](docs/screens/discover.jpg)

## Run locally

Use Node 24, npm 11 and PostgreSQL 17. Run these commands in Bash from the repository root. Start with an empty local database named eventverse owned by your development account. Replace the example database URL with your local connection string. Never use a production database.

```bash
git clone https://github.com/saty62/project.git
cd project
export DATABASE_URL=postgresql://localhost:5432/eventverse
export JWT_SECRET=$(openssl rand -hex 32)
export DEMO_PASSWORD=$(openssl rand -hex 16)
npm ci
npm run build
(cd apps/api && ../../node_modules/.bin/prisma migrate deploy)
node apps/api/dist/seed.js
node apps/api/dist/server.js
```

Open [EventVerse](http://localhost:3001) or [Swagger UI](http://localhost:3001/api/docs). Express serves the built React app, including the registration page. For live frontend edits, keep that server running and run `npm run dev -w @eventverse/web` in another terminal. Vite proxies API calls to port 3001. Rebuild and restart after backend changes.

Use **user@example.test** or **admin@example.test** with the value of DEMO_PASSWORD from the first seed. To see that disposable password locally, run `printf '%s\n' "$DEMO_PASSWORD"` in the same shell before starting the server. The seed preserves existing accounts and inventory when repeated. It creates six upcoming events, including one sold out, and a past fixture. Public registration always creates a member. Sign in again after a page reload or 30 minutes.

### Docker Compose alternative

With Docker and Compose installed, run the commands below from the cloned repository. This starts a persistent database plus a combined API and frontend on the same local port. Use a fresh database volume for the first run. Keep the generated values in the same shell when restarting. This path was configured but Docker was unavailable in the final local test environment.

```bash
export PG_PASSWORD=$(openssl rand -hex 24)
export JWT_SECRET=$(openssl rand -hex 32)
export DEMO_PASSWORD=$(openssl rand -hex 16)
printf '%s\n' "$DEMO_PASSWORD"
docker compose up --build
```

## Try the main journey

1. Sign in as a member. Search for Jazz and book two tickets. Open **My bookings** to see the purchase total.
2. In a separate browser session, sign in as the admin. Change the price and add seats. The original purchase total stays fixed.
3. Cancel the reservation before the event begins. Return to Discover to see the restored seats. Removing a show from sale keeps its booking history and permits eligible cancellations.

<img src="docs/screens/tickets.jpg" width="300" alt="Mobile booking history showing two tickets and a cancellation control">

## How the inventory stays consistent

Express validates input with Zod. Login verifies bcrypt hashes. Protected routes check the signature, issuer, audience and expiry of a bearer JWT and load the user's current database role. React keeps the token in memory. The [market module](apps/api/src/modules/market) separates HTTP, transaction rules and Prisma operations.

A booking takes a PostgreSQL row lock on the event before reading the database clock and checking availability. The guarded decrement and booking insert share a transaction. The price snapshot uses decimal arithmetic. A second buyer waiting for the last ticket sees the committed stock. Only a confirmed booking owned by the caller can transition to cancelled and restore seats. A failed write rolls the transaction back.

## Verification

Use npm ci and a working Docker engine for Testcontainers, or set TEST_POSTGRES_URL to a disposable local PostgreSQL administrator connection on localhost or 127.0.0.1. Each test file receives its own temporary database. The test account needs database creation privileges. For an existing Chromium executable set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH instead of installing a browser.

```bash
npx playwright install chromium
npm run build
npm run typecheck
npm run lint
npm run coverage:api
npm run coverage:web
```

See the [test report](reports/README.md) for the actual run and coverage boundaries. The [original plan](PLAN.md) and historical test artifacts track earlier stages.

## My AI Usage

I used OpenAI Codex to work through the Incubyte brief, plan the schema, and implement and test the application. I initially asked for approval at each test and implementation stage. When I asked why the assessment was incomplete, Codex checked the source and found that registration was the only working API route. I then authorized continuous development with separate test and implementation commits.

Codex wrote substantial portions of the code, including the JWT checks, Prisma transactions, React screens, Playwright journeys, seed, CI configuration and documentation. It ran the checks and prepared the submission. OpenAI image generation supplied the original concert artwork. The screenshots above came from the running application.

**Workflow reflection.** A passing registration test made it easy to miss how little of the brief was covered. Checking the route list against the assignment exposed that gap. The most useful follow-up was to test a failure directly. For example, the booking test holds the event lock until both buyers are waiting, then checks both responses and the stored seat count. This gives stronger evidence than a successful booking in one browser. The main trade-off with continuous AI assistance was less manual review between changes, so the separate test commits and reproducible checks matter.

**Conversation records** · [Planning and registration](prompts/2026-12-12-codex.txt) · [Implementation and submission preparation](prompts/2026-12-13-codex.txt). The files use the brief's conversation-copy fallback where native exports were unavailable.
