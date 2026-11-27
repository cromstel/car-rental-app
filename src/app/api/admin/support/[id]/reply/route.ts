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
    const { content } = body;

    if (!content || !content.trim()) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }

    const conversation = await prisma.supportConversation.findUnique({
      where: { id },
    });

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    if (conversation.status === 'RESOLVED' || conversation.status === 'CLOSED') {
      return NextResponse.json(
        { error: `Cannot reply to ${conversation.status.toLowerCase()} conversation` },
        { status: 409 },
      );
    }

    // Only assigned staff or admin can reply
    if (conversation.assignedStaffId !== staffSession.id && staffSession.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Not assigned to this conversation' }, { status: 403 });
    }

    // Create the staff message
    const message = await prisma.supportMessage.create({
      data: {
        conversationId: id,
        sender: 'STAFF',
        content: content.trim(),
      },
    });

    // Update conversation timestamp and ensure it's OPEN
    await prisma.supportConversation.update({
      where: { id },
      data: {
        status: 'OPEN',
        updatedAt: new Date(),
        assignedStaffId: conversation.assignedStaffId ?? staffSession.id,
      },
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    return handleApiError(error, requestId);
  }
};