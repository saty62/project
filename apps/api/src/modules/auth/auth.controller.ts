import type { RequestHandler } from 'express';
import { z } from 'zod';
import { registerUser } from './auth.service.js';

const credentials = z.object({
  email: z.email(),
  password: z.string(),
});

export const register: RequestHandler = async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const user = await registerUser(email, password);
  res.status(201).json({ data: user });
};
