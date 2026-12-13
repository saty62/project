import type { Prisma, Event } from '../../generated/prisma/client.js';
import { database } from '../../shared/database.js';
import type { Filters, Creation, Details } from './schemas.js';

type Tx = Prisma.TransactionClient;
const withEvent = { event: true };
export function transaction<T>(run: (tx: Tx) => Promise<T>) {
  return database().$transaction(run);
}
export async function clock(tx: Tx) {
  const [row] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() as now`;
  return row!.now;
}
export async function lockEvent(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM events WHERE id=${id}::uuid FOR UPDATE`;
  return tx.event.findUnique({ where: { id } });
}
export const insert = (v: Creation) =>
  database().event.create({ data: { ...v, capacity: v.seatsAvailable } });
export const update = (tx: Tx, id: string, data: Details | { deletedAt: Date }) =>
  tx.event.update({ where: { id }, data });
export const increase = (tx: Tx, id: string, n: number) =>
  tx.event.update({
    where: { id },
    data: { capacity: { increment: n }, seatsAvailable: { increment: n } },
  });
const literal = (s: string) => s.replace(/[\\%_]/g, (c) => '\\' + c);
export async function upcoming(f: Filters) {
  const now = await clock(database());
  return database().event.findMany({
    where: {
      deletedAt: null,
      startsAt: { gt: now, gte: f.from, lt: f.to },
      ticketPrice: { gte: f.minPrice, lte: f.maxPrice },
      name: f.name ? { contains: literal(f.name), mode: 'insensitive' } : undefined,
      venue: f.venue ? { contains: literal(f.venue), mode: 'insensitive' } : undefined,
      category: f.category ? { equals: f.category, mode: 'insensitive' } : undefined,
    },
    orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
  });
}
export const history = (userId: string) =>
  database().booking.findMany({
    where: { userId },
    include: withEvent,
    orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
  });
export const owned = (tx: Tx, userId: string, id: string) =>
  tx.booking.findFirst({ where: { userId, id } });
export async function reserve(tx: Tx, event: Event, userId: string, tickets: number, bookedAt: Date) {
  const sale = await tx.event.updateMany({
    where: {
      id: event.id,
      deletedAt: null,
      startsAt: { gt: bookedAt },
      seatsAvailable: { gte: tickets },
    },
    data: { seatsAvailable: { decrement: tickets } },
  });
  if (sale.count !== 1) throw Error('Inventory invariant');
  return tx.booking.create({
    data: {
      eventId: event.id,
      userId,
      tickets,
      bookedAt,
      unitPrice: event.ticketPrice,
      totalPrice: event.ticketPrice.mul(tickets),
    },
    include: withEvent,
  });
}
export async function release(tx: Tx, event: Event, userId: string, id: string, cancelledAt: Date) {
  const changed = await tx.booking.updateMany({
    where: { id, userId, status: 'confirmed', eventId: event.id },
    data: { status: 'cancelled', cancelledAt },
  });
  if (!changed.count) return null;
  const booking = await tx.booking.findUniqueOrThrow({ where: { id }, include: withEvent });
  await tx.event.update({
    where: { id: event.id },
    data: { seatsAvailable: { increment: booking.tickets } },
  });
  return booking;
}
