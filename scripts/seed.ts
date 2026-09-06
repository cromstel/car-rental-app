/**
 * Database seed script — TODO-CHECKLIST.md §0 and §16 ("Seed staging
 * environment with sample branches/fleet/pricing"). Run via `npm run
 * db:seed`. Idempotent: safe to re-run (uses upsert / existence checks
 * throughout) rather than accumulating duplicate rows on every run.
 *
 * Run `npm run db:generate && npm run db:migrate` before the first seed,
 * so the client exists and the tables have been created.
 */

// MUST come before any import that reads process.env. Next.js loads .env
// automatically, but this script runs under plain `tsx`, which does not —
// without this, `src/lib/db/prisma` sees an undefined DATABASE_URL and
// `npm run db:seed` dies before touching the database. (prisma.config.ts
// does the same thing for the same reason.)
import 'dotenv/config';

import { createLocalAccountIssuer } from '@better-auth/core/db';
import { prisma } from '../src/lib/db/prisma';

import { staffAuth } from '../src/lib/auth/staff';

const seedBranches = async () => {
  // Recommended launch branches — PRD §6.2. Confirmed as a starting
  // recommendation, not a limit: Branch CRUD supports adding more at any
  // time (admin/(dashboard)/branches).
  const branches = [
    {
      name: 'Accra – Kotoka International Airport',
      city: 'Accra',
      address: 'Kotoka International Airport, Accra',
      ghanaPostGpsCode: 'GA-100-0100',
      operatingHours: '06:00–22:00 daily',
    },
    {
      name: 'Accra – City Centre',
      city: 'Accra',
      address: 'Airport City, Accra',
      ghanaPostGpsCode: 'GA-183-9092',
      operatingHours: '07:00–20:00 daily',
    },
    {
      name: 'Kumasi',
      city: 'Kumasi',
      address: 'Adum, Kumasi',
      ghanaPostGpsCode: 'AK-020-5030',
      operatingHours: '07:00–19:00 daily',
    },
  ];

  // eslint-disable-next-line no-restricted-syntax -- sequential upserts, order doesn't matter but simplicity does
  for (const branch of branches) {
    // eslint-disable-next-line no-await-in-loop
    const existing = await prisma.branch.findFirst({ where: { name: branch.name } });
    // eslint-disable-next-line no-await-in-loop
    if (!existing) await prisma.branch.create({ data: branch });
  }
  // eslint-disable-next-line no-console
  console.log(`Seeded ${branches.length} branches`);
};

const seedVehicleTypes = async () => {
  // Vehicle types at launch — PRD §6.3/§6.4: Salon, SUV. Rates are
  // placeholder starting figures (PRD §12 — recommended, pending sign-off
  // once real fleet pricing is finalized), not a business confirmation.
  const types = [
    {
      name: 'Salon',
      baseDailyRateGhs: 350,
      depositGhs: 1000,
      weekendMultiplier: 1.1,
      holidayMultiplier: 1.25,
      discountTiers: [{ minDays: 7, discountPct: 10 }],
    },
    {
      name: 'SUV',
      baseDailyRateGhs: 600,
      depositGhs: 2000,
      weekendMultiplier: 1.1,
      holidayMultiplier: 1.25,
      discountTiers: [{ minDays: 7, discountPct: 10 }],
    },
  ];

  // eslint-disable-next-line no-restricted-syntax -- sequential upserts, order doesn't matter but simplicity does
  for (const type of types) {
    // eslint-disable-next-line no-await-in-loop
    const existing = await prisma.vehicleType.findUnique({ where: { name: type.name } });
    if (!existing) {
      // eslint-disable-next-line no-await-in-loop
      await prisma.vehicleType.create({
        data: {
          name: type.name,
          baseDailyRateGhs: type.baseDailyRateGhs,
          depositGhs: type.depositGhs,
          weekendMultiplier: type.weekendMultiplier,
          holidayMultiplier: type.holidayMultiplier,
          discountTiers: { create: type.discountTiers },
        },
      });
    }
  }
  // eslint-disable-next-line no-console
  console.log(`Seeded ${types.length} vehicle types`);
};

const seedTaxRules = async () => {
  // PRD §6.4a — all three seeded INACTIVE: CIT's turnover is below the
  // GHS 750,000 VAT registration threshold. Never flip these active here
  // or anywhere else in code — activation is a Finance/Billing Admin
  // action in the app (IMPLEMENT.md §11, §14), not a seed/migration step.
  const rules = [
    { name: 'VAT', ratePct: 15 },
    { name: 'NHIL', ratePct: 2.5 },
    { name: 'GETFund', ratePct: 2.5 },
  ];

  // eslint-disable-next-line no-restricted-syntax -- sequential upserts, order doesn't matter but simplicity does
  for (const rule of rules) {
    // eslint-disable-next-line no-await-in-loop
    await prisma.taxRule.upsert({
      where: { name: rule.name },
      update: {},
      create: { name: rule.name, ratePct: rule.ratePct, active: false },
    });
  }
  // eslint-disable-next-line no-console
  console.log(`Seeded ${rules.length} tax rules (all inactive, PRD §6.4a)`);
};

const seedFeeRules = async () => {
  // PRD §6.4's extra fees, plus the two thresholds that gate them. Seeded
  // ACTIVE (unlike tax rules) because these aren't a legal declaration —
  // they're operational settings the business always has some value for,
  // and src/lib/pricing/config.ts deliberately refuses to assess return
  // charges while any of them is missing or inactive rather than silently
  // charging GHS 0.
  //
  // The amounts below are starting points for CIT to review in the admin
  // Pricing screen, NOT figures confirmed by the PRD — it names the fee
  // types but not their values. Same for the vehicle-type rates above.
  const rules = [
    {
      code: 'LATE_RETURN_PER_HOUR',
      label: 'Late return',
      amountGhs: 40,
      unit: 'PER_HOUR',
    },
    {
      code: 'LATE_RETURN_GRACE_HOURS',
      label: 'Late return grace window',
      amountGhs: 1,
      unit: 'HOURS',
    },
    {
      code: 'EXCESS_MILEAGE_PER_KM',
      label: 'Excess mileage',
      amountGhs: 2.5,
      unit: 'PER_KM',
    },
    {
      code: 'INCLUDED_KM_PER_DAY',
      label: 'Mileage included per day',
      amountGhs: 200,
      unit: 'KM_PER_DAY',
    },
    { code: 'CLEANING', label: 'Cleaning', amountGhs: 120, unit: 'FLAT' },
    {
      code: 'FUEL_SHORTFALL_PER_LITRE',
      label: 'Refuelling',
      amountGhs: 15,
      unit: 'PER_LITRE',
    },
    {
      code: 'ONE_WAY_TRANSFER',
      label: 'One-way branch transfer',
      amountGhs: 250,
      unit: 'FLAT',
    },
  ];

  // eslint-disable-next-line no-restricted-syntax -- sequential upserts, order doesn't matter but simplicity does
  for (const rule of rules) {
    // eslint-disable-next-line no-await-in-loop
    await prisma.feeRule.upsert({
      where: { code: rule.code },
      update: {}, // never overwrite a value CIT has since tuned in the admin screen
      create: { ...rule, active: true },
    });
  }
  // eslint-disable-next-line no-console
  console.log(`Seeded ${rules.length} fee rules (starting values — review in Admin → Pricing)`);
};

/**
 * Returns whether an administrator exists after this runs. `main` turns a
 * `false` into a loud, non-zero exit: reference data seeding "succeeding"
 * while quietly leaving no way to log in is the exact failure this project
 * already hit once (see the note below on `disableSignUp`), and a warning
 * buried in passing output is how it went unnoticed.
 */
const seedFirstAdministrator = async (): Promise<boolean> => {
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@cit-car-rentals.example';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    // eslint-disable-next-line no-console
    console.log(`Administrator ${email} already exists — skipping`);
    return true;
  }

  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password) {
    return false;
  }

  // Provisioned by writing the User + credential rows directly, NOT via
  // `staffAuth.api.signUpEmail`.
  //
  // The original version called that API and failed outright with
  // "Email and password sign up is not enabled": Better Auth's
  // `disableSignUp` gates the server API too, not just the HTTP route, so
  // there was no way to create the first administrator and therefore no
  // way for anyone to log into the admin dashboard on a fresh install.
  // Re-enabling sign-up to fix that would have opened staff self-service,
  // which PRD §5 forbids. Writing the rows directly keeps the door shut
  // and still lets the system be bootstrapped.
  //
  // The password is hashed with Better Auth's OWN hasher, pulled off the
  // auth context, so the credential verifies at login exactly as one set
  // through the app would. Never hash it here with something else.
  const ctx = await staffAuth.$context;
  const passwordHash = await ctx.password.hash(password);

  const user = await prisma.user.create({
    data: {
      fullName: 'System Administrator',
      email,
      role: 'ADMIN',
      department: 'EXECUTIVE',
      emailVerified: true,
      // Left false on purpose: the first login is redirected to
      // /admin/mfa-setup and can reach nothing else until TOTP is
      // enrolled (IMPLEMENT.md §12 — mandatory, non-skippable).
      mfaEnabled: false,
    },
  });

  await prisma.staffAccount.create({
    data: {
      userId: user.id,
      // Better Auth 1.7 looks credentials up by (issuer, accountId) — see
      // the note on StaffAccount.issuer in schema.prisma. Taken from the
      // library's own helper so it cannot drift from what sign-in expects.
      issuer: createLocalAccountIssuer('credential'),
      providerId: 'credential',
      accountId: user.id,
      password: passwordHash,
    },
  });

  // eslint-disable-next-line no-console
  console.log(
    `Seeded first Administrator: ${email} — enroll MFA on first login (mandatory, IMPLEMENT.md §12)`,
  );
  return true;
};

const main = async () => {
  await seedBranches();
  await seedVehicleTypes();
  await seedTaxRules();
  await seedFeeRules();
  const hasAdministrator = await seedFirstAdministrator();

  if (!hasAdministrator) {
    // Reference data seeded fine, but there is no way to log in — fail
    // loudly and non-zero rather than exiting 0 on a half-usable install.
    /* eslint-disable no-console */
    console.error('');
    console.error('  ⚠  NO ADMINISTRATOR WAS CREATED — you cannot log in to the dashboard.');
    console.error('');
    console.error('     SEED_ADMIN_PASSWORD is not set, so the first-Administrator seed was');
    console.error('     skipped. Reference data (branches, vehicle types, tax and fee rules)');
    console.error('     was seeded successfully.');
    console.error('');
    console.error('     Fix: set SEED_ADMIN_PASSWORD (min 12 chars) in .env, then re-run');
    console.error('     `npm run db:seed`. Dev/staging only — never commit a real value.');
    console.error('');
    /* eslint-enable no-console */
    process.exitCode = 1;
  }
};

main()
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
