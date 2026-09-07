/* eslint-disable no-console -- this script IS a console report; its output
   is the deliverable, so per-line disables would outnumber the code. */
import 'dotenv/config';
import { createHmac } from 'node:crypto';

import { prisma } from '../src/lib/db/prisma';

/**
 * End-to-end check of the staff authentication stack — PRD §6.1,
 * IMPLEMENT.md §12.
 *
 * Needs a running server: `npm run dev` in another terminal, then
 * `npx tsx scripts/verify-auth.ts`. It drives real HTTP against the real
 * Better Auth routes rather than calling library functions, because every
 * bug this script exists to catch lived in the gap between the two.
 *
 * It was written after a single run of `npm run db:seed` turned up four
 * defects that had made the admin dashboard unreachable since the project
 * began, none of which type-checking or unit tests could have found:
 *
 *  1. `staffAuth.api.signUpEmail` refused to create the first
 *     administrator ("Email and password sign up is not enabled") —
 *     Better Auth's `disableSignUp` gates the server API too, so there was
 *     no way to bootstrap a login at all.
 *  2. `StaffAccount`/`CustomerAccount` were missing the `issuer` column
 *     Better Auth 1.7 keys credentials on, so sign-in could never match a
 *     credential and answered INVALID_EMAIL_OR_PASSWORD for a correct
 *     password.
 *  3. `User.mfaEnabled` defaulted to `true`, so the "mandatory,
 *     non-skippable" MFA gate never fired for a newly provisioned account
 *     and every staff member silently skipped enrollment.
 *  4. The twoFactor plugin's `twoFactorEnabled` field was not remapped to
 *     the `mfaEnabled` column, so finishing enrollment 500'd.
 *
 * Each numbered stage below is a regression test for one of those, plus
 * the authorization behaviour that only matters once login works.
 */

const BASE = process.env.VERIFY_BASE_URL ?? 'http://localhost:3005';
const EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'admin@cit-car-rentals.example';
const PASSWORD = process.env.SEED_ADMIN_PASSWORD;

if (!PASSWORD) {
  console.error(
    'SEED_ADMIN_PASSWORD must be set to a non-empty value (set it in .env, dev/staging only) — aborting rather than attempting a login with an empty password.',
  );
  process.exit(1);
}

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
  );
};

/** Minimal cookie jar — enough for one session across a handful of calls. */
const jar = new Map<string, string>();
const cookieHeader = () => [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ');

const call = async (path: string, init: RequestInit = {}) => {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
      // Better Auth rejects state-changing calls without an Origin
      // (MISSING_OR_NULL_ORIGIN) — the browser always sends one.
      Origin: BASE,
      ...(jar.size ? { Cookie: cookieHeader() } : {}),
      ...(init.headers ?? {}),
    },
  });
  response.headers.getSetCookie?.().forEach((raw) => {
    const [pair] = raw.split(';');
    const index = pair.indexOf('=');
    jar.set(pair.slice(0, index), pair.slice(index + 1));
  });
  return response;
};

/**
 * RFC 6238 TOTP, so the script can act as the authenticator app.
 *
 * Bitwise arithmetic is the algorithm, not a shortcut — the dynamic
 * truncation step in RFC 6238 §5.3 is defined in those terms, so the
 * Airbnb `no-bitwise` rule is switched off for this function alone.
 */
/* eslint-disable no-bitwise -- RFC 6238 §5.3 dynamic truncation */
const totp = (base32Secret: string): string => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = base32Secret
    .replace(/=+$/, '')
    .split('')
    .map((char) => alphabet.indexOf(char).toString(2).padStart(5, '0'))
    .join('');
  const bytes = (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2));

  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / 30)));
  const digest = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const offset = digest[digest.length - 1] & 0xf;
  const code =
    (((digest[offset] & 0x7f) << 24) |
      (digest[offset + 1] << 16) |
      (digest[offset + 2] << 8) |
      digest[offset + 3]) %
    1_000_000;
  return String(code).padStart(6, '0');
};
/* eslint-enable no-bitwise */

const setRole = async (role: string, branchId: string | null) =>
  prisma.user.update({
    where: { email: EMAIL },
    data: {
      role,
      department: role === 'FINANCE_ADMIN' ? 'FINANCE_BILLING' : 'OPERATIONS',
      branchId,
    },
  });

const main = async () => {
  if (!PASSWORD) {
    console.error('Set SEED_ADMIN_PASSWORD to the password the seed used, then re-run.');
    process.exit(1);
  }
  try {
    await fetch(BASE, { signal: AbortSignal.timeout(3000) });
  } catch {
    console.error(`No server at ${BASE}. Start one with \`npm run dev\` and re-run.`);
    process.exit(1);
  }

  const user = await prisma.user.findUnique({ where: { email: EMAIL } });
  if (!user) {
    console.error(`No seeded administrator (${EMAIL}). Run \`npm run db:seed\` first.`);
    process.exit(1);
  }
  const originalRole = user.role;
  const originalBranch = user.branchId;
  // Enrollment is one-way, so start every run from a known un-enrolled
  // state rather than assuming a fresh database.
  await prisma.staffTwoFactor.deleteMany({ where: { userId: user.id } });
  await prisma.user.update({ where: { id: user.id }, data: { mfaEnabled: false } });
  await setRole('ADMIN', null);

  console.log('\n1. The seeded credential actually signs in');
  {
    const bad = await call('/api/auth/staff/sign-in/email', {
      method: 'POST',
      body: JSON.stringify({ email: EMAIL, password: 'definitely-not-the-password' }),
    });
    check('a wrong password is rejected', bad.status, 401);

    const good = await call('/api/auth/staff/sign-in/email', {
      method: 'POST',
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });
    check('the seeded password is accepted', good.status, 200);
    check('a staff session cookie is set', jar.has('cit-staff.session_token'), true);
  }

  console.log('\n2. MFA is mandatory before any admin route opens');
  {
    await ['/admin', '/admin/fleet', '/admin/no-shows'].reduce(
      (chain, path) =>
        chain.then(async () => {
          const response = await call(path);
          check(
            `${path} redirects to enrollment`,
            response.headers.get('location')?.endsWith('/admin/mfa-setup'),
            true,
          );
        }),
      Promise.resolve(),
    );
    const api = await call('/api/tax-rules');
    check(
      'API routes are gated too, not just pages',
      api.headers.get('location')?.endsWith('/admin/mfa-setup'),
      true,
    );
    const setup = await call('/admin/mfa-setup');
    check('the enrollment page itself is reachable', setup.status, 200);
  }

  console.log('\n3. TOTP enrollment completes and opens the dashboard');
  {
    const enable = await call('/api/auth/staff/two-factor/enable', {
      method: 'POST',
      body: JSON.stringify({ password: PASSWORD }),
    });
    check('enable returns a TOTP secret', enable.status, 200);
    const { totpURI } = (await enable.json()) as { totpURI: string };
    const secret = /secret=([A-Z2-7]+)/i.exec(totpURI)?.[1] ?? '';
    check('the URI carries a base32 secret', secret.length > 0, true);

    const verify = await call('/api/auth/staff/two-factor/verify-totp', {
      method: 'POST',
      body: JSON.stringify({ code: totp(secret) }),
    });
    check('a valid TOTP code is accepted', verify.status, 200);

    const persisted = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
    check('mfaEnabled is written to the right column', persisted.mfaEnabled, true);

    const dashboard = await call('/admin');
    check('the dashboard finally opens', dashboard.status, 200);
  }

  console.log('\n4. Role gating denies what it should');
  {
    await setRole('STAFF', null);
    await ['/admin/tax', '/admin/invoices', '/admin/pricing'].reduce(
      (chain, path) =>
        chain.then(async () => {
          const response = await call(path);
          check(
            `STAFF is turned away from ${path}`,
            response.headers.get('location')?.endsWith('/admin/unauthorized'),
            true,
          );
        }),
      Promise.resolve(),
    );
    const allowed = await call('/admin/fleet');
    check('STAFF still reaches the fleet screen', allowed.status, 200);

    await setRole('FINANCE_ADMIN', null);
    const finance = await call('/admin/invoices');
    check('FINANCE_ADMIN reaches invoices', finance.status, 200);
  }

  console.log('\n5. Branch scoping hides other branches');
  {
    const [home, other] = await prisma.branch.findMany({ take: 2, orderBy: { name: 'asc' } });
    const vehicleType = await prisma.vehicleType.findFirstOrThrow();
    const plates = ['VERIFY-A', 'VERIFY-B'];
    await Promise.all(
      [home, other].map((branch, index) =>
        prisma.vehicle.upsert({
          where: { plateNumber: plates[index] },
          update: { branchId: branch.id },
          create: {
            branchId: branch.id,
            vehicleTypeId: vehicleType.id,
            make: 'Verify',
            model: 'Fixture',
            year: 2024,
            plateNumber: plates[index],
            vin: `VIN-${plates[index]}`,
            status: 'AVAILABLE',
          },
        }),
      ),
    );

    await setRole('BRANCH_MANAGER', home.id);
    const scoped = await call('/api/vehicles?pageSize=100');
    const scopedPlates = ((await scoped.json()) as { vehicles: { plateNumber: string }[] }).vehicles
      .map((vehicle) => vehicle.plateNumber)
      .filter((plate) => plates.includes(plate));
    check('a branch manager sees only their own branch', scopedPlates, ['VERIFY-A']);

    await setRole('ADMIN', null);
    const all = await call('/api/vehicles?pageSize=100');
    const allPlates = ((await all.json()) as { vehicles: { plateNumber: string }[] }).vehicles
      .map((vehicle) => vehicle.plateNumber)
      .filter((plate) => plates.includes(plate))
      .sort();
    check('an administrator sees both', allPlates, ['VERIFY-A', 'VERIFY-B']);

    await prisma.vehicle.deleteMany({ where: { plateNumber: { in: plates } } });
  }

  await setRole(originalRole, originalBranch);
  console.log(
    `\n${failures === 0 ? 'PASS — all checks green' : `FAIL — ${failures} check(s) failed`}\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
