# EventVerse assessment audit

**12 December 2026 · application and tooling revision `d75f9bf` · incomplete**

The repository demonstrates one working registration journey. Ten of eleven required endpoints are absent. All event and booking rules remain unimplemented. Seven of nine tests fail. Keep this revision local and use only disposable credentials.

**Evidence** · [Test report](../reports/README.md) · [Runtime JSON](../reports/runtime.json) · [README](../README.md) · [Target contract](api-contract.md) · [Transaction design](data-model.md)

**Source.** The four-page Incubyte PDF *TDD Kata: Event Ticket Booking System* was supplied through Drive as *Event Ticket Booking System Incubyte Assessment.pdf*. Its embedded title is `output`. SHA-256 is `ccd6799dd88f1c8dfdbfd058e3951bba6521731338df29fc51dda96fc094a409`. This audit distinguishes requirements from the project's choices of error codes, policy details and tooling.

## REST API and persistence · page 1

**Present.** Express and Node.js with strict TypeScript meet the backend technology option. Prisma uses PostgreSQL, including a real unique index on the exact email string, a UUID primary key, role default USER, hash and creation timestamp. Tests and the audit use migrated Docker databases. A fresh deployment of the migrations produced `users` and `_prisma_migrations` only.

The [Express app](../apps/api/src/app.ts) registers one handler. Requests to all ten other routes received HTML 404 responses. Protected paths were called without a token. A missing route cannot demonstrate authentication or authorization.

| Required route | Required behavior | Status and evidence |
|---|---|---|
| `POST /api/auth/register` | Register | Partial. 201 with durable USER and private bcrypt hash. See validation defects below |
| `POST /api/auth/login` | Log in and establish token access | Missing. 404 even with a registered account |
| `POST /api/events` | Admin creates an event | Missing. 404 in access test |
| `GET /api/events` | Authenticated upcoming list | Missing. 404 in access test |
| `GET /api/events/search` | Authenticated search by name, venue, category, date range and price range | Missing. 404 in access test |
| `PUT /api/events/:id` | Admin updates details | Missing. 404 in access test |
| `DELETE /api/events/:id` | Admin deletes | Missing. 404 in access test |
| `POST /api/events/:id/book` | Authenticated purchase with `tickets` and matching decrement | Missing. Both signed requests also returned 404 |
| `POST /api/events/:id/add-seats` | Admin increases availability by `seats` | Missing. 404 in access test |
| `GET /api/bookings/me` | View only the signed-in user's bookings | Missing. 404 in runtime audit |
| `POST /api/bookings/:id/cancel` | Owner-only cancellation | Missing. 404 in runtime audit |

No production event model stores the required unique ID, unique code, name, venue, category, date and time, price or available seats. [Fixture SQL](../apps/api/test/support/booking-fixture.sql) is only for the last-seat test. Applying it to the application database would bypass production migrations.

## Security and API correctness

The [controller](../apps/api/src/modules/auth/auth.controller.ts) parses an email and a string password. The [service](../apps/api/src/modules/auth/auth.service.ts) invokes bcrypt at cost 12. The [repository](../apps/api/src/modules/auth/user.repository.ts) selects only ID, email and role. The [registration test](../apps/api/test/register.test.ts) checks those fields, the stored role and password comparison. The database role default prevented the observed extra role field from granting admin access.

| Priority | Verified behavior | Impact and next regression expectation |
|---|---|---|
| High | Empty and 108-byte passwords each received 201 through the API | An empty password is accepted. bcrypt uses at most 72 bytes. Require the planned 12-character minimum and 72-byte UTF-8 maximum on the server. Test both boundaries, multibyte input and unchanged row count on rejection |
| High | Uppercase replay received 201. The database contained two case variants | A single logical address can have two identities under the project policy. Normalize before the unique write, enforce canonical storage and test case, whitespace and races |
| High | No login, token middleware, current-account validation, admin checks or authentication throttling | No invalid-credential, expired-token, role-change or owner-isolation guarantees. Add separate reviewed cases before exposing protected data |
| Medium | Exact duplicate returned 500. Two simultaneous registrations of one address returned 201 and 500, leaving one row | The unique index protected exact duplicates. Map its known constraint to the planned 409 without hiding unrelated database failures |
| Medium | Malformed JSON, text/plain and invalid email returned 500 with INTERNAL_ERROR | Reject client errors explicitly. Contract targets 400, 415 and 422 respectively. Validate safe JSON, fields and request IDs |
| Medium | Extra role field returned 201 USER. The audit database had zero admins | Zod stripped the unknown key. Enforce the chosen strict 422 contract. No server-side privilege escalation was observed in this case |
| Medium | Express's default response for missing routes is HTML 404 | Provide consistent JSON errors. Missing credentials on registered protected routes should produce 401, authenticated non-admin writes 403 |

The public form normalizes email and checks password length. Direct API calls bypass the form. No evidence supports a claim of comprehensive authentication security. Startup configuration validation, safe operational logging, transport security and deployed origin controls remain unverified. The dependency audit reported zero known advisories in the installed tree on this run.

## Business rules and concurrency · page 2

| Mandatory rule | Current assessment | Evidence needed |
|---|---|---|
| Unique event code on create and update with a clear error | Missing | Unique database constraint, deterministic conflict and unchanged prior values, including concurrent writes |
| Positive whole tickets up to availability, clear rejection without seat mutation | Missing | Invalid types, fractions, zero, negative, exact stock, excess and sold-out cases with before/after database checks |
| No booking once the event has started | Missing | Before, equal and past instants, plus a request waiting for a lock across start time |
| Stored booking with user, event, tickets, original total, booking time and confirmed/cancelled status | Missing | Exact decimal calculation using the price at purchase, subsequent price edit preserving original amounts, authenticated history |
| Only the original user can cancel before start, once, with exact seat restoration | Missing | Foreign user, admin attempting another user's cancellation, start cutoff, second attempt and two simultaneous attempts with exactly one restoration |

**Last-seat result.** The [integration test](../apps/api/test/booking-concurrency.test.ts) holds the event row in a real PostgreSQL transaction and sends two signed requests for one remaining seat. Expected one 201, one 409, two waiting writers before release, zero available afterwards and one confirmed record. Observed two 404s, zero waiting writers, one available seat and no booking. The observer's rollback only releases a test lock. The application has no booking transaction. Overselling, rollback, price snapshots, revocation at start and duplicate cancellation remain unverified.

**Target design.** Use the same Prisma transaction client throughout a purchase or cancellation. Lock the event first, check database wall time after waiting and use conditional stock or status updates. Commit booking data and inventory together. Test downstream failure and verify both tables roll back. Reconcile availability plus confirmed ticket quantities against capacity during mixed operations. The [deletion decision](data-model.md#event-deletion-policy) keeps the event row and code, hides it from discovery, blocks sales, preserves history and permits eligible owner cancellation. These are design decisions awaiting implementation.

## SPA, usability and accessibility · page 2

| Requirement | Result |
|---|---|
| HTML5, CSS3, React and Tailwind | Present in the Vite and TypeScript app. Uses a customized shadcn/ui input |
| Registration and login forms | Registration Green at `/register` and temporarily `/`. A valid submission reaches the real API. Login absent |
| Dashboard of all upcoming events and search/filter controls | Missing, including responsive marketplace navigation and advanced filters |
| Book button on each event, quantity selection, disabled when sold out or started | Missing, including booking dialogs and live inventory refresh |
| My Bookings with cancellation only while eligible | Missing |
| Admin create, update, delete and add-seats UI | Missing |
| Appealing, responsive experience | Partial. Only the registration form is reviewable. It follows system dark mode and handles pending, confirmation and generic failure. Marketplace loading skeletons, error handling and navigation remain outstanding |

**Browser evidence.** The [desktop](screenshots/register-1440.png), [mobile](screenshots/register-390.png) and [narrow](screenshots/register-320.png) captures are from the running build. Each registration page had a heading, named form, four controls and no horizontal overflow. Tab order was email, password, show password and submit. All four had solid focus outlines. Enter submitted real requests that returned 201 with confirmation. The local duplicate rehearsal showed an error alert. Other app routes show an unavailable page. The [concept](marketplace-concept.png) contains illustrative listings only.

**Manual review.** Axe reported zero automatic violations for the observed form and success states. It could not resolve photo-overlay contrast for the decorative caption and ticket stub. These are hidden from assistive technology. The form's computed colors in [runtime.json](../reports/runtime.json) allow a separate WCAG relative luminance comparison. The light input border against the page is **1.57:1** and against the field **1.65:1**. The dark border against the field is **2.63:1**. The field boundary needs review against the 3:1 non-text contrast criterion where it identifies the control. Button text was 5.94:1. Placeholder contrast was 4.83:1 in light mode and 7.54:1 in dark mode. Use a focused regression before adjusting the palette. Raw measurements are separate from the axe findings.

Screen-reader announcement timing, zoom and reflow beyond these sizes, contrast across all photo crops, error recovery and additional browser engines still need review. No automated result certifies WCAG conformity.

## Process and delivery

### TDD and clean code · pages 2–3

| Cycle | Actual Git evidence | Disposition |
|---|---|---|
| Registration API | Red `edc31c7` → Green `7f59ed0` → Refactor `b6bb3e3` | Successful path completed, shared PostgreSQL fixture extracted |
| Protected event access | Red `01735df` | Six failures remain |
| Last seat | Red `88e3263` | One failure remains |
| Registration UI | Red `9006b2a` → Green `e95945b` | Passed unchanged, stopped before Refactor |

The [working conventions](../AGENTS.md) require review between stages. The user approved registration form Green only. The audit introduced no backend fixes and no new behavior cycle. Diagnostics are observations, not passing regression cases. The API separates controller, service and repository for the one implemented use case. There is no event or booking module to evaluate for SOLID design or transactional isolation. The current [suite](../reports/README.md) uses Vitest, Supertest, Playwright and real PostgreSQL. React Testing Library and component tests are absent. The brief asks for meaningful coverage without setting a numeric threshold.

### Git, AI and submission · pages 3–4

| Item | Audit result |
|---|---|
| Fresh repository and originality | One root commit `cf70549` dated 2026-12-12 15:49:25 UTC, containing planning records. The source was shared on Drive on 2026-12-10. This supports chronology. The precise receipt time and originality beyond the available history cannot be independently certified. No other assessment repository was used |
| Frequent descriptive commits and AI co-authorship | Setup, tests, implementation, cleanup and records are distinct. All 17 commits through the tested revision were checked for exactly two empty lines and the OpenAI Codex co-author trailer |
| All sessions, including planning, under root prompts/ | The [visible conversation](../prompts/2026-12-12-codex.txt) uses the fallback because no native export was available. Generated image outputs are referenced. Verify against any native records and include any separate sessions before submission. Never replace missing material with summaries |
| README and interview | [README](../README.md) explains current scope, local setup, screenshots and My AI Usage. The candidate's own reflection, verification of history and interview readiness require personal review |
| Final screenshots and test report | Current registration screenshots and actual failed/passed [results](../reports/README.md) are present. Final implemented marketplace screenshots are absent |
| Public GitHub or private bundle | After the audit, the project was pushed to [saty62/project](https://github.com/saty62/project). Assessment submission is pending. The README lists alternative bundle instructions. The PDF provides only the literal placeholder `[upload link]` |
| Live deployment | Optional extra credit, absent |

### Additional project requirements

Docker supports the development database and automated integration tests. Application Dockerfiles, Compose, seed data, Swagger/OpenAPI serving and GitHub Actions are missing. JWTs currently appear only in the booking test fixture. The release cannot be recommended while core routes, transactions, authorization, user journeys, verified test cases and submission records remain outstanding.

### Review order

1. Review registration form Green. A separate Refactor may improve structure without behavior changes.
2. Address account validation, normalized uniqueness, safe errors and form contrast through independently reviewed Red, Green and Refactor steps. Complete login, token verification and admin checks.
3. Resolve event access Red and add the remaining event scenarios. Then implement and verify transactional booking, cancellation, snapshots and rollback.
4. Complete real marketplace journeys and accessibility checks. Finish operations, rerun the entire suite and replace partial screenshots with final application evidence. Review the candidate's AI disclosure before choosing a submission route.
