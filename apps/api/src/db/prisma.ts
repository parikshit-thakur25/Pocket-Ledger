import { PrismaClient } from '@prisma/client';

export function createPrismaClient(url?: string) {
  return new PrismaClient(
    url ? { datasources: { db: { url } } } : undefined,
  );
}

export const prisma = createPrismaClient();
