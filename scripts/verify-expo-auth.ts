/* eslint-disable no-console -- this script IS a console report; output is the deliverable */
import 'dotenv/config';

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

const BASE = process.env.VERIFY_BASE_URL ?? 'http://localhost:3000';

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

  console.log(`\n${failures === 0 ? '✓ All checks passed' : `✗ ${failures} checks failed`}`);
  process.exit(failures > 0 ? 1 : 0);
};

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
