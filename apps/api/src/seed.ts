import bcrypt from 'bcrypt';
import { database, disconnectDatabase } from './shared/database.js';

const url = new URL(process.env.DATABASE_URL || '');
if (
  !['localhost', '127.0.0.1', 'db'].includes(url.hostname) ||
  url.pathname !== '/eventverse' ||
  process.env.NODE_ENV === 'production'
)
  throw Error('Seed only a local eventverse database.');
const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 12 || Buffer.byteLength(password) > 72)
  throw Error('Provide a disposable DEMO_PASSWORD (12–72 bytes).');
const db = database();
try {
  for (const role of ['ADMIN', 'USER'] as const) {
    const email = role.toLowerCase() + '@example.test';
    await db.user.upsert({
      where: { email },
      update: {},
      create: { role, email, passwordHash: await bcrypt.hash(password, 12) },
    });
  }
  const events = [
    ['Blue Hour Jazz', 'Riverside Hall', 'Concert', 499, 24],
    ['Design After Dark', 'Studio 9', 'Workshop', 750, 8],
    ['City Half Marathon', 'Central Park', 'Sports', 299, 0],
    ['The Last Monsoon', 'Prithvi Theatre', 'Theatre', 650, 14],
    ['Indie Echoes', 'The Courtyard', 'Music', 390, 34],
    ['Build Together', 'Tech Square', 'Conference', 0, 120],
    ['Opening Night', 'The Loft', 'Concert', 450, 55],
  ] as const;
  for (const [i, [name, venue, category, price, seats]] of events.entries()) {
    const eventCode = 'DEMO-' + i;
    const startsAt = new Date();
    startsAt.setUTCDate(startsAt.getUTCDate() + (i === 6 ? -2 : 3 + i * 3));
    startsAt.setUTCHours(i === 2 ? 1 : 14, 0, 0, 0);
    await db.event.upsert({
      where: { eventCode },
      update: {},
      create: {
        name,
        venue,
        category,
        eventCode,
        ticketPrice: price,
        capacity: seats,
        seatsAvailable: seats,
        startsAt,
      },
    });
  }
} finally {
  await disconnectDatabase();
}
