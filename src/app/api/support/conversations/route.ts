import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { paginationQuerySchema } from '@/types/common';

/**
 * The signed-in customer's own support conversations — PRD §6.16.
 *
 * `GET /api/support/conversations/[id]` could already fetch one thread, but
 * only if you already knew its id — there was no way to list your own, so a
 * customer returning to the app had no route back to an earlier
 * conversation. Scoped to the session's own customerId; the staff-side
 * listing lives in the admin dashboard and is separately gated.
 *
 * Each row carries a one-line preview so a thread list renders in a single
 * round trip instead of N+1 fetches — `take: 1` on the newest message
 * rather than pulling whole histories nobody is reading yet.
 */
export const GET = async (request: NextRequest) => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const { page, pageSize } = paginationQuerySchema.parse(
    Object.fromEntries(request.nextUrl.searchParams),
  );

  const where = { customerId: customerSession.id };

  const [rows, total] = await Promise.all([
    prisma.supportConversation.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { sender: true, content: true, createdAt: true },
        },
        _count: { select: { messages: true } },
      },
    }),
    prisma.supportConversation.count({ where }),
  ]);

  const conversations = rows.map(({ messages, _count, ...conversation }) => ({
    ...conversation,
    messageCount: _count.messages,
    lastMessage: messages[0] ?? null,
  }));

  return NextResponse.json({ conversations, total, page, pageSize });
};
