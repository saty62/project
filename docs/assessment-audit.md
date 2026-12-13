# Assessment implementation map

The previous [registration-only audit](https://github.com/saty62/project/blob/2c6dc6e/docs/assessment-audit.md) records the starting point. The current implementation covers the 11 operations in the Incubyte event ticket booking brief.

| Requirement | Implementation | Evidence |
|---|---|---|
| Register and sign in | [Auth](../apps/api/src/modules/auth) | [Session tests](../apps/api/test/session.test.ts) |
| Admin create, edit, remove and increase capacity | [Routes](../apps/api/src/modules/market/routes.ts) | [Role and lifecycle checks](../apps/api/test/market.test.ts) |
| Upcoming events and combined filters | [Queries](../apps/api/src/modules/market/store.ts) | Literal search, range boundaries, past and archived events |
| Purchase, history and cancellation | [Service](../apps/api/src/modules/market/service.ts) | [Last-seat race](../apps/api/test/booking-concurrency.test.ts), rollback and cancellation tests |
| Member and administrator SPA | [React](../apps/web/src) | [Chromium journeys](../apps/web/e2e/registration.test.ts) |
| Delivery | [Setup, screenshots and AI use](../README.md) | [Reports](../reports/README.md) and [conversations](../prompts) |

No external deployment is included. The app is designed for a local assessment demonstration.
