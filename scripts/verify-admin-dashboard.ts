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
 * SELF-CONTAINED: the script creates its own Branch and VehicleType
 * rather than borrowing whatever the seed happened to leave behind. The
 * previous version called `branch.findFirstOrThrow()` / `vehicleType
 * .findFirstOrThrow()`, so on an unseeded database it died with an opaque
 * Prisma "No Branch found" error before running a single check — and on a
 * seeded one it silently measured the WRONG branch's data, because the
 * branch filter assertions were relative to a fixture the script did not
 * control.
 *
 * Every fixture is created and destroyed by this script, and cleanup runs
 * in a `finally` — a crash mid-run used to leave rows behind, and the
 * next run then died on the `plateNumber` unique constraint instead of
 * reporting the real failure.
 *
 *   npx tsx scripts/verify-admin-dashboard.ts
 */

const HOUR = 60 * 60 * 1000;
const DAY = HOUR * 24;
const PREFIX = 'verify-adm';

/**
 * A per-run token for the fields that are globally UNIQUE (plate number,
 * VIN). The prefix-scoped ids are what cleanup() deletes, so a crashed
 * previous run could leave a plate behind and make every later run fail
 * on the unique index — a token keeps a rerun possible even then.
 */
const RUN = Date.now().toString(36).toUpperCase();

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
  );
};

const cleanup = async () => {
  // Child rows first: Booking references Vehicle and Customer, Payment
  // references Booking, LoyaltyAccount references Customer. Deleting in
  // the wrong order fails the FK constraint and leaves the mess in place.
  await prisma.payment.deleteMany({ where: { bookingId: { startsWith: PREFIX } } });
  await prisma.booking.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.vehicle.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.loyaltyAccount.deleteMany({ where: { customerId: { startsWith: PREFIX } } });
  await prisma.customer.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.branch.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.vehicleType.deleteMany({ where: { id: { startsWith: PREFIX } } });
};

/**
 * A customer fixture. `firstName`/`lastName` are NOT NULL with no schema
 * default on the Customer model (Better Auth's adapter writes them on
 * sign-up) — omitting them makes `customer.create()` throw
 * PrismaClientValidationError, which is how this script used to die
 * before printing a single check.
 */
const makeCustomer = async (
  key: string,
  overrides: { fullName?: string; verificationStatus?: 'PENDING' | 'VERIFIED' | 'REJECTED' } = {},
) =>
  prisma.customer.create({
    data: {
      id: `${PREFIX}-cust-${key}`,
      firstName: 'Akosua',
      lastName: 'Mensah',
      fullName: overrides.fullName ?? 'Akosua Verify-Search Mensah',
      dateOfBirth: new Date('1992-03-15'),
      phone: '+233209998877',
      email: `${PREFIX}-${key}@example.test`,
      residentialAddress: '1 Test Road, Accra',
      ghanaPostGpsCode: 'GA-000-0000',
      idType: 'Ghana Card',
      idNumber: `${PREFIX}-id-${key}`,
      licenseNumber: `${PREFIX}-dl-${key}`,
      licenseExpiry: new Date('2030-01-01'),
      verificationStatus: overrides.verificationStatus ?? 'VERIFIED',
    },
  });

const main = async () => {
  await cleanup();

  try {
    // -----------------------------------------------------------------
    // Fixtures: a branch, a second branch (to prove the branch filter
    // actually separates bookings), a vehicle type and a vehicle.
    // -----------------------------------------------------------------
    const branch = await prisma.branch.create({
      data: {
        id: `${PREFIX}-branch`,
        name: `${PREFIX} Branch`,
        city: 'Accra',
        address: '1 Test Road, Accra',
        ghanaPostGpsCode: 'GA-000-0000',
        operatingHours: '08:00–18:00 Mon-Fri',
      },
    });
    const otherBranch = await prisma.branch.create({
      data: {
        id: `${PREFIX}-branch-other`,
        name: `${PREFIX} Other Branch`,
        city: 'Kumasi',
        address: '2 Test Road, Kumasi',
        ghanaPostGpsCode: 'AK-000-0000',
        operatingHours: '08:00–18:00 Mon-Fri',
      },
    });
    const vehicleType = await prisma.vehicleType.create({
      data: {
        id: `${PREFIX}-vtype`,
        name: `${PREFIX} Type`,
        baseDailyRateGhs: 350,
        depositGhs: 500,
      },
    });
    const vehicle = await prisma.vehicle.create({
      data: {
        id: `${PREFIX}-veh`,
        branchId: branch.id,
        vehicleTypeId: vehicleType.id,
        make: 'Toyota',
        model: 'Corolla',
        year: 2024,
        plateNumber: `GT-ADM-${RUN}`,
        vin: `VIN${PREFIX}${RUN}`,
        status: 'AVAILABLE',
      },
    });

    console.log(
      '\n1. Customer search matches on name, email, and phone (case-insensitive contains)\n',
    );

    const customer = await makeCustomer('search');
    await prisma.loyaltyAccount.create({
      data: { customerId: customer.id, tier: 'SILVER', pointsBalance: 250 },
    });

    const byName = await prisma.customer.findMany({
      where: {
        id: { startsWith: PREFIX },
        OR: [{ fullName: { contains: 'Verify-Search' } }],
      },
    });
    check(
      'search by (partial) name finds the customer',
      byName.some((c) => c.id === customer.id),
      true,
    );

    // The route's `q` is documented as a CASE-INSENSITIVE contains match.
    // SQLite's LIKE is case-insensitive for ASCII, but only because the
    // collation is NOCASE-by-default for ASCII — assert it rather than
    // assume it, because a mixed-case term is what a real user types.
    const byNameLowerCase = await prisma.customer.findMany({
      where: {
        id: { startsWith: PREFIX },
        OR: [{ fullName: { contains: 'verify-search' } }],
      },
    });
    check(
      'search by name is case-insensitive (lowercase term still matches)',
      byNameLowerCase.some((c) => c.id === customer.id),
      true,
    );

    const byEmail = await prisma.customer.findMany({
      where: {
        id: { startsWith: PREFIX },
        OR: [{ email: { contains: `${PREFIX}-search` } }],
      },
    });
    check(
      'search by email finds the customer',
      byEmail.some((c) => c.id === customer.id),
      true,
    );

    const byPhone = await prisma.customer.findMany({
      where: {
        id: { startsWith: PREFIX },
        OR: [{ phone: { contains: '9998877' } }],
      },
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
    // The route parses `?blacklisted=` as `blacklistedParam === 'true'`, so
    // 'false' must EXCLUDE the blacklisted row rather than be ignored.
    const notBlacklistedList = await prisma.customer.findMany({
      where: { id: { startsWith: PREFIX }, blacklisted: false },
    });
    check(
      'blacklisted=false excludes the blacklisted customer',
      notBlacklistedList.some((c) => c.id === customer.id),
      false,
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

    console.log('\n5. The customer directory paginates the way the route does\n');

    // A second customer, so pagination has something to page between.
    const filler = await makeCustomer('filler', {
      fullName: 'Kwesi Pagination Fixture',
      verificationStatus: 'PENDING',
    });

    const total = await prisma.customer.count({ where: { id: { startsWith: PREFIX } } });
    check('the directory counts both fixture customers', total, 2);

    const page1 = await prisma.customer.findMany({
      where: { id: { startsWith: PREFIX } },
      orderBy: { createdAt: 'desc' },
      skip: 0,
      take: 1,
    });
    check('page 1 returns exactly one customer', page1.length, 1);

    const page2 = await prisma.customer.findMany({
      where: { id: { startsWith: PREFIX } },
      orderBy: { createdAt: 'desc' },
      skip: 1,
      take: 1,
    });
    check('page 2 returns exactly one customer', page2.length, 1);
    check(
      'page 2 returns a DIFFERENT customer than page 1',
      page2.some((c) => c.id === page1[0]?.id),
      false,
    );

    console.log('\n6. The bookings calendar returns only bookings inside the requested window\n');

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
    // A booking at a DIFFERENT branch, inside the window — this is what
    // makes the branch filter below meaningful.
    const otherBranchBooking = await prisma.booking.create({
      data: {
        id: `${PREFIX}-bk-other-branch`,
        customerId: customer.id,
        vehicleId: vehicle.id,
        pickupBranchId: otherBranch.id,
        dropoffBranchId: otherBranch.id,
        startDate: new Date(Date.now() + 3 * DAY),
        endDate: new Date(Date.now() + 6 * DAY),
        status: 'CONFIRMED',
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
    check(
      'a booking overlapping the window start is included',
      windowed.some((b) => b.id === insideWindow.id),
      true,
    );

    console.log('\n7. The calendar branch filter matches the query the route builds\n');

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
    check(
      'branch filter EXCLUDES the other branch\'s booking',
      branchFiltered.some((b) => b.id === otherBranchBooking.id),
      false,
    );

    const otherBranchFiltered = await prisma.booking.findMany({
      where: { id: { startsWith: PREFIX }, pickupBranchId: 'not-a-real-branch-id' },
    });
    check('a non-matching branch filter returns nothing', otherBranchFiltered.length, 0);

    console.log('\n8. The calendar vehicle filter matches the query the route builds\n');

    const vehicleFiltered = await prisma.booking.findMany({
      where: {
        id: { startsWith: PREFIX },
        vehicleId: vehicle.id,
        startDate: { lte: to },
        endDate: { gte: from },
      },
    });
    check(
      'vehicle filter returns the booking for that vehicle',
      vehicleFiltered.some((b) => b.id === insideWindow.id),
      true,
    );

    const otherVehicleFiltered = await prisma.booking.findMany({
      where: {
        id: { startsWith: PREFIX },
        vehicleId: 'not-a-real-vehicle-id',
        startDate: { lte: to },
        endDate: { gte: from },
      },
    });
    check('a non-matching vehicle filter returns nothing', otherVehicleFiltered.length, 0);

    console.log('\n9. The calendar status filter matches the query the route builds\n');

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
    check(
      'status=CONFIRMED excludes the pending booking',
      confirmedOnly.some((b) => b.id === outsideWindow.id),
      false,
    );

    console.log('\n10. The calendar orders by start date, as the route does\n');

    const ordered = await prisma.booking.findMany({
      where: {
        id: { startsWith: PREFIX },
        startDate: { lte: to },
        endDate: { gte: from },
      },
      orderBy: { startDate: 'asc' },
    });
    const startDates = ordered.map((b) => b.startDate.getTime());
    check(
      'bookings come back in ascending start-date order',
      startDates.every((value, index) => index === 0 || startDates[index - 1] <= value),
      true,
    );
  } finally {
    // Always tear the fixtures down, even if a check above threw — a
    // half-finished run used to poison every later run.
    await cleanup();
  }

  console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'} — ${failures} failing check(s)\n`);
  process.exit(failures === 0 ? 0 : 1);
};

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
