import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '../generated/prisma/client.js';

export class Problem extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
function classify(e: unknown) {
  if (e instanceof Problem) return e;
  if (e instanceof ZodError)
    return new Problem(
      422,
      'VALIDATION_ERROR',
      e.issues.map((i) => (i.path.join('.') || 'Request') + ': ' + i.message).join('. '),
    );
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    return e.meta?.modelName === 'User'
      ? new Problem(409, 'EMAIL_TAKEN', 'Email already registered.')
      : new Problem(409, 'EVENT_CODE_TAKEN', 'Event code already in use.');
  }
  if (e instanceof SyntaxError) return new Problem(400, 'MALFORMED_JSON', 'Invalid JSON.');
  return new Problem(500, 'INTERNAL_ERROR', 'Unexpected error.');
}
export const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  const { status, code, message } = classify(err);
  const requestId = randomUUID();
  if (status >= 500) console.error({ code, requestId });
  res.status(status).json({ error: { code, message, requestId } });
};
