import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

/**
 * Pick the Prisma 7 driver adapter from the connection string's protocol —
 * `file:` (SQLite, dev) or `mysql://` / `mariadb://` (production).
 *
 * Lives in its own module rather than inside lib/db/prisma.ts so it can be
 * unit-tested without importing that file, whose top level constructs a
 * real PrismaClient and requires DATABASE_URL to be set.
 *
 * Selection is on the URL's protocol rather than NODE_ENV so a staging box
 * pointed at MySQL behaves correctly, and a production box accidentally
 * pointed at a SQLite file does too instead of silently mismatching.
 *
 * Adapters are NOT interchangeable: handing a MySQL URL to the SQLite
 * adapter fails deep inside the driver with an unhelpful error, so an
 * unrecognised protocol is rejected here, by name, instead.
 */
export const selectAdapter = (url: string) => {
  if (url.startsWith('file:')) return new PrismaBetterSqlite3({ url });
  if (url.startsWith('mysql://') || url.startsWith('mariadb://')) return new PrismaMariaDb(url);

  throw new Error(
    `DATABASE_URL has an unsupported protocol: "${url.split(':')[0]}:". ` +
      'Expected file: (SQLite, dev) or mysql:// / mariadb:// (production) — see .env.example.',
  );
};
