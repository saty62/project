# EventVerse assessment plan

**Stage 0 · Planning only · Awaiting review.** No implementation, migrations, test runs, commits or approvals are claimed. The first permitted behavior after approval would be the **Red** for registration. The working rules are in [AGENTS.md](AGENTS.md).

| Review item | Where to look |
|---|---|
| Required behavior, design and delivery order | [Checklist](#requirements-checklist) · [Architecture](#architecture) · [Test strategy](#test-strategy) · [Milestones](#implementation-milestones) |
| Tables, constraints and concurrency | [Database schema and transaction rules](docs/data-model.md) |
| Methods, permissions, payloads, status codes and filters | [API contract](docs/api-contract.md) |

**Source.** Incubyte, *TDD Kata: Event Ticket Booking System*, four pages. The Drive file is named *Event Ticket Booking System Incubyte Assessment.pdf* and its embedded title is `output`. Pages 1–2 cover the product and engineering practices. Pages 3–4 cover Git, AI records and submission. The source file's SHA-256 is `ccd6799dd88f1c8dfdbfd058e3951bba6521731338df29fc51dda96fc094a409`.

## Requirements checklist

Unchecked boxes represent future acceptance checks. API IDs correspond to the contract. M numbers identify the milestone where evidence should be available.

### Assessment · Backend and business rules · pp. 1–2

- [ ] **M1–2 · A1, A2** — Build a Node.js/TypeScript REST API with Express, persistent PostgreSQL and token authentication. Register and log in. Protect every event and booking operation, including list and search.
- [ ] **M3 · E1, E4, E5, B2** — Only admins can create, update or delete events and add seats. Each event has a unique ID, unique event code, name, venue, category, start date and time, ticket price and seats available. Reject duplicate codes clearly on both creation and update. Seat additions increase inventory by exactly the requested amount.
- [ ] **M4 · E2, E3** — List all upcoming events. Search by name, venue, category, date range and price range, separately and in combination.
- [ ] **M5 · B1** — Accept a whole number of tickets of at least one up to availability. Reject invalid requests clearly without changing stock. Never book an event that has started. Decrease seats by the accepted quantity.
- [ ] **M5–6 · B1, B3** — Persist user, event, quantity, total at purchase price, booking instant and confirmed or cancelled status. List only the current user's bookings. Price edits cannot rewrite history.
- [ ] **M6 · B4** — Only the original user can cancel before the event starts. Mark it cancelled and return exactly its tickets. A second cancellation cannot change inventory.

### Assessment · React SPA · p. 2

- [ ] **M7** — Use React, HTML5, CSS3 and Tailwind for a responsive, polished SPA with registration, login, an upcoming dashboard and every search filter.
- [ ] **M7** — Provide a Book button on each event and a ticket quantity chooser. Disable booking when sold out or started, including when the page stays open past the start.
- [ ] **M7** — Show personal history in My Bookings with Cancel available only for eligible bookings. Include admin forms for create, edit, delete and adding seats.

### Assessment · Process and submission · pp. 2–4

- [ ] **M1 onward** — Use a fresh Git repository. Its actual first commit must follow receipt of this assessment. Create original work, with no reused kata or copied submission. Use frequent, descriptive commits that show genuine Red, Green and Refactor steps, especially on the backend.
- [ ] **Every milestone** — Write tests before behavior. Aim for high, meaningful coverage. Apply SOLID principles, readable names and comments explaining important design decisions. Preserve actual evidence and disclose failures.
- [ ] **Every assisted commit** — Describe AI help accurately and place two empty lines before the co-author trailer. For Codex use `Co-authored-by: OpenAI Codex <AI@users.noreply.github.com>`. Check the stored message, including for planning and test commits.
- [ ] **All sessions** — Keep original unedited exports or authorized public links for every AI session in root `prompts/`, starting with planning. Where export or storage is unavailable, copy the full conversation verbatim and name the tool. Only credentials, personal information and local paths may be redacted. No summaries or conversions.
- [ ] **M8** — Deliver a README explaining the project and local backend and frontend setup, actual application screenshots, and a detailed **My AI Usage** section naming tools, real uses and a personal reflection on workflow. Prepare to discuss that assistance in the interview.
- [ ] **M8** — Include the actual test suite report. Audit tracked files, histories, staged content and secrets. Choose a public GitHub link or a private Git bundle. For a bundle, commit all intended files, create it with `git bundle create <your-full-name>.bundle --all`, verify with `git bundle verify <your-full-name>.bundle` and use the assessment upload destination. Substitute the real name. The supplied PDF contains only the text `[upload link]`.
- [ ] **Optional** — A deployed live application link earns extra credit. Publishing needs a separate decision and is outside this planning stage.

### Additional requirements from the project brief

- [ ] **M1–8** — Keep a modular monolith with controllers, services and database access separated. Use the prescribed stack below. Pause for approval between stages. Never fabricate results or commit secrets.
- [ ] **M2–6** — Enforce secure roles, validation and consistent errors. Demonstrate atomic booking and cancellation under contention and rollback against real PostgreSQL.
- [ ] **M7** — Demonstrate keyboard and mobile usability, accessible forms, feedback and dialogs.
- [ ] **M1–8** — Provide Docker setup, safe seed data, Swagger UI, GitHub Actions and comprehensive operating and testing documentation.

## Architecture

Use a single API deployment and one transactional database. The SPA consumes the same JSON contract as the API tests. A booking can update inventory and create its record in one transaction without a second service or queue.

```text
React SPA  ── JSON / Bearer ──►  Express router
                                  │ authentication, roles, Zod
                                  ▼
                               Controller  ──►  Service  ──►  Repository
                                  │                │              │
                               HTTP errors    transaction      Prisma
                                                                  │
                                                              PostgreSQL
```

| Planned area | Responsibilities |
|---|---|
| `apps/api/src/modules/auth` | Registration, login, password hashing, token issue and verification, account lookup |
| `apps/api/src/modules/events` | Admin changes, discovery, filtering and inventory operations. Expose a narrow transaction-aware inventory interface for bookings |
| `apps/api/src/modules/bookings` | Purchase, immutable pricing, personal history and cancellation. Its service opens one transaction and passes the same client to inventory and booking repositories |
| `apps/api/src/shared` and `apps/api/prisma` | Composed dependencies, configuration, error mapping, request IDs, transaction adapter, schema, migrations and development seed |
| `apps/web/src` | React, TypeScript and Vite. Feature folders for auth, discovery, bookings and admin. Shared Tailwind CSS and shadcn/ui components, typed HTTP client and session state |
| `packages/contracts` | Transport-only Zod schemas and inferred TypeScript types. Generate OpenAPI schemas and supply endpoint descriptions and examples. Keep Prisma and secrets out of the browser |
| `e2e/`, `docs/`, `prompts/`, `.github/workflows/` | Playwright journeys, architecture and operation guides, original session records and CI |

Controllers handle transport only. Services receive trusted identities and validated values, enforce business rules and choose transaction boundaries. Repositories handle queries and database error translation. Route middleware checks admin access and services enforce permission and ownership where the resource is used. Central error handling maps domain failures to the contract. No controller directly mutates inventory.

**Security.** Default registration to USER and reject role injection. Provision admins only through a controlled local seed. Use salted bcrypt with a calibrated work factor, generic login errors and authentication throttling. Verify a short-lived JWT's allowed algorithm, signature, issuer, audience, subject and expiry. Load the current account and role. Keep the access token in memory and clear it on logout or expiry. Restrict origins, use TLS for deployment, validate configuration on startup and redact sensitive fields. Parameterize all queries. Keep credentials and signing material out of version control, reports and screenshots.

**Interface.** Start with an upcoming event grid showing time, venue, category, price and remaining stock. Use clear sold-out and started labels, a filter panel that collapses on mobile, and an accessible booking dialog with quantity and total. Show original totals and statuses in My Bookings. Use confirmation dialogs for cancellations and deletions. Provide labeled inputs, visible keyboard focus, focus return, sufficient contrast, live feedback, loading, empty, retry and conflict states. On a stock conflict, refresh inventory and let the user choose again. Recheck eligibility at the start time and on tab focus. Server checks remain authoritative.

**Operations.** Plan Dockerfiles and Compose services for web, API and PostgreSQL with a persistent local volume, readiness checks and a migration step. Seed disposable local users of both roles and future, sold-out and past fixtures without stored secrets. Make repeat runs safe. Serve Swagger UI at `/api/docs` and OpenAPI at `/api/openapi.json` as documentation resources. GitHub Actions will use isolated PostgreSQL, locked installs, migrations, type and lint checks, tests, builds and retained reports. Keep release evidence tied to the tested revision.

## Test strategy

Start with one externally visible behavior at a time. Each test must first fail for the intended reason. For every Red, Green and Refactor, present the command, exit status, relevant output, changed files and next proposed step, then **stop for review**. Retain evidence of failed attempts. The following cases are planned, with no results yet.

| Layer | Tool and boundary | What to demonstrate |
|---|---|---|
| Domain and validation | Vitest with controlled time and example tables | Count boundaries, UTC offset equivalence, exact start cutoff, decimal multiplication, validation and authorization decisions |
| HTTP and persistence | Vitest + Supertest against Express, migrated PostgreSQL and Prisma | All 11 contracts, validation envelopes, roles, durable state, rollback, search and real database constraints |
| Components | Vitest + React Testing Library using roles and accessible names | Keyboard and form behavior, filters, timers, dialogs, disabled states, role-specific controls and recovery after errors |
| End to end | Playwright against the built SPA, API and isolated PostgreSQL | Member and admin journeys, two independent users, narrow mobile and desktop layouts and visible feedback. Review keyboard focus, zoom, contrast and screen reader output manually as well |
| Delivery | GitHub Actions and clean Docker setup | Repeatable install, migration, seed, checks, build, API and browser runs, documented endpoints and real artifacts |

### Acceptance cases

| IDs | Positive and negative cases |
|---|---|
| A1, A2 | Registration persists one USER with a verifiable bcrypt hash and no leaked password or digest. Reject role injection, invalid data, duplicate normalized email including a race, and bad login. Test expiry, bad signature, issuer, audience and role changes. Check 401 for each protected route and 403 for all four admin actions as a member. |
| E1, E4, E5, B2 | Create with zero and positive seats. Edit with the same code, reject another event's code on create and update, and exercise concurrent unique writes. Check unchanged data on conflict. Add seats exactly, reject zero, fractions, negatives and overflow. Delete, verify disappearance, history and subsequent access. |
| E2, E3 | Include all future events, including sold out. Exclude past, exact-start and deleted events. Exercise each filter, combinations, inclusive prices, date edges, timezone conversions, no results and invalid ranges. |
| B1 | Buy one, several and exactly the remainder. Reject missing, null, string, boolean, zero, fractional, negative, excessive, sold-out and started requests. Inspect both tables after each rejection. Check the stored instant, owner, quantity, exact price and confirmed status. Reprice and verify the original total. |
| B3, B4 | Verify an empty list, newest-first history, both statuses and isolation between users. Deny a foreign user including an admin. Test missing IDs, just before start, at start, after start, repeated cancellation and restoration of every ticket once. |
| SPA | Register, log in, filter, choose a quantity, book and cancel. Verify history and stock after each action. Exercise a stale last-seat view, a clock passing the start, validation errors, session expiry and the four admin workflows. |

### PostgreSQL concurrency checks

Use a separate migrated test database per worker or serialize these suites with isolated fixtures. Commit fixture data before starting independent connections. Never wrap both contenders in a shared test transaction. Use a coordination barrier and, where needed, a third connection holding the event row until contenders are waiting. Confirm overlap with bounded waits, release the lock and inspect committed rows from another connection. Avoid sleep-based guesses. Keep cleanup scoped to disposable test resources.

| Concurrent scenario | Required observation |
|---|---|
| Two buyers for the last seat | One 201 and one 409, exactly one confirmed ticket, zero available |
| Two cancellations of one three-ticket booking | One 200 and one 409, one transition, exactly three seats returned |
| Add seats, book and cancel on one event | No lost increments. Available seats plus all confirmed tickets equal capacity after settlement |
| Purchase racing a price edit | Stored unit price and total correspond to one committed price, never a mixture |
| Booking or cancellation blocked until start | A write that becomes ineligible while waiting fails without inventory changes |
| Failure after decrement or after cancellation transition | Force a downstream failure within a real transaction. Verify both tables rolled back |

At Green run the focused test and regressions. At Refactor rerun relevant suites and static checks. Before submission run the full suite from a clean setup. Record the revision, environment, exact commands, pass, fail and skip counts, measured coverage and known gaps. Keep Vitest and Playwright reports, with sensitive traces excluded. The assessment requests high meaningful coverage without specifying a numeric threshold.

## Implementation milestones

Each milestone contains small, individually reviewed cycles. Approval of the plan permits only the first Red. Approval of a stage permits only the next stage. Evidence below describes completion criteria for future work.

| Order | Scope | Evidence for completion |
|---|---|---|
| M1 | Fresh repository, minimal test harness and A1 registration | Genuine initial history, running PostgreSQL and isolated test setup, first failing test followed by separately reviewed implementation and cleanup. Complete duplicate and validation cases in later cycles. |
| M2 | A2 login, JWT, role checks, shared validation and errors | Verified tokens and denial cases, safe account responses and documented auth contracts |
| M3 | E1, E4, E5, B2 admin changes | Database uniqueness, authorization, safe updates, deletion and seat arithmetic |
| M4 | E2, E3 discovery | Upcoming-only results, sorting, all filters and boundaries |
| M5 | B1 purchase | Price snapshot, rejection without mutation, rollback and last-seat contention evidence |
| M6 | B3, B4 history and cancellation | Owner-only history, strict cutoff, exactly-once seat return, mixed race coverage |
| M7 | SPA journeys | Tested auth, discovery, booking, personal history and admin UI with responsive and accessibility review |
| M8 | Delivery audit | Rehearsed Docker and local setup, seeds, Swagger, CI, actual reports and screenshots, complete README and AI records, verified submission option |

Start the Docker database and test workflow with the harness. Extend Swagger, seeds, CI, documentation and history as each feature lands. Audit them together in M8. No external publication is implied.

### First review decision

**Proposed first Red — successful registration (A1).** After approval, create a fresh repository and only the harness needed to run a Supertest request against an empty Express app and a disposable PostgreSQL database. Write one test for a valid new registration. Expect 201, a public USER identity, no credential fields and a persisted account with a matching bcrypt digest. Check the response before inspecting persistence. A missing route may produce 404. Only the actual run establishes Red. Stop with the failure and diff before adding a handler, account migration or business logic.

Other choices for review are normalized event codes, a single configured currency with decimal strings, metadata-only PUT, an exclusive upper date bound, and retaining deleted events for existing bookings. See the linked contracts for precise behavior. The assessment does not specify these details.
