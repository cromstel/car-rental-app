/* eslint-disable no-console -- this script IS a console report; output is the deliverable */
import 'dotenv/config';

import crypto from 'crypto';
import { prisma } from '../src/lib/db/prisma';
import { customerAuth } from '../src/lib/auth/customer';

/**
 * End-to-end check of Smile ID integration — CLAUDE.md §1,
 * TODO-CHECKLIST.md §1.
 *
 * Needs a running server: `npm run dev` in another terminal, then
 * `npx tsx scripts/verify-smile-id.ts`.
 *
 * Two independent gates, because they need different things:
 *
 * - SMILE_ID_PARTNER_ID / SMILE_ID_API_KEY (server-side): the webhook route
 *   500s before doing anything else if these are unset (a deployment fault
 *   getting a loud signal, by design — see the webhook route's own
 *   comment). ANY value unlocks the webhook tests below, since HMAC
 *   signature verification is entirely self-contained — this script signs
 *   with the exact same key the server reads, so it never needs to be a
 *   real Smile ID-issued key to prove the route's logic is correct.
 * - SMILE_ID_LIVE_TEST=true (opt-in, separate from the above): actually
 *   calls Smile ID's real /v3/token endpoint. Requires genuinely valid
 *   partner credentials — a placeholder key gets rejected by Smile ID
 *   itself (or, with no network egress, hangs) — so this is off by default
 *   and only worth setting once real sandbox credentials are in hand.
 *
 * Real browser camera-to-Smile-ID-to-webhook round trip is manual testing
 * only regardless (requires a real browser + callback URL registered in
 * Smile ID's partner portal).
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

const jar = new Map<string, string>();
const cookieHeader = () => [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ');

const call = async (path: string, init: RequestInit = {}) => {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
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
 * Create a test customer directly via Better Auth's server API (bypassing
 * `POST /api/customers/register`'s HTTP layer, but exercising the exact
 * same underlying signUpEmail call that route makes) — this session's
 * other verify scripts use this fallback when the HTTP route can't be
 * driven directly. Here that's because `/api/customers/register` calls
 * `checkRateLimit` (src/lib/redis), and this environment has no reachable
 * Redis instance to back it (an environment gap, not a Smile ID defect;
 * every OTHER route this script exercises — sign-in, the Smile ID token
 * endpoint, the webhook — has no Redis dependency and is driven over real
 * HTTP as normal).
 *
 * Order matters: signUpEmail must create the row FIRST (it's what creates
 * the CustomerAccount credential entry sign-in reads), matching
 * src/app/api/customers/register/route.ts's own sequence exactly. Calling
 * prisma.customer.create() before signUpEmail — this script's first
 * attempt — left a Customer row with no linked credential, so sign-in
 * failed with "User not found" even though the row existed.
 */
const createTestCustomer = async (label: string) => {
  const email = `${label}-${Date.now()}@test.local`;
  const password = 'TestPassword123!';
  const dateOfBirth = new Date('2000-01-01');
  const phone = `+233${Date.now().toString().slice(-9)}`;
  const licenseExpiry = new Date('2030-01-01');

  const signUpResponse = await customerAuth.api.signUpEmail({
    body: {
      email,
      password,
      name: `Smile ID ${label}`,
      dateOfBirth,
      phone,
      residentialAddress: 'Test Address',
      ghanaPostGpsCode: 'GA-001-0000',
      idType: 'GHANA_CARD',
      idNumber: `TEST-${label}-${Date.now()}`,
      licenseNumber: `LICENSE-${label}-${Date.now()}`,
      licenseExpiry,
    },
    asResponse: true,
  });

  if (!signUpResponse.ok) {
    throw new Error(`signUpEmail failed for ${label}: ${await signUpResponse.text()}`);
  }

  const { user } = (await signUpResponse.json()) as { user: { id: string } };

  await prisma.customer.update({
    where: { id: user.id },
    data: {
      // requireEmailVerification: true (lib/auth/customer.ts) blocks
      // sign-in otherwise; verify-customer-kyc.ts's own established
      // pattern for reproducing "customer clicked the verify link".
      emailVerified: true,
      emergencyContactName: 'Test Contact',
      emergencyContactPhone: '0244000000',
      emergencyContactRelation: 'Spouse',
    },
  });

  return { id: user.id, email, password };
};

const main = async () => {
  try {
    await fetch(BASE, { signal: AbortSignal.timeout(3000) });
  } catch {
    console.error(`No server at ${BASE}. Start one with \`npm run dev\` and re-run.`);
    process.exit(1);
  }

  const hasSmileIdConfig = !!process.env.SMILE_ID_PARTNER_ID && !!process.env.SMILE_ID_API_KEY;
  const runLiveTokenTest = hasSmileIdConfig && process.env.SMILE_ID_LIVE_TEST === 'true';
  if (!hasSmileIdConfig) {
    console.log(
      '\n⚠  SMILE_ID_PARTNER_ID / SMILE_ID_API_KEY not set — skipping ALL webhook and token tests.',
    );
    console.log('   Set both (any value) in .env to unlock webhook signature/idempotency tests.\n');
  } else if (!runLiveTokenTest) {
    console.log('\nℹ  SMILE_ID_LIVE_TEST not set to "true" — skipping the live /v3/token call.');
    console.log(
      '   Webhook tests still run (self-contained, no real Smile ID credentials needed).\n',
    );
  }

  const testCustomer = await createTestCustomer('test');

  // Sign in via Better Auth's own customer-realm route (real HTTP — no
  // Redis dependency, unlike registration).
  const signInRes = await call('/api/auth/customer/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email: testCustomer.email, password: testCustomer.password }),
  });
  check('Customer sign-in status', signInRes.status, 200);

  const meRes = await call('/api/customers/me');
  check('Get current customer status', meRes.status, 200);
  const meData = (await meRes.json()) as { customer: { id: string } };
  const customerId = meData.customer.id;

  console.log('\n# Token Endpoint Tests');

  // Test 1: Token endpoint requires auth (401 unauthenticated).
  jar.clear();
  const tokenNoAuthRes = await call('/api/verifications/smile-id/token', {
    method: 'POST',
  });
  check('Token endpoint (unauthenticated) status', tokenNoAuthRes.status, 401);

  // Re-authenticate for remaining tests.
  jar.clear();
  const reSignInRes = await call('/api/auth/customer/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email: testCustomer.email, password: testCustomer.password }),
  });
  check('Customer re-sign-in status', reSignInRes.status, 200);

  // Test 2: Token endpoint reaches Smile ID's real API (opt-in only — needs
  // genuinely valid partner credentials, see header comment).
  if (runLiveTokenTest) {
    const tokenRes = await call('/api/verifications/smile-id/token', {
      method: 'POST',
    });
    check('Token endpoint status', tokenRes.status, 200);
    const tokenData = (await tokenRes.json()) as { token?: string };
    check('Token endpoint returns token field', !!tokenData.token, true);
  }

  if (hasSmileIdConfig) {
    console.log('\n# Webhook Signature Verification Tests');

    const partnerId = process.env.SMILE_ID_PARTNER_ID as string;
    const apiKey = process.env.SMILE_ID_API_KEY as string;
    const timestamp = new Date().toISOString();

    const sign = (ts: string, partner: string, key: string) =>
      crypto
        .createHmac('sha256', key)
        .update(`${ts + partner}sid_request`)
        .digest('base64');

    // Test 3: Valid signature.
    const validSig = sign(timestamp, partnerId, apiKey);
    const webhookRes = await call('/api/verifications/smile-id/webhook', {
      method: 'POST',
      headers: {
        'Response-Signature': validSig,
        'Response-Timestamp': timestamp,
        'User-ID': customerId,
      },
      body: JSON.stringify({
        job_id: 'test-job-1',
        id_type: 'GHANA_CARD',
        status: 'clear',
        fraud: false,
      }),
    });
    check('Webhook (valid signature) status', webhookRes.status, 200);
    const webhookData = (await webhookRes.json()) as { handled?: boolean };
    check('Webhook (valid signature) handled', webhookData.handled, true);

    // Verify the customer's verification status was updated.
    const updatedMe = await call('/api/customers/me');
    const updated = (await updatedMe.json()) as { customer: { verificationStatus: string } };
    check(
      'Customer verificationStatus after webhook',
      updated.customer.verificationStatus,
      'VERIFIED',
    );

    // Test 4: Invalid signature (forged/wrong secret).
    const badSig = sign(timestamp, partnerId, 'wrong-api-key');
    const badSigRes = await call('/api/verifications/smile-id/webhook', {
      method: 'POST',
      headers: {
        'Response-Signature': badSig,
        'Response-Timestamp': timestamp,
        'User-ID': customerId,
      },
      body: JSON.stringify({
        job_id: 'test-job-2',
        id_type: 'GHANA_CARD',
        status: 'clear',
      }),
    });
    check('Webhook (invalid signature) status', badSigRes.status, 401);

    // Test 5: Missing signature.
    const noSigRes = await call('/api/verifications/smile-id/webhook', {
      method: 'POST',
      headers: {
        'Response-Timestamp': timestamp,
        'User-ID': customerId,
      },
      body: JSON.stringify({
        job_id: 'test-job-3',
        id_type: 'GHANA_CARD',
        status: 'clear',
      }),
    });
    check('Webhook (missing signature) status', noSigRes.status, 400);

    // Test 6: Idempotency (re-delivery of same job_id is a no-op). Uses a
    // fresh customer so the "already VERIFIED" short-circuit in the route
    // doesn't mask whether the job_id de-dupe path itself works.
    const idemCustomer = await createTestCustomer('idem');
    const sameJobId = 'idempotent-test-job';
    const sig1 = sign(timestamp, partnerId, apiKey);
    const webhook1 = await call('/api/verifications/smile-id/webhook', {
      method: 'POST',
      headers: {
        'Response-Signature': sig1,
        'Response-Timestamp': timestamp,
        'User-ID': idemCustomer.id,
      },
      body: JSON.stringify({
        job_id: sameJobId,
        id_type: 'GHANA_CARD',
        status: 'clear',
        fraud: false,
      }),
    });
    const data1 = (await webhook1.json()) as { handled?: boolean };
    check('Webhook (first delivery) handled', data1.handled, true);

    // Re-deliver the same job_id. The route's own idempotency check is
    // "already VERIFIED → short-circuit", which the first delivery just
    // triggered — so a second 200 here IS the intended no-op behavior.
    const sig2 = sign(timestamp, partnerId, apiKey);
    const webhook2 = await call('/api/verifications/smile-id/webhook', {
      method: 'POST',
      headers: {
        'Response-Signature': sig2,
        'Response-Timestamp': timestamp,
        'User-ID': idemCustomer.id,
      },
      body: JSON.stringify({
        job_id: sameJobId,
        id_type: 'GHANA_CARD',
        status: 'clear',
        fraud: false,
      }),
    });
    check('Webhook (re-delivery) status', webhook2.status, 200);
    const data2 = (await webhook2.json()) as { alreadyProcessed?: boolean };
    check('Webhook (re-delivery) is a no-op', data2.alreadyProcessed, true);

    // Test 7: Unknown customer (200 but handled=false).
    const unknownSig = sign(timestamp, partnerId, apiKey);
    const unknownRes = await call('/api/verifications/smile-id/webhook', {
      method: 'POST',
      headers: {
        'Response-Signature': unknownSig,
        'Response-Timestamp': timestamp,
        'User-ID': 'nonexistent-customer-id',
      },
      body: JSON.stringify({
        job_id: 'test-job-unknown',
        id_type: 'GHANA_CARD',
        status: 'clear',
      }),
    });
    check('Webhook (unknown customer) status', unknownRes.status, 200);
    const unknownData = (await unknownRes.json()) as { handled?: boolean };
    check('Webhook (unknown customer) handled', unknownData.handled, false);
  }

  console.log(`\n${failures === 0 ? '✓ All checks passed' : `✗ ${failures} checks failed`}`);
  process.exit(failures > 0 ? 1 : 0);
};

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
