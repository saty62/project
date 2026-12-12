# EventVerse test report

**Overall result — failed** · 12 December 2026, UTC · Git `d75f9bf841fca6421f86070ecdd077544a692c5d`

The complete Vitest runs discovered four test files with **nine tests, two passed, seven failed, zero skipped and zero test errors**. The Playwright journey is one Vitest test. The runtime script, configuration checks and prior Red evidence are excluded from that count. See the [assessment audit](../docs/assessment-audit.md) for missing requirements.

## Automated results

| File | Pass | Fail | Evidence |
|---|---:|---:|---|
| [register.test.ts](../apps/api/test/register.test.ts) | 1 | 0 | HTTP 201, exact public fields, matching USER row and bcrypt comparison |
| [event-access.test.ts](../apps/api/test/event-access.test.ts) | 0 | 6 | Create, list, search, update, delete and add seats returned 404 instead of 401. Each stopped at the first assertion, before JSON checks |
| [booking-concurrency.test.ts](../apps/api/test/booking-concurrency.test.ts) | 0 | 1 | Both buyers got 404. No writer waited, one seat remained, zero bookings persisted |
| [registration.test.ts](../apps/web/e2e/registration.test.ts) | 1 | 0 | Named form, HTTP 201 via Vite proxy, returned ID matches PostgreSQL USER, visible account confirmation |

**Raw JUnit** · [API](api-junit.xml) · [Web including Playwright](web-junit.xml) · [Earlier web Red](web-red-junit.xml). The last-seat test records multiple assertions in one failed test case. Its loser error and winner identity checks were not reached. Vitest generated the XML files, including the original host identifiers and measured times.

**Red to Green.** The browser test at `9006b2a` failed because the named form was missing. The [initial observations](before-runtime.json) show zero controls, no heading and no form. After `e95945b`, `npm run test:web` returned 0 without modifying the test. The coverage run confirmed that result. No registration form Refactor has been performed.

## Coverage

| Measurement | Lines | Statements | Functions | Branches |
|---|---:|---:|---:|---:|
| [API V8](api-coverage.json) | 21/22 · 95.45% | 21/23 · 91.30% | 6/7 · 85.71% | 1/2 · 50% |
| [Web V8 in the Node test process](web-coverage.json) | 0/27 | 0/28 | 0/6 | 0/25 |
| [Chromium registration observation](runtime.json) | 19/23 · 82.60% | 19/24 · 79.16% | 5/6 · 83.33% | 16/25 · 64% |

API coverage includes TypeScript under `apps/api/src` except generated code. The generic error handler and missing database URL branch lack formal coverage. **Only one of eleven required routes is implemented, and even that route is partial.** A missing handler has no source lines to cover.

The browser executes the SPA in a separate process. Vitest's Node coverage recorded zero web source execution despite the passing end-to-end case. The additional Chromium result in `runtime.json → browserCoverage` measures one desktop keyboard registration in a separate audit run. Playwright collected V8 ranges, then `ast-v8-to-istanbul` mapped the built bundle back to the three TSX files. The Vite audit build uses hidden source maps. A byte comparison confirmed its JavaScript matched the ordinary production bundle. Compilation and mapping change the executable line count. The two web measurements use different scopes and should remain separate. Neither measures CSS or unimplemented features.

## Command record

[Raw command results](commands.tsv) give the check name, UTC start time, command and exit code. The final run used Linux, Node 24.22.3, npm 11.19.1, Docker 29.9.2, PostgreSQL 17.12, Prisma 7.10.1, Vitest 5.1.2, Vite 8.4.2, Chromium 156.0.8078.79 and axe 4.14.1. The Chromium executable was `/usr/bin/chromium`. See [browser installation and prerequisites](../README.md#test-and-audit).

| Command in execution order | Exit | Observation |
|---|---:|---|
| `npm ci --no-audit` | 0 | 530 packages installed. npm warned about install scripts in @prisma/engines, bcrypt, prisma, protobufjs and ssh2 |
| `npm audit` | 0 | Zero known vulnerabilities reported at run time |
| `npm run lint` | 0 | ESLint with zero warnings allowed |
| `npm run typecheck` | 0 | Both workspaces |
| `npm run build` | 0 | Prisma generation, TypeScript compilation and Vite production build |
| `npm exec --workspace @eventverse/api -- prisma validate` | 0 | Current user schema validated |
| `npm run coverage:api` | 1 | 1 pass, 7 failures |
| `npm run coverage:web` | 0 | 1 pass |
| `npm run --silent audit:runtime` | 0 | Observation completed. See [JSON](runtime.json) for the unsuccessful requests and manual review items |

Run the commands **individually in order** to repeat the audit even when the API suite exits 1. Coverage commands generate `apps/{api,web}/coverage/{coverage-summary.json,junit.xml}`. The tracked copies retain the runner's original local paths. Redirect the runtime command to a fresh file to preserve the previous report. It creates a separate Docker database and updates the three images in `docs/screenshots/`. Run it after web coverage, which clears its workspace coverage directory. Failures and timestamps can differ on a future revision.

## Additional observations

The runtime audit used the compiled API, a freshly migrated database, a Vite preview and a real headless browser. It recorded status and field metadata for all 11 method/path pairs, input variations, concurrent registration and keyboard operation at three widths. No credentials, response tokens or raw database rows containing personal data were retained.

A separate local startup rehearsal used Docker on 54329, the compiled app on 3001 and the Vite development server on 5173. Chromium registered once, then retried the same email. The first attempt confirmed account creation, the second displayed the error alert and a database count showed one USER. This observation is outside the automated test count.

The outstanding authentication, event, booking and accessibility cases are listed in the [gap analysis](../docs/assessment-audit.md). Browser checks covered Chromium only. No assistive technology, performance, cross-browser or deployment certification is implied.
