import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { expect } from 'vitest';
import { createApp } from '../src/app.js';
import { it } from './support/postgres.js';

it('POST /api/auth/register creates a USER with a private bcrypt password hash', async ({ db }) => {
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
