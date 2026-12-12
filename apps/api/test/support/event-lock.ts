import { setTimeout as delay } from 'node:timers/promises';
import type { Client } from 'pg';

// A second writer can queue behind the first writer instead of the lock holder.
// Follow the blocking chain so both sessions must be waiting on this transaction.
async function countWaiters(db: Client) {
  const { rows } = await db.query<{ waiting: number }>(`
    WITH RECURSIVE blocked(pid) AS (
      SELECT pg_backend_pid()
      UNION
      SELECT l.pid FROM pg_locks l
      JOIN blocked b ON b.pid = ANY(pg_blocking_pids(l.pid))
      WHERE NOT l.granted
    )
    SELECT count(*)::int - 1 AS waiting FROM blocked
  `);
  return rows[0]!.waiting;
}

export async function contendForEvent<T>(
  db: Client,
  eventId: string,
  startRequests: () => Promise<T>,
) {
  await db.query('BEGIN');
  let requests: Promise<T>;
  let waiting = 0;
  try {
    const lock = await db.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);
    if (lock.rowCount !== 1) throw new Error('Expected a committed event to lock');

    requests = startRequests();
    const finished = requests.then(() => true, () => true);
    const deadline = performance.now() + 3_000;
    while (performance.now() < deadline) {
      waiting = await countWaiters(db);
      if (waiting >= 2 || await Promise.race([finished, delay(15, false)])) break;
    }
  } finally {
    // Release only the observer's lock. Each request owns its transaction.
    await db.query('ROLLBACK');
  }
  return { waiting, results: await requests };
}
