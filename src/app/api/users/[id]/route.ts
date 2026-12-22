import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getStaffSession } from '@/lib/auth/require-staff-session';
import { updateStaffUserSchema } from '@/types/user-update';

export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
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

  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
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
      updatedAt: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  return NextResponse.json({ user });
};

export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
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

  const { id } = await params;
  const userRecord = await prisma.user.findUnique({ where: { id } });
  if (!userRecord) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updateStaffUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const input = parsed.data;

  if (input.email && input.email !== userRecord.email) {
    const existingEmail = await prisma.user.findUnique({ where: { email: input.email } });
    if (existingEmail) {
      return NextResponse.json(
        { error: 'A staff account already exists with this email.' },
        { status: 409 },
      );
    }
  }

  const firstName = input.firstName ?? userRecord.firstName;
  const lastName = input.lastName ?? userRecord.lastName;
  const fullName =
    input.firstName !== undefined || input.lastName !== undefined
      ? `${firstName} ${lastName}`
      : undefined;

  const updatedUser = await prisma.user.update({
    where: { id },
    data: {
      ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
      ...(fullName !== undefined ? { fullName } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.department !== undefined ? { department: input.department } : {}),
      ...(input.branchId !== undefined ? { branchId: input.branchId } : {}),
      ...(input.active !== undefined ? { active: input.active } : {}),
    },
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
      updatedAt: true,
    },
  });

  return NextResponse.json({ user: updatedUser });
};

export const DELETE = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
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

  const { id } = await params;
  if (id === sessionUser.id) {
    return NextResponse.json({ error: 'You cannot deactivate your own account.' }, { status: 400 });
  }

  const userRecord = await prisma.user.findUnique({ where: { id } });
  if (!userRecord) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Per business rule: staff accounts are never deleted when a staff member resigns or is sacked,
  // but instead suspended / blocked (`active: false`) to preserve audit history and tracking.
  const updatedUser = await prisma.user.update({
    where: { id },
    data: { active: false },
  });

  return NextResponse.json({
    success: true,
    message: 'Staff account has been suspended/blocked instead of deletion to preserve records.',
    user: updatedUser,
  });
};
