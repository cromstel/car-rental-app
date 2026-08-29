/* eslint-disable no-console -- this script IS a console report; its output
   is the deliverable, so per-line disables would outnumber the code. */
import 'dotenv/config';
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ENV_REGISTRY, envGroups, reportEnv, type EnvVariable } from '../src/lib/env/registry';

/**
 * Audit — and optionally regenerate — this project's environment files.
 *
 *   npm run check:env          audit what is set right now
 *   npm run check:env -- --prod   audit as if this were production
 *   npm run check:env -- --write  regenerate the template files
 *
 * `--write` rewrites `.env.example` and `.env.production.example` (both
 * tracked, both placeholders only) and creates `.env` / `.env.local` if
 * they are missing. It NEVER overwrites an existing `.env` or `.env.local`
 * — those hold real credentials, and a tool that can silently destroy a
 * developer's working secrets is a tool nobody runs twice. Missing keys
 * are appended to them instead, with a comment saying when and why.
 */

const args = new Set(process.argv.slice(2));
const production = args.has('--prod');
const write = args.has('--write');
const ROOT = process.cwd();

const line = (entry: EnvVariable, { forProduction = false } = {}): string => {
  const wrapped = entry.description.match(/.{1,72}(\s|$)/g) ?? [entry.description];
  const comment = wrapped.map((part) => `# ${part.trim()}`).join('\n');
  const TAGS: Record<EnvVariable['requirement'], string> = {
    boot: ' [REQUIRED TO BOOT]',
    feature: ' [required for this feature]',
    'dev-only': ' [dev/staging only — never set in production]',
    optional: ' [optional — has a default in code]',
  };
  const tag = TAGS[entry.requirement];
  // A secret never gets a pre-filled value, even where one would be
  // harmless — a template that ships with something that looks like a
  // credential is how placeholder values reach production.
  const value = entry.secret
    ? ''
    : ((forProduction ? entry.prodPlaceholder : undefined) ?? entry.devDefault ?? '');
  const quoted = value && /[\s#]/.test(value) ? `"${value}"` : value;
  return `#${tag}\n${comment}\n${entry.name}=${quoted}`;
};

const renderTemplate = (
  title: string,
  note: string,
  filter: (e: EnvVariable) => boolean,
  { forProduction = false } = {},
) => {
  const sections = envGroups()
    .map((group) => {
      const entries = ENV_REGISTRY.filter((entry) => entry.group === group && filter(entry));
      if (entries.length === 0) return '';
      return [
        `# ${'-'.repeat(70)}`,
        `# ${group}`,
        `# ${'-'.repeat(70)}`,
        entries.map((entry) => line(entry, { forProduction })).join('\n\n'),
      ].join('\n');
    })
    .filter(Boolean)
    .join('\n\n');

  return `${title}\n${note}\n\n${sections}\n`;
};

const EXAMPLE_HEADER = `# .env.example — every environment variable this app reads.
#
# Generated from src/lib/env/registry.ts by \`npm run check:env -- --write\`.
# Edit the registry, not this file, or the two will drift apart again.
#
# Copy to .env.local and fill in real values for local development.
# Next.js load order (later wins): .env → .env.local
# Never commit .env or .env.local — .gitignore already excludes them.`;

const EXAMPLE_NOTE = `# Every value here is a PLACEHOLDER. Blank means "you must supply this";
# a filled value is a safe non-secret default you can keep.`;

const PROD_HEADER = `# .env.production.example — the production shape of the same variables.
#
# Generated from src/lib/env/registry.ts by \`npm run check:env -- --write\`.
# Placeholders only. Real production values belong in your host's secret
# store, never in a file in this repository.`;

const PROD_NOTE = `# Differences from local development that are easy to get wrong:
#
#  - DATABASE_URL is a MySQL connection string, and the schema Prisma reads
#    is prisma/schema.mysql.prisma (generated — do not hand-edit).
#  - BETTER_AUTH_URL must be the real HTTPS origin. Over HTTPS the session
#    cookies gain a __Secure- prefix, which src/proxy.ts already checks for.
#  - BETTER_AUTH_SECRET must be DIFFERENT from every other environment.
#    Sharing it with staging makes a staging session a valid production one.
#  - The SEED_ADMIN_* variables must be absent. Staff accounts in production
#    are provisioned by an Administrator, never by the seed script.
#  - PAYSTACK_WEBHOOK_SECRET must match the webhook you registered in the
#    Paystack dashboard, or no online payment is ever confirmed.`;

const appendMissing = (file: string, missing: EnvVariable[]) => {
  const path = join(ROOT, file);
  const stamp = new Date().toISOString().slice(0, 10);
  const block = [
    '',
    `# --- Added by \`npm run check:env -- --write\` on ${stamp} ---`,
    '# These are in the registry but were missing from this file.',
    '',
    missing.map((entry) => line(entry)).join('\n\n'),
    '',
  ].join('\n');
  writeFileSync(path, readFileSync(path, 'utf8').replace(/\s*$/, '\n') + block);
  console.log(`  updated ${file} — appended ${missing.length} missing variable(s)`);
};

const ensureLocalFile = (file: string, header: string) => {
  const path = join(ROOT, file);
  if (!existsSync(path)) {
    writeFileSync(
      path,
      renderTemplate(header, EXAMPLE_NOTE, () => true),
    );
    console.log(`  created ${file} (placeholders only — fill in your own values)`);
    return;
  }
  const content = readFileSync(path, 'utf8');
  const missing = ENV_REGISTRY.filter(
    (entry) => !new RegExp(`^\\s*(export\\s+)?${entry.name}=`, 'm').test(content),
  );
  if (missing.length === 0) {
    console.log(`  ${file} already lists every registry variable`);
    return;
  }
  appendMissing(file, missing);
};

if (write) {
  console.log('\nRegenerating environment files from src/lib/env/registry.ts\n');

  writeFileSync(
    join(ROOT, '.env.example'),
    renderTemplate(EXAMPLE_HEADER, EXAMPLE_NOTE, () => true),
  );
  console.log('  wrote .env.example');

  writeFileSync(
    join(ROOT, '.env.production.example'),
    renderTemplate(PROD_HEADER, PROD_NOTE, (entry) => entry.requirement !== 'dev-only', {
      forProduction: true,
    }),
  );
  console.log('  wrote .env.production.example');

  // Never clobbered — see the header note.
  ensureLocalFile(
    '.env',
    `# .env — shared development defaults for this checkout.
#
# Not committed (.gitignore excludes it). Secrets are better placed in
# .env.local, which Next.js loads AFTER this file and which therefore wins.`,
  );
  ensureLocalFile(
    '.env.local',
    `# .env.local — your personal local overrides and secrets.
#
# Not committed, and loaded after .env so anything set here wins. This is
# the file .env.example tells you to create.`,
  );
  console.log('');
}

const report = reportEnv(process.env, { production });

console.log(`Environment audit (${production ? 'production' : 'development'} rules)\n`);
console.log(`  ${report.present.length}/${ENV_REGISTRY.length} registry variables are set`);

if (report.missing.length > 0) {
  console.log(`\n  MISSING (${report.missing.length}):`);
  report.missing.forEach((entry) => {
    console.log(`    ${entry.name}  [${entry.group}]`);
    console.log(`      ${entry.description.split('. ')[0].replace(/\.$/, '')}.`);
  });
}

if (report.misplaced.length > 0) {
  console.log(`\n  MUST NOT BE SET IN PRODUCTION (${report.misplaced.length}):`);
  report.misplaced.forEach((entry) => console.log(`    ${entry.name}`));
}

const unset = ENV_REGISTRY.filter(
  (entry) =>
    entry.requirement === 'feature' &&
    !report.present.includes(entry) &&
    !report.missing.includes(entry),
);
if (!production && unset.length > 0) {
  console.log(`\n  Unset, so these features are inert locally (${unset.length}):`);
  const byGroup = new Map<string, string[]>();
  unset.forEach((entry) =>
    byGroup.set(entry.group, [...(byGroup.get(entry.group) ?? []), entry.name]),
  );
  [...byGroup.entries()].forEach(([group, names]) =>
    console.log(`    ${group}: ${names.join(', ')}`),
  );
}

const failed = report.missing.length > 0 || report.misplaced.length > 0;
console.log(
  `\n${failed ? 'FAIL — fix the items above' : 'PASS — everything required is present'}\n`,
);
process.exit(failed ? 1 : 0);
