import './zod-polyfill';
import { PrismaClient } from '@prisma/client';

import { selectAdapter } from '@/lib/db/adapter';

/**
 * Prisma client singleton — IMPLEMENT.md §2 ("Prisma client singleton,
 * connection pooling aware, §10"). Next.js hot-reloads modules in dev,
 * which would otherwise create a fresh PrismaClient (and a fresh DB
 * connection pool) on every edit; stash the instance on `globalThis` in
 * development so it survives reloads.
 *
 * PRISMA 7 — DRIVER ADAPTERS. Prisma 7 removed `url = env(...)` from the
 * schema's datasource block and no longer ships a Rust query engine: the
 * client is handed a driver adapter that owns the actual connection, and
 * queries are compiled in TypeScript. So the connection string is read
 * here (runtime) and in prisma.config.ts (migrations) — nowhere else.
 *
 * The dev adapter is better-sqlite3, matching prisma/schema.prisma's
 * `sqlite` provider. Production runs MySQL against
 * prisma/schema.mysql.prisma via `@prisma/adapter-mariadb` (Prisma's
 * MySQL-compatible adapter). `selectAdapter` below picks between them on
 * `DATABASE_URL`'s protocol rather than on NODE_ENV, so a staging box
 * pointed at MySQL behaves correctly, and a production box accidentally
 * pointed at a SQLite file does too instead of silently mismatching.
 *
 * THE ADAPTER IS ONLY HALF OF IT — the GENERATED CLIENT is provider-bound
 * too. Pairing this file's MySQL branch with a client generated from
 * prisma/schema.prisma (sqlite) fails at construction with "The Driver
 * Adapter `@prisma/adapter-mariadb`, based on `mysql`, is not compatible
 * with the provider `sqlite` specified in the Prisma schema" — verified,
 * not theoretical. A production deploy must therefore run
 * `npm run db:generate:mysql` (generates against schema.mysql.prisma)
 * BEFORE `npm run build`, or the MySQL branch throws on first use no
 * matter how correct DATABASE_URL is.
 *
 * NOT YET EXERCISED AGAINST A REAL MySQL INSTANCE — no MySQL server has
 * been reachable from any environment this was written in. Adapter
 * selection is unit-verified for all four protocol cases; actually
 * connecting is not. Run `npm run db:generate:mysql` +
 * `npm run db:migrate:deploy:mysql` and exercise a read/write against a
 * real instance before trusting it in production.
 */
declare global {
  // eslint-disable-next-line vars-on-top -- `var` is required syntax inside `declare global`, not a real binding
  var prismaGlobal: PrismaClient | undefined;
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  // Failing loudly here beats a confusing "table does not exist" later:
  // an unset DATABASE_URL means .env was never copied (see .env.example).
  throw new Error('DATABASE_URL is not set — copy .env.example to .env (IMPLEMENT.md §4)');
}

const createPrismaClient = (): PrismaClient =>
  new PrismaClient({
    adapter: selectAdapter(databaseUrl),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

export const prisma: PrismaClient = global.prismaGlobal ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  global.prismaGlobal = prisma;
}
