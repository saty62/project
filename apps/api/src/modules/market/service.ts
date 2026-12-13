import type { Prisma, Event } from '../../generated/prisma/client.js';
import { Problem } from '../../shared/errors.js';
import * as store from './store.js';
import { maxSeats, type Details } from './schemas.js';
export { history, upcoming, insert } from './store.js';

async function active(tx: Prisma.TransactionClient, id: string) {
  const event = await store.lockEvent(tx, id);
  if (!event || event.deletedAt) throw new Problem(404, 'EVENT_NOT_FOUND', 'Event unavailable.');
  return event;
}
async function beforeStart(tx: Prisma.TransactionClient, event: Event) {
  // Transaction start time can be stale after waiting for the inventory lock.
  const now = await store.clock(tx);
  if (event.startsAt <= now) throw new Problem(409, 'EVENT_STARTED', 'This event has already started.');
  return now;
}
export const edit = (id: string, changes?: Details) =>
  store.transaction(async (tx) => {
    await active(tx, id);
    return store.update(tx, id, changes ?? { deletedAt: await store.clock(tx) });
  });
export const addSeats = (id: string, seats: number) =>
  store.transaction(async (tx) => {
    const event = await active(tx, id);
    if (event.capacity > maxSeats - seats)
      throw new Problem(409, 'CAPACITY_OVERFLOW', 'Capacity limit exceeded.');
    return store.increase(tx, id, seats);
  });
export const book = (user: string, id: string, tickets: number) =>
  store.transaction(async (tx) => {
    const event = await active(tx, id);
    const now = await beforeStart(tx, event);
    if (tickets > event.seatsAvailable)
      throw new Problem(409, 'INSUFFICIENT_SEATS', 'Too few seats left. Check the new availability.');
    return store.reserve(tx, event, user, tickets, now);
  });
export const cancel = (user: string, id: string) =>
  store.transaction(async (tx) => {
    const booking = await store.owned(tx, user, id);
    if (!booking) throw new Problem(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
    // Archived shows retain their row so existing reservations can still be cancelled.
    const event = await store.lockEvent(tx, booking.eventId);
    if (!event) throw Error('Broken booking relation');
    const now = await beforeStart(tx, event);
    const result = await store.release(tx, event, user, id, now);
    if (!result) throw new Problem(409, 'ALREADY_CANCELLED', 'Booking already cancelled.');
    return result;
  });
