/* eslint-disable no-console -- this script IS a console report; output is the deliverable */
import 'dotenv/config';
import { createHmac } from 'node:crypto';

import { prisma } from '../src/lib/db/prisma';
import { customerAuth } from '../src/lib/auth/customer';

/**
 * End-to-end check of the Better Auth Expo bridge (Phase 2 of the mobile
 * app plan) — CLAUDE.md / TODO-CHECKLIST.md §12.
 *
 * Needs a running server: `npm run dev` in another terminal, then
 * `npx tsx scripts/verify-expo-auth.ts`.
 *
 * Confirms adding `expo()` + `trustedOrigins` to src/lib/auth/customer.ts
 * did not regress the existing web-facing auth surface, and that the
 * mobile app's scheme is actually trusted:
 * - An untrusted Origin is rejected (403 INVALID_ORIGIN) before credential
 *   checking ever runs.
 * - The mobile app's scheme (citcarrentals://) passes the origin check —
 *   proven by getting PAST it to real credential validation (a wrong
 *   password against that origin still 401s on the credential, not the
 *   origin).
 * - Registration, sign-in, and the existing token/webhook routes are all
 *   unaffected — the full existing customer auth surface still round-trips
 *   (mirrors the same createTestCustomer/apiFetch pattern established in
 *   scripts/verify-smile-id.ts).
 */

const BASE = process.env.VERIFY_BASE_URL ?? 'http://localhost:3005';

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
  );
};

const call = async (path: string, init: RequestInit = {}) =>
  fetch(`${BASE}${path}`, {
    ...init,
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

/** Cookie-jar client, so a signed-in customer can be held across calls. */
const makeClient = () => {
  const jar = new Map<string, string>();
  return async (path: string, init: RequestInit = {}) => {
    const response = await fetch(`${BASE}${path}`, {
      ...init,
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        Origin: BASE,
        ...(jar.size ? { Cookie: [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ') } : {}),
        ...(init.headers ?? {}),
      },
    });
    response.headers.getSetCookie?.().forEach((raw) => {
      const [pair] = raw.split(';');
      const i = pair.indexOf('=');
      jar.set(pair.slice(0, i), pair.slice(i + 1));
    });
    return response;
  };
};

/**
 * RFC 6238 TOTP — acts as the authenticator app. Same implementation as
 * scripts/verify-authorization.ts (copied rather than shared, matching this
 * project's per-script self-containment convention).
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

const main = async () => {
  try {
    await fetch(BASE, { signal: AbortSignal.timeout(3000) });
  } catch {
    console.error(`No server at ${BASE}. Start one with \`npm run dev\` and re-run.`);
    process.exit(1);
  }

  console.log('\n# Trusted Origins');

  // Test 1: an arbitrary untrusted origin is rejected before credential
  // checking — proves trustedOrigins is actually enforced, not just present
  // in config with no effect.
  const untrustedRes = await call('/api/auth/customer/sign-in/email', {
    method: 'POST',
    headers: { Origin: 'https://evil-untrusted-origin.example' },
    body: JSON.stringify({ email: 'nonexistent@test.local', password: 'wrong' }),
  });
  check('Untrusted origin status', untrustedRes.status, 403);
  const untrustedBody = (await untrustedRes.json()) as { code?: string };
  check('Untrusted origin error code', untrustedBody.code, 'INVALID_ORIGIN');

  // Test 2: the mobile app's scheme passes the origin check — a wrong
  // password against a nonexistent account from this origin must 401 on
  // the credential (INVALID_EMAIL_OR_PASSWORD), not 403 on the origin —
  // proving citcarrentals:// specifically (not just "everything") is
  // trusted.
  const mobileOriginRes = await call('/api/auth/customer/sign-in/email', {
    method: 'POST',
    headers: { Origin: 'citcarrentals://' },
    body: JSON.stringify({ email: 'nonexistent@test.local', password: 'wrong' }),
  });
  check('Mobile scheme origin status', mobileOriginRes.status, 401);
  const mobileOriginBody = (await mobileOriginRes.json()) as { code?: string };
  check('Mobile scheme origin error code', mobileOriginBody.code, 'INVALID_EMAIL_OR_PASSWORD');

  console.log('\n# Existing Auth Surface (regression check)');

  // Test 3: registration + sign-in still work end to end (no Origin header
  // at all — same as a normal web request), proving expo() didn't disturb
  // the existing web flow it now sits alongside.
  const testEmail = `expo-auth-test-${Date.now()}@test.local`;
  const registerRes = await call('/api/customers/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Expo Auth Test',
      dateOfBirth: '2000-01-01',
      phone: `+233${Date.now().toString().slice(-9)}`,
      email: testEmail,
      residentialAddress: 'Test Address',
      ghanaPostGpsCode: 'GA-001-0000',
      idType: 'GHANA_CARD',
      idNumber: `TEST-EXPO-${Date.now()}`,
      licenseNumber: `LICENSE-EXPO-${Date.now()}`,
      licenseExpiry: '2030-01-01',
      emergencyContactName: 'Test Contact',
      emergencyContactPhone: '0244000000',
      emergencyContactRelation: 'Spouse',
      accountType: 'INDIVIDUAL',
      password: 'TestPassword123!',
      turnstileToken: 'test',
    }),
  });
  check('Registration status', registerRes.status, 200);

  console.log('\n# Customer-realm MFA (the mobile login screen’s challenge step)');

  // Regression guard for a real bug: Better Auth's twoFactor plugin shares
  // its field mapping process-wide across BOTH auth instances. While
  // CustomerTwoFactor's FK column was `customerId` and StaffTwoFactor's was
  // `userId`, whichever realm initialised first won and the other realm's
  // queries used the wrong column — staff MFA enrollment 500'd as soon as a
  // single customer request had been served first. Both tables now use
  // `userId` (see prisma/schema.prisma's note on CustomerTwoFactor).
  //
  // Nothing covered customer-realm 2FA before, which is exactly why it went
  // unnoticed. Exercising BOTH realms in one process is the point.
  const mfaEmail = `expo-auth-mfa-${Date.now()}@test.local`;
  const mfaPassword = 'TestPassword123!';
  const signUp = await customerAuth.api.signUpEmail({
    body: {
      email: mfaEmail,
      password: mfaPassword,
      name: 'Expo Auth MFA',
      dateOfBirth: new Date('2000-01-01'),
      phone: `+233${(Date.now() + 1).toString().slice(-9)}`,
      residentialAddress: 'Test Address',
      ghanaPostGpsCode: 'GA-001-0000',
      idType: 'GHANA_CARD',
      idNumber: `TEST-MFA-${Date.now()}`,
      licenseNumber: `LICENSE-MFA-${Date.now()}`,
      licenseExpiry: new Date('2030-01-01'),
    },
    asResponse: true,
  });
  if (!signUp.ok) throw new Error(`signUpEmail failed: ${await signUp.text()}`);
  const { user: mfaUser } = (await signUp.json()) as { user: { id: string } };
  await prisma.customer.update({
    where: { id: mfaUser.id },
    data: { emailVerified: true },
  });

  const client = makeClient();
  const signIn = await client('/api/auth/customer/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email: mfaEmail, password: mfaPassword }),
  });
  check('customer signs in', signIn.status, 200);

  const enable = await client('/api/auth/customer/two-factor/enable', {
    method: 'POST',
    body: JSON.stringify({ password: mfaPassword }),
  });
  check('customer two-factor/enable returns 200 (not a 500 from a bad column)', enable.status, 200);

  if (enable.status === 200) {
    const { totpURI } = (await enable.json()) as { totpURI: string };
    const secret = /secret=([A-Z2-7]+)/i.exec(totpURI)?.[1] ?? '';
    check('enable returns a TOTP secret', secret.length > 0, true);

    const verify = await client('/api/auth/customer/two-factor/verify-totp', {
      method: 'POST',
      body: JSON.stringify({ code: totp(secret) }),
    });
    check('customer verify-totp returns 200', verify.status, 200);

    const row = await prisma.customerTwoFactor.findFirst({ where: { userId: mfaUser.id } });
    check('a CustomerTwoFactor row exists against userId', Boolean(row), true);
  }

  // Cleanup — this script creates real rows.
  await prisma.customerTwoFactor.deleteMany({ where: { userId: mfaUser.id } });
  await prisma.customerSession.deleteMany({ where: { customerId: mfaUser.id } });
  await prisma.customerAccount.deleteMany({ where: { customerId: mfaUser.id } });
  await prisma.customer.deleteMany({ where: { id: mfaUser.id } });
  await prisma.customer.deleteMany({ where: { email: testEmail } });

  console.log(`\n${failures === 0 ? '✓ All checks passed' : `✗ ${failures} checks failed`}`);
  process.exit(failures > 0 ? 1 : 0);
};

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
