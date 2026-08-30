/* eslint-disable no-console -- this script IS a console report; its output
   is the deliverable, so per-line disables would outnumber the code. */
import 'dotenv/config';

import type { BookingStatus } from '@prisma/client';

import { prisma } from '../src/lib/db/prisma';
import {
  executePickupInspection,
  executeReturnInspection,
  InspectionNotAllowedError,
} from '../src/lib/booking/execute-inspection';

/**
 * End-to-end check of §9 Handover & Return against a REAL database — PRD
 * §6.10. tests/unit/booking-inspection.test.ts proves the pure condition-
 * building maths; this proves the Prisma shell around it: that a pickup
 * really moves a booking to ACTIVE and stamps a mileage baseline, that a
 * return really prices extra fees off the fee-rule table and settles the
 * deposit correctly for card, cash and corporate/invoice accounts, and
 * that the vehicle is really released back to AVAILABLE.
 *
 * Creates its own fixtures under a `verify-hnd` id prefix and deletes them
 * again — same convention as verify-cancellation.ts.
 *
 *   npx tsx scripts/verify-handover.ts
 */

const HOUR = 60 * 60 * 1000;
const DAY = HOUR * 24;
const PREFIX = 'verify-hnd';

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
  );
};

const cleanup = async () => {
  await prisma.inspectionReport.deleteMany({ where: { bookingId: { startsWith: PREFIX } } });
  await prisma.payment.deleteMany({ where: { bookingId: { startsWith: PREFIX } } });
  await prisma.invoice.deleteMany({ where: { corporateProfileId: { startsWith: PREFIX } } });
  await prisma.booking.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.vehicle.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.corporateProfile.deleteMany({ where: { customerId: { startsWith: PREFIX } } });
  await prisma.customer.deleteMany({ where: { id: { startsWith: PREFIX } } });
};

const makeCustomer = async (key: string, corporate = false) =>
  prisma.customer.create({
    data: {
      id: `${PREFIX}-cust-${key}`,
      accountType: corporate ? 'CORPORATE' : 'INDIVIDUAL',
      fullName: `Verify Handover ${key}`,
      dateOfBirth: new Date('1990-01-01'),
      phone: '+233200000000',
      email: `${PREFIX}-${key}@example.test`,
      residentialAddress: '1 Test Road, Accra',
      ghanaPostGpsCode: 'GA-000-0000',
      idType: 'Ghana Card',
      idNumber: `GHA-${PREFIX}-${key}`,
      licenseNumber: `DL-${PREFIX}-${key}`,
      licenseExpiry: new Date('2030-01-01'),
      verificationStatus: 'VERIFIED',
      ...(corporate
        ? {
            corporateProfile: {
              create: {
                id: `${PREFIX}-${key}`,
                companyName: `Verify Corp ${key}`,
                tin: `TIN-${key}`,
                approvalStatus: 'APPROVED',
              },
            },
          }
        : {}),
    },
  });

const makeVehicle = async (key: string) => {
  const branch = await prisma.branch.findFirstOrThrow();
  const vehicleType = await prisma.vehicleType.findFirstOrThrow();
  return prisma.vehicle.create({
    data: {
      id: `${PREFIX}-veh-${key}`,
      branchId: branch.id,
      vehicleTypeId: vehicleType.id,
      make: 'Toyota',
      model: 'Corolla',
      year: 2024,
      plateNumber: `GT-HND-${key}`,
      vin: `VIN${key}${Date.now()}`,
      status: 'BOOKED',
      mileage: 10000,
    },
  });
};

const makeBooking = async (
  key: string,
  customerId: string,
  vehicleId: string,
  opts: { status: BookingStatus; depositGhs: number; startsInHours?: number },
) => {
  const branch = await prisma.branch.findFirstOrThrow();
  return prisma.booking.create({
    data: {
      id: `${PREFIX}-bk-${key}`,
      customerId,
      vehicleId,
      pickupBranchId: branch.id,
      dropoffBranchId: branch.id,
      startDate: new Date(Date.now() + (opts.startsInHours ?? -1) * HOUR),
      endDate: new Date(Date.now() + (opts.startsInHours ?? -1) * HOUR + 3 * DAY),
      status: opts.status,
      baseAmountGhs: 1200,
      depositGhs: opts.depositGhs,
      totalGhs: 1200,
    },
  });
};

const main = async () => {
  await cleanup();

  console.log('\n1. Pickup on a PENDING booking is rejected\n');
  {
    const customer = await makeCustomer('a');
    const vehicle = await makeVehicle('a');
    const booking = await makeBooking('a', customer.id, vehicle.id, {
      status: 'PENDING',
      depositGhs: 500,
    });
    try {
      await executePickupInspection({
        bookingId: booking.id,
        mileage: 10000,
        fuelLevel: 'FULL',
        notes: '',
        photos: [],
        inspectedById: 'verify-staff',
      });
      check('pickup on PENDING booking throws', 'did not throw', 'threw');
    } catch (err) {
      check('pickup on PENDING booking rejected', err instanceof InspectionNotAllowedError, true);
    }
  }

  console.log('\n2. Pickup on a CONFIRMED booking succeeds and activates it\n');
  const customerB = await makeCustomer('b');
  const vehicleB = await makeVehicle('b');
  const bookingB = await makeBooking('b', customerB.id, vehicleB.id, {
    status: 'CONFIRMED',
    depositGhs: 500,
  });
  await prisma.payment.create({
    data: { bookingId: bookingB.id, method: 'CARD', amountGhs: 1700, status: 'PAID' },
  });

  const pickupB = await executePickupInspection({
    bookingId: bookingB.id,
    mileage: 10000,
    fuelLevel: 'FULL',
    notes: 'Clean, no damage',
    photos: [],
    inspectedById: 'verify-staff',
  });
  check('pickup report stage is PICKUP', pickupB.stage, 'PICKUP');
  const afterPickupB = await prisma.booking.findUniqueOrThrow({ where: { id: bookingB.id } });
  check('booking moved to ACTIVE', afterPickupB.status, 'ACTIVE');

  console.log('\n3. A second pickup for the same booking is rejected\n');
  try {
    await executePickupInspection({
      bookingId: bookingB.id,
      mileage: 10000,
      fuelLevel: 'FULL',
      notes: '',
      photos: [],
      inspectedById: 'verify-staff',
    });
    check('second pickup throws', 'did not throw', 'threw');
  } catch (err) {
    check('second pickup rejected', err instanceof InspectionNotAllowedError, true);
  }

  console.log('\n4. An on-time, in-mileage return has zero extra fees and a full deposit refund\n');
  const returnB = await executeReturnInspection({
    bookingId: bookingB.id,
    mileage: 10000 + 3 * 200, // exactly the 3-day included allowance
    fuelLevel: 'FULL',
    notes: 'No issues',
    photos: [],
    needsCleaning: false,
    fuelShortfallLitres: 0,
    inspectedById: 'verify-staff',
    now: bookingB.endDate, // exactly on time
  });
  check('no extra fee lines', returnB.extraFees.lines.length, 0);
  check('extra fees total is 0', returnB.extraFees.totalGhs, 0);
  check('full deposit refunded', returnB.depositSettlement.refundGhs, 500);
  check('nothing still owed', returnB.depositSettlement.stillOwedGhs, 0);
  check('card refund route chosen', returnB.billingRoute, 'PAYSTACK_REFUND');
  // No PAYSTACK_SECRET_KEY / live paystackReference in this environment, so
  // the reversal call is never actually attempted — refundStatus stays
  // PENDING (honest: nothing has completed) rather than a fabricated
  // COMPLETED. See the header note on why the reversal happens outside the
  // transaction.
  check('refund left PENDING (no live Paystack call attempted)', returnB.refundStatus, 'PENDING');

  const afterReturnB = await prisma.booking.findUniqueOrThrow({ where: { id: bookingB.id } });
  check('booking moved to COMPLETED', afterReturnB.status, 'COMPLETED');
  const vehicleAfterB = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleB.id } });
  check('vehicle released to AVAILABLE', vehicleAfterB.status, 'AVAILABLE');
  check('vehicle mileage updated to return reading', vehicleAfterB.mileage, 10600);

  console.log('\n5. A late, over-mileage, cash-paid return owes money at the counter\n');
  const customerC = await makeCustomer('c');
  const vehicleC = await makeVehicle('c');
  const bookingC = await makeBooking('c', customerC.id, vehicleC.id, {
    status: 'CONFIRMED',
    depositGhs: 500,
  });
  await prisma.payment.create({
    data: { bookingId: bookingC.id, method: 'CASH', amountGhs: 1700, status: 'PAID' },
  });
  await executePickupInspection({
    bookingId: bookingC.id,
    mileage: 10000,
    fuelLevel: 'FULL',
    notes: '',
    photos: [],
    inspectedById: 'verify-staff',
  });
  const bookingCLoaded = await prisma.booking.findUniqueOrThrow({ where: { id: bookingC.id } });
  const returnC = await executeReturnInspection({
    bookingId: bookingC.id,
    mileage: 10000 + 3 * 200 + 100, // 100km excess
    fuelLevel: '1/2',
    notes: 'Returned late, needs a clean',
    photos: [],
    needsCleaning: true,
    fuelShortfallLitres: 5,
    inspectedById: 'verify-staff',
    now: new Date(bookingCLoaded.endDate.getTime() + 3 * HOUR), // 3h late, 1h grace
  });
  // 2 billable late hours * 40 + 100km * 2.5 + 120 cleaning + 5L * 15 = 80 + 250 + 120 + 75 = 525
  check('extra fees total is 525', returnC.extraFees.totalGhs, 525);
  check('deposit fully consumed, nothing refunded', returnC.depositSettlement.refundGhs, 0);
  check('25 still owed beyond the deposit', returnC.depositSettlement.stillOwedGhs, 25);
  check('billed at the counter, not to a card on file', returnC.billingRoute, 'CASH_COUNTER');
  const cashPayment = await prisma.payment.findFirst({
    where: { bookingId: bookingC.id, method: 'CASH', amountGhs: 25 },
  });
  check('a PENDING cash payment for the shortfall was recorded', cashPayment?.status, 'PENDING');

  console.log('\n6. The same shortfall on a corporate/invoice booking goes to the next invoice\n');
  const customerD = await makeCustomer('d', true);
  const vehicleD = await makeVehicle('d');
  const bookingD = await makeBooking('d', customerD.id, vehicleD.id, {
    status: 'CONFIRMED',
    depositGhs: 500,
  });
  await prisma.payment.create({
    data: { bookingId: bookingD.id, method: 'INVOICE', amountGhs: 1700, status: 'PENDING' },
  });
  await executePickupInspection({
    bookingId: bookingD.id,
    mileage: 10000,
    fuelLevel: 'FULL',
    notes: '',
    photos: [],
    inspectedById: 'verify-staff',
  });
  const bookingDLoaded = await prisma.booking.findUniqueOrThrow({ where: { id: bookingD.id } });
  const returnD = await executeReturnInspection({
    bookingId: bookingD.id,
    mileage: 10000 + 3 * 200 + 100,
    fuelLevel: '1/2',
    notes: '',
    photos: [],
    needsCleaning: true,
    fuelShortfallLitres: 5,
    inspectedById: 'verify-staff',
    now: new Date(bookingDLoaded.endDate.getTime() + 3 * HOUR),
  });
  check('routed to invoice adjustment, not cash', returnD.billingRoute, 'INVOICE_ADJUSTMENT');
  const corporateProfileD = await prisma.corporateProfile.findUniqueOrThrow({
    where: { customerId: customerD.id },
  });
  const newInvoice = await prisma.invoice.findFirst({
    where: { corporateProfileId: corporateProfileD.id },
  });
  check('a new invoice for the shortfall was created', Number(newInvoice?.amountGhs), 25);
  check(
    'no cash payment was recorded for a corporate return',
    await prisma.payment.count({
      where: { bookingId: bookingD.id, method: 'CASH' },
    }),
    0,
  );

  console.log('\n7. A return with no prior pickup report is rejected\n');
  {
    const customer = await makeCustomer('e');
    const vehicle = await makeVehicle('e');
    // Force straight to ACTIVE, bypassing executePickupInspection, to prove
    // the invariant is enforced even if a booking's status is tampered
    // with directly rather than only reachable through the normal flow.
    const booking = await makeBooking('e', customer.id, vehicle.id, {
      status: 'ACTIVE',
      depositGhs: 500,
    });
    try {
      await executeReturnInspection({
        bookingId: booking.id,
        mileage: 10500,
        fuelLevel: 'FULL',
        notes: '',
        photos: [],
        needsCleaning: false,
        fuelShortfallLitres: 0,
        inspectedById: 'verify-staff',
      });
      check('return with no pickup report throws', 'did not throw', 'threw');
    } catch (err) {
      check(
        'return with no pickup report rejected',
        err instanceof InspectionNotAllowedError,
        true,
      );
    }
  }

  console.log('\n8. A return odometer reading below the pickup reading is rejected\n');
  {
    const customer = await makeCustomer('f');
    const vehicle = await makeVehicle('f');
    const booking = await makeBooking('f', customer.id, vehicle.id, {
      status: 'CONFIRMED',
      depositGhs: 500,
    });
    await executePickupInspection({
      bookingId: booking.id,
      mileage: 10000,
      fuelLevel: 'FULL',
      notes: '',
      photos: [],
      inspectedById: 'verify-staff',
    });
    try {
      await executeReturnInspection({
        bookingId: booking.id,
        mileage: 9999,
        fuelLevel: 'FULL',
        notes: '',
        photos: [],
        needsCleaning: false,
        fuelShortfallLitres: 0,
        inspectedById: 'verify-staff',
      });
      check('return mileage below pickup throws', 'did not throw', 'threw');
    } catch (err) {
      check(
        'return mileage below pickup rejected as a clean 400',
        err instanceof InspectionNotAllowedError && err.status === 400,
        true,
      );
    }
  }

  await cleanup();

  console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'} — ${failures} failing check(s)\n`);
  process.exit(failures === 0 ? 0 : 1);
};

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
