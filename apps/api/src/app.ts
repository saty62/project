import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler } from 'express';
import { register } from './modules/auth/auth.controller.js';

const internalError: ErrorRequestHandler = (_error, _req, res, _next) => {
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Unexpected error.', requestId: randomUUID() },
  });
};

export function createApp() {
  const app = express();
  app.use(express.json());
  app.post('/api/auth/register', register);
  app.use(internalError);
  return app;
}
