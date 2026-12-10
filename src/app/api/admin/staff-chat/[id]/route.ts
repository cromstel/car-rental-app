import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getStaffSession } from '@/lib/auth/require-staff-session';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  try {
    const json = await request.json();
    const { isResolved } = json;

    const updated = await prisma.staffMessage.update({
      where: { id },
      data: { isResolved: Boolean(isResolved) },
      include: {
        sender: { select: { id: true, fullName: true, email: true, role: true, department: true } },
        recipient: { select: { id: true, fullName: true, email: true, role: true, department: true } },
      },
    });

    return NextResponse.json({ message: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update message' }, { status: 500 });
  }
}
