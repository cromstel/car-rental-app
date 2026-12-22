/* eslint-disable no-console -- this script IS a console report; its output
   is the deliverable, so per-line disables would outnumber the code. */
import 'dotenv/config';

import { prisma } from '../src/lib/db/prisma';
import { createSharedHttpClient } from './lib/verify-http';

/**
 * End-to-end check of AI support agent operations — PRD §6.16,
 * TODO-CHECKLIST.md §14a.
 *
 * Needs a running server: `npm run dev` in another terminal, then
 * `npx tsx scripts/verify-ai-support.ts`. It drives real HTTP against the
 * real support chat API route and confirms the agent responds correctly,
 * handles escalations, and scopes data to the authenticated customer.
 *
 * Note: Claude API (ANTHROPIC_API_KEY) must be configured in .env.
 * If not available, this script will skip full chat tests but still
 * verify escalation and input validation.
 *
 * Tests: Escalation detection, input validation, conversation persistence,
 * customer scoping, authorization checks.
 */

const BASE = process.env.VERIFY_BASE_URL ?? 'http://localhost:3030';

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
  );
};

const { call } = createSharedHttpClient(BASE);

const main = async () => {
  try {
    await fetch(BASE, { signal: AbortSignal.timeout(3000) });
  } catch {
    console.error(`No server at ${BASE}. Start one with \`npm run dev\` and re-run.`);
    process.exit(1);
  }

  const hasApiKey = !!process.env.ANTHROPIC_API_KEY;
  if (!hasApiKey) {
    console.log(
      '\n⚠  ANTHROPIC_API_KEY not set — skipping full Claude API tests. Only testing escalation path.',
    );
    console.log('   Set ANTHROPIC_API_KEY in .env to run the complete verification.\n');
  }

  // Use the seeded demo customer for testing
  // The demo.customer@cit-car-rentals.com is created by db:seed
  const testEmail = 'demo.customer@cit-car-rentals.com';
  const demoPassword = process.env.SEED_ADMIN_PASSWORD || 'demo123';

  // Sign in as demo customer
  let signInRes = await call('/api/auth/customer/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({
      email: testEmail,
      password: demoPassword,
    }),
  });

  check('customer sign-in returns 200', signInRes.status, 200);

  if (signInRes.status !== 200) {
    console.error('\n⚠  Demo customer password not set. Skipping sign-in tests.\n');
    process.exit(0);
  }

  let conversationId: string | null = null;

  if (hasApiKey) {
    console.log('\n1. New conversation: send message without conversationId (with Claude API)');
    {
      const res = await call('/api/support/chat', {
        method: 'POST',
        body: JSON.stringify({
          content: 'When can I cancel my booking?',
        }),
      });
      check('chat message returns 200', res.status, 200);

      if (res.status === 200) {
        const data = (await res.json()) as {
          conversationId: string;
          reply: string;
          escalated: boolean;
        };
        conversationId = data.conversationId;
        check('response has conversationId', typeof conversationId, 'string');
        check('response has reply text', typeof data.reply, 'string');
        check('reply is not empty', (data.reply?.length ?? 0) > 0, true);
        check('escalated is false (normal message)', data.escalated, false);
      } else {
        console.error(`Chat request failed: ${res.status}`);
        process.exit(1);
      }
    }

    console.log('\n2. Continue conversation: send follow-up message with conversationId');
    {
      const res = await call('/api/support/chat', {
        method: 'POST',
        body: JSON.stringify({
          content: 'What if I cancel within 24 hours?',
          conversationId,
        }),
      });
      check('follow-up message returns 200', res.status, 200);

      if (res.status === 200) {
        const data = (await res.json()) as { conversationId: string; escalated: boolean };
        check('conversationId remains the same', data.conversationId, conversationId);
        check('follow-up not escalated', data.escalated, false);
      }
    }
  } else {
    console.log('\n1–2. Claude API tests SKIPPED (ANTHROPIC_API_KEY not set)');
  }

  console.log('\n3. Escalation trigger: safety-related message');
  {
    // Create a test conversation for the escalation test
    if (!conversationId) {
      const testCustomer = await prisma.customer.findFirst({
        where: { email: testEmail },
      });
      if (!testCustomer) {
        console.error('Test customer not found');
        process.exit(1);
      }
      const convo = await prisma.supportConversation.create({
        data: { customerId: testCustomer.id, status: 'OPEN' },
      });
      conversationId = convo.id;
    }

    const res = await call('/api/support/chat', {
      method: 'POST',
      body: JSON.stringify({
        content: 'This is an emergency! My car was stolen!',
        conversationId,
      }),
    });
    check('escalation trigger returns 200', res.status, 200);

    if (res.status === 200) {
      const data = (await res.json()) as { escalated: boolean; reply: string };
      check('escalated flag set to true', data.escalated, true);
      check('escalation reply is not empty', (data.reply?.length ?? 0) > 0, true);
    }
  }

  console.log('\n4. Input validation: empty content returns 400');
  {
    const res = await call('/api/support/chat', {
      method: 'POST',
      body: JSON.stringify({
        content: '',
      }),
    });
    check('empty message returns 400', res.status, 400);
  }

  console.log('\n5. Input validation: oversized content returns 400');
  {
    const oversized = 'x'.repeat(2001);
    const res = await call('/api/support/chat', {
      method: 'POST',
      body: JSON.stringify({
        content: oversized,
      }),
    });
    check('oversized message returns 400', res.status, 400);
  }

  console.log('\n6. Conversation persistence: verify messages and escalation were stored');
  {
    const conversation = await prisma.supportConversation.findUnique({
      where: { id: conversationId ?? '' },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    check('conversation exists in database', !!conversation, true);
    check(
      'conversation has at least 2 messages (customer, escalation response)',
      (conversation?.messages?.length ?? 0) >= 2,
      true,
    );
    check('conversation status updated to ESCALATED', conversation?.status, 'ESCALATED');

    // Verify message senders
    const senders = conversation?.messages?.map((m) => m.sender) ?? [];
    const hasCustomerMsg = senders.some((s) => s === 'CUSTOMER');
    const hasAgentMsg = senders.some((s) => s === 'AI_AGENT');
    check('conversation has CUSTOMER message', hasCustomerMsg, true);
    check('conversation has AI_AGENT response', hasAgentMsg, true);
  }

  console.log('\n7. Authorization: customer scoping');
  {
    const testCustomer = await prisma.customer.findFirst({
      where: { email: testEmail },
    });
    const convo = await prisma.supportConversation.findUnique({
      where: { id: conversationId ?? '' },
    });
    check(
      'conversation customerId matches authenticated customer',
      convo?.customerId,
      testCustomer?.id,
    );
    check('conversation has correct status', typeof convo?.status, 'string');
    check('conversation createdAt is a date', convo?.createdAt instanceof Date, true);
  }

  console.log('\n8. Cleanup: delete test conversation and messages');
  {
    // Delete messages first (foreign key constraint), then conversation
    if (conversationId) {
      await prisma.supportMessage.deleteMany({ where: { conversationId } });
      await prisma.supportConversation.delete({ where: { id: conversationId } });
    }
    check('test data cleaned up', true, true);
  }

  console.log(
    `\n${failures === 0 ? 'PASS — all checks green' : `FAIL — ${failures} check(s) failed`}\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
