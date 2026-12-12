import { randomUUID } from 'node:crypto';
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import bcrypt from 'bcrypt';
import { Client } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';

let postgres: StartedPostgreSqlContainer;
let db: Client;

beforeAll(async () => {
  postgres = await new PostgreSqlContainer('postgres:17-alpine')
    .withDatabase('eventverse_test')
    .withPassword(randomUUID())
    .start();

  const connectionString = postgres.getConnectionUri();
  vi.stubEnv('DATABASE_URL', connectionString);
  db = new Client({ connectionString });
  await db.connect();
}, 180_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  try {
    await db?.end();
  } finally {
    await postgres?.stop();
  }
});

it('POST /api/auth/register creates a USER with a private bcrypt password hash', async () => {
  const email = 'attendee@example.test';
  const password = randomUUID();
  const response = await request(createApp())
    .post('/api/auth/register')
    .send({ email, password });

  expect(response.status).toBe(201);
  expect(response.body).toStrictEqual({
    data: { id: expect.any(String), email, role: 'USER' },
  });

  const { rows } = await db.query<{ id: string; role: string; password_hash: string }>(
    'SELECT id, role, password_hash FROM users WHERE email = $1',
    [email],
  );
  expect(rows).toHaveLength(1);
  const account = rows[0]!;
  expect(account.id).toBe(response.body.data.id);
  expect(account.role).toBe('USER');
  expect(await bcrypt.compare(password, account.password_hash)).toBe(true);
});
