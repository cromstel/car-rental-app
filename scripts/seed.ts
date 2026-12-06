/**
 * Database seed script — TODO-CHECKLIST.md §0 and §16 ("Seed staging
 * environment with sample branches/fleet/pricing"). Run via `npm run
 * db:seed`. Idempotent: safe to re-run (uses upsert / existence checks
 * throughout) rather than accumulating duplicate rows on every run.
 */

import 'dotenv/config';

import { prisma } from '../src/lib/db/prisma';
import { staffAuth } from '../src/lib/auth/staff';

const seedBranches = async () => {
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
    {
      name: 'Tema Harbour Branch',
      city: 'Tema',
      address: 'Community 1, Tema',
      ghanaPostGpsCode: 'GT-024-1234',
      operatingHours: '08:00–18:00 daily',
    },
    {
      name: 'Tamale Central',
      city: 'Tamale',
      address: 'Commercial Street, Tamale',
      ghanaPostGpsCode: 'NT-011-5678',
      operatingHours: '08:00–17:00 Mon-Sat',
    },
    {
      name: 'Takoradi Port',
      city: 'Takoradi',
      address: 'Harbour Road, Takoradi',
      ghanaPostGpsCode: 'WS-045-9876',
      operatingHours: '08:00–18:00 daily',
    },
    {
      name: 'Cape Coast Castle Branch',
      city: 'Cape Coast',
      address: 'Silicon Street, Cape Coast',
      ghanaPostGpsCode: 'CC-012-3456',
      operatingHours: '08:00–17:00 Mon-Sat',
    },
    {
      name: 'Ho Municipal',
      city: 'Ho',
      address: 'Stadium Road, Ho',
      ghanaPostGpsCode: 'VR-088-1122',
      operatingHours: '08:00–17:00 Mon-Sat',
    },
  ];

  for (const branch of branches) {
    const existing = await prisma.branch.findFirst({ where: { name: branch.name } });
    if (!existing) {
      await prisma.branch.create({ data: branch });
    }
  }
  console.log(`Seeded ${branches.length} branches`);
};

const seedVehicleTypesAndFleet = async () => {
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
    {
      name: 'VAN',
      baseDailyRateGhs: 850,
      depositGhs: 3000,
      weekendMultiplier: 1.15,
      holidayMultiplier: 1.3,
      discountTiers: [{ minDays: 5, discountPct: 12 }],
    },
  ];

  const branches = await prisma.branch.findMany();
  if (branches.length === 0) return;

  for (const type of types) {
    let vt = await prisma.vehicleType.findUnique({ where: { name: type.name } });
    if (!vt) {
      vt = await prisma.vehicleType.create({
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

    // Ensure 10 vehicles under each category
    const existingVehiclesCount = await prisma.vehicle.count({ where: { vehicleTypeId: vt.id } });
    if (existingVehiclesCount < 10) {
      const needed = 10 - existingVehiclesCount;
      const makes =
        type.name === 'Salon'
          ? ['Toyota', 'Hyundai', 'Honda']
          : type.name === 'SUV'
            ? ['Toyota', 'Kia', 'Nissan']
            : ['Toyota', 'Ford', 'Mercedes'];
      const models =
        type.name === 'Salon'
          ? ['Corolla', 'Elantra', 'Civic']
          : type.name === 'SUV'
            ? ['Land Cruiser', 'Sportage', 'Patrol']
            : ['HiAce', 'Transit', 'Sprinter'];

      // Deterministic, collision-free plate numbers. The previous random
      // `GH-####-26` could collide with an existing plate, and the
      // colliding vehicle was then skipped — so the category silently ended
      // up with fewer than 10 vehicles and every re-run retried it. The
      // index is derived from the type's position plus the vehicle index,
      // which is stable across runs and unique per vehicle.
      const typeIndex = types.findIndex((entry) => entry.name === type.name);

      for (let i = 1; i <= needed; i++) {
        const branch = branches[(i - 1) % branches.length];
        const make = makes[i % makes.length];
        const model = models[i % models.length];
        const plateNumber = `GH-${String(1000 + typeIndex * 100 + i).slice(0, 4)}-26`;

        const existingPlate = await prisma.vehicle.findUnique({ where: { plateNumber } });
        if (!existingPlate) {
          await prisma.vehicle.create({
            data: {
              vehicleTypeId: vt.id,
              branchId: branch.id,
              make,
              model: `${model} ${i}`,
              year: 2024,
              plateNumber,
              color: ['White', 'Black', 'Silver', 'Blue'][i % 4],
              status: 'AVAILABLE',
              vin: `GHV${plateNumber.replace(/[^A-Z0-9]/g, '')}${i}`,
            },
          });
        }
      }
      console.log(`Seeded vehicles for ${type.name}`);
    }
  }
  console.log('Seeded vehicle types and 10 vehicles per category successfully.');
};

const seedTaxRules = async () => {
  const rules = [
    { name: 'VAT', ratePct: 15 },
    { name: 'NHIL', ratePct: 2.5 },
    { name: 'GETFund', ratePct: 2.5 },
  ];

  for (const rule of rules) {
    await prisma.taxRule.upsert({
      where: { name: rule.name },
      update: {},
      create: { name: rule.name, ratePct: rule.ratePct, active: false },
    });
  }
  console.log(`Seeded ${rules.length} tax rules`);
};

const seedFeeRules = async () => {
  const rules = [
    { code: 'LATE_RETURN_PER_HOUR', label: 'Late return', amountGhs: 40, unit: 'PER_HOUR' },
    {
      code: 'LATE_RETURN_GRACE_HOURS',
      label: 'Late return grace window',
      amountGhs: 1,
      unit: 'HOURS',
    },
    { code: 'EXCESS_MILEAGE_PER_KM', label: 'Excess mileage', amountGhs: 2.5, unit: 'PER_KM' },
    {
      code: 'INCLUDED_KM_PER_DAY',
      label: 'Mileage included per day',
      amountGhs: 200,
      unit: 'KM_PER_DAY',
    },
    { code: 'CLEANING', label: 'Cleaning', amountGhs: 120, unit: 'FLAT' },
    { code: 'FUEL_SHORTFALL_PER_LITRE', label: 'Refuelling', amountGhs: 15, unit: 'PER_LITRE' },
    { code: 'ONE_WAY_TRANSFER', label: 'One-way branch transfer', amountGhs: 250, unit: 'FLAT' },
  ];

  for (const rule of rules) {
    await prisma.feeRule.upsert({
      where: { code: rule.code },
      update: {},
      create: { ...rule, active: true },
    });
  }
  console.log(`Seeded ${rules.length} fee rules`);
};

const seedFirstAdministrator = async (): Promise<boolean> => {
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@cit-car-rentals.example';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Administrator ${email} already exists — skipping`);
    return true;
  }

  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password) {
    // Fail loudly rather than exiting 0 with "fully seeded" — a seed run
    // that silently creates no administrator leaves nobody able to log in
    // (CLAUDE.md §Common Issues).
    console.error(
      'SEED_ADMIN_PASSWORD is not set — the first Administrator was NOT created.\n' +
        'Set SEED_ADMIN_PASSWORD (12+ characters) and re-run `npm run db:seed`, ' +
        'or use `npm run check:env` to see what is missing.',
    );
    return false;
  }

  if (password.length < 12) {
    console.error(
      `SEED_ADMIN_PASSWORD is ${password.length} characters — it must be at least 12. ` +
        'The first Administrator was NOT created.',
    );
    return false;
  }

  const ctx = await staffAuth.$context;
  const passwordHash = await ctx.password.hash(password);

  const user = await prisma.user.create({
    data: {
      fullName: 'System Administrator',
      email,
      role: 'ADMIN',
      department: 'EXECUTIVE',
      emailVerified: true,
      mfaEnabled: false,
    },
  });

  await prisma.staffAccount.create({
    data: {
      userId: user.id,
      providerId: 'credential',
      accountId: user.id,
      password: passwordHash,
    },
  });

  console.log(`Seeded first Administrator: ${email}`);
  return true;
};

const main = async () => {
  await seedBranches();
  await seedVehicleTypesAndFleet();
  await seedTaxRules();
  await seedFeeRules();
  const adminSeeded = await seedFirstAdministrator();
  if (!adminSeeded) {
    // Non-zero exit so CI and any wrapper script notice.
    process.exitCode = 1;
    return;
  }
  console.log('Database fully seeded successfully.');
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
