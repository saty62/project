import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { expect, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { it } from './support/postgres.js';

it('rejects invalid credentials, role injection and duplicate normalized accounts', async () => {
  const api = request(createApp());
  const credentials = { email: 'Member@example.test', password: randomUUID() };
  for (const invalid of [
    { role: 'ADMIN' },
    { password: 'short' },
    { password: 'é'.repeat(37) },
    { email: 'bad' },
  ]) {
    await api
      .post('/api/auth/register')
      .send({ ...credentials, ...invalid })
      .expect(422);
  }
  const results = await Promise.all(
    ['Member@example.test', ' member@example.test '].map((email) =>
      api.post('/api/auth/register').send({ ...credentials, email }),
    ),
  );
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  expect(results.find((r) => r.status === 201)?.body.data.email).toBe('member@example.test');
});

it('issues signed sessions, rejects wrong passwords and checks the current database role', async ({
  db,
}) => {
  vi.stubEnv('JWT_SECRET', randomUUID());
  const api = request(createApp());
  const creds = { email: 'fresh@example.test', password: randomUUID() };
  await api.post('/api/auth/register').send(creds).expect(201);
  await api
    .post('/api/auth/login')
    .send({ ...creds, password: randomUUID() })
    .expect(401);
  const {
    body: { data },
  } = await api.post('/api/auth/login').send(creds).expect(200);
  expect(data.user).toEqual({ email: creds.email, id: expect.any(String), role: 'USER' });
  await api
    .get('/api/events')
    .set('Authorization', 'Bearer ' + data.accessToken + 'bad')
    .expect(401);
  const create = () => api.post('/api/events').auth(data.accessToken, { type: 'bearer' }).send({});
  await create().expect(403);
  await db.query("UPDATE users SET role='ADMIN' WHERE email=$1", [creds.email]);
  expect((await create()).status).not.toBe(403);
  vi.stubEnv('JWT_SECRET', randomUUID());
  await create().expect(401);
});
