/* eslint-disable no-console -- this script IS a console report; its output
   is the deliverable, so per-line disables would outnumber the code. */
import 'dotenv/config';

import { prisma } from '../src/lib/db/prisma';
import { hashOtpCode, otpExpiresAt } from '../src/lib/auth/phone-otp';

/**
 * End-to-end check of the customer registration/KYC flow against a REAL
 * running server — PRD §6.1. Same reason as verify-auth.ts (its staff
 * counterpart): every bug this kind of script exists to catch lives in
 * the gap between Better Auth's config and what actually happens over
 * HTTP, which no unit test or type-check can see.
 *
 * Needs a running server: `npm run dev` in another terminal, then
 * `npx tsx scripts/verify-customer-kyc.ts`.
 *
 * One deliberate substitution: nothing here can read the OTP code an SMS
 * would have delivered (no provider is configured in this environment —
 * see lib/notifications/sms.ts — and even with one, intercepting a real
 * text message isn't this script's job). Steps 4–5 set up the OTP hash
 * directly with the exact `hashOtpCode`/`otpExpiresAt` functions the
 * send-otp route itself calls, then drive the verify-otp route over real
 * HTTP with the matching plaintext — this substitutes only the SMS
 * transport, not the hash/expiry/compare logic under test.
 *
 * Creates its own fixture customer under a `verify-kyc` prefix and
 * deletes it again — same convention as the other verify-*.ts scripts.
 */

const BASE = process.env.VERIFY_BASE_URL ?? 'http://localhost:3030';
const PREFIX = 'verify-kyc';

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

// The registration route rate-limits by `x-forwarded-for`, which a plain
// server-side fetch never sets — every run would otherwise share the same
// "unknown" bucket as every other run (and every manual curl/Invoke-
// WebRequest debugging call against the same route), tripping the real
// per-IP limit on nothing but this script's own repeated executions
// rather than anything worth testing. A random value per run keeps each
// execution in its own bucket without touching the rate limiter itself.
const RUN_IP = `verify-kyc-${Math.random().toString(36).slice(2)}`;

const call = async (path: string, init: RequestInit = {}) => {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
      Origin: BASE,
      'x-forwarded-for': RUN_IP,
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

const EMAIL = `${PREFIX}-${Date.now()}@example.test`;
const PHONE = '+233209990001';
const PASSWORD = 'Correct-Horse-Battery-Staple-1';

const cleanup = async () => {
  // Better Auth generates the Customer row's `id` itself (a random string,
  // not ours to prefix) — so matching fixtures for cleanup has to go by
  // email/phone instead, both of which this script does control.
  const fixtures = await prisma.customer.findMany({
    where: { OR: [{ email: { startsWith: PREFIX } }, { phone: PHONE }] },
    select: { id: true },
  });
  const ids = fixtures.map((f) => f.id);
  if (ids.length === 0) return;
  await prisma.verificationRecord.deleteMany({ where: { customerId: { in: ids } } });
  // CustomerTwoFactor's FK is `userId`, not `customerId` — see the note on
  // the model in prisma/schema.prisma for why both realms share that name.
  await prisma.customerTwoFactor.deleteMany({ where: { userId: { in: ids } } });
  await prisma.customerAccount.deleteMany({ where: { customerId: { in: ids } } });
  await prisma.customerSession.deleteMany({ where: { customerId: { in: ids } } });
  await prisma.customer.deleteMany({ where: { id: { in: ids } } });
};

const main = async () => {
  try {
    await fetch(BASE, { signal: AbortSignal.timeout(3000) });
  } catch {
    console.error(`No server at ${BASE}. Start one with \`npm run dev\` and re-run.`);
    process.exit(1);
  }

  await cleanup();

  console.log('\n1. Registration creates the account and fills in every KYC field\n');
  const registerBody = {
    accountType: 'INDIVIDUAL',
    fullName: 'Kyc Verify Mensah',
    dateOfBirth: '1995-06-15',
    phone: PHONE,
    email: EMAIL,
    residentialAddress: '1 Verify Road, Accra',
    ghanaPostGpsCode: 'GA-000-0000',
    idType: 'GHANA_CARD',
    idNumber: `${PREFIX}-id-${Date.now()}`,
    licenseNumber: `${PREFIX}-dl-${Date.now()}`,
    licenseExpiry: '2030-01-01',
    emergencyContactName: 'Ama Mensah',
    emergencyContactPhone: '+233209990099',
    emergencyContactRelation: 'Sister',
    password: PASSWORD,
    turnstileToken: 'dev-bypass',
  };
  const registerRes = await call('/api/customers/register', {
    method: 'POST',
    body: JSON.stringify(registerBody),
  });
  check('registration returns 200', registerRes.status, 200);

  const created = await prisma.customer.findUnique({ where: { email: EMAIL } });
  check('a Customer row exists', Boolean(created), true);
  check('accountType saved', created?.accountType, 'INDIVIDUAL');
  check('phone saved', created?.phone, PHONE);
  check('ghanaPostGpsCode saved', created?.ghanaPostGpsCode, 'GA-000-0000');
  check('verificationStatus starts PENDING', created?.verificationStatus, 'PENDING');
  check('a phone OTP hash was generated at signup', Boolean(created?.phoneOtpHash), true);

  console.log('\n2. Registering the same email again is rejected as a duplicate\n');
  const dupeRes = await call('/api/customers/register', {
    method: 'POST',
    body: JSON.stringify({
      ...registerBody,
      phone: '+233209990002',
      idNumber: `${PREFIX}-id-dupe`,
    }),
  });
  check('duplicate email registration returns 409', dupeRes.status, 409);

  console.log('\n3. Registering under 20 years old is rejected before it reaches the database\n');
  const underageRes = await call('/api/customers/register', {
    method: 'POST',
    body: JSON.stringify({
      ...registerBody,
      email: `${PREFIX}-underage-${Date.now()}@example.test`,
      idNumber: `${PREFIX}-id-underage`,
      dateOfBirth: new Date(Date.now() - 18 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    }),
  });
  check('under-20 registration returns 400', underageRes.status, 400);

  console.log('\n3b. Sign-in is refused before the email link is clicked\n');
  const unverifiedLoginRes = await call('/api/auth/customer/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  check('login before email verification returns 403', unverifiedLoginRes.status, 403);

  console.log('\n4. Signing in with the new credential works (session cookie set)\n');
  // Substituting "click the link in the verification email" — same
  // reasoning as the phone OTP substitution in the header note: nothing
  // here can read a real email, but the exact effect a click has
  // (emailVerified flips to true) is reproduced directly.
  await prisma.customer.update({ where: { email: EMAIL }, data: { emailVerified: true } });
  const loginRes = await call('/api/auth/customer/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  check('login returns 200', loginRes.status, 200);
  check('a session cookie was set', jar.size > 0, true);

  console.log('\n5. GET /api/customers/me reflects the signed-in customer\n');
  const meRes = await call('/api/customers/me');
  const me = await meRes.json();
  check('me returns 200', meRes.status, 200);
  check('me returns the right email', me.customer?.email, EMAIL);
  check('me shows phone not yet verified', me.customer?.phoneVerified, false);

  console.log('\n6. Verifying the phone with the wrong code is rejected\n');
  const wrongRes = await call('/api/customers/me/phone/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ code: '000000' }),
  });
  check('wrong code returns 400', wrongRes.status, 400);
  const stillUnverified = await prisma.customer.findUnique({ where: { email: EMAIL } });
  check('phoneVerified is still false after a wrong code', stillUnverified?.phoneVerified, false);

  console.log('\n7. Verifying the phone with the correct code succeeds\n');
  // Substituting the SMS transport, not the logic under test — see header.
  const knownCode = '482913';
  await prisma.customer.update({
    where: { email: EMAIL },
    data: { phoneOtpHash: hashOtpCode(knownCode), phoneOtpExpiresAt: otpExpiresAt() },
  });
  const correctRes = await call('/api/customers/me/phone/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ code: knownCode }),
  });
  check('correct code returns 200', correctRes.status, 200);
  const verified = await prisma.customer.findUnique({ where: { email: EMAIL } });
  check('phoneVerified is now true', verified?.phoneVerified, true);
  check('the OTP hash is cleared after use', verified?.phoneOtpHash, null);

  console.log('\n8. An expired code is rejected even if it matches\n');
  const expiredCode = '111111';
  await prisma.customer.update({
    where: { email: EMAIL },
    data: {
      phoneVerified: false,
      phoneOtpHash: hashOtpCode(expiredCode),
      phoneOtpExpiresAt: new Date(Date.now() - 1000),
    },
  });
  const expiredRes = await call('/api/customers/me/phone/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ code: expiredCode }),
  });
  check('expired code returns 400', expiredRes.status, 400);

  console.log('\n9. The route requires a signed-in session\n');
  const noSessionRes = await fetch(`${BASE}/api/customers/me`, { headers: { Origin: BASE } });
  check('anonymous request to /api/customers/me returns 401', noSessionRes.status, 401);

  await cleanup();

  console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'} — ${failures} failing check(s)\n`);
  process.exit(failures === 0 ? 0 : 1);
};

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
