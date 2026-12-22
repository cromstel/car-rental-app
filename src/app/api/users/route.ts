import { NextResponse, type NextRequest } from 'next/server';
import { randomBytes } from 'crypto';

import { prisma } from '@/lib/db/prisma';
import { staffAuth } from '@/lib/auth/staff';
import { getStaffSession } from '@/lib/auth/require-staff-session';
import { createStaffUserSchema } from '@/types/user';
import { updateStaffUserSchema } from '@/types/user-update';

const generateTemporaryPassword = (): string => randomBytes(12).toString('base64url');

export const GET = async () => {
  const sessionUser = await getStaffSession();
  if (!sessionUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (
    sessionUser.role !== 'GLOBAL_SUPER_ADMIN' &&
    sessionUser.role !== 'BRANCH_ADMIN' &&
    sessionUser.role !== 'BRANCH_MANAGER'
  ) {
    return NextResponse.json(
      { error: 'Forbidden: Administrator or Manager access required' },
      { status: 403 },
    );
  }

  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      firstName: true,
      lastName: true,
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
  const sessionUser = await getStaffSession();
  if (!sessionUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (sessionUser.role !== 'GLOBAL_SUPER_ADMIN') {
    return NextResponse.json(
      { error: 'Forbidden: Administrator access required' },
      { status: 403 },
    );
  }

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

  const fullName = `${input.firstName} ${input.lastName}`;

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        fullName,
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

  return NextResponse.json({ user, temporaryPassword }, { status: 201 });
};
