import { database } from '../../shared/database.js';

export function createUser(email: string, passwordHash: string) {
  return database().user.create({
    data: { email, passwordHash },
    select: { id: true, email: true, role: true },
  });
}

export const findByEmail = (email: string) => database().user.findUnique({ where: { email } });
export const findAccount = (id: string) =>
  database().user.findUnique({ where: { id }, select: { id: true, email: true, role: true } });
