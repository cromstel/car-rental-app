import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock the prisma singleton BEFORE importing the module under test — same
// hoisted-factory pattern as tests/unit/ai-support-ownership.test.ts, so
// the module's prisma calls hit these mocks instead of a real database.
const {
  conversationFindUnique,
  conversationCreate,
  conversationUpdate,
  messageCreate,
  customerFindUnique,
  bookingFindFirst,
  $transaction,
  messagesCreate,
} = vi.hoisted(() => ({
  conversationFindUnique: vi.fn(),
  conversationCreate: vi.fn(),
  conversationUpdate: vi.fn(),
  messageCreate: vi.fn(),
  customerFindUnique: vi.fn(),
  bookingFindFirst: vi.fn(),
  $transaction: vi.fn(),
  messagesCreate: vi.fn(),
}));

vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    supportConversation: {
      findUnique: conversationFindUnique,
      create: conversationCreate,
      update: conversationUpdate,
    },
    supportMessage: { create: messageCreate },
    customer: { findUnique: customerFindUnique },
    booking: { findFirst: bookingFindFirst },
    $transaction,
  },
}));

/** Stub the conversation lookup with the assignment flag the takeover check
 * reads (`assignedStaffId`). */
const stubConversation = (
  ownership: { id: string; customerId: string } | null,
  assignedStaffId: string | null = null,
) => {
  conversationFindUnique.mockImplementation(async () =>
    ownership ? { ...ownership, assignedStaffId } : null,
  );
};

// Mock the Anthropic client so no network call is made, and capture the
// exact request shape the agent builds so the "no tools" property can be
// asserted on the real call arguments.
vi.mock('@anthropic-ai/sdk', () => ({
  default: class MockAnthropic {
    messages = { create: messagesCreate };
  },
}));

import { detectEscalationTrigger, ESCALATION_RESPONSES } from '@/lib/ai-support/guardrails';
import { handleSupportChatMessage, TAKEN_OVER_RESPONSE } from '@/lib/ai-support';

// The client factory reads the API key from the environment; the guardrail
// tests never reach the model, and the one happy-path test below stubs the
// response, but the module throws at client construction without a key.
process.env.OPENAI_API_KEY = process.env.OPENAI_API_KEY || 'test-key';

describe('detectEscalationTrigger — the three escalation triggers', () => {
  it('detects SAFETY on emergency language and returns the SAFETY response', () => {
    expect(detectEscalationTrigger('There has been an accident, I need help now')).toBe('SAFETY');
    expect(detectEscalationTrigger('my car was stolen')).toBe('SAFETY');
    expect(detectEscalationTrigger('SOS')).toBe('SAFETY');
    expect(ESCALATION_RESPONSES.SAFETY).toContain('112');
  });

  it('detects ACCOUNT_SECURITY on compromise language', () => {
    expect(detectEscalationTrigger('I think my account was hacked')).toBe('ACCOUNT_SECURITY');
    expect(detectEscalationTrigger('someone else is in my account')).toBe('ACCOUNT_SECURITY');
    expect(detectEscalationTrigger('fraud on my account')).toBe('ACCOUNT_SECURITY');
  });

  it('detects HUMAN_REQUESTED on explicit asks for a person', () => {
    expect(detectEscalationTrigger('I want to talk to a human')).toBe('HUMAN_REQUESTED');
    expect(detectEscalationTrigger('can I speak to a real person')).toBe('HUMAN_REQUESTED');
    expect(detectEscalationTrigger('is there a customer service rep?')).toBe('HUMAN_REQUESTED');
  });

  it('returns null for an ordinary policy question', () => {
    expect(detectEscalationTrigger('When can I cancel my booking?')).toBeNull();
    expect(detectEscalationTrigger('How much is the deposit for a saloon?')).toBeNull();
  });
});

describe('AI support agent guardrails', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    $transaction.mockImplementation(async (arg: unknown) =>
      Array.isArray(arg) ? Promise.all(arg) : arg,
    );
    stubConversation({ id: 'conv_1', customerId: 'cust_1' });
    messageCreate.mockResolvedValue({ id: 'msg_1' });
    customerFindUnique.mockResolvedValue({
      verificationStatus: 'VERIFIED',
      accountType: 'INDIVIDUAL',
    });
    bookingFindFirst.mockResolvedValue({
      id: 'bk_1',
      status: 'CONFIRMED',
      startDate: new Date(),
      endDate: new Date(),
    });
    messagesCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'You can cancel 24+ hours before pickup for free.' }],
    });
  });

  it('exposes NO tools to the model — the request cannot mutate a booking or complete a payment', async () => {
    await handleSupportChatMessage('cust_1', 'can you cancel my booking for me?', 'conv_1');

    expect(messagesCreate).toHaveBeenCalledTimes(1);
    const request = messagesCreate.mock.calls[0][0] as Record<string, unknown>;
    // PRD §6.16: the agent is read-only + guidance. There is no `tools`
    // parameter at all, so no function the model could call exists.
    expect(request).not.toHaveProperty('tools');
    expect(request).not.toHaveProperty('tool_choice');
    // And the request shape is exactly system + one user message.
    expect(Object.keys(request).sort()).toEqual(['max_tokens', 'messages', 'model', 'system']);
  });

  it('scopes the customer-context lookup to the CALLER’s own customer id — never any other id', async () => {
    await handleSupportChatMessage('cust_1', 'what is my verification status?', 'conv_1');

    // The customer lookup is by the session-derived id only.
    expect(customerFindUnique).toHaveBeenCalledWith({
      where: { id: 'cust_1' },
      select: { verificationStatus: true, accountType: true },
    });
    // The booking lookup is filtered by customerId = the caller’s id.
    expect(bookingFindFirst).toHaveBeenCalledWith({
      where: { customerId: 'cust_1' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true, startDate: true, endDate: true },
    });
    // The model only ever receives that one caller-scoped context.
    const request = messagesCreate.mock.calls[0][0] as { messages: { content: string }[] };
    const userContent = request.messages[0].content;
    expect(userContent).toContain("Customer's own account context");
    expect(userContent).not.toContain('cust_2');
  });

  it('does NOT call the model at all when a staff member has taken over the conversation', async () => {
    stubConversation({ id: 'conv_1', customerId: 'cust_1' }, 'staff_9');

    const result = await handleSupportChatMessage('cust_1', 'hello again', 'conv_1');

    // The takeover flag is read from the server-side conversation lookup —
    // the module never trusts a request body for it.
    expect(conversationFindUnique).toHaveBeenCalledWith({
      where: { id: 'conv_1' },
      select: { id: true, customerId: true, assignedStaffId: true },
    });

    // The customer message is still recorded (they said it, it happened)…
    expect(messageCreate).toHaveBeenCalledWith({
      data: { conversationId: 'conv_1', sender: 'CUSTOMER', content: 'hello again' },
    });
    // …but the AI never answers: no model call, fixed takeover notice.
    expect(messagesCreate).not.toHaveBeenCalled();
    expect(result.reply).toBe(TAKEN_OVER_RESPONSE);
    expect(messageCreate).toHaveBeenLastCalledWith({
      data: { conversationId: 'conv_1', sender: 'AI_AGENT', content: TAKEN_OVER_RESPONSE },
    });
  });

  it('still escalates on a safety trigger even before any takeover check could matter', async () => {
    stubConversation({ id: 'conv_1', customerId: 'cust_1' });

    const result = await handleSupportChatMessage('cust_1', 'this is an emergency, sos', 'conv_1');

    expect(result.escalated).toBe(true);
    expect(messagesCreate).not.toHaveBeenCalled();
    expect(conversationUpdate).toHaveBeenCalledWith({
      where: { id: 'conv_1' },
      data: { status: 'ESCALATED' },
    });
  });
});
