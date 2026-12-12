import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireSweepAccess } from '@/lib/auth/sweep-auth';

/**
 * Auto re-verification trigger — PRD §6.1: "Auto re-verification trigger
 * on ID/license expiry." Ghana Card/Passport/Voter's ID have no tracked
 * expiry date on `Customer` (only `licenseExpiry` does — the schema
 * simply doesn't carry an ID-document expiry field, so this operates on
 * what actually exists rather than inventing a column silently); driving
 * a licence past its expiry date is the concrete, checkable trigger PRD
 * §6.1 has in mind, and `checkBookingEligibility` (lib/booking/
 * eligibility.ts) already independently refuses to book an expired
 * licence — this closes the loop by making the account-level status
 * reflect that too, not just the booking-time check.
 *
 * Same "idempotent endpoint, not a timer" shape as the no-show sweep
 * (bookings/no-shows/route.ts) and for the same reason — no scheduler
 * exists in this stack yet (IMPLEMENT.md §16). `GET` lists candidates;
 * `POST` resets them to PENDING and logs why.
 */
const loadCandidates = (now: Date) =>
  prisma.customer.findMany({
    where: { verificationStatus: 'VERIFIED', licenseExpiry: { lt: now } },
    select: { id: true, fullName: true, email: true, licenseNumber: true, licenseExpiry: true },
    orderBy: { licenseExpiry: 'asc' },
  });

export const GET = async (request: NextRequest) => {
  const denied = await requireSweepAccess(
    request,
    '/api/verifications/expiry-sweep',
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'GLOBAL_SUPER_ADMIN',
  );
  if (denied.denied) return denied.denied;
  const candidates = await loadCandidates(new Date());
  return NextResponse.json({ customers: candidates });
};

export const POST = async (request: NextRequest) => {
  const access = await requireSweepAccess(
    request,
    '/api/verifications/expiry-sweep',
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'GLOBAL_SUPER_ADMIN',
  );
  if (access.denied) return access.denied;
  const { staff } = access;
  const now = new Date();

  const body = await request.json().catch(() => ({}));
  const requestedIds: string[] | null = Array.isArray(body?.customerIds) ? body.customerIds : null;

  const candidates = (await loadCandidates(now)).filter(
    (customer) => !requestedIds || requestedIds.includes(customer.id),
  );

  const reset: typeof candidates = [];
  await candidates.reduce(
    (chain, customer) =>
      chain.then(async () => {
        // Re-checked immediately before writing — a sweep can take long
        // enough for staff to have already renewed this customer's
        // licence on file since the candidate list was read.
        const fresh = await prisma.customer.findUnique({
          where: { id: customer.id },
          select: { verificationStatus: true, licenseExpiry: true },
        });
        if (!fresh || fresh.verificationStatus !== 'VERIFIED' || fresh.licenseExpiry >= now) {
          return;
        }
        await prisma.$transaction([
          prisma.customer.update({
            where: { id: customer.id },
            data: { verificationStatus: 'PENDING' },
          }),
          prisma.verificationRecord.create({
            data: {
              customerId: customer.id,
              documentType: 'LICENSE',
              provider: 'SYSTEM',
              result: `Licence expired ${customer.licenseExpiry.toISOString()} — reset to PENDING for re-verification`,
              status: 'PENDING',
              // Null when the sweep was driven by the scheduled job (no
              // staff session) — the record is still SYSTEM-authored.
              reviewedById: staff?.id ?? null,
            },
          }),
        ]);
        reset.push(customer);
      }),
    Promise.resolve(),
  );

  return NextResponse.json({ resetCount: reset.length, reset });
};
