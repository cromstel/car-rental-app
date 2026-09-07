/* eslint-disable no-console -- this script IS a console report; output is the deliverable */
import 'dotenv/config';

import { prisma } from '../src/lib/db/prisma';
import { customerAuth } from '../src/lib/auth/customer';
import { executeReturnInspection } from '../src/lib/booking/execute-inspection';

/**
 * End-to-end check of the backend endpoints the mobile app's remaining
 * screens need — TODO-CHECKLIST.md §12 (Phase 4).
 *
 * Needs a running server: `npm run dev` in another terminal, then
 * `npm run verify:mobile-api`.
 *
 * Covers:
 *  - GET /api/branches and /api/vehicle-types are PUBLIC (they used to 307
 *    to /admin/login, which silently broke the customer search form)
 *  - GET /api/bookings/[id] — owner gets 200, non-owner gets the same 404
 *    as a nonexistent booking
 *  - GET /api/bookings/[id]/tracking — ownership + ACTIVE-only gating
 *  - GET /api/customers/me/loyalty — provisions on first read, and reflects
 *    points actually awarded by a completed return inspection
 *  - GET /api/support/conversations — lists only the caller's own threads
 */

const BASE = process.env.VERIFY_BASE_URL ?? 'http://localhost:3000';
const PREFIX = 'verify-mobapi';

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
  );
};

const checkOneOf = (label: string, actual: unknown, allowed: unknown[]) => {
  const ok = allowed.some((a) => JSON.stringify(a) === JSON.stringify(actual));
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? ` (${JSON.stringify(actual)})` : ` — expected one of ${JSON.stringify(allowed)}, got ${JSON.stringify(actual)}`}`,
  );
};

/** Cookie jar per signed-in customer, so two customers can be held at once. */
const makeClient = () => {
  const jar = new Map<string, string>();
  const cookieHeader = () =>
    [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ');

  return {
    call: async (path: string, init: RequestInit = {}) => {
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
    },
  };
};

const cleanup = async () => {
  const customers = await prisma.customer.findMany({
    where: { email: { startsWith: PREFIX } },
    select: { id: true },
  });
  const customerIds = customers.map((c) => c.id);

  await prisma.loyaltyLedgerEntry.deleteMany({
    where: { loyaltyAccount: { customerId: { in: customerIds } } },
  });
  await prisma.loyaltyAccount.deleteMany({ where: { customerId: { in: customerIds } } });
  await prisma.supportMessage.deleteMany({
    where: { conversation: { customerId: { in: customerIds } } },
  });
  await prisma.supportConversation.deleteMany({ where: { customerId: { in: customerIds } } });
  await prisma.inspectionReport.deleteMany({ where: { bookingId: { startsWith: PREFIX } } });
  await prisma.payment.deleteMany({ where: { bookingId: { startsWith: PREFIX } } });
  await prisma.booking.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.vehicle.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.customerSession.deleteMany({ where: { customerId: { in: customerIds } } });
  await prisma.customerAccount.deleteMany({ where: { customerId: { in: customerIds } } });
  await prisma.customer.deleteMany({ where: { id: { in: customerIds } } });
};

/**
 * Create + sign in a customer. Goes through Better Auth's server API rather
 * than POST /api/customers/register because that route is rate-limited via
 * Redis, which is not reachable in every environment this runs in (same
 * approach as scripts/verify-smile-id.ts).
 */
const createSignedInCustomer = async (label: string) => {
  const email = `${PREFIX}-${label}-${Date.now()}@test.local`;
  const password = 'TestPassword123!';

  const signUp = await customerAuth.api.signUpEmail({
    body: {
      email,
      password,
      name: `Verify MobileAPI ${label}`,
      dateOfBirth: new Date('2000-01-01'),
      phone: `+233${Date.now().toString().slice(-9)}`,
      residentialAddress: '1 Test Road, Accra',
      ghanaPostGpsCode: 'GA-000-0001',
      idType: 'GHANA_CARD',
      idNumber: `${PREFIX}-${label}-${Date.now()}`,
      licenseNumber: `DL-${label}-${Date.now()}`,
      licenseExpiry: new Date('2030-01-01'),
    },
    asResponse: true,
  });
  if (!signUp.ok) throw new Error(`signUpEmail failed: ${await signUp.text()}`);
  const { user } = (await signUp.json()) as { user: { id: string } };

  // requireEmailVerification blocks sign-in until this is set.
  await prisma.customer.update({
    where: { id: user.id },
    data: { emailVerified: true, verificationStatus: 'VERIFIED' },
  });

  const client = makeClient();
  const signIn = await client.call('/api/auth/customer/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (signIn.status !== 200) throw new Error(`sign-in failed: ${signIn.status}`);

  return { id: user.id, email, client };
};

const main = async () => {
  try {
    await fetch(BASE, { signal: AbortSignal.timeout(3000) });
  } catch {
    console.error(`No server at ${BASE}. Start one with \`npm run dev\` and re-run.`);
    process.exit(1);
  }

  await cleanup();

  console.log('\n1. Public catalogue endpoints (no session at all)');
  {
    const anon = makeClient();
    const branches = await anon.call('/api/branches?page=1&pageSize=100');
    check('GET /api/branches is public', branches.status, 200);
    const branchBody = (await branches.json()) as { branches?: unknown[] };
    check('…and returns a branches array', Array.isArray(branchBody.branches), true);

    const types = await anon.call('/api/vehicle-types?page=1&pageSize=100');
    check('GET /api/vehicle-types is public', types.status, 200);
    const typeBody = (await types.json()) as { vehicleTypes?: unknown[] };
    check('…and returns a vehicleTypes array', Array.isArray(typeBody.vehicleTypes), true);
  }

  const owner = await createSignedInCustomer('owner');
  const stranger = await createSignedInCustomer('stranger');

  const branch = await prisma.branch.findFirstOrThrow();
  const vehicleType = await prisma.vehicleType.findFirstOrThrow();
  const vehicle = await prisma.vehicle.create({
    data: {
      id: `${PREFIX}-veh`,
      branchId: branch.id,
      vehicleTypeId: vehicleType.id,
      make: 'Toyota',
      model: 'Corolla',
      year: 2024,
      color: 'Silver',
      plateNumber: `GT-${Date.now().toString().slice(-6)}-24`,
      vin: `VIN-${PREFIX}-${Date.now()}`,
      status: 'BOOKED',
      gpsDeviceId: 'device-mobapi-1',
      gpsProvider: 'CARTRACK',
      mileage: 10_000,
    },
  });

  const booking = await prisma.booking.create({
    data: {
      id: `${PREFIX}-bk`,
      customerId: owner.id,
      vehicleId: vehicle.id,
      pickupBranchId: branch.id,
      dropoffBranchId: branch.id,
      startDate: new Date(Date.now() - 3600_000),
      endDate: new Date(Date.now() + 86_400_000),
      status: 'PENDING',
      baseAmountGhs: 800,
      depositGhs: 0,
      totalGhs: 800,
    },
  });

  console.log('\n2. GET /api/bookings/[id] — ownership');
  {
    const mine = await owner.client.call(`/api/bookings/${booking.id}`);
    check('owner gets 200', mine.status, 200);
    const body = (await mine.json()) as { booking?: { id: string; pickupBranch?: unknown } };
    check('…returns the right booking', body.booking?.id, booking.id);
    check(
      '…resolves pickupBranch (no Prisma relation exists)',
      Boolean(body.booking?.pickupBranch),
      true,
    );

    const theirs = await stranger.client.call(`/api/bookings/${booking.id}`);
    check("non-owner gets 404 (not 403 — existence isn't confirmed)", theirs.status, 404);

    const missing = await owner.client.call(`/api/bookings/${PREFIX}-does-not-exist`);
    check('nonexistent booking gets the same 404', missing.status, 404);

    const anon = makeClient();
    const unauth = await anon.call(`/api/bookings/${booking.id}`);
    check('unauthenticated gets 401', unauth.status, 401);
  }

  console.log('\n3. GET /api/bookings/[id]/tracking — ACTIVE-only + ownership');
  {
    const pending = await owner.client.call(`/api/bookings/${booking.id}/tracking`);
    check('PENDING booking is refused with 409', pending.status, 409);

    await prisma.booking.update({ where: { id: booking.id }, data: { status: 'ACTIVE' } });

    const active = await owner.client.call(`/api/bookings/${booking.id}/tracking`);
    // 200 with a fix when GPS credentials are configured; 503 when the
    // provider is unreachable (the expected result with no credentials).
    // Either proves the gate opened — a 409/404 here would not.
    checkOneOf(
      'ACTIVE booking passes the gate (200 live, or 503 no GPS provider)',
      active.status,
      [200, 503],
    );

    const theirs = await stranger.client.call(`/api/bookings/${booking.id}/tracking`);
    check('non-owner still gets 404 even while ACTIVE', theirs.status, 404);
  }

  console.log('\n4. GET /api/customers/me/loyalty');
  {
    const first = await stranger.client.call('/api/customers/me/loyalty');
    check('provisions an account on first read', first.status, 200);
    const body = (await first.json()) as {
      loyalty?: { pointsBalance: number; tier: string };
      history?: unknown[];
    };
    check('…starts at zero points', body.loyalty?.pointsBalance, 0);
    check('…with the default tier', body.loyalty?.tier, 'BRONZE');
    check('…and an empty history', body.history?.length, 0);

    const anon = makeClient();
    check('unauthenticated gets 401', (await anon.call('/api/customers/me/loyalty')).status, 401);
  }

  console.log('\n5. Points are actually awarded by a completed return inspection');
  {
    // A return inspection requires a pickup report with a mileage reading.
    await prisma.inspectionReport.create({
      data: {
        bookingId: booking.id,
        vehicleId: vehicle.id,
        stage: 'PICKUP',
        fuelLevel: 'FULL',
        mileage: 10_000,
        notes: 'fixture',
        photos: '[]',
        inspectedById: null,
      },
    });

    await executeReturnInspection({
      bookingId: booking.id,
      mileage: 10_100,
      fuelLevel: 'FULL',
      notes: 'fixture return',
      photos: [],
      needsCleaning: false,
      fuelShortfallLitres: 0,
      inspectedById: '',
    });

    const after = await owner.client.call('/api/customers/me/loyalty');
    check('owner loyalty reads 200 after completion', after.status, 200);
    const body = (await after.json()) as {
      loyalty?: { pointsBalance: number };
      history?: { points: number; reason: string }[];
    };
    // GHS 800 at 1 point per GHS 10 → 80 points.
    check(
      'balance reflects the completed booking (800 GHS → 80 pts)',
      body.loyalty?.pointsBalance,
      80,
    );
    check('…and a ledger entry was written', body.history?.length, 1);
    check('…for the right amount', body.history?.[0]?.points, 80);
  }

  console.log('\n6. GET /api/support/conversations — scoped to the caller');
  {
    const mine = await prisma.supportConversation.create({
      data: { customerId: owner.id, status: 'OPEN' },
    });
    await prisma.supportMessage.create({
      data: { conversationId: mine.id, sender: 'CUSTOMER', content: 'Hello from the fixture' },
    });
    await prisma.supportConversation.create({
      data: { customerId: stranger.id, status: 'OPEN' },
    });

    const listed = await owner.client.call('/api/support/conversations?page=1&pageSize=20');
    check('returns 200', listed.status, 200);
    const body = (await listed.json()) as {
      conversations?: { id: string; lastMessage?: { content: string } | null }[];
      total?: number;
    };
    check("only the caller's own conversations", body.total, 1);
    check('…the right one', body.conversations?.[0]?.id, mine.id);
    check(
      '…with a last-message preview (no N+1 needed)',
      body.conversations?.[0]?.lastMessage?.content,
      'Hello from the fixture',
    );

    const anon = makeClient();
    check('unauthenticated gets 401', (await anon.call('/api/support/conversations')).status, 401);
  }

  await cleanup();

  console.log(`\n${failures === 0 ? '✓ All checks passed' : `✗ ${failures} checks failed`}`);
  process.exit(failures > 0 ? 1 : 0);
};

main().catch(async (err) => {
  console.error('Fatal error:', err);
  await cleanup().catch(() => {});
  process.exit(1);
});
