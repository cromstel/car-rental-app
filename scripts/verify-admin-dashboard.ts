/* eslint-disable no-console -- this script IS a console report; its output
   is the deliverable, so per-line disables would outnumber the code. */
import 'dotenv/config';

import { prisma } from '../src/lib/db/prisma';

/**
 * End-to-end check of §13 Admin/Staff Dashboard's two new screens against
 * a REAL database — PRD §6.14: the customer directory (search,
 * verification status, blacklist, loyalty tier) and the bookings
 * calendar (branch, vehicle, status).
 *
 * These routes are read-mostly Prisma queries with no pure-logic module
 * of their own to unit-test, so this script exercises the same where-
 * clauses the API routes build, directly against the database — the
 * same role this script's siblings play for §1/§7/§8/§9.
 *
 * Creates its own fixtures under a `verify-adm` id prefix and deletes them
 * again — same convention as verify-handover.ts.
 *
 *   npx tsx scripts/verify-admin-dashboard.ts
 */

const HOUR = 60 * 60 * 1000;
const DAY = HOUR * 24;
const PREFIX = 'verify-adm';

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
  );
};

const cleanup = async () => {
  await prisma.payment.deleteMany({ where: { bookingId: { startsWith: PREFIX } } });
  await prisma.booking.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.vehicle.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.loyaltyAccount.deleteMany({ where: { customerId: { startsWith: PREFIX } } });
  await prisma.customer.deleteMany({ where: { id: { startsWith: PREFIX } } });
};

const main = async () => {
  await cleanup();

  console.log(
    '\n1. Customer search matches on name, email, and phone (case-insensitive contains)\n',
  );

  const customer = await prisma.customer.create({
    data: {
      id: `${PREFIX}-cust-search`,
      fullName: 'Akosua Verify-Search Mensah',
      dateOfBirth: new Date('1992-03-15'),
      phone: '+233209998877',
      email: `${PREFIX}-search@example.test`,
      residentialAddress: '1 Test Road, Accra',
      ghanaPostGpsCode: 'GA-000-0000',
      idType: 'Ghana Card',
      idNumber: `${PREFIX}-id-search`,
      licenseNumber: `${PREFIX}-dl-search`,
      licenseExpiry: new Date('2030-01-01'),
      verificationStatus: 'VERIFIED',
      loyaltyAccount: { create: { tier: 'SILVER', pointsBalance: 250 } },
    },
  });

  const byName = await prisma.customer.findMany({
    where: { OR: [{ fullName: { contains: 'Verify-Search' } }] },
  });
  check(
    'search by (partial) name finds the customer',
    byName.some((c) => c.id === customer.id),
    true,
  );

  const byEmail = await prisma.customer.findMany({
    where: { OR: [{ email: { contains: `${PREFIX}-search` } }] },
  });
  check(
    'search by email finds the customer',
    byEmail.some((c) => c.id === customer.id),
    true,
  );

  const byPhone = await prisma.customer.findMany({
    where: { OR: [{ phone: { contains: '9998877' } }] },
  });
  check(
    'search by phone finds the customer',
    byPhone.some((c) => c.id === customer.id),
    true,
  );

  console.log('\n2. Verification-status filter narrows the list correctly\n');

  const verifiedOnly = await prisma.customer.findMany({
    where: { id: { startsWith: PREFIX }, verificationStatus: 'VERIFIED' },
  });
  check(
    'VERIFIED filter includes the verified customer',
    verifiedOnly.some((c) => c.id === customer.id),
    true,
  );
  const rejectedOnly = await prisma.customer.findMany({
    where: { id: { startsWith: PREFIX }, verificationStatus: 'REJECTED' },
  });
  check(
    'REJECTED filter excludes the verified customer',
    rejectedOnly.some((c) => c.id === customer.id),
    false,
  );

  console.log('\n3. Blacklisting a customer sets the reason; clearing it removes the reason\n');

  const blacklisted = await prisma.customer.update({
    where: { id: customer.id },
    data: { blacklisted: true, blacklistReason: 'Repeated no-shows' },
  });
  check('blacklisted flag set', blacklisted.blacklisted, true);
  check('blacklist reason recorded', blacklisted.blacklistReason, 'Repeated no-shows');

  const blacklistedList = await prisma.customer.findMany({
    where: { id: { startsWith: PREFIX }, blacklisted: true },
  });
  check(
    'blacklist filter finds the customer',
    blacklistedList.some((c) => c.id === customer.id),
    true,
  );

  const cleared = await prisma.customer.update({
    where: { id: customer.id },
    data: { blacklisted: false, blacklistReason: null },
  });
  check('un-blacklisting clears the flag', cleared.blacklisted, false);
  check('un-blacklisting clears the reason', cleared.blacklistReason, null);

  console.log('\n4. Customer detail resolves loyalty tier alongside the profile\n');

  const detail = await prisma.customer.findUniqueOrThrow({
    where: { id: customer.id },
    include: { loyaltyAccount: true },
  });
  check('loyalty tier is attached', detail.loyaltyAccount?.tier, 'SILVER');
  check('loyalty points are attached', detail.loyaltyAccount?.pointsBalance, 250);

  console.log('\n5. The bookings calendar returns only bookings inside the requested window\n');

  const branch = await prisma.branch.findFirstOrThrow();
  const vehicleType = await prisma.vehicleType.findFirstOrThrow();
  const vehicle = await prisma.vehicle.create({
    data: {
      id: `${PREFIX}-veh`,
      branchId: branch.id,
      vehicleTypeId: vehicleType.id,
      make: 'Toyota',
      model: 'Corolla',
      year: 2024,
      plateNumber: `GT-ADM-1`,
      vin: `VIN${PREFIX}${Date.now()}`,
      status: 'AVAILABLE',
    },
  });

  const insideWindow = await prisma.booking.create({
    data: {
      id: `${PREFIX}-bk-inside`,
      customerId: customer.id,
      vehicleId: vehicle.id,
      pickupBranchId: branch.id,
      dropoffBranchId: branch.id,
      startDate: new Date(Date.now() + 2 * DAY),
      endDate: new Date(Date.now() + 5 * DAY),
      status: 'CONFIRMED',
      baseAmountGhs: 900,
      totalGhs: 900,
    },
  });
  const outsideWindow = await prisma.booking.create({
    data: {
      id: `${PREFIX}-bk-outside`,
      customerId: customer.id,
      vehicleId: vehicle.id,
      pickupBranchId: branch.id,
      dropoffBranchId: branch.id,
      startDate: new Date(Date.now() + 200 * DAY),
      endDate: new Date(Date.now() + 203 * DAY),
      status: 'PENDING',
      baseAmountGhs: 900,
      totalGhs: 900,
    },
  });

  const from = new Date(Date.now() - 30 * DAY);
  const to = new Date(Date.now() + 60 * DAY);
  const windowed = await prisma.booking.findMany({
    where: {
      id: { startsWith: PREFIX },
      startDate: { lte: to },
      endDate: { gte: from },
    },
  });
  check(
    'the in-window booking is returned',
    windowed.some((b) => b.id === insideWindow.id),
    true,
  );
  check(
    'the far-future booking is excluded',
    windowed.some((b) => b.id === outsideWindow.id),
    false,
  );

  console.log('\n6. The calendar branch filter matches the query the route builds\n');

  const branchFiltered = await prisma.booking.findMany({
    where: {
      id: { startsWith: PREFIX },
      pickupBranchId: branch.id,
      startDate: { lte: to },
      endDate: { gte: from },
    },
  });
  check(
    'branch filter still returns the in-window booking',
    branchFiltered.some((b) => b.id === insideWindow.id),
    true,
  );

  const otherBranchFiltered = await prisma.booking.findMany({
    where: { id: { startsWith: PREFIX }, pickupBranchId: 'not-a-real-branch-id' },
  });
  check('a non-matching branch filter returns nothing', otherBranchFiltered.length, 0);

  console.log('\n7. The calendar status filter matches the query the route builds\n');

  const confirmedOnly = await prisma.booking.findMany({
    where: {
      id: { startsWith: PREFIX },
      status: 'CONFIRMED',
      startDate: { lte: to },
      endDate: { gte: from },
    },
  });
  check(
    'status=CONFIRMED returns the confirmed booking',
    confirmedOnly.some((b) => b.id === insideWindow.id),
    true,
  );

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
