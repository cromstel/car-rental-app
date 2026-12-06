import path from 'node:path';
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * Prisma 7 config (replaces the deprecated `package.json#prisma` key).
 *
 * Schema/model source of truth is prisma/schema.prisma (SQLite, dev). The
 * production MySQL variant is prisma/schema.mysql.prisma, regenerated from
 * it by scripts/sync-prisma-schemas.mjs — see that file's header.
 *
 * The connection URL lives here rather than in the schema's datasource
 * block: Prisma 7 removed `url = env(...)` from schema files. Migrate and
 * introspection read it from this config; the application runtime instead
 * gets a driver adapter (src/lib/db/prisma.ts), so the URL is read in
 * exactly two places and never hard-coded in either.
 */
export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
  datasource: {
    url: process.env.DATABASE_URL!,
  },
  migrations: {
    seed: 'tsx scripts/seed.ts',
  },
});
