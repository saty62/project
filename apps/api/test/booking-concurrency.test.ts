import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcrypt';
import { SignJWT } from 'jose';
import request from 'supertest';
import { expect, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { contendForEvent } from './support/event-lock.js';
import { it } from './support/postgres.js';

it('sells the last seat to exactly one of two concurrent buyers', { timeout: 15_000 }, async ({ db }) => {
  await db.query(await readFile(new URL('./support/booking-fixture.sql', import.meta.url), 'utf8'));
  const eventId = randomUUID();
  await db.query(`
    INSERT INTO events (id, event_code, name, venue, category, starts_at,
                        ticket_price, capacity, seats_available)
    VALUES ($1, 'JAZZ-01', 'Friday Night Jazz', 'Riverside Hall', 'concert',
            clock_timestamp() + interval '1 day', 19.95, 1, 1)
  `, [eventId]);

  const secret = randomBytes(32).toString('base64url');
  vi.stubEnv('JWT_SECRET', secret);
  vi.stubEnv('JWT_ISSUER', 'eventverse-api');
  vi.stubEnv('JWT_AUDIENCE', 'eventverse-web');
  const buyers: { userId: string; token: string }[] = [];
  for (const userId of [randomUUID(), randomUUID()]) {
    await db.query('INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)', [
      userId, `${userId}@example.test`, await bcrypt.hash(randomUUID(), 4),
    ]);
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(userId)
      .setIssuer('eventverse-api')
      .setAudience('eventverse-web')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(Buffer.from(secret));
    buyers.push({ userId, token });
  }

  const app = createApp();
  const { waiting, results } = await contendForEvent(db, eventId, () =>
    Promise.all(buyers.map(async ({ userId, token }) => {
      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .auth(token, { type: 'bearer' })
        .send({ tickets: 1 })
        .timeout(10_000);
      return { userId, status: response.status, body: response.body };
    })),
  );

  expect.soft(results.map(({ status }) => status).sort()).toEqual([201, 409]);
  expect.soft(waiting, 'both writers must reach the event lock').toBe(2);

  const stock = await db.query('SELECT capacity, seats_available FROM events WHERE id = $1', [eventId]);
  expect.soft(stock.rows).toEqual([{ capacity: 1, seats_available: 0 }]);
  const bookings = await db.query(
    'SELECT id, user_id, tickets, status FROM bookings WHERE event_id = $1',
    [eventId],
  );
  expect(bookings.rows).toHaveLength(1);
  const winner = results.find(({ status }) => status === 201);
  const loser = results.find(({ status }) => status === 409);
  expect(loser?.body.error.code).toBe('INSUFFICIENT_SEATS');
  expect(bookings.rows[0]).toEqual({
    id: winner?.body.data.id, user_id: winner?.userId, tickets: 1, status: 'confirmed',
  });
});
