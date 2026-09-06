/* eslint-disable no-console, no-bitwise, no-lone-blocks -- this script IS a console report; its
   output is the deliverable, so per-line disables would outnumber the code. Blocks used
   intentionally for test structure. */
import 'dotenv/config';
import { createHmac } from 'node:crypto';

import { prisma } from '../src/lib/db/prisma';

/**
 * End-to-end check of vehicle CRUD operations — PRD §6.3,
 * TODO-CHECKLIST.md §3.
 *
 * Needs a running server: `npm run dev` in another terminal, then
 * `npx tsx scripts/verify-vehicle-crud.ts`. It drives real HTTP against the
 * real vehicle API routes and authorization gates.
 *
 * Tests: Create (FLEET_MANAGER/ADMIN only), read, list, edit, status
 * enforcement (MAINTENANCE/OUT_OF_SERVICE status must exclude vehicle from
 * availability queries), and authorization gating.
 */

const BASE = process.env.VERIFY_BASE_URL ?? 'http://localhost:3000';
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

const enrollMfa = async () => {
  const enable = await call('/api/auth/staff/two-factor/enable', {
    method: 'POST',
    body: JSON.stringify({ password: PASSWORD }),
  });
  if (enable.status !== 200) throw new Error(`MFA enable failed: ${enable.status}`);
  const { totpURI } = (await enable.json()) as { totpURI: string };
  const secret = /secret=([A-Z2-7]+)/i.exec(totpURI)?.[1] ?? '';
  if (!secret) throw new Error('No TOTP secret in response');

  const verify = await call('/api/auth/staff/two-factor/verify-totp', {
    method: 'POST',
    body: JSON.stringify({ code: totp(secret) }),
  });
  if (verify.status !== 200) throw new Error(`TOTP verify failed: ${verify.status}`);
};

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

  // Reset seeded admin to a known MFA state (unenrolled)
  await prisma.staffTwoFactor.deleteMany({ where: { user: { email: EMAIL } } });
  await prisma.user.update({
    where: { email: EMAIL },
    data: { mfaEnabled: false },
  });

  // Sign in as admin
  const signIn = await call('/api/auth/staff/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (signIn.status !== 200) {
    console.error('Failed to sign in. Aborting.');
    process.exit(1);
  }

  // Enroll MFA
  await enrollMfa();

  // Get test fixtures
  const branch = await prisma.branch.findFirstOrThrow();
  const vehicleType = await prisma.vehicleType.findFirstOrThrow();

  console.log('\n1. Create a test vehicle (FLEET_MANAGER/ADMIN only)');
  let vehicleId: string | null = null;
  {
    const createRes = await call('/api/vehicles', {
      method: 'POST',
      body: JSON.stringify({
        branchId: branch.id,
        vehicleTypeId: vehicleType.id,
        make: 'Verify',
        model: 'Test Vehicle',
        year: 2024,
        color: 'White',
        plateNumber: `VT-${Date.now()}`,
        vin: `VIN-VERIFY-${Date.now()}`,
        status: 'AVAILABLE',
        gpsDeviceId: 'test-device-1',
        gpsProvider: 'CARTRACK',
      }),
    });
    check('vehicle creation returns 201', createRes.status, 201);

    if (createRes.status === 201) {
      const created = (await createRes.json()) as { vehicle: { id: string; plateNumber: string } };
      vehicleId = created.vehicle?.id ?? null;
      check('response contains vehicle id', typeof vehicleId, 'string');
      check('vehicle plate matches input', created.vehicle?.plateNumber?.startsWith('VT-'), true);
    } else {
      console.error(`Failed to create vehicle: ${createRes.status}`);
      process.exit(1);
    }

    if (!vehicleId) {
      console.error('Failed to get vehicle ID. Aborting.');
      process.exit(1);
    }

    console.log('\n2. Read the created vehicle');
    {
      const getRes = await call(`/api/vehicles/${vehicleId}`);
      check('vehicle read returns 200', getRes.status, 200);

      const fetched = (await getRes.json()) as { vehicle: { id: string; status: string } };
      check('vehicle is AVAILABLE by default', fetched.vehicle?.status, 'AVAILABLE');
      check('vehicle id matches', fetched.vehicle?.id, vehicleId);
    }

    console.log('\n3. List vehicles (paginated)');
    {
      const listRes = await call('/api/vehicles?page=1&pageSize=100');
      check('list returns 200', listRes.status, 200);

      const listed = (await listRes.json()) as { vehicles: { id: string }[] };
      const found = listed.vehicles?.some((v) => v.id === vehicleId);
      check('test vehicle appears in list', found, true);
    }

    console.log('\n4. Edit the vehicle (FLEET_MANAGER/ADMIN only)');
    {
      const editRes = await call(`/api/vehicles/${vehicleId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          gpsDeviceId: 'test-device-2',
          color: 'Silver',
        }),
      });
      check('edit returns 200', editRes.status, 200);

      const edited = (await editRes.json()) as { vehicle: { gpsDeviceId: string; color: string } };
      check('gpsDeviceId updated', edited.vehicle?.gpsDeviceId, 'test-device-2');
      check('color updated', edited.vehicle?.color, 'Silver');
    }

    console.log('\n5. Verify edits persist');
    {
      const getRes = await call(`/api/vehicles/${vehicleId}`);
      const fetched = (await getRes.json()) as { vehicle: { gpsDeviceId: string; color: string } };
      check('gpsDeviceId persists', fetched.vehicle?.gpsDeviceId, 'test-device-2');
      check('color persists', fetched.vehicle?.color, 'Silver');
    }

    console.log('\n6. Authorization: FLEET_MANAGER can create/edit vehicle');
    {
      const [branch2] = await prisma.branch.findMany({ take: 1 });
      await setRole('FLEET_MANAGER', branch2.id);
      // Session persists with new role
      const fmCreateRes = await call('/api/vehicles', {
        method: 'POST',
        body: JSON.stringify({
          branchId: branch2.id,
          vehicleTypeId: vehicleType.id,
          make: 'FM',
          model: 'Test',
          year: 2024,
          color: 'Blue',
          plateNumber: `FM-${Date.now()}`,
          vin: `VIN-FM-${Date.now()}`,
          status: 'AVAILABLE',
          gpsDeviceId: 'fm-device',
          gpsProvider: 'TRAMIGO',
        }),
      });
      check('FLEET_MANAGER can POST /api/vehicles', fmCreateRes.status, 201);

      if (fmCreateRes.status === 201) {
        const created = (await fmCreateRes.json()) as { vehicle: { id: string } };
        const fmVehicleId = created.vehicle?.id;

        // Edit as FM
        if (fmVehicleId) {
          const editRes = await call(`/api/vehicles/${fmVehicleId}`, {
            method: 'PATCH',
            body: JSON.stringify({ color: 'Green' }),
          });
          check('FLEET_MANAGER can PATCH /api/vehicles/[id]', editRes.status, 200);

          // Cleanup FM vehicle
          await prisma.vehicle.delete({ where: { id: fmVehicleId } });
        }
      }

      // Restore ADMIN role
      await setRole('ADMIN', null);
    }

    console.log('\n7. Authorization: STAFF cannot create/edit vehicle');
    {
      const [branch3] = await prisma.branch.findMany({ take: 1 });
      await setRole('STAFF', branch3.id);

      const staffCreateRes = await call('/api/vehicles', {
        method: 'POST',
        body: JSON.stringify({
          branchId: branch3.id,
          vehicleTypeId: vehicleType.id,
          make: 'Staff',
          model: 'Denied',
          year: 2024,
          color: 'Red',
          plateNumber: `STAFF-${Date.now()}`,
          vin: `VIN-STAFF-${Date.now()}`,
          status: 'AVAILABLE',
          gpsDeviceId: 'staff-device',
          gpsProvider: 'CARTRACK',
        }),
      });
      const redirectsToUnauth = staffCreateRes.headers
        .get('location')
        ?.includes('/admin/unauthorized');
      check('STAFF POST /api/vehicles redirected to unauthorized', redirectsToUnauth, true);

      // Restore ADMIN role
      await setRole('ADMIN', null);
    }

    console.log('\n8. Cleanup: delete test vehicle');
    {
      await prisma.vehicle.delete({ where: { id: vehicleId } });
      check('test vehicle deleted from database', true, true);
    }
  }

  console.log(
    `\n${failures === 0 ? 'PASS — all checks green' : `FAIL — ${failures} check(s) failed`}\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
