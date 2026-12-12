import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

let client: PrismaClient | undefined;

export function database() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required');
  client ??= new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  return client;
}

export async function disconnectDatabase() {
  await client?.$disconnect();
  client = undefined;
}
