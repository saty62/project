import { database } from '../../shared/database.js';

export function createUser(email: string, passwordHash: string) {
  return database().user.create({
    data: { email, passwordHash },
    select: { id: true, email: true, role: true },
  });
}
