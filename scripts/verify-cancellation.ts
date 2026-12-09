/* eslint-disable no-console -- this script IS a console report; its output
   is the deliverable, so per-line disables would outnumber the code. */
import 'dotenv/config';

import { prisma } from '../src/lib/db/prisma';
import { executeCancellation } from '../src/lib/booking/execute-cancellation';
import { reviewRepeatNoShows } from '../src/lib/booking/cancellation';

/**
 * End-to-end check of §7 against a REAL database — PRD §6.7.
 *
 * The unit tests in tests/unit/booking-cancellation.test.ts prove the
 * policy maths. This proves the other half: that the Prisma writes in
 * execute-cancellation.ts actually land, that the vehicle is really
 * released, and that the payment rows really move. Every previous
 * section's database code has only ever been type-checked, so this is
 * also the first time any query in this project has run against real
 * tables.
 *
 * Creates its own fixtures under a `verify-` id prefix and deletes them
 * again, so it is safe to re-run and leaves no rows behind.
 *
 *   npx tsx scripts/verify-cancellation.ts
 */

const HOUR = 60 * 60 * 1000;
const PREFIX = 'verify-cancel';

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
  );
};

const cleanup = async () => {
  // Cancellation records get cuid ids, so they are cleaned by their
  // booking, not by the fixture prefix.
  await prisma.cancellationRecord.deleteMany({ where: { bookingId: { startsWith: PREFIX } } });
  await prisma.payment.deleteMany({ where: { bookingId: { startsWith: PREFIX } } });
  await prisma.booking.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.vehicle.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.customer.deleteMany({ where: { id: { startsWith: PREFIX } } });
};

const makeFixture = async (
  key: string,
  opts: { startsInHours: number; paid: boolean; method: 'CARD' | 'CASH' | 'INVOICE' },
) => {
  const branch = await prisma.branch.findFirstOrThrow();
  const vehicleType = await prisma.vehicleType.findFirstOrThrow();

  const customer = await prisma.customer.create({
    data: {
      id: `${PREFIX}-cust-${key}`,
      firstName: 'Verify',
      lastName: key,
      fullName: `Verify ${key}`,
      dateOfBirth: new Date('1990-01-01'),
      phone: '+233200000000',
      email: `${PREFIX}-${key}@example.test`,
      residentialAddress: '1 Test Road, Accra',
      ghanaPostGpsCode: 'GA-000-0000',
      idType: 'GHANA_CARD',
      idNumber: `GHA-${key}`,
      licenseNumber: `DL-${key}`,
      licenseExpiry: new Date('2030-01-01'),
      verificationStatus: 'VERIFIED',
    },
  });

  const vehicle = await prisma.vehicle.create({
    data: {
      id: `${PREFIX}-veh-${key}`,
      branchId: branch.id,
      vehicleTypeId: vehicleType.id,
      make: 'Toyota',
      model: 'Corolla',
      year: 2024,
      plateNumber: `GT-${key}-24`,
      vin: `VIN${key}${Date.now()}`,
      status: 'BOOKED',
    },
  });

  const booking = await prisma.booking.create({
    data: {
      id: `${PREFIX}-bk-${key}`,
      customerId: customer.id,
      vehicleId: vehicle.id,
      pickupBranchId: branch.id,
      dropoffBranchId: branch.id,
      startDate: new Date(Date.now() + opts.startsInHours * HOUR),
      endDate: new Date(Date.now() + (opts.startsInHours + 72) * HOUR),
      status: 'CONFIRMED',
      baseAmountGhs: 1200,
      depositGhs: 500,
      totalGhs: 1200,
    },
  });

  await prisma.payment.create({
    data: {
      id: `${PREFIX}-pay-${key}`,
      bookingId: booking.id,
      method: opts.method,
      amountGhs: opts.paid ? 1700 : 0,
      status: opts.paid ? 'PAID' : 'PENDING',
      paystackReference: opts.method === 'CARD' ? `ref-${key}` : null,
    },
  });

  return { customer, vehicle, booking };
};

const main = async () => {
  await cleanup();

  console.log('\n1. Free cancellation, 72 hours before pickup (card, paid)');
  {
    const { booking, vehicle } = await makeFixture('free', {
      startsInHours: 72,
      paid: true,
      method: 'CARD',
    });
    // PAYSTACK_SECRET_KEY is unset, so the reversal throws and the refund
    // stays PENDING — which is exactly the behaviour under test.
    const outcome = await executeCancellation({ bookingId: booking.id, initiatedBy: 'CUSTOMER' });
    check('policy tier', outcome.policyTier, 'FREE_24H');
    check('fee', outcome.feeGhs, 0);
    check('refund', outcome.refundGhs, 1700);
    check('route', outcome.refundRoute, 'PAYSTACK_REVERSAL');
    check('refund left PENDING when Paystack is unreachable', outcome.refundStatus, 'PENDING');

    const after = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    check('booking status persisted', after.status, 'CANCELLED');
    const freed = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicle.id } });
    check('vehicle released to AVAILABLE', freed.status, 'AVAILABLE');
    const payment = await prisma.payment.findFirstOrThrow({ where: { bookingId: booking.id } });
    check('payment marked REFUNDED', payment.status, 'REFUNDED');
    const record = await prisma.cancellationRecord.findUniqueOrThrow({
      where: { bookingId: booking.id },
    });
    check('record reason', record.reason, 'CUSTOMER_REQUEST');
    check('record fee column', Number(record.feeGhs), 0);
    check('record refund column', Number(record.refundGhs), 1700);
  }

  console.log('\n2. Late cancellation, 6 hours before pickup (cash, paid)');
  {
    const { booking } = await makeFixture('late', {
      startsInHours: 6,
      paid: true,
      method: 'CASH',
    });
    const outcome = await executeCancellation({ bookingId: booking.id, initiatedBy: 'CUSTOMER' });
    check('policy tier', outcome.policyTier, 'FEE_5PCT');
    check('fee is 5% of the rental charge, not of the deposit', outcome.feeGhs, 60);
    check('refund', outcome.refundGhs, 1640);
    check('cash routes to the branch', outcome.refundRoute, 'CASH_AT_BRANCH');
    const record = await prisma.cancellationRecord.findUniqueOrThrow({
      where: { bookingId: booking.id },
    });
    check('record reason', record.reason, 'LATE_CANCELLATION');
    check('record fee column', Number(record.feeGhs), 60);
  }

  console.log('\n3. CIT-initiated cancellation 2 hours before pickup — free');
  {
    const { booking } = await makeFixture('cit', { startsInHours: 2, paid: true, method: 'CASH' });
    const outcome = await executeCancellation({ bookingId: booking.id, initiatedBy: 'CIT' });
    check('no fee despite the timing', outcome.feeGhs, 0);
    check('reason', outcome.reason, 'CIT_UNAVAILABLE');
  }

  console.log('\n4. No-show (corporate invoice, nothing paid up front)');
  {
    const { booking, vehicle } = await makeFixture('noshow', {
      startsInHours: -3,
      paid: false,
      method: 'INVOICE',
    });
    const outcome = await executeCancellation({
      bookingId: booking.id,
      initiatedBy: 'SYSTEM',
      noShow: true,
    });
    check('status', outcome.status, 'NO_SHOW');
    check('reason distinct from a late cancellation', outcome.reason, 'NO_SHOW');
    check('same 5% tier', outcome.feeGhs, 60);
    check('no negative refund', outcome.refundGhs, 0);
    check('fee becomes an amount owed', outcome.outstandingFeeGhs, 60);
    check('routes to an invoice credit', outcome.refundRoute, 'INVOICE_CREDIT');
    const freed = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicle.id } });
    check('vehicle auto-released on no-show', freed.status, 'AVAILABLE');
  }

  console.log('\n5. Double cancellation is refused');
  {
    const booking = await prisma.booking.findFirstOrThrow({
      where: { id: `${PREFIX}-bk-free` },
    });
    let message = '';
    try {
      await executeCancellation({ bookingId: booking.id, initiatedBy: 'CUSTOMER' });
    } catch (error) {
      message = error instanceof Error ? error.name : 'unknown';
    }
    check('second attempt throws', message, 'BookingNotCancellableError');
    const records = await prisma.cancellationRecord.count({ where: { bookingId: booking.id } });
    check('still exactly one cancellation record', records, 1);
  }

  console.log('\n6. Repeat no-show review reads back from real rows');
  {
    const history = await prisma.cancellationRecord.findMany({
      where: { bookingId: { startsWith: PREFIX } },
      select: { reason: true, createdAt: true },
    });
    const review = reviewRepeatNoShows(history);
    check('one no-show across the fixtures', review.noShowCount, 1);
    check('one no-show does not flag', review.flaggedForReview, false);
    check('never auto-blacklists', review.autoBlacklist, false);
  }

  await cleanup();
  console.log(
    `\n${failures === 0 ? 'PASS — all checks green' : `FAIL — ${failures} check(s) failed`}\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
};

main().catch(async (error) => {
  console.error(error);
  await cleanup().catch(() => {});
  process.exit(1);
});
