# Verification · 13 December 2026

Application and suite at [4f16dd7](https://github.com/saty62/project/commit/4f16dd765767570de37bc400dd74b11b2fb6038a). Local Linux run with Node 24, PostgreSQL 17.12, Prisma 7.10.1 and Chromium 158. Build, strict TypeScript checks and ESLint all exited 0.

| Command | Passed | Failed | Evidence |
|---|---:|---:|---|
| npm run coverage:api | 12 | 0 | [JUnit](api-junit.xml) · [Coverage](api-coverage.json) |
| npm run coverage:web | 2 | 0 | [JUnit](web-junit.xml) |

The API suite covered 198 of 229 lines (86.46%) and 74 of 102 branches (72.54%). The [web V8 summary](web-coverage.json) measures the Node runner, which does not execute the React bundle. Its zero count cannot measure browser coverage. The two browser journeys ran against the built SPA, real Express and migrated PostgreSQL. No browser line percentage is claimed.

## What changed during testing

- The baseline returned 404 on six protected event requests and failed the last-seat race. Registration accepted an unexpected role field, and login returned 404. The session suite now checks both cases, duplicate normalization, live role changes and invalid signatures.
- The marketplace test first received 404 creating a show. It now checks duplicate codes, pricing, filters, invalid counts, owner isolation, double cancellation and soft deletion. A deliberately failing insert produces the expected internal error in the report. The inventory remains unchanged.
- The lock test observes both writers waiting and verifies one 201, one 409, one persisted booking and zero remaining seats.
- The browser journey first stopped at the missing sign-in link. It now passes through admin edits, seat addition, search, booking, disabled sellout, mobile cancellation, restored stock and deletion.
- Swagger initially returned 404. The documentation test verifies 11 operations and the local stylesheet. A separate smoke run applied both migrations to an empty database, seeded twice and produced the [screenshots](../docs/screens) from the compiled server.

The older runtime JSON, command list and red-stage XML are historical registration-stage evidence. Docker Compose was not executed locally. See the [README](../README.md) to reproduce the checks.
