import { NextResponse, type NextRequest } from 'next/server';

import { getCustomerSession } from '@/lib/auth/require-customer-session';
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
  // JSON 401, not `requireCustomerSession()`'s redirect — see the note on
  // `getCustomerSessionOrNull` in lib/auth/require-customer-session.ts. A
  // `redirect()` out of a fetch-driven route surfaces as a 307 to an HTML
  // page: the browser follows it, `response.ok` is then TRUE with a
  // `<!DOCTYPE` body, and the caller's `.json()` throws a raw SyntaxError
  // instead of seeing "you are signed out". The mobile app cannot recover
  // from that at all, and the web chat widget only appeared to work here
  // because it happened to render the same generic failure either way.
  const customer = await getCustomerSession();
  if (!customer) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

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
