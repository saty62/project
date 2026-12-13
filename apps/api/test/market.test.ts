import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { expect, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { it } from './support/postgres.js';

const api = request(createApp());
const root = '/api/events';
const future = new Date(Date.now() + 86400000).toISOString();
const details = {
  name: 'Jazz 100%',
  venue: 'Loft',
  category: 'Concert',
  startsAt: future,
  ticketPrice: '19.95',
  eventCode: 'gig',
};
async function account() {
  const credentials = { email: randomUUID() + '@example.test', password: randomUUID() };
  const {
    body: { data: user },
  } = await api.post('/api/auth/register').send(credentials).expect(201);
  const {
    body: { data },
  } = await api.post('/api/auth/login').send(credentials).expect(200);
  const auth = { Authorization: 'Bearer ' + data.accessToken };
  return {
    id: user.id,
    get: (path: string) => api.get(path).set(auth),
    post: (path: string, input: object) => api.post(path).set(auth).send(input),
    put: (path: string, input: object) => api.put(path).set(auth).send(input),
    del: (path: string) => api.delete(path).set(auth),
  };
}
it(
  'administers inventory, filters upcoming shows and preserves purchase history under contention',
  { timeout: 20000 },
  async ({ db }) => {
    vi.stubEnv('JWT_SECRET', randomUUID());
    const owner = await account(),
      admin = await account();
    await db.query("UPDATE users SET role='ADMIN' WHERE id=$1", [admin.id]);
    const create = (code: string, start = future) =>
      admin.post(root, { ...details, eventCode: code, startsAt: start, seatsAvailable: 2 });
    const {
      body: { data: event },
    } = await create(' gig ').expect(201);
    expect(event.eventCode).toBe('GIG');
    const url = root + '/' + event.id;
    await create('GIG').expect(409);
    const {
      body: { data: past },
    } = await create('past', '2000-01-01T00:00:00Z').expect(201);
    await owner.post(root + '/' + past.id + '/book', { tickets: 1 }).expect(409);
    await admin.put(url, { ...details, eventCode: 'PAST' }).expect(409);
    await owner.put(url, details).expect(403);
    await owner.del(url).expect(403);
    await owner.post(url + '/add-seats', { seats: 1 }).expect(403);
    await admin.post(url + '/add-seats', { seats: 0 }).expect(422);
    await admin.post(url + '/add-seats', { seats: 1 }).expect(200);
    const stock = async () =>
      (await owner.get(root).expect(200)).body.data.map(
        (e: { seatsAvailable: number }) => e.seatsAvailable,
      );
    expect(await stock()).toEqual([3]);
    const search = (fields: object) => owner.get(root + '/search').query(fields);
    expect(
      (
        await search({
          name: '%',
          venue: 'lof',
          category: 'concert',
          from: future,
          minPrice: '19.95',
          maxPrice: '19.95',
        })
      ).body.data,
    ).toHaveLength(1);
    for (const f of [
      { name: '_' },
      { to: future },
      { maxPrice: '19.94' },
      { venue: 'other' },
      { category: 'Jazz' },
    ])
      expect((await search(f)).body.data).toEqual([]);
    await search({ minPrice: '10', maxPrice: '9' }).expect(422);
    for (const tickets of [0, -1, 1.5, '1', null])
      await owner.post(url + '/book', { tickets }).expect(422);
    await owner.post(url + '/book', { tickets: 4 }).expect(409);
    expect(await stock()).toEqual([3]);
    const {
      body: { data: booking },
    } = await owner.post(url + '/book', { tickets: 3 }).expect(201);
    expect(await stock()).toEqual([0]);
    await admin.put(url, { ...details, ticketPrice: '299' }).expect(200);
    const history = '/api/bookings/me';
    expect((await admin.get(history)).body.data).toEqual([]);
    expect((await owner.get(history)).body.data[0].totalPrice).toBe('59.85');
    const cancel = '/api/bookings/' + booking.id + '/cancel';
    await admin.post(cancel, {}).expect(404);
    const results = await Promise.all([owner.post(cancel, {}), owner.post(cancel, {})]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await stock()).toEqual([3]);
    await db.query('ALTER TABLE bookings ADD CONSTRAINT simulate_failure CHECK (tickets <> 2)');
    await owner.post(url + '/book', { tickets: 2 }).expect(500);
    expect(await stock()).toEqual([3]);
    const second = (await owner.post(url + '/book', { tickets: 1 }).expect(201)).body.data;
    await admin.put(url, { ...details, startsAt: '2000-01-01T00:00:00Z' }).expect(200);
    const secondCancel = '/api/bookings/' + second.id + '/cancel';
    await owner.post(secondCancel, {}).expect(409);
    await admin.put(url, details).expect(200);
    await admin.del(url).expect(204);
    expect(await stock()).toEqual([]);
    await owner.post(url + '/book', { tickets: 1 }).expect(404);
    await owner.post(secondCancel, {}).expect(200);
    expect((await owner.get(history)).body.data[0].event.deleted).toBe(true);
  },
);
