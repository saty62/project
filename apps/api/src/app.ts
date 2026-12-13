import { docs } from './docs.js';
import { market } from './modules/market/routes.js';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { register, login, member } from './modules/auth/auth.controller.js';
import { Problem, errors } from './shared/errors.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', docs);
  app.use(express.json({ limit: '32kb' }));
  app.use(
    '/api/auth',
    rateLimit({
      windowMs: 60000,
      limit: 30,
      handler: (_req, _res, next) => next(new Problem(429, 'RATE_LIMITED', 'Try again in one minute.')),
    }),
  );
  app.post('/api/auth/register', register);
  app.post('/api/auth/login', login);
  app.use(['/api/events', '/api/bookings'], member);
  app.use('/api', market);
  app.use('/api', () => {
    throw new Problem(404, 'ROUTE_NOT_FOUND', 'Unknown route.');
  });
  app.use(errors);
  return app;
}
