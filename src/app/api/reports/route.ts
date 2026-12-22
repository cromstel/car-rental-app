import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireApiRole } from '@/lib/auth/api-staff-session';
import { handleApiError } from '@/lib/api-error';

/* eslint-disable no-underscore-dangle */

/**
 * Reports — PRD §6.14: "revenue, utilization, overdue returns,
 * verification rejection rate, tax collected, outstanding invoices,
 * loyalty redemption." Finance/Billing Admin and above — this surfaces
 * money figures the same roles that manage invoices/tax/pricing already
 * see elsewhere.
 *
 * `from`/`to` bound revenue and tax-collected to a window (default: the
 * last 30 days) — the other figures (utilization, overdue, rejection
 * rate, outstanding invoices) are current-state snapshots, not
 * period-bound, so they ignore the window.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

export const GET = async (request: NextRequest) => {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

  try {
    await requireApiRole(
      'FINANCE_ADMIN',
      'GLOBAL_SUPER_ADMIN',
      'STAFF',
      'BRANCH_MANAGER',
      'BRANCH_ADMIN',
      'FLEET_MANAGER',
      'CUSTOMER_SUPPORT',
    );

    const fromParam = request.nextUrl.searchParams.get('from');
    const toParam = request.nextUrl.searchParams.get('to');
    const to = toParam ? new Date(toParam) : new Date();
    const from = fromParam ? new Date(fromParam) : new Date(to.getTime() - 30 * DAY_MS);

    const [
      paidPayments,
      paidInvoices,
      vehicleCounts,
      overdueReturns,
      verificationCounts,
      taxBookings,
      outstandingInvoices,
      loyaltyRedemptions,
    ] = await Promise.all([
      // Revenue — direct payments (card/MoMo/cash), settled.
      prisma.payment.aggregate({
        where: { status: 'PAID', createdAt: { gte: from, lte: to } },
        _sum: { amountGhs: true },
      }),
      // Revenue — corporate invoices actually paid in the window.
      prisma.invoice.aggregate({
        where: { status: 'PAID', createdAt: { gte: from, lte: to } },
        _sum: { amountGhs: true },
      }),
      // Utilization — snapshot of the fleet right now.
      prisma.vehicle.groupBy({ by: ['status'], _count: { _all: true } }),
      // Overdue returns — ACTIVE bookings whose scheduled end has passed.
      prisma.booking.count({ where: { status: 'ACTIVE', endDate: { lt: new Date() } } }),
      // Verification rejection rate — decided customers only (PENDING excluded).
      prisma.customer.groupBy({
        by: ['verificationStatus'],
        where: { verificationStatus: { in: ['VERIFIED', 'REJECTED'] } },
        _count: { _all: true },
      }),
      // Tax collected — sum of the three levy columns on bookings created in the window.
      prisma.booking.aggregate({
        where: { createdAt: { gte: from, lte: to } },
        _sum: { vatGhs: true, nhilGhs: true, getfundGhs: true },
      }),
      // Outstanding invoices — snapshot, not window-bound.
      prisma.invoice.aggregate({
        where: { status: { not: 'PAID' } },
        _sum: { amountGhs: true },
        _count: { _all: true },
      }),
      // Loyalty redemption — negative ledger entries (points spent) in the window.
      prisma.loyaltyLedgerEntry.aggregate({
        where: { points: { lt: 0 }, createdAt: { gte: from, lte: to } },
        _sum: { points: true },
        _count: { _all: true },
      }),
    ]);

    const bookedCount = vehicleCounts.find((v) => v.status === 'BOOKED')?._count._all ?? 0;
    const availableCount = vehicleCounts.find((v) => v.status === 'AVAILABLE')?._count._all ?? 0;
    const fleetSize = vehicleCounts.reduce((sum, v) => sum + v._count._all, 0);

    const verifiedCount =
      verificationCounts.find((v) => v.verificationStatus === 'VERIFIED')?._count._all ?? 0;
    const rejectedCount =
      verificationCounts.find((v) => v.verificationStatus === 'REJECTED')?._count._all ?? 0;
    const decidedTotal = verifiedCount + rejectedCount;

    return NextResponse.json(
      {
        period: { from, to },
        revenue: {
          directGhs: Number(paidPayments._sum.amountGhs ?? 0),
          invoicedGhs: Number(paidInvoices._sum.amountGhs ?? 0),
          totalGhs:
            Number(paidPayments._sum.amountGhs ?? 0) + Number(paidInvoices._sum.amountGhs ?? 0),
        },
        utilization: {
          fleetSize,
          bookedCount,
          availableCount,
          utilizationPct: fleetSize > 0 ? Math.round((bookedCount / fleetSize) * 1000) / 10 : 0,
        },
        overdueReturns,
        verification: {
          verifiedCount,
          rejectedCount,
          rejectionRatePct:
            decidedTotal > 0 ? Math.round((rejectedCount / decidedTotal) * 1000) / 10 : 0,
        },
        taxCollected: {
          vatGhs: Number(taxBookings._sum.vatGhs ?? 0),
          nhilGhs: Number(taxBookings._sum.nhilGhs ?? 0),
          getfundGhs: Number(taxBookings._sum.getfundGhs ?? 0),
          totalGhs:
            Number(taxBookings._sum.vatGhs ?? 0) +
            Number(taxBookings._sum.nhilGhs ?? 0) +
            Number(taxBookings._sum.getfundGhs ?? 0),
        },
        outstandingInvoices: {
          count: outstandingInvoices._count._all,
          totalGhs: Number(outstandingInvoices._sum.amountGhs ?? 0),
        },
        loyaltyRedemption: {
          count: loyaltyRedemptions._count._all,
          pointsRedeemed: Math.abs(loyaltyRedemptions._sum.points ?? 0),
        },
      },
      { headers: { 'x-request-id': requestId } },
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
};
