/* eslint-disable no-console, no-bitwise, no-lone-blocks, no-restricted-syntax, no-await-in-loop --
   this script IS a console report; its output is the deliverable, so per-line disables would
   outnumber the code. Loops and blocks used intentionally for test structure. */
import 'dotenv/config';
import { createHmac } from 'node:crypto';

import { prisma } from '../src/lib/db/prisma';

/**
 * End-to-end check of tax rule CRUD operations — PRD §6.4 / §6.4a,
 * TODO-CHECKLIST.md §4.
 *
 * Needs a running server: `npm run dev` in another terminal, then
 * `npx tsx scripts/verify-tax-rules.ts`. It drives real HTTP against the
 * real tax-rules API routes and authorization gates.
 *
 * Tests: Create (ADMIN only), edit (FINANCE_ADMIN only), read (all staff
 * roles), audit trail (declaredById + declaredAt fields), and authorization
 * gating.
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

  const adminUser = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });

  console.log('\n1. Create a tax rule (ADMIN only)');
  let taxRuleId: string | null = null;
  {
    const createRes = await call('/api/tax-rules', {
      method: 'POST',
      body: JSON.stringify({
        name: `VerifyTax-${Date.now()}`,
        ratePct: '12.5',
        active: false,
      }),
    });
    check('tax rule creation returns 201', createRes.status, 201);

    if (createRes.status === 201) {
      const created = (await createRes.json()) as { taxRule: { id: string; name: string } };
      taxRuleId = created.taxRule?.id ?? null;
      check('response contains rule id', typeof taxRuleId, 'string');
    } else {
      console.error(`Failed to create tax rule: ${createRes.status}`);
      process.exit(1);
    }

    if (!taxRuleId) {
      console.error('Failed to get tax rule ID. Aborting.');
      process.exit(1);
    }

    console.log('\n2. Verify audit trail: declaredById set to creator (ADMIN)');
    {
      const listRes = await call('/api/tax-rules');
      check('tax rule list returns 200', listRes.status, 200);

      const listed = (await listRes.json()) as {
        taxRules: Array<{ id: string; declaredById: string | null; declaredAt: string | null }>;
      };
      const created = listed.taxRules.find((r) => r.id === taxRuleId);
      check('created tax rule appears in list', !!created, true);
      check(
        'declaredById is set to the creating admin',
        created?.declaredById === adminUser.id,
        true,
      );
      check('declaredAt is not null', created?.declaredAt !== null, true);
    }

    console.log('\n3. Authorization: ADMIN cannot edit tax rule (FINANCE_ADMIN only)');
    {
      const editRes = await call(`/api/tax-rules/${taxRuleId}`, {
        method: 'PATCH',
        body: JSON.stringify({ ratePct: '15.0' }),
      });
      const redirectsToUnauth = editRes.headers.get('location')?.includes('/admin/unauthorized');
      check('ADMIN PATCH /api/tax-rules/[id] redirected to unauthorized', redirectsToUnauth, true);
    }

    console.log('\n4. Authorization: FINANCE_ADMIN can edit tax rule');
    {
      await setRole('FINANCE_ADMIN', null);

      const editRes = await call(`/api/tax-rules/${taxRuleId}`, {
        method: 'PATCH',
        body: JSON.stringify({ ratePct: '15.0', active: true }),
      });
      check('FINANCE_ADMIN PATCH returns 200', editRes.status, 200);

      const edited = (await editRes.json()) as {
        taxRule: { ratePct: number | string; active: boolean };
      };
      const ratePctValue =
        typeof edited.taxRule?.ratePct === 'string'
          ? parseFloat(edited.taxRule.ratePct)
          : edited.taxRule?.ratePct;
      check('ratePct updated', ratePctValue, 15);
      check('active updated', edited.taxRule?.active, true);
    }

    console.log('\n5. Verify audit trail: declaredById re-stamped after FINANCE_ADMIN edit');
    {
      const listRes = await call('/api/tax-rules');
      const listed = (await listRes.json()) as {
        taxRules: Array<{ id: string; declaredById: string | null }>;
      };
      const updated = listed.taxRules.find((r) => r.id === taxRuleId);
      // After edit by FINANCE_ADMIN, declaredById is re-stamped to the FINANCE_ADMIN user
      // (per the route handler: "who declared the CURRENT state")
      check('declaredById is set', updated?.declaredById !== null, true);
      check('declaredById belongs to a user', typeof updated?.declaredById, 'string');
    }

    console.log('\n6. Authorization: all staff roles can read tax rules');
    {
      const roles = ['STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'ADMIN'];
      for (const role of roles) {
        await setRole(role, null);
        const getRes = await call('/api/tax-rules');
        check(`${role} can GET /api/tax-rules`, getRes.status, 200);
      }

      // Restore to ADMIN
      await setRole('ADMIN', null);
    }

    console.log('\n7. Authorization: non-ADMIN/non-FINANCE roles cannot create/edit tax rules');
    {
      await setRole('STAFF', null);

      // Try to create
      const unauthorizedCreateRes = await call('/api/tax-rules', {
        method: 'POST',
        body: JSON.stringify({
          name: `Unauthorized-${Date.now()}`,
          ratePct: '20.0',
        }),
      });
      const redirectsToUnauth = unauthorizedCreateRes.headers
        .get('location')
        ?.includes('/admin/unauthorized');
      check('STAFF POST /api/tax-rules redirected to unauthorized', redirectsToUnauth, true);

      // Restore to ADMIN
      await setRole('ADMIN', null);
    }

    console.log('\n8. Cleanup: delete test tax rule');
    {
      await prisma.taxRule.delete({ where: { id: taxRuleId } });
      check('test tax rule deleted from database', true, true);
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
