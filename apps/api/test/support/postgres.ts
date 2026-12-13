import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { Client } from 'pg';
import { test, vi } from 'vitest';
import { disconnectDatabase } from '../../src/shared/database.js';

export const it = test.extend('db', { scope: 'file' }, async ({}, { onCleanup }) => {
  // CI can provide a disposable local cluster. Give each worker a fresh database.
  const local = process.env.TEST_POSTGRES_URL;
  const name = 'eventverse_test_' + randomUUID().replaceAll('-', '');
  const admin = local ? new Client({ connectionString: local }) : undefined;
  if (local && admin) {
    if (!['127.0.0.1', 'localhost'].includes(new URL(local).hostname)) {
      throw new Error('Tests require local PostgreSQL');
    }
    await admin.connect();
    await admin.query('CREATE DATABASE ' + name);
  }
  const postgres = local ? undefined : await new PostgreSqlContainer('postgres:17-alpine')
    .withDatabase('eventverse_test')
    .withPassword(randomUUID())
    .start();

  const connectionString = local ? new URL('/' + name, local).href : postgres!.getConnectionUri();
  vi.stubEnv('DATABASE_URL', connectionString);
  const db = new Client({ connectionString });

  onCleanup(async () => {
    try {
      await Promise.all([disconnectDatabase(), db.end()]);
    } finally {
      vi.unstubAllEnvs();
      await postgres?.stop();
      if (admin) {
        try {
          await admin.query('DROP DATABASE ' + name + ' WITH (FORCE)');
        } finally {
          await admin.end();
        }
      }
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
