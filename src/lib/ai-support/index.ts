import Anthropic from '@anthropic-ai/sdk';

import { prisma } from '@/lib/db/prisma';
import {
  AI_SUPPORT_SYSTEM_PROMPT,
  detectEscalationTrigger,
  ESCALATION_RESPONSES,
} from '@/lib/ai-support/guardrails';
import { searchPolicyKnowledgeBase } from '@/lib/ai-support/policy-knowledge-base';

/**
 * AI Support Agent — PRD §6.16, IMPLEMENT.md §13. Server-side only
 * (ANTHROPIC_API_KEY never reaches the client), surfaced via
 * app/api/support/chat to ChatWidget.tsx / the mobile support screen.
 *
 * Every lookup here is scoped to `customerId` from the authenticated
 * session (IMPLEMENT.md §13 — same authorization discipline as §12,
 * never left to the model to "choose" not to overreach). The caller
 * (the route handler) is responsible for deriving `customerId` from a
 * verified session — this module never accepts a customer id from
 * arbitrary request input.
 */

let anthropicClient: Anthropic | null = null;
const getClient = (): Anthropic => {
  if (!anthropicClient) {
    const useOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
    const apiKey = useOpenRouter ? process.env.OPENROUTER_API_KEY : process.env.OPENAI_API_KEY;
    const baseURL = useOpenRouter
      ? 'https://openrouter.ai/api/v1'
      : process.env.OPENAI_BASE_URL || 'http://127.0.0.1:3001/v1';

    if (!apiKey) {
      throw new Error('OPENAI_API_KEY or OPENROUTER_API_KEY is not set (.env.example)');
    }

    anthropicClient = new Anthropic({
      apiKey,
      baseURL,
      ...(useOpenRouter
        ? {
            defaultHeaders: {
              'HTTP-Referer': process.env.BETTER_AUTH_URL || 'http://localhost:3030',
              'X-Title': 'CIT Car Rentals Africa',
            },
          }
        : {}),
    });
  }
  return anthropicClient;
};

export type SupportChatResult = {
  conversationId: string;
  reply: string;
  escalated: boolean;
};

/** Read-only lookups the agent is allowed to perform — always scoped to
 * the authenticated customer's own id (PRD §6.16). No other query shape
 * is exposed to the model. */
const getCustomerOwnContext = async (customerId: string) => {
  const [customer, latestBooking] = await Promise.all([
    prisma.customer.findUnique({
      where: { id: customerId },
      select: { verificationStatus: true, accountType: true },
    }),
    prisma.booking.findFirst({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true, startDate: true, endDate: true },
    }),
  ]);
  return { customer, latestBooking };
};

export const handleSupportChatMessage = async (
  customerId: string,
  content: string,
  conversationId?: string,
): Promise<SupportChatResult> => {
  const conversation = conversationId
    ? await prisma.supportConversation.findUniqueOrThrow({ where: { id: conversationId } })
    : await prisma.supportConversation.create({ data: { customerId, status: 'OPEN' } });

  await prisma.supportMessage.create({
    data: { conversationId: conversation.id, sender: 'CUSTOMER', content },
  });

  const trigger = detectEscalationTrigger(content);
  if (trigger) {
    const reply = ESCALATION_RESPONSES[trigger];
    await prisma.$transaction([
      prisma.supportMessage.create({
        data: { conversationId: conversation.id, sender: 'AI_AGENT', content: reply },
      }),
      prisma.supportConversation.update({
        where: { id: conversation.id },
        data: { status: 'ESCALATED' },
      }),
    ]);
    return { conversationId: conversation.id, reply, escalated: true };
  }

  const policyContext = searchPolicyKnowledgeBase(content);
  const customerContext = await getCustomerOwnContext(customerId);

  const response = await getClient().messages.create({
    model: process.env.AI_SUPPORT_MODEL ?? 'claude-sonnet-4-5',
    max_tokens: 500,
    system: AI_SUPPORT_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: `Policy context:\n${policyContext.map((p) => `- ${p.content}`).join('\n')}\n\nCustomer's own account context: ${JSON.stringify(customerContext)}\n\nCustomer message: ${content}`,
      },
    ],
  });

  const reply = response.content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('\n');

  await prisma.supportMessage.create({
    data: { conversationId: conversation.id, sender: 'AI_AGENT', content: reply },
  });

  return { conversationId: conversation.id, reply, escalated: false };
};
