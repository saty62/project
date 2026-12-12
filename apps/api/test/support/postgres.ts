import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { Client } from 'pg';
import { test, vi } from 'vitest';
import { disconnectDatabase } from '../../src/shared/database.js';

export const it = test.extend('db', { scope: 'file' }, async ({}, { onCleanup }) => {
  const postgres = await new PostgreSqlContainer('postgres:17-alpine')
    .withDatabase('eventverse_test')
    .withPassword(randomUUID())
    .start();

  const connectionString = postgres.getConnectionUri();
  vi.stubEnv('DATABASE_URL', connectionString);
  const db = new Client({ connectionString });

  onCleanup(async () => {
    try {
      await Promise.all([disconnectDatabase(), db.end()]);
    } finally {
      vi.unstubAllEnvs();
      await postgres.stop();
    }
  });

  return db;
});

// Keep container startup and migrations outside the timeout for each HTTP test.
it.beforeAll(async ({ db }) => {
  const prismaCli = fileURLToPath(import.meta.resolve('prisma/build/index.js'));
  await promisify(execFile)(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: new URL('../../', import.meta.url),
  });
  await db.connect();
}, 180_000);
