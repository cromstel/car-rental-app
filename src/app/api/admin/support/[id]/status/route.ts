import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getStaffSession } from '@/lib/auth/require-staff-session';
import { handleApiError } from '@/lib/api-error';

const VALID_STATUSES = ['OPEN', 'ESCALATED', 'RESOLVED', 'CLOSED'] as const;
type ValidStatus = (typeof VALID_STATUSES)[number];

export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

  try {
    const staffSession = await getStaffSession();
    if (!staffSession) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const status = body.status as ValidStatus;

    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` },
        { status: 400 },
      );
    }

    const conversation = await prisma.supportConversation.findUnique({
      where: { id },
    });

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    // Only assigned staff or admin can change status
    if (conversation.assignedStaffId !== staffSession.id && staffSession.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Not authorized to change status' }, { status: 403 });
    }

    const updated = await prisma.supportConversation.update({
      where: { id },
      data: {
        status,
        updatedAt: new Date(),
      },
    });

    // Log the status change
    await prisma.supportMessage.create({
      data: {
        conversationId: id,
        sender: 'STAFF',
        content: `Conversation status changed to ${status}.`,
      },
    });

    return NextResponse.json({ conversation: updated }, { status: 200 });
  } catch (error) {
    return handleApiError(error, requestId);
  }
};