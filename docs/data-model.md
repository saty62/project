# EventVerse database schema

[Plan and checklist](../PLAN.md) · [HTTP contract](api-contract.md)

This document describes the target PostgreSQL schema. The initial user migration exists. Event and booking storage are planned. See the [event deletion policy](#event-deletion-policy) for the history retention decision.

## Relationships

A user can make many bookings. Each booking belongs to exactly one user and one event. An event can have many bookings. A booking represents a quantity of general admission tickets. The brief does not require seat assignment or a limit of one booking per user.

```text
User  1 ───── 0..* Booking 0..* ───── 1 Event
```

Use server-generated UUID primary keys, PostgreSQL `timestamptz(3)` for instants, and non-null columns unless marked nullable. Prisma fields below map to snake_case tables and columns. Apply database checks and partial indexes through reviewed migrations where Prisma needs explicit SQL.

### User → users

| Field | PostgreSQL type | Rule |
|---|---|---|
| id | uuid | Primary key |
| email | text | Trim and lowercase, enforce canonical storage and uniqueness |
| passwordHash | text | bcrypt digest only, excluded from all response models |
| role | enum | `USER` by default or `ADMIN` through a trusted provisioning path |
| createdAt | timestamptz(3) | Database insertion time |

### Event → events

| Field | PostgreSQL type | Rule |
|---|---|---|
| id | uuid | Primary key, stable through edits |
| eventCode | text | Unique across the table. Trim and uppercase, check canonical form and nonempty value |
| name, venue, category | text each | Trimmed, nonempty. Category is open text |
| startsAt | timestamptz(3) | One start instant with an explicit offset required on input |
| ticketPrice | numeric(12,2) | Nonnegative unit price |
| capacity | integer | Nonnegative total inventory, initially equal to the starting seat count |
| seatsAvailable | integer | Between zero and capacity inclusive |
| createdAt, updatedAt | timestamptz(3) each | Set on creation, refresh updatedAt on writes |
| deletedAt | timestamptz(3), nullable | Null until admin deletion |

### Booking → bookings

| Field | PostgreSQL type | Rule |
|---|---|---|
| id | uuid | Primary key |
| userId | uuid | Foreign key to users.id, restrict physical deletion |
| eventId | uuid | Foreign key to events.id, restrict physical deletion |
| tickets | integer | Strictly positive and immutable |
| unitPrice | numeric(12,2) | Nonnegative price captured from the locked event at purchase |
| totalPrice | numeric(22,2) | Stored amount. Check equality to unitPrice × tickets |
| bookedAt | timestamptz(3) | Database instant of the successful reservation |
| status | enum | Initially `confirmed`, may transition once to `cancelled` |
| cancelledAt | timestamptz(3), nullable | Null exactly when confirmed, populated on cancellation |

Never recalculate historical totals from the current event price. Use exact PostgreSQL or Prisma decimal operations throughout. For example, three tickets at 19.95 retain a total of 59.85 after an admin changes the price. The larger total column accommodates the largest unit price times a positive PostgreSQL integer.

**Indexes.** Unique indexes on canonical email and event code resolve concurrent duplicates. Map only the relevant unique constraint to its named conflict. Index active events by `(startsAt, id) WHERE deletedAt IS NULL`, personal history by `(userId, bookedAt DESC, id DESC)`, and event reconciliation by `(eventId, status)`. Evaluate text search indexes against real query plans before adding them.

## Inventory and transaction boundaries

These conditions must hold after every commit, including for archived events.

```text
seatsAvailable + sum(tickets of confirmed bookings) = capacity
0 ≤ seatsAvailable ≤ capacity
```

The empty sum is zero. Row checks enforce the bounds. Transactions preserve the cross-table equality, which a simple row check cannot enforce. Only creation and adding seats change capacity. Updating metadata never writes inventory.

Use short Prisma interactive transactions at PostgreSQL READ COMMITTED with parameterized row locks and conditional updates. Every writer takes the event lock first, then the booking lock if needed. Always use the same transaction client. Use database wall time (`clock_timestamp()`) after acquiring locks. A transaction-start timestamp can become stale while waiting. The guarded write is the decision point. Capture its time once for both eligibility and the stored timestamp. The strict test is `startsAt > decisionTime`. Equality means started.

| Operation | Decision and write within one transaction | On failure |
|---|---|---|
| Book | Validate a positive integer before writing. Lock the event by ID. Require active, future and sufficient seats in the decrement itself. Require one changed row and take its returned price. Insert one confirmed booking for the verified subject, with that price, the quantity, the exact total and the decision time. | Missing or archived gives 404. Started or short of seats gives 409. An insert failure rolls back the decrement. |
| Cancel | Resolve the owned booking's immutable event ID without locking the booking first. Lock that event, then the owned booking. Conditionally change exactly one matching confirmed row for that owner before start. Return its stored ticket count. Increment the same event by that count within bounds, requiring one affected row. | Missing or foreign gives 404. Already cancelled or started gives 409. Zero transitions return no seats. A failed restoration rolls back the status change. |
| Add seats | Require admin and positive whole seats. Lock the active event. Atomically increase capacity and available seats by the same amount, checking for integer overflow before addition. | Reject overflow with 409. Neither count changes on failure. |
| Edit or delete | Lock the active event. Apply only allowed metadata or set deletedAt. Uniqueness remains a database guarantee. | Missing or deleted gives 404. A duplicate code gives 409 and leaves the original record intact. |

Reject unexpected row counts or constraint failures by aborting the transaction. Send success only after commit. Never retry a mutation on an ambiguous network outcome. Keep external calls outside the transaction.

### Consequences to review

- **Last seat.** Two buyers see one seat. The first successful decrement and insert commit together. The second writer sees zero after waiting and cannot create a booking. A rollback leaves the seat available.
- **Double cancellation.** Two requests can discover the same booking. Only the request that transitions it from confirmed can restore seats. If it rolls back, the other may still succeed.
- **Edits.** An overlapping price edit and purchase yield one consistent price. The committed event start governs future eligibility. An edit cannot overwrite a more recent seat count.

## Event deletion policy

**Decision — soft delete.** An admin removes an event from sale while preserving the event row and its booking history. This keeps each booking linked to the correct event and preserves its purchase amount. The assessment leaves code reuse and the treatment of existing bookings open. These are the chosen rules for implementation.

1. An authorized `DELETE /api/events/:id` locks the event and sets `deletedAt` once. Success returns 204. A missing or already deleted event returns 404 `EVENT_NOT_FOUND`. Deletion never changes seat counts or booking status.
2. Exclude deleted events from the upcoming list and search. Booking, editing and adding seats to a deleted event return 404. Keep the event code reserved under the same unique constraint. Reusing it on another event returns 409 `EVENT_CODE_TAKEN`.
3. Keep the booking foreign key restrictive. Never cascade-delete bookings. In My Bookings, retain confirmed and cancelled entries with their original ticket counts, prices, times and statuses. Mark the event summary with `deleted: true`. Deletion does not trigger an automatic cancellation or refund.
4. The owner may still cancel a confirmed booking once before the retained event's start. Restore seats on that row without making the event available again. Explain this policy in the admin deletion confirmation.

**Concurrent writes.** Use the same event lock for deletion, purchases and seat changes. If a booking commits first, it remains in history. If deletion commits first, the waiting writer must recheck `deletedAt` and reject a new purchase or seat addition. Owner cancellation uses the retained row and the usual time and status guards.
