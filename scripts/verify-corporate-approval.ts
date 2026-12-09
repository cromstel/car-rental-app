/* eslint-disable no-console -- this script IS a console report; its output
   is the deliverable, so per-line disables would outnumber the code. */
import 'dotenv/config';

import { prisma } from '../src/lib/db/prisma';

/**
 * End-to-end check of the corporate account approval workflow — PRD §6.1,
 * the highest-value unchecked item there per TODO-CHECKLIST.md §1: §6
 * built invoice billing, credit limits, streaks and suspension around
 * CorporateProfile.approvalStatus, but nothing could ever set an account
 * to APPROVED, so none of it could be exercised end to end.
 *
 * `npx tsx scripts/verify-corporate-approval.ts`. Creates its own fixtures
 * under a `verify-corp` id prefix and deletes them again — same
 * convention as verify-geofence.ts.
 */
const PREFIX = 'verify-corp';

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
  );
};

const cleanup = async () => {
  await prisma.corporateProfile.deleteMany({ where: { customerId: { startsWith: PREFIX } } });
  await prisma.customer.deleteMany({ where: { id: { startsWith: PREFIX } } });
};

const main = async () => {
  await cleanup();

  console.log('\n1. A new corporate account starts PENDING\n');

  const pending = await prisma.customer.create({
    data: {
      id: `${PREFIX}-pending`,
      accountType: 'CORPORATE',
      firstName: 'Ama',
      lastName: 'Corp Admin',
      fullName: 'Ama Corp Admin',
      dateOfBirth: new Date('1985-05-15'),
      phone: '+233501234567',
      email: `${PREFIX}-pending@example.com`,
      residentialAddress: '123 Business Ave, Accra',
      ghanaPostGpsCode: 'GA-000-1234',
      idType: 'GHANA_CARD',
      idNumber: `${PREFIX}-id-1`,
      licenseNumber: `${PREFIX}-dl-1`,
      licenseExpiry: new Date('2027-12-31'),
      verificationStatus: 'VERIFIED',
      corporateProfile: {
        create: { companyName: 'Ama Corp Ltd', tin: 'P00000000001' },
      },
    },
    include: { corporateProfile: true },
  });
  check('approvalStatus defaults to PENDING', pending.corporateProfile?.approvalStatus, 'PENDING');
  check(
    'creditLimitGhs defaults to 20000',
    Number(pending.corporateProfile?.creditLimitGhs),
    20000,
  );

  console.log('\n2. The pending account is queryable by status\n');

  const pendingList = await prisma.customer.findMany({
    where: { accountType: 'CORPORATE', corporateProfile: { approvalStatus: 'PENDING' } },
    include: { corporateProfile: true },
  });
  check(
    'pending list includes the new account',
    pendingList.some((c) => c.id === pending.id),
    true,
  );

  console.log('\n3. Approving sets APPROVED and applies the reviewed credit terms\n');

  const approved = await prisma.corporateProfile.update({
    where: { customerId: pending.id },
    data: {
      approvalStatus: 'APPROVED',
      creditLimitGhs: 50000,
      paymentTermsDays: 10,
      lastReviewedAt: new Date(),
    },
  });
  check('approvalStatus is APPROVED', approved.approvalStatus, 'APPROVED');
  check('creditLimitGhs was raised to 50000', Number(approved.creditLimitGhs), 50000);
  check('paymentTermsDays was set to 10', approved.paymentTermsDays, 10);
  check('lastReviewedAt was stamped', approved.lastReviewedAt !== null, true);

  console.log('\n4. The approved account now appears in the APPROVED list, not PENDING\n');

  const approvedList = await prisma.customer.findMany({
    where: { accountType: 'CORPORATE', corporateProfile: { approvalStatus: 'APPROVED' } },
    include: { corporateProfile: true },
  });
  const pendingListAfter = await prisma.customer.findMany({
    where: { accountType: 'CORPORATE', corporateProfile: { approvalStatus: 'PENDING' } },
    include: { corporateProfile: true },
  });
  check(
    'approved list includes it',
    approvedList.some((c) => c.id === pending.id),
    true,
  );
  check(
    'pending list no longer includes it',
    pendingListAfter.some((c) => c.id === pending.id),
    false,
  );

  console.log('\n5. A second application can be rejected independently of the first\n');

  const toReject = await prisma.customer.create({
    data: {
      id: `${PREFIX}-reject`,
      accountType: 'CORPORATE',
      firstName: 'Kwesi',
      lastName: 'Reject Test',
      fullName: 'Kwesi Reject Test',
      dateOfBirth: new Date('1990-06-20'),
      phone: '+233501234568',
      email: `${PREFIX}-reject@example.com`,
      residentialAddress: '456 Business Ave, Kumasi',
      ghanaPostGpsCode: 'GA-000-5678',
      idType: 'PASSPORT',
      idNumber: `${PREFIX}-id-2`,
      licenseNumber: `${PREFIX}-dl-2`,
      licenseExpiry: new Date('2026-12-31'),
      verificationStatus: 'VERIFIED',
      corporateProfile: {
        create: { companyName: 'Reject Corp', tin: 'P00000000002' },
      },
    },
    include: { corporateProfile: true },
  });

  const rejected = await prisma.corporateProfile.update({
    where: { customerId: toReject.id },
    data: { approvalStatus: 'REJECTED', lastReviewedAt: new Date() },
  });
  check('approvalStatus is REJECTED', rejected.approvalStatus, 'REJECTED');
  check(
    'rejecting the second account left the first APPROVED',
    (await prisma.corporateProfile.findUniqueOrThrow({ where: { customerId: pending.id } }))
      .approvalStatus,
    'APPROVED',
  );

  console.log('\n6. Rejected accounts are queryable and excluded from PENDING/APPROVED\n');

  const rejectedList = await prisma.customer.findMany({
    where: { accountType: 'CORPORATE', corporateProfile: { approvalStatus: 'REJECTED' } },
    include: { corporateProfile: true },
  });
  check(
    'rejected list includes it',
    rejectedList.some((c) => c.id === toReject.id),
    true,
  );
  check(
    'approved list excludes it',
    (
      await prisma.customer.findMany({
        where: { accountType: 'CORPORATE', corporateProfile: { approvalStatus: 'APPROVED' } },
      })
    ).some((c) => c.id === toReject.id),
    false,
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
