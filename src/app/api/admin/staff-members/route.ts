import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getStaffSession } from '@/lib/auth/require-staff-session';

export async function GET() {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const staffMembers = await prisma.user.findMany({
    where: { active: true },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      fullName: true,
      email: true,
      image: true,
      role: true,
      department: true,
      branchId: true,
    },
    orderBy: { fullName: 'asc' },
  });

  return NextResponse.json({ staffMembers });
}
