import { PrismaClient } from '@prisma/client';

/**
 * Prisma client singleton — IMPLEMENT.md §2 ("Prisma client singleton,
 * connection pooling aware, §10"). Next.js hot-reloads modules in dev,
 * which would otherwise create a fresh PrismaClient (and a fresh DB
 * connection pool) on every edit; stash the instance on `globalThis` in
 * development so it survives reloads.
 */
declare global {
  // eslint-disable-next-line vars-on-top -- `var` is required syntax inside `declare global`, not a real binding
  var prismaGlobal: PrismaClient | undefined;
}

export const prisma: PrismaClient =
  global.prismaGlobal ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  global.prismaGlobal = prisma;
}
