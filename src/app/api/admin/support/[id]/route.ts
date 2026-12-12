import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { getStaffSession } from '@/lib/auth/require-staff-session';
import { prisma } from '@/lib/db/prisma';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';
import type { UserRole } from '@/types/user';

/**
 * Staff-side actions on a support conversation — PRD §6.16, TODO-CHECKLIST
 * §13 ("staff can take over from the AI agent").
 *
 * WHY A SEPARATE STAFF ROUTE rather than a PATCH on
 * /api/support/conversations/[id]:
 *
 *  - The existing GET on that route is CUSTOMER-scoped and returns only the
 *    caller's own conversation. Adding a PATCH there would mean one route
 *    with two different authorization regimes and two different response
 *    shapes (the customer half hides `assignedStaffId`; the staff half must
 *    expose it). Splitting them keeps each route's contract single-purpose:
 *    the customer route stays customer-only, this one is staff-only.
 *  - The URL says what it is: /api/admin/support/[id] is the staff
 *    namespace, matching the /admin/support pages that call it.
 *
 * AUTHORIZATION (never trusted from the request body):
 *
 *  - The acting staff member's id comes from the live staff session only.
 *    There is no `staffId` field in the request schema at all, so a client
 *    cannot assign a conversation to somebody else — or to a made-up id.
 *  - The acting id is then verified against the `User` table: the account
 *    must exist, be active, and hold a staff role. A session that somehow
 *    outlived its account cannot act.
 *  - Conversations are NOT customer-scoped here (staff are expected to see
 *    every customer's threads — that is the point of the oversight panel),
 *    but a missing conversation is a plain 404.
 *
 * The role gate mirrors the admin support pages exactly: STAFF,
 * BRANCH_MANAGER, FLEET_MANAGER, FINANCE_ADMIN, ADMIN.
 */
const STAFF_ROLES: UserRole[] = [
  'STAFF',
  'BRANCH_MANAGER',
  'FLEET_MANAGER',
  'FINANCE_ADMIN',
  'GLOBAL_SUPER_ADMIN',
];

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('takeover') }),
  z.object({
    action: z.literal('reply'),
    content: z.string().trim().min(1, 'Reply cannot be empty').max(4000),
  }),
  z.object({
    action: z.literal('status'),
    status: z.enum(['OPEN', 'ESCALATED', 'RESOLVED', 'CLOSED']),
  }),
]);

/**
 * The staff session gate for a fetch-driven API route.
 *
 * `requireRole` (lib/auth/require-staff-session.ts) is the right gate for
 * Server Components and for the routes that already use it, but it
 * REDIRECTS an unauthenticated caller to /admin/auth/login. From a fetch
 * that is a 307 to an HTML page: `response.ok` is then true and `.json()`
 * throws a raw SyntaxError instead of telling the caller it is signed out.
 * The customer realm already solved the same problem with
 * `getCustomerSessionOrNull` (see lib/auth/require-customer-session.ts), so
 * this is the staff-side equivalent: JSON 401/403 instead of a redirect.
 *
 * The MFA rule is preserved — `requireStaffSession` redirects a staff
 * session without TOTP enrollment to /admin/mfa-setup; here it is a 403
 * saying the same thing, because MFA is mandatory for staff and non-
 * skippable (IMPLEMENT.md §12).
 */
const authorizeStaff = async () => {
  const staff = await getStaffSession();
  if (!staff) {
    return { error: 'You need to sign in.', status: 401 } as const;
  }
  if (!staff.twoFactorEnabled) {
    return {
      error: 'Two-factor authentication is required before you can handle support conversations.',
      status: 403,
    } as const;
  }
  if (!STAFF_ROLES.includes(staff.role)) {
    return { error: 'You do not have access to support conversations.', status: 403 } as const;
  }
  return { staff } as const;
};

/** Confirm the acting session belongs to a real, active staff account. The
 * id is taken from the session, never from the request body. */
const loadActor = async (staffId: string) => {
  const actor = await prisma.user.findUnique({
    where: { id: staffId },
    select: { id: true, fullName: true, role: true, active: true },
  });
  if (!actor) {
    return { error: 'Staff account not found', status: 403 } as const;
  }
  if (!actor.active) {
    return { error: 'This staff account is deactivated.', status: 403 } as const;
  }
  if (!STAFF_ROLES.includes(actor.role as UserRole)) {
    return { error: 'This account is not a staff account.', status: 403 } as const;
  }
  return { actor } as const;
};

export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const authorized = await authorizeStaff();
  if ('error' in authorized) {
    return NextResponse.json({ error: authorized.error }, { status: authorized.status });
  }
  const { staff } = authorized;

  const { id } = await params;

  const body = await request.json().catch(() => ({}));
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const conversation = await prisma.supportConversation.findUnique({
    where: { id },
    select: { id: true, status: true, assignedStaffId: true },
  });
  if (!conversation) {
    return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  }

  // --- Take over ------------------------------------------------------------
  if (parsed.data.action === 'takeover') {
    const loaded = await loadActor(staff.id);
    if ('error' in loaded) {
      return NextResponse.json({ error: loaded.error }, { status: loaded.status });
    }

    const updated = await prisma.supportConversation.update({
      where: { id },
      data: { assignedStaffId: loaded.actor.id },
      select: {
        id: true,
        status: true,
        assignedStaffId: true,
        assignedStaff: { select: { id: true, fullName: true } },
      },
    });

    return NextResponse.json({
      conversation: updated,
      assignedStaff: updated.assignedStaff,
    });
  }

  // --- Reply as staff -------------------------------------------------------
  if (parsed.data.action === 'reply') {
    const { content } = parsed.data;
    const loaded = await loadActor(staff.id);
    if ('error' in loaded) {
      return NextResponse.json({ error: loaded.error }, { status: loaded.status });
    }

    // Replying claims an unassigned thread so the AI stops answering it
    // (see lib/ai-support/index.ts, which checks `assignedStaffId` before
    // generating any reply). A thread already owned by another staff member
    // is NOT stolen — that colleague stays responsible for it — but the AI
    // is already suppressed there, which is what matters.
    const shouldClaim = conversation.assignedStaffId === null;

    const message = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
      const created = await tx.supportMessage.create({
        data: {
          conversationId: id,
          sender: 'STAFF',
          content,
        },
        select: { id: true, sender: true, content: true, createdAt: true },
      });
      const updatedConversation = await tx.supportConversation.update({
        where: { id },
        data: shouldClaim ? { assignedStaffId: loaded.actor.id } : {},
        select: {
          id: true,
          status: true,
          assignedStaffId: true,
          assignedStaff: { select: { id: true, fullName: true } },
        },
      });
      return { created, conversation: updatedConversation };
    });

    return NextResponse.json(
      { message: message.created, conversation: message.conversation },
      { status: 201 },
    );
  }

  // --- Set status -----------------------------------------------------------
  const updated = await prisma.supportConversation.update({
    where: { id },
    data: { status: parsed.data.status },
    select: {
      id: true,
      status: true,
      assignedStaffId: true,
      assignedStaff: { select: { id: true, fullName: true } },
    },
  });

  return NextResponse.json({ conversation: updated });
};
