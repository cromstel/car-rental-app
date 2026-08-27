import path from 'node:path';
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma 7 config (replaces the deprecated package.json#prisma key).
// Schema/model source of truth is prisma/schema.prisma (SQLite, dev). The
// production MySQL variant is prisma/schema.mysql.prisma, regenerated from
// this file by scripts/sync-prisma-schemas.mjs — see that file's header.
export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
});
