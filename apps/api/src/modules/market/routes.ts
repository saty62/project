import { Router } from 'express';
import { z } from 'zod';
import type { Event, Booking } from '../../generated/prisma/client.js';
import { admin } from '../auth/auth.controller.js';
import * as service from './service.js';
import { create, details, count, filters } from './schemas.js';

function show({ id, eventCode, name, venue, category, startsAt, ticketPrice, seatsAvailable }: Event) {
  return {
    id,
    eventCode,
    name,
    venue,
    category,
    startsAt,
    ticketPrice: ticketPrice.toFixed(2),
    seatsAvailable,
  };
}
function ticket({ event, unitPrice, totalPrice, ...b }: Booking & { event: Event }) {
  const { name, venue, startsAt, deletedAt } = event;
  return {
    ...b,
    unitPrice: unitPrice.toFixed(2),
    totalPrice: totalPrice.toFixed(2),
    event: { name, venue, startsAt, deleted: !!deletedAt },
  };
}
const id = z.uuid();
export const market = Router();
market.get(['/events', '/events/search'], async (req, res) => {
  res.json({ data: (await service.upcoming(filters.parse(req.query))).map(show) });
});
market.post('/events', admin, async (req, res) => {
  res.status(201).json({ data: show(await service.insert(create.parse(req.body))) });
});
market.put('/events/:id', admin, async (req, res) => {
  res.json({ data: show(await service.edit(id.parse(req.params.id), details.parse(req.body))) });
});
market.delete('/events/:id', admin, async (req, res) => {
  await service.edit(id.parse(req.params.id));
  res.sendStatus(204);
});
market.post('/events/:id/add-seats', admin, async (req, res) => {
  const { seats } = z.strictObject({ seats: count }).parse(req.body);
  res.json({ data: show(await service.addSeats(id.parse(req.params.id), seats)) });
});
market.post('/events/:id/book', async (req, res) => {
  const { tickets } = z.strictObject({ tickets: count }).parse(req.body);
  res
    .status(201)
    .json({ data: ticket(await service.book(res.locals.account.id, id.parse(req.params.id), tickets)) });
});
market.get('/bookings/me', async (_req, res) => {
  res.json({ data: (await service.history(res.locals.account.id)).map(ticket) });
});
market.post('/bookings/:id/cancel', async (req, res) => {
  z.strictObject({}).parse(req.body ?? {});
  res.json({ data: ticket(await service.cancel(res.locals.account.id, id.parse(req.params.id))) });
});
