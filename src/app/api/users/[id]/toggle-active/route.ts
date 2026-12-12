import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

/**
 * Deactivate/reactivate a staff account — PRD §6.14. Administrator only.
 * Toggles `User.active` rather than deleting the row: a departed staff
 * member's past actions (bookings handled, pricing changes, incidents
 * logged) stay attributed to a real account, not an orphaned foreign key.
 * `lib/auth/staff.ts`'s sign-in hook checks this flag and refuses a
 * deactivated account before it ever reaches password verification, so
 * this actually blocks access rather than just hiding the row from a list.
 */
export const POST = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const admin = await requireRole('GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  if (id === admin.id) {
    return NextResponse.json({ error: 'You cannot deactivate your own account.' }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) {
    return NextResponse.json({ error: 'Staff account not found' }, { status: 404 });
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { active: !user.active },
  });

  return NextResponse.json({ user: updated });
};
