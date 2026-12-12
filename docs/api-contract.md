# EventVerse API contract

[Plan and checklist](../PLAN.md) · [Database and transactions](data-model.md)

The assessment specifies the 11 methods, paths and permissions below, plus the `tickets` and `seats` request keys. The other field names, validation limits, query semantics, envelopes and status codes are design choices. See the [event deletion policy](data-model.md#event-deletion-policy) for booking retention. This contract describes target behavior.

## Access and responses

Use JSON over HTTPS in deployed environments. Only registration and login are public. **Member** means any authenticated user, including an admin. **Owner** means the verified account that made that booking, with no admin override. Use `Authorization: Bearer <accessToken>`. Derive identity from the verified subject and check the account's current role on the server.

Success is `{ "data": ... }`, with the indicated type or array in `data`. A 204 response has no body. Validate path IDs as UUIDs. Consult [errors](#errors) for shared responses.

| ID | Method and path | Access | Request | Success | Exceptions and behavior |
|---|---|---|---|---|---|
| A1 | `POST /api/auth/register` | Public | Credentials | 201 User | 409 email taken, 422 invalid or extra fields including role |
| A2 | `POST /api/auth/login` | Public | Credentials | 200 Session | 401 generic invalid credentials |
| E1 | `POST /api/events` | Admin | EventCreate | 201 Event | 409 duplicate event code |
| E2 | `GET /api/events` | Member | None | 200 Event[] | All active upcoming events, including sold out |
| E3 | `GET /api/events/search` | Member | Filters below | 200 Event[] | 422 invalid or inverted range |
| E4 | `PUT /api/events/:id` | Admin | EventDetails | 200 Event | 404 missing, 409 duplicate code belonging to another event |
| E5 | `DELETE /api/events/:id` | Admin | None | 204 | Soft delete. Retain bookings and reserve the code. Return 404 if missing or already removed |
| B1 | `POST /api/events/:id/book` | Member | `{"tickets":2}` | 201 Booking | 404 missing, 409 started or insufficient seats, 422 invalid count |
| B2 | `POST /api/events/:id/add-seats` | Admin | `{"seats":50}` | 200 Event | 404 missing, 409 capacity overflow, 422 invalid count |
| B3 | `GET /api/bookings/me` | Member | None | 200 Booking[] | Owner only, both statuses, newest first |
| B4 | `POST /api/bookings/:id/cancel` | Owner | None | 200 Booking with status cancelled | 404 missing or foreign, 409 started or already cancelled |

For B1 and B2 the ID is an event ID. B4 takes a booking ID. No client-supplied user, role, monetary total, status or cancellation quantity is trusted.

## Input types

Validate with strict Zod schemas before invoking a use case. Reject unexpected body fields, malformed or repeated filters and non-finite values. Counts are JSON integers through 2,147,483,647. Do not coerce strings, fractional quantities, booleans or null into counts.

| Type | Required fields and policy |
|---|---|
| Credentials | `email` normalized by trimming and lowercasing, valid and at most 254 characters. `password` unchanged, at least 12 characters at registration, at most 72 UTF-8 bytes for bcrypt. Login takes a nonempty password within the same byte limit. |
| EventDetails | `eventCode` trimmed and uppercased, 1–64 characters. `name` and `venue` each 1–200 trimmed characters. `category` 1–80 trimmed characters, open vocabulary. `startsAt` an ISO 8601 instant with UTC or explicit offset. `ticketPrice` a nonnegative decimal string with up to ten whole and two fractional digits. |
| EventCreate | All EventDetails fields plus `seatsAvailable`, a nonnegative integer that also sets initial capacity. |
| Book / add seats | Exactly `tickets` or `seats` respectively, an integer ≥ 1. Inventory limits are evaluated by the service inside the transaction. |

PUT replaces the editable details. It may retain the same code. Seat changes use the dedicated addition, purchase and cancellation operations. Return instants in UTC with millisecond precision. Return amounts as strings with two decimal places in one configured currency. Compute all prices on the server.

### Filters

Both reads select undeleted events with `startsAt` strictly after the database clock, ordered by `startsAt` then `id` ascending. Combine provided filters with AND. No filters gives the upcoming list. No matches gives a 200 empty array.

| Query keys | Semantics |
|---|---|
| `name`, `venue` | Case-insensitive literal substring, escaping SQL pattern characters |
| `category` | Case-insensitive exact category |
| `from`, `to` | Offset-bearing ISO instants. Include from, exclude to. Require from earlier than to when both supplied. Convert a selected end date to the next local midnight before serialization. |
| `minPrice`, `maxPrice` | Inclusive decimal bounds, either optional. Require minPrice ≤ maxPrice. |

An example search is `GET /api/events/search?name=night&venue=hall&category=concert&from=2030-01-01T00:00:00Z&to=2030-02-01T00:00:00Z&minPrice=10.00&maxPrice=50.00`.

### Response types

| Type | Fields |
|---|---|
| User | `id`, `email`, `role` (`USER` or `ADMIN`). Never serialize a hash. |
| Session | `user` (User), `accessToken`, `tokenType` (`Bearer`), `expiresIn` (seconds) |
| Event | `id`, all EventDetails fields and `seatsAvailable` |
| Booking | `id`, `userId`, `eventId`, `tickets`, `unitPrice`, `totalPrice`, `bookedAt`, `status` (`confirmed` or `cancelled`), `cancelledAt` (nullable), `event` with current `name`, `venue`, `startsAt`, `deleted` |

B3 orders by descending booking time then descending ID, scoped to the authenticated subject regardless of role. A booking for a deleted event retains its event summary and original amounts. B4 returns the updated booking. Refresh inventory and history after a successful mutation.

## Errors

When a request exceeds current availability, the proposed 409 response looks like this.

```json
{
  "error": {
    "code": "INSUFFICIENT_SEATS",
    "message": "There are too few seats left for that quantity.",
    "fields": { "tickets": ["Choose fewer tickets."] },
    "requestId": "example-request"
  }
}
```

`fields` is optional. Codes are stable for clients. Messages are safe for display. Include a server-generated request ID for tracing. Use the same envelope for framework errors and unknown routes.

| Status | Codes and handling |
|---|---|
| 400 / 415 | `MALFORMED_JSON` / `UNSUPPORTED_MEDIA_TYPE` |
| 401 | `INVALID_CREDENTIALS` for either wrong login field. `UNAUTHENTICATED` for missing, expired or invalid bearer credentials |
| 403 | `FORBIDDEN` for a signed-in non-admin attempting an admin action |
| 404 | `EVENT_NOT_FOUND`, `BOOKING_NOT_FOUND` or `ROUTE_NOT_FOUND`. A foreign booking is indistinguishable from a missing one |
| 409 | `EMAIL_TAKEN`, `EVENT_CODE_TAKEN`, `INSUFFICIENT_SEATS`, `EVENT_STARTED`, `ALREADY_CANCELLED`, `CAPACITY_OVERFLOW` |
| 422 | `VALIDATION_ERROR` with safe field guidance for invalid values, counts, ranges or unexpected keys |
| 429 | `RATE_LIMITED` for excessive authentication attempts |
| 500 | `INTERNAL_ERROR` with a generic message and a sanitized internal log |

Reject unauthorized mutations before looking up protected resources. Return a clear conflict for a valid but unavailable quantity. Never expose submitted passwords, SQL, stack traces or tokens in errors.
