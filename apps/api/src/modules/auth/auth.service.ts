import bcrypt from 'bcrypt';
import { createUser } from './user.repository.js';

const bcryptCost = 12;

export async function registerUser(email: string, password: string) {
  const passwordHash = await bcrypt.hash(password, bcryptCost);
  return createUser(email, passwordHash);
}
