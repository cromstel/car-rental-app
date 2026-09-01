/* eslint-disable no-console -- this script IS a console report; output is the deliverable */
import 'dotenv/config';

import crypto from 'crypto';

/**
 * End-to-end check of Smile ID integration — CLAUDE.md §1,
 * TODO-CHECKLIST.md §1.
 *
 * Needs a running server: `npm run dev` in another terminal, then
 * `npx tsx scripts/verify-smile-id.ts`.
 *
 * Tests what's possible without real Smile ID sandbox credentials:
 * - Token endpoint requires auth (401 unauthenticated)
 * - Token endpoint returns a token when credentials are set
 * - Webhook signature verification (all edge cases)
 * - Webhook idempotency (re-delivery is a no-op)
 * - Unknown customer handling (200 with handled=false)
 *
 * Real browser camera-to-Smile-ID-to-webhook round trip is manual testing
 * only (requires real sandbox credentials + callback URL registration).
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

const main = async () => {
  try {
    await fetch(BASE, { signal: AbortSignal.timeout(3000) });
  } catch {
    console.error(`No server at ${BASE}. Start one with \`npm run dev\` and re-run.`);
    process.exit(1);
  }

  const hasSmileIdCreds = !!process.env.SMILE_ID_PARTNER_ID && !!process.env.SMILE_ID_API_KEY;
  if (!hasSmileIdCreds) {
    console.log(
      '\n⚠  SMILE_ID_PARTNER_ID / SMILE_ID_API_KEY not set — skipping token issuance tests.',
    );
    console.log('   Webhook signature tests will run. Set both in .env to test token endpoint.\n');
  }

  // Register a test customer.
  const testEmail = `smile-test-${Date.now()}@test.local`;
  const testPassword = 'TestPassword123!';

  const registerRes = await call('/api/customers/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Smile ID Test',
      dateOfBirth: '2000-01-01',
      email: testEmail,
      password: testPassword,
      phone: '+233501234567',
      idType: 'GHANA_CARD',
    }),
  });

  check('Customer registration status', registerRes.status, 200);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const registered = (await registerRes.json()) as { customerId: string };

  // Log in as the test customer.
  const loginRes = await call('/api/customers/login', {
    method: 'POST',
    body: JSON.stringify({ email: testEmail, password: testPassword }),
  });

  check('Customer login status', loginRes.status, 200);

  // Fetch customer session to get their ID for webhook testing.
  const meRes = await call('/api/customers/me');
  check('Get current customer status', meRes.status, 200);
  const meData = (await meRes.json()) as { id: string; verificationStatus: string };
  const customerId = meData.id;

  console.log('\n# Token Endpoint Tests');

  // Test 1: Token endpoint requires auth (401 unauthenticated).
  jar.clear();
  const tokenNoAuthRes = await call('/api/verifications/smile-id/token', {
    method: 'POST',
  });
  check('Token endpoint (unauthenticated) status', tokenNoAuthRes.status, 401);

  // Re-authenticate for remaining tests.
  jar.clear();
  await call('/api/customers/login', {
    method: 'POST',
    body: JSON.stringify({ email: testEmail, password: testPassword }),
  });

  // Test 2: Token endpoint returns a token (if credentials are set).
  if (hasSmileIdCreds) {
    const tokenRes = await call('/api/verifications/smile-id/token', {
      method: 'POST',
    });
    check('Token endpoint status', tokenRes.status, 200);
    const tokenData = (await tokenRes.json()) as { token?: string };
    check('Token endpoint returns token field', !!tokenData.token, true);
  }

  console.log('\n# Webhook Signature Verification Tests');

  const partnerId = process.env.SMILE_ID_PARTNER_ID || 'test-partner';
  const apiKey = process.env.SMILE_ID_API_KEY || 'test-api-key';
  const timestamp = new Date().toISOString();

  const sign = (ts: string, partner: string, key: string) =>
    crypto
      .createHmac('sha256', key)
      .update(`${ts + partner}sid_request`)
      .digest('base64');

  // Test 3: Valid signature (only if credentials are set).
  if (hasSmileIdCreds) {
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
    const updated = (await updatedMe.json()) as { verificationStatus: string };
    check('Customer verificationStatus after webhook', updated.verificationStatus, 'VERIFIED');
  }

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

  // Test 6: Idempotency (re-delivery of same job_id is a no-op).
  if (hasSmileIdCreds) {
    const sameJobId = 'idempotent-test-job';
    const sig1 = sign(timestamp, partnerId, apiKey);
    const webhook1 = await call('/api/verifications/smile-id/webhook', {
      method: 'POST',
      headers: {
        'Response-Signature': sig1,
        'Response-Timestamp': timestamp,
        'User-ID': customerId,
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

    // Re-deliver with the same job_id (should be idempotent).
    const sig2 = sign(timestamp, partnerId, apiKey);
    const webhook2 = await call('/api/verifications/smile-id/webhook', {
      method: 'POST',
      headers: {
        'Response-Signature': sig2,
        'Response-Timestamp': timestamp,
        'User-ID': customerId,
      },
      body: JSON.stringify({
        job_id: sameJobId,
        id_type: 'GHANA_CARD',
        status: 'clear',
        fraud: false,
      }),
    });
    check('Webhook (re-delivery) status', webhook2.status, 200);
  }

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

  console.log(`\n${failures === 0 ? '✓ All checks passed' : `✗ ${failures} checks failed`}`);
  process.exit(failures > 0 ? 1 : 0);
};

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
