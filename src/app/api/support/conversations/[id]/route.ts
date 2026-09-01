import { NextResponse, type NextRequest } from 'next/server';

import { requireCustomerSession } from '@/lib/auth/require-customer-session';
import { prisma } from '@/lib/db/prisma';

/**
 * Get a support conversation and its message history — PRD §6.16.
 * Customer can only retrieve their own conversations; the authenticated
 * session ensures customer-scoped access (IMPLEMENT.md §12, §13).
 */
export const GET = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const customer = await requireCustomerSession();
  const { id } = await params;

  const conversation = await prisma.supportConversation.findUnique({
    where: { id },
    include: {
      messages: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          sender: true,
          content: true,
          createdAt: true,
        },
      },
    },
  });

  if (!conversation) {
    return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  }

  // Verify customer owns this conversation
  if (conversation.customerId !== customer.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  return NextResponse.json({
    conversationId: conversation.id,
    status: conversation.status,
    messages: conversation.messages,
    createdAt: conversation.createdAt,
  });
};
