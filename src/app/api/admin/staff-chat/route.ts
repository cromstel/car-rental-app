import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getStaffSession } from '@/lib/auth/require-staff-session';
import { getLogger } from '@/lib/logger';

/**
 * GET /api/admin/staff-chat
 * Fetches staff messages for the authenticated staff member.
 * Supports filtering by channel (DIRECT, DEPARTMENT, INTERNAL_SUPPORT)
 * and optional recipientId or department.
 */
export async function GET(request: NextRequest) {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const channel = searchParams.get('channel') || 'DIRECT';
  const recipientId = searchParams.get('recipientId');
  const department = searchParams.get('department');

  let where: { [key: string]: unknown } = {};

  if (channel === 'DIRECT') {
    where = {
      channel: 'DIRECT',
      OR: [
        { senderId: staff.id, recipientId: recipientId || undefined },
        { senderId: recipientId || undefined, recipientId: staff.id },
      ],
    };
    if (!recipientId) {
      // If no specific recipient, fetch direct messages involving staff
      where = {
        channel: 'DIRECT',
        OR: [{ senderId: staff.id }, { recipientId: staff.id }],
      };
    }
  } else if (channel === 'DEPARTMENT') {
    where = {
      channel: 'DEPARTMENT',
      department: department || staff.department,
    };
  } else if (channel === 'INTERNAL_SUPPORT') {
    // Support tickets created by staff or assigned/viewable by IT_ENGINEERING / EXECUTIVE / ADMIN
    if (
      ['GLOBAL_SUPER_ADMIN', 'IT_ENGINEERING', 'EXECUTIVE', 'BRANCH_ADMIN'].includes(staff.role)
    ) {
      where = {
        channel: 'INTERNAL_SUPPORT',
      };
    } else {
      where = {
        channel: 'INTERNAL_SUPPORT',
        senderId: staff.id,
      };
    }
  }

  const messages = await prisma.staffMessage.findMany({
    where,
    orderBy: { createdAt: 'asc' },
    include: {
      sender: {
        select: {
          id: true,
          fullName: true,
          email: true,
          image: true,
          role: true,
          department: true,
        },
      },
      recipient: {
        select: {
          id: true,
          fullName: true,
          email: true,
          image: true,
          role: true,
          department: true,
        },
      },
    },
    take: 100,
  });

  return NextResponse.json({ messages });
}

/**
 * POST /api/admin/staff-chat
 * Send a new staff message or internal support ticket.
 */
export async function POST(request: NextRequest) {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const json = await request.json();
    const { channel, recipientId, department, subject, body } = json;

    if (!body || !body.trim()) {
      return NextResponse.json({ error: 'Message body is required' }, { status: 400 });
    }

    let ticketNumber: string | undefined;
    if (channel === 'INTERNAL_SUPPORT') {
      const count = await prisma.staffMessage.count({ where: { channel: 'INTERNAL_SUPPORT' } });
      const year = new Date().getFullYear();
      ticketNumber = `TKT-${year}-${String(count + 1).padStart(4, '0')}`;
    }

    const message = await prisma.staffMessage.create({
      data: {
        senderId: staff.id,
        recipientId: recipientId || null,
        channel: channel || 'DIRECT',
        department: department || staff.department,
        subject: subject || null,
        body: body.trim(),
        ticketNumber: ticketNumber || null,
      },
      include: {
        sender: { select: { id: true, fullName: true, email: true, role: true, department: true } },
        recipient: {
          select: { id: true, fullName: true, email: true, role: true, department: true },
        },
      },
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error: unknown) {
    const err = error as Error & { message: string };
    const logger = getLogger();
    logger.error({ error: err.message, context: 'Failed to send staff message' });
    return NextResponse.json({ error: err.message || 'Failed to send message' }, { status: 500 });
  }
}
