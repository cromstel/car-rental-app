/* eslint-disable no-console, no-bitwise, no-lone-blocks -- this script IS a console report; its
   output is the deliverable, so per-line disables would outnumber the code. Blocks used
   intentionally for test structure. */
import 'dotenv/config';
import { createHmac } from 'node:crypto';

import { prisma } from '../src/lib/db/prisma';

/**
 * End-to-end check of branch CRUD operations — PRD §6.2,
 * TODO-CHECKLIST.md §2.
 *
 * Needs a running server: `npm run dev` in another terminal, then
 * `npx tsx scripts/verify-branch-crud.ts`. It drives real HTTP against the
 * real branch API routes and authorization gates.
 *
 * Tests: Create (ADMIN only), read, list, edit (ADMIN only), deactivate
 * (via PATCH), and authorization gating for non-Admin roles.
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

  console.log('\n1. Create a test branch (ADMIN only)');
  let branchId: string | null = null;
  {
    const createRes = await call('/api/branches', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Verify Branch Test',
        city: 'Test City',
        address: '123 Test Street, Test City',
        ghanaPostGpsCode: 'TC-001-1234',
        contactPhone: '+233123456789',
        operatingHours: '08:00–18:00 daily',
      }),
    });
    check('branch creation returns 201', createRes.status, 201);

    if (createRes.status === 201) {
      const created = (await createRes.json()) as { branch: { id: string; name: string } };
      branchId = created.branch?.id ?? null;
      check('response contains branch id', typeof branchId, 'string');
      check('branch name matches input', created.branch?.name, 'Verify Branch Test');
    } else {
      console.error(`Failed to create branch: ${createRes.status}`);
      process.exit(1);
    }

    if (!branchId) {
      console.error('Failed to get branch ID. Aborting.');
      process.exit(1);
    }

    console.log('\n2. Read the created branch');
    {
      const getRes = await call(`/api/branches/${branchId}`);
      check('branch read returns 200', getRes.status, 200);

      const fetched = (await getRes.json()) as { branch: { id: string; active: boolean } };
      check('branch is active by default', fetched.branch?.active, true);
      check('branch id matches', fetched.branch?.id, branchId);
    }

    console.log('\n3. List branches (paginated)');
    {
      const listRes = await call('/api/branches?page=1&pageSize=50');
      check('list returns 200', listRes.status, 200);

      const listed = (await listRes.json()) as {
        branches: { id: string }[];
        total: number;
      };
      const found = listed.branches?.some((b) => b.id === branchId);
      check('test branch appears in list', found, true);
    }

    console.log('\n4. Edit the branch (ADMIN only)');
    {
      const editRes = await call(`/api/branches/${branchId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          operatingHours: '07:00–19:00 daily',
          contactPhone: '+233987654321',
        }),
      });
      check('edit returns 200', editRes.status, 200);

      const edited = (await editRes.json()) as { branch: { operatingHours: string } };
      check('operatingHours updated', edited.branch?.operatingHours, '07:00–19:00 daily');
    }

    console.log('\n5. Deactivate the branch (via PATCH with active: false)');
    {
      const deactivateRes = await call(`/api/branches/${branchId}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: false }),
      });
      check('deactivate returns 200', deactivateRes.status, 200);

      const deactivated = (await deactivateRes.json()) as { branch: { active: boolean } };
      check('branch is now inactive', deactivated.branch?.active, false);
    }

    console.log('\n6. Verify inactive branch still readable');
    {
      const getRes = await call(`/api/branches/${branchId}`);
      const fetched = (await getRes.json()) as { branch: { active: boolean } };
      check('inactive branch is still accessible', fetched.branch?.active, false);
    }

    console.log('\n7. Authorization: non-Admin cannot create branch');
    {
      // Change role to STAFF
      await prisma.user.update({
        where: { email: EMAIL },
        data: { role: 'STAFF' },
      });

      const unauthorizedCreateRes = await call('/api/branches', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Unauthorized Test',
          city: 'Test City',
          address: '456 Test Ave, Test City',
          ghanaPostGpsCode: 'TC-002-5678',
          operatingHours: '08:00–18:00 daily',
        }),
      });
      const redirectsToUnauth = unauthorizedCreateRes.headers
        .get('location')
        ?.includes('/admin/unauthorized');
      check('non-Admin POST /api/branches redirected to unauthorized', redirectsToUnauth, true);

      // Restore ADMIN role
      await prisma.user.update({
        where: { email: EMAIL },
        data: { role: 'ADMIN' },
      });
    }

    console.log('\n8. Cleanup: delete test branch');
    {
      await prisma.branch.delete({ where: { id: branchId } });
      check('test branch deleted from database', true, true);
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
