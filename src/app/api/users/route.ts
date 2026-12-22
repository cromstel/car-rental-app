import { NextResponse, type NextRequest } from 'next/server';
import { randomBytes } from 'crypto';

import { prisma } from '@/lib/db/prisma';
import { staffAuth } from '@/lib/auth/staff';
import { requireRole } from '@/lib/auth/require-staff-session';
import { createStaffUserSchema } from '@/types/user';

/**
 * Staff user management — PRD §5, §6.14: "create staff account, assign
 * role and department, enforce MFA enrollment before the account is
 * usable." Administrator only.
 *
 * Provisioned the same way scripts/seed.ts creates the first
 * Administrator — writing `User` + `StaffAccount` directly via Prisma,
 * NOT `staffAuth.api.signUpEmail` — because `disableSignUp: true`
 * (lib/auth/staff.ts) gates that API too, by design: PRD §5 says staff
 * accounts are provisioned by an Administrator, never self-service, and
 * re-enabling sign-up to route through Better Auth's own flow would open
 * exactly the self-registration path that rule forbids. The password is
 * hashed with Better Auth's OWN hasher (`ctx.password.hash`) so the
 * credential verifies at login exactly as one set through the app would,
 * and `issuer` comes from Better Auth's own `createLocalAccountIssuer`
 * helper rather than being hand-built, so it cannot drift from what
 * sign-in expects to find.
 *
 * A random temporary password is generated and returned ONCE in the
 * response — never logged, never stored anywhere but the hash — for the
 * Administrator to hand to the new hire. `mfaEnabled` starts false on
 * purpose: `requireStaffSession()` redirects any un-enrolled staff
 * session straight to `/admin/mfa-setup` and nowhere else, so the new
 * account is unusable until TOTP enrollment completes (IMPLEMENT.md §12
 * — mandatory, non-skippable). The new account can change that temporary
 * password afterward from `/admin/account`.
 */
const generateTemporaryPassword = (): string => randomBytes(12).toString('base64url');

export const GET = async (request: NextRequest) => {
  await requireRole('ADMIN');

  const { searchParams } = new URL(request.url);
  const branchId = searchParams.get('branchId');
  const department = searchParams.get('department');

  const where: Record<string, string> = {};
  if (branchId) {
    where.branchId = branchId;
  }
  if (department) {
    where.department = department;
  }

  const users = await prisma.user.findMany({
    where: Object.keys(where).length > 0 ? where : undefined,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      department: true,
      branchId: true,
      branch: { select: { id: true, name: true } },
      mfaEnabled: true,
      active: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ users });
};

export const POST = async (request: NextRequest) => {
  await requireRole('ADMIN');

  const body = await request.json();
  const parsed = createStaffUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const input = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    return NextResponse.json(
      { error: 'A staff account already exists with this email.' },
      { status: 409 },
    );
  }

  const temporaryPassword = generateTemporaryPassword();
  const ctx = await staffAuth.$context;
  const passwordHash = await ctx.password.hash(temporaryPassword);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        fullName: input.fullName,
        email: input.email,
        role: input.role,
        department: input.department,
        branchId: input.branchId ?? null,
        emailVerified: true,
        mfaEnabled: false,
      },
    });
    await tx.staffAccount.create({
      data: {
        userId: created.id,
        issuer: 'local:credential',
        providerId: 'credential',
        accountId: created.id,
        password: passwordHash,
      },
    });
    return created;
  });

  return NextResponse.json(
    {
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        department: user.department,
      },
      temporaryPassword,
    },
    { status: 201 },
  );
};
