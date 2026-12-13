import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from './app.js';
import { signingKey } from './modules/auth/auth.service.js';
import { database, disconnectDatabase } from './shared/database.js';
signingKey();
await database().$connect();
const app = createApp();
const web = fileURLToPath(new URL('../../web/dist/', import.meta.url));
app.use(express.static(web));
app.get('/register', (_req, res) => res.sendFile(web + 'index.html'));
const server = app.listen(Number(process.env.PORT || 3001), () => console.log('EventVerse ready'));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => void disconnectDatabase()));
}
