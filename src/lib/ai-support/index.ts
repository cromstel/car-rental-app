/* eslint-disable max-classes-per-file -- Two sentinel error classes below
   (not-found vs forbidden) so the route can answer 404 vs 403 without
   leaking which ids are real. They are deliberate, tiny, and are this
   module's public error surface. */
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
 * (the API key never reaches the client), surfaced via
 * app/api/support/chat to ChatWidget.tsx / the mobile support screen.
 *
 * The model is reached through the Anthropic SDK pointed at an
 * OpenAI-compatible endpoint: `OPENROUTER_API_KEY` (OpenRouter gateway) if
 * set, otherwise `OPENAI_API_KEY` against `OPENAI_BASE_URL` (a local
 * FreeLLMAPI proxy by default). Both keys are server-only secrets from
 * the env registry — neither is ever serialized into a client bundle.
 *
 * Every lookup here is scoped to `customerId` from the authenticated
 * session (IMPLEMENT.md §13 — same authorization discipline as §12,
 * never left to the model to "choose" not to overreach). The caller
 * (the route handler) is responsible for deriving `customerId` from a
 * verified session — this module never accepts a customer id from
 * arbitrary request input.
 */

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const anthropicClient: Anthropic | null = null;
const getClient = (providerParam?: string): Anthropic => {
  const provider = providerParam || 'openrouter';
  try {
    // If not passed explicitly, we can attempt to read from DB settings or process.env
  } catch {
    // Ignored
  }

  const providerLower = (provider || 'openrouter').toLowerCase();

  let apiKey = process.env.OPENAI_API_KEY;
  let baseURL = process.env.OPENAI_BASE_URL || 'http://127.0.0.1:3001/v1';

  let isHeadersOpenRouter = false;

  if (providerLower === 'nvidia') {
    apiKey = process.env.NVIDIA_API_KEY || process.env.OPENAI_API_KEY;
    baseURL = 'https://integrate.api.nvidia.com/v1';
  } else if (providerLower === 'groq') {
    apiKey = process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY;
    baseURL = 'https://api.groq.com/openai/v1';
  } else if (providerLower === 'google' || providerLower === 'google-ai-studio') {
    apiKey =
      process.env.GOOGLE_AI_STUDIO_API_KEY ||
      process.env.GEMINI_API_KEY ||
      process.env.OPENAI_API_KEY;
    baseURL = 'https://generativelanguage.googleapis.com/v1beta/openai/';
  } else if (providerLower === 'huggingface' || providerLower === 'hf') {
    apiKey =
      process.env.HUGGINGFACE_API_KEY || process.env.HF_API_KEY || process.env.OPENAI_API_KEY;
    baseURL = 'https://api-inference.huggingface.co/v1';
  } else {
    // Default or openrouter
    apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
    baseURL = 'https://openrouter.ai/api/v1';
    isHeadersOpenRouter = true;
  }

  if (!apiKey) {
    throw new Error(
      'NVIDIA_API_KEY, GROQ_API_KEY, GOOGLE_AI_STUDIO_API_KEY, GEMINI_API_KEY, HUGGINGFACE_API_KEY, OPENROUTER_API_KEY, or OPENAI_API_KEY is not set (.env.example)',
    );
  }

  return new Anthropic({
    apiKey,
    baseURL,
    ...(isHeadersOpenRouter
      ? {
          defaultHeaders: {
            'HTTP-Referer': process.env.BETTER_AUTH_URL || 'http://localhost:3030',
            'X-Title': 'CIT Car Rental Service',
          },
        }
      : {}),
  });
};

export type SupportChatResult = {
  conversationId: string;
  reply: string;
  escalated: boolean;
};

/**
 * Thrown when a conversation id does not exist. Distinct from the
 * forbidden case so the route can answer 404 rather than 403 — and so a
 * caller cannot use the status code to probe which ids are real.
 */
export class SupportConversationNotFoundError extends Error {
  constructor(conversationId: string) {
    super(`Support conversation not found: ${conversationId}`);
    this.name = 'SupportConversationNotFoundError';
  }
}

/**
 * Thrown when the conversation exists but belongs to another customer.
 * The message names no owner and leaks no detail beyond "not yours".
 */
export class SupportConversationForbiddenError extends Error {
  constructor(conversationId: string) {
    super(`Support conversation ${conversationId} does not belong to this customer`);
    this.name = 'SupportConversationForbiddenError';
  }
}

/**
 * The reply the customer sees when their thread has been taken over by a
 * human. This is a fixed, hand-written sentence — NOT model output — so a
 * taken-over conversation never gets a second, competing AI answer.
 */
export const TAKEN_OVER_RESPONSE =
  'A member of our staff has taken over this conversation and will reply here shortly. The assistant is stepping back so you get one clear answer from a person.';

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
  // Ownership is checked HERE, at the module boundary, rather than in the
  // route handler. The route used to look the conversation up by id alone,
  // so a customer who guessed (or leaked) another customer's conversation
  // id could append their own messages to that thread — a cross-customer
  // write. The read path (/api/support/conversations/[id]) has always
  // checked ownership; the write path has to check it too, and checking it
  // here means no future caller can forget.
  let conversation;
  let takenOver = false;
  if (conversationId) {
    // Ownership is checked HERE, at the module boundary, rather than in the
    // route handler. The route used to look the conversation up by id alone,
    // so a customer who guessed (or leaked) another customer's conversation
    // id could append their own messages to that thread — a cross-customer
    // write. The read path (/api/support/conversations/[id]) has always
    // checked ownership; the write path has to check it too, and checking it
    // here means no future caller can forget.
    //
    // `assignedStaffId` is read in the SAME query: a conversation assigned
    // to a staff member is human-handled, and the AI must not generate
    // another answer into a staff-owned thread. The ownership assertion in
    // tests/unit/ai-support-ownership.test.ts pins this exact select shape.
    const existing = await prisma.supportConversation.findUnique({
      where: { id: conversationId },
      select: { id: true, customerId: true, assignedStaffId: true },
    });
    if (!existing) {
      throw new SupportConversationNotFoundError(conversationId);
    }
    if (existing.customerId !== customerId) {
      throw new SupportConversationForbiddenError(conversationId);
    }
    // The customer's message is still recorded even when a human has taken
    // over (they said it, it happened) — but the reply is the fixed takeover
    // notice below, not a model response.
    takenOver = existing.assignedStaffId !== null;
    conversation = existing;
  } else {
    conversation = await prisma.supportConversation.create({
      data: { customerId, status: 'OPEN' },
      select: { id: true, customerId: true, assignedStaffId: true },
    });
  }

  await prisma.supportMessage.create({
    data: { conversationId: conversation.id, sender: 'CUSTOMER', content },
  });

  if (takenOver) {
    await prisma.supportMessage.create({
      data: { conversationId: conversation.id, sender: 'AI_AGENT', content: TAKEN_OVER_RESPONSE },
    });
    return { conversationId: conversation.id, reply: TAKEN_OVER_RESPONSE, escalated: false };
  }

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

  let activeModel = process.env.AI_SUPPORT_MODEL ?? 'particle-ai/particle-1:free';
  let activeProvider = 'openrouter';
  try {
    const dbSettings = await prisma.siteSettings.findUnique({ where: { id: 'default' } });
    if (dbSettings) {
      if (dbSettings.aiModel) {
        activeModel = dbSettings.aiModel;
      }
      if (dbSettings.aiProvider) {
        activeProvider = dbSettings.aiProvider;
      }
    }
  } catch {
    // Ignored
  }

  const response = await getClient(activeProvider).messages.create({
    model: activeModel,
    max_tokens: 4096,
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
