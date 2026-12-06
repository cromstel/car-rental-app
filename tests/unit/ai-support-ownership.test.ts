import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock the prisma singleton BEFORE importing the module under test, so the
// module's `prisma.supportConversation.findUnique` calls hit this mock
// instead of a real database.
// `vi.mock` factories are hoisted above the module body, so a factory that
// closes over a top-level `const` throws "Cannot access 'x' before
// initialization". `vi.hoisted` lifts these handles into the hoisted scope
// so the factory and the test body share the same mock instances.
const { findUnique, create, supportMessageCreate, $transaction } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  create: vi.fn(),
  supportMessageCreate: vi.fn(),
  $transaction: vi.fn(),
}));

vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    supportConversation: {
      findUnique,
      create,
      update: vi.fn(),
    },
    supportMessage: {
      create: supportMessageCreate,
    },
    customer: { findUnique: vi.fn() },
    booking: { findFirst: vi.fn() },
    $transaction,
  },
}));

// Mock the Anthropic client so no network call is made — the ownership check
// runs BEFORE the model is invoked, so the client should never be reached in
// the forbidden/not-found cases.
vi.mock('@anthropic-ai/sdk', () => ({
  default: class MockAnthropic {
    messages = { create: vi.fn() };
  },
}));

import {
  handleSupportChatMessage,
  SupportConversationForbiddenError,
  SupportConversationNotFoundError,
} from '@/lib/ai-support';

describe('support chat conversation ownership', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    $transaction.mockImplementation(async (arg: unknown) =>
      Array.isArray(arg) ? Promise.all(arg) : arg,
    );
  });

  it('rejects a conversation id that does not exist with NotFound, and never writes a message', async () => {
    findUnique.mockResolvedValue(null);

    await expect(
      handleSupportChatMessage('cust_A', 'hello', 'conv_missing'),
    ).rejects.toBeInstanceOf(SupportConversationNotFoundError);

    expect(supportMessageCreate).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects a conversation owned by a DIFFERENT customer with Forbidden, and never writes a message', async () => {
    // The core IDOR: cust_A tries to append to cust_B's conversation.
    findUnique.mockResolvedValue({ id: 'conv_B', customerId: 'cust_B', assignedStaffId: null });

    await expect(handleSupportChatMessage('cust_A', 'hello', 'conv_B')).rejects.toBeInstanceOf(
      SupportConversationForbiddenError,
    );

    // No customer message may be persisted into someone else's thread.
    expect(supportMessageCreate).not.toHaveBeenCalled();
  });

  it('accepts a conversation owned by the same customer and proceeds', async () => {
    // Single findUnique returns id + customerId + assignedStaffId; null
    // assignedStaffId means the conversation is NOT taken over, so the
    // normal escalation path runs.
    findUnique.mockResolvedValue({ id: 'conv_A', customerId: 'cust_A', assignedStaffId: null });
    supportMessageCreate.mockResolvedValue({ id: 'msg_1' });

    // The escalation path short-circuits before any model call, so use a
    // safety-ish message to reach the transaction without a real API key.
    // ("sos" is a SAFETY keyword in guardrails.ts.)
    const result = await handleSupportChatMessage('cust_A', 'sos emergency', 'conv_A');

    expect(result.conversationId).toBe('conv_A');
    expect(result.escalated).toBe(true);
    // The ownership query is the one that SELECTS customerId — that is the
    // security boundary. It is asserted by shape rather than by an exact
    // `select` literal, because the takeover lookup is a separate query
    // with its own select and the two must not be confused with each other.
    const ownershipCall = findUnique.mock.calls.find(
      (call) =>
        (call[0] as { select?: Record<string, boolean> } | undefined)?.select?.customerId === true,
    );
    expect(ownershipCall).toBeDefined();
    expect(ownershipCall?.[0]).toMatchObject({ where: { id: 'conv_A' } });
    // The customer message was written to the OWNED conversation.
    expect(supportMessageCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ conversationId: 'conv_A', sender: 'CUSTOMER' }),
      }),
    );
  });

  it('creates a new conversation owned by the caller when no id is given', async () => {
    create.mockResolvedValue({ id: 'conv_new', customerId: 'cust_A', assignedStaffId: null });
    supportMessageCreate.mockResolvedValue({ id: 'msg_1' });

    const result = await handleSupportChatMessage('cust_A', 'emergency please help', undefined);

    expect(result.conversationId).toBe('conv_new');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { customerId: 'cust_A', status: 'OPEN' },
      }),
    );
    // And the message lands in the newly-created, owned conversation.
    expect(supportMessageCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ conversationId: 'conv_new', sender: 'CUSTOMER' }),
      }),
    );
  });

  it('does not leak the owner id in the forbidden error message', async () => {
    findUnique.mockResolvedValue({ id: 'conv_B', customerId: 'cust_B', assignedStaffId: null });

    let caught: unknown;
    try {
      await handleSupportChatMessage('cust_A', 'hi', 'conv_B');
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(SupportConversationForbiddenError);
    expect((caught as Error).message).not.toContain('cust_B');
  });
});
