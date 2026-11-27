import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getStaffSession } from '@/lib/auth/require-staff-session';
import { handleApiError } from '@/lib/api-error';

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
    const staffId = body.staffId ?? staffSession.id;

    const conversation = await prisma.supportConversation.findUnique({
      where: { id },
    });

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    if (conversation.assignedStaffId) {
      return NextResponse.json(
        { error: 'Conversation already assigned', assignedTo: conversation.assignedStaffId },
        { status: 409 },
      );
    }

    const updated = await prisma.supportConversation.update({
      where: { id },
      data: {
        assignedStaffId: staffId,
        status: 'OPEN',
        updatedAt: new Date(),
      },
    });

    // Log the assignment as a system message
    await prisma.supportMessage.create({
      data: {
        conversationId: id,
        sender: 'STAFF',
        content: `Conversation assigned to staff member.`,
      },
    });

    return NextResponse.json({ conversation: updated }, { status: 200 });
  } catch (error) {
    return handleApiError(error, requestId);
  }
};