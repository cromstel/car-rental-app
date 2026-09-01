import { NextResponse, type NextRequest } from 'next/server';

import { requireCustomerSession } from '@/lib/auth/require-customer-session';
import { handleSupportChatMessage } from '@/lib/ai-support';
import { z } from 'zod';

/**
 * AI Support Agent chat endpoint — PRD §6.16, IMPLEMENT.md §13.
 * Customers send messages to the support agent, which responds with
 * guidance, escalates on safety/security triggers, or transfers to a
 * human agent.
 *
 * Every lookup is scoped to the authenticated customer's own id (never
 * queryable across customers). The agent cannot complete a payment,
 * modify a booking, or change account details — read-only + guidance only.
 */

const chatSchema = z.object({
  content: z.string().min(1, 'Message cannot be empty').max(2000),
  conversationId: z.string().optional(),
});

export const POST = async (request: NextRequest) => {
  const customer = await requireCustomerSession();

  const body = await request.json();
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { content, conversationId } = parsed.data;

  const result = await handleSupportChatMessage(customer.id, content, conversationId);

  return NextResponse.json({
    conversationId: result.conversationId,
    reply: result.reply,
    escalated: result.escalated,
  });
};
