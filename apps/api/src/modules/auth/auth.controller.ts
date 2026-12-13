import type { RequestHandler } from 'express';
import { z } from 'zod';
import { Problem } from '../../shared/errors.js';
import { authenticate, loginUser, registerUser } from './auth.service.js';

const credentials = (min: number) =>
  z.strictObject({
    email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
    password: z
      .string()
      .min(min)
      .refine((v) => Buffer.byteLength(v) <= 72, 'Use at most 72 bytes.'),
  });
export const register: RequestHandler = async (req, res) => {
  const { email, password } = credentials(12).parse(req.body);
  res.status(201).json({ data: await registerUser(email, password) });
};
export const login: RequestHandler = async (req, res) => {
  const { email, password } = credentials(1).parse(req.body);
  res.json({ data: await loginUser(email, password) });
};
export const member: RequestHandler = async (req, res, next) => {
  res.locals.account = await authenticate(req.headers.authorization);
  next();
};
export const admin: RequestHandler = (_req, res, next) => {
  if (res.locals.account.role !== 'ADMIN')
    throw new Problem(403, 'FORBIDDEN', 'Administrator access required.');
  next();
};
