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
      id: 'branch-accra-kia',
      name: 'Accra – KIA',
      city: 'Accra',
      address: 'KIA, Accra',
      ghanaPostGpsCode: 'GA-100-0100',
      operatingHours: '06:00–22:00 daily',
    },
    {
      id: 'branch-accra-city',
      name: 'Accra – City Centre',
      city: 'Accra',
      address: 'Airport City, Accra',
      ghanaPostGpsCode: 'GA-183-9092',
      operatingHours: '07:00–20:00 daily',
    },
    {
      id: 'branch-kumasi',
      name: 'Kumasi',
      city: 'Kumasi',
      address: 'Adum, Kumasi',
      ghanaPostGpsCode: 'AK-020-5030',
      operatingHours: '07:00–19:00 daily',
    },
    {
      id: 'branch-tema',
      name: 'Tema Harbour Branch',
      city: 'Tema',
      address: 'Community 1, Tema',
      ghanaPostGpsCode: 'GT-024-1234',
      operatingHours: '08:00–18:00 daily',
    },
    {
      id: 'branch-tamale',
      name: 'Tamale Central',
      city: 'Tamale',
      address: 'Commercial Street, Tamale',
      ghanaPostGpsCode: 'NT-011-5678',
      operatingHours: '08:00–17:00 Mon-Sat',
    },
  ];

  for (const branch of branches) {
    const existingByName = await prisma.branch.findUnique({ where: { name: branch.name } });
    if (existingByName && existingByName.id !== branch.id) {
      // Delete or update existing branch with same name first
      await prisma.vehicle.updateMany({ where: { branchId: existingByName.id }, data: { branchId: branch.id } });
      await prisma.user.updateMany({ where: { branchId: existingByName.id }, data: { branchId: branch.id } });
      await prisma.geofence.updateMany({ where: { branchId: existingByName.id }, data: { branchId: branch.id } });
      await prisma.booking.updateMany({ where: { pickupBranchId: existingByName.id }, data: { pickupBranchId: branch.id } });
      await prisma.booking.updateMany({ where: { dropoffBranchId: existingByName.id }, data: { dropoffBranchId: branch.id } });
      await prisma.branch.delete({ where: { id: existingByName.id } });
    }

    const existing = await prisma.branch.findUnique({ where: { id: branch.id } });
    if (existing) {
      await prisma.branch.update({
        where: { id: branch.id },
        data: branch,
      });
    } else {
      await prisma.branch.create({
        data: branch,
      });
    }
  }
  console.log(`Seeded ${branches.length} branches with clean IDs`);
};

const seedVehicleTypesAndFleet = async () => {
  const types = [
    {
      name: 'Economy Compact',
      baseDailyRateGhs: 350,
      depositGhs: 500,
    },
    {
      name: 'Executive Sedan',
      baseDailyRateGhs: 650,
      depositGhs: 1000,
    },
    {
      name: 'Luxury SUV',
      baseDailyRateGhs: 1200,
      depositGhs: 2000,
    },
    {
      name: '4x4 Off-Road Pickup',
      baseDailyRateGhs: 950,
      depositGhs: 1500,
    },
  ];

  const branches = await prisma.branch.findMany();
  if (branches.length === 0) throw new Error('Branches must be seeded first');

  for (const typeData of types) {
    const existingType = await prisma.vehicleType.findUnique({ where: { name: typeData.name } });
    let vehicleType;
    if (existingType) {
      vehicleType = await prisma.vehicleType.update({
        where: { id: existingType.id },
        data: typeData,
      });
    } else {
      vehicleType = await prisma.vehicleType.create({
        data: typeData,
      });
    }

    const existingCount = await prisma.vehicle.count({ where: { vehicleTypeId: vehicleType.id } });
    if (existingCount === 0) {
      const colors = ['White', 'Black', 'Silver', 'Graphite Grey', 'Pearl White'];
      for (let i = 1; i <= 10; i++) {
        const branch = branches[(i - 1) % branches.length];
        const plateNumber = `GH-${Math.floor(1000 + Math.random() * 9000)}-${i}`;
        const color = colors[(i - 1) % colors.length];
        await prisma.vehicle.create({
          data: {
            plateNumber,
            vehicleTypeId: vehicleType.id,
            branchId: branch.id,
            status: 'AVAILABLE',
            mileage: Math.floor(10000 + Math.random() * 40000),
            color,
            transmission: 'AUTOMATIC',
            fuelType: 'PETROL',
            make: 'Toyota',
            model: typeData.name,
            year: 2024,
            vin: `GHV${plateNumber.replace(/[^A-Z0-9]/g, '')}${i}`,
          },
        });
      }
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
    const existingTax = await prisma.taxRule.findUnique({ where: { name: rule.name } });
    if (existingTax) {
      await prisma.taxRule.update({
        where: { id: existingTax.id },
        data: { ratePct: rule.ratePct },
      });
    } else {
      await prisma.taxRule.create({
        data: { name: rule.name, ratePct: rule.ratePct, active: false },
      });
    }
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
    const existingFee = await prisma.feeRule.findUnique({ where: { code: rule.code } });
    if (existingFee) {
      await prisma.feeRule.update({
        where: { id: existingFee.id },
        data: { label: rule.label, amountGhs: rule.amountGhs, unit: rule.unit },
      });
    } else {
      await prisma.feeRule.create({
        data: { ...rule, active: true },
      });
    }
  }
  console.log(`Seeded ${rules.length} fee rules`);
};

const seedSuperAdmin = async (): Promise<boolean> => {
  const email = process.env.SEED_ADMIN_EMAIL ?? 'superadmin@cit-car-rentals.com';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Super Administrator ${email} already exists — skipping`);
    return true;
  }

  const password = process.env.SEED_ADMIN_PASSWORD ?? 'CHANGEME';
  const ctx = await staffAuth.$context;
  const passwordHash = await ctx.password.hash(password);

  const user = await prisma.user.create({
    data: {
      fullName: 'System Super Administrator',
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
      issuer: 'local:credential',
      providerId: 'credential',
      accountId: user.id,
      password: passwordHash,
    },
  });

  console.log(`Seeded Super Administrator: ${email}`);
  return true;
};

const seedBranchAdmin = async (): Promise<boolean> => {
  const email = 'admin@citcar-rentals.com';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Branch Administrator ${email} already exists — skipping`);
    return true;
  }

  const password = process.env.SEED_ADMIN_PASSWORD ?? 'CHANGEME';
  const ctx = await staffAuth.$context;
  const passwordHash = await ctx.password.hash(password);

  const user = await prisma.user.create({
    data: {
      fullName: 'Branch Administrator',
      email,
      role: 'BRANCH_ADMIN',
      department: 'OPERATIONS',
      emailVerified: true,
      mfaEnabled: false,
    },
  });

  await prisma.staffAccount.create({
    data: {
      userId: user.id,
      issuer: 'local:credential',
      providerId: 'credential',
      accountId: user.id,
      password: passwordHash,
    },
  });

  console.log(`Seeded Branch Administrator: ${email}`);
  return true;
};

const seedAdditionalDemoUsers = async (): Promise<boolean> => {
  const demoUsers = [
    { name: 'Demo Branch Manager', email: 'branch-manager@cit-car-rentals.com', role: 'BRANCH_MANAGER' as const, dept: 'OPERATIONS' as const },
    { name: 'Demo Fleet Manager', email: 'fleet-manager@cit-car-rentals.com', role: 'FLEET_MANAGER' as const, dept: 'FLEET_MAINTENANCE' as const },
    { name: 'Demo Finance Administrator', email: 'finance-admin@cit-car-rentals.com', role: 'FINANCE_ADMIN' as const, dept: 'FINANCE_BILLING' as const },
    { name: 'Demo Customer Support', email: 'support@cit-car-rentals.com', role: 'CUSTOMER_SUPPORT' as const, dept: 'CUSTOMER_SUPPORT' as const },
    { name: 'Demo Staff Member', email: 'staff@cit-car-rentals.com', role: 'STAFF' as const, dept: 'OPERATIONS' as const },
  ];

  const password = process.env.SEED_ADMIN_PASSWORD ?? 'CHANGEME';
  const ctx = await staffAuth.$context;
  const passwordHash = await ctx.password.hash(password);

  for (const demo of demoUsers) {
    const existing = await prisma.user.findUnique({ where: { email: demo.email } });
    if (existing) {
      console.log(`Demo user ${demo.email} already exists — skipping`);
      continue;
    }

    const user = await prisma.user.create({
      data: {
        fullName: demo.name,
        email: demo.email,
        role: demo.role,
        department: demo.dept,
        emailVerified: true,
        mfaEnabled: false,
      },
    });

    await prisma.staffAccount.create({
      data: {
        userId: user.id,
        issuer: 'local:credential',
        providerId: 'credential',
        accountId: user.id,
        password: passwordHash,
      },
    });

    console.log(`Seeded demo user (${demo.role}): ${demo.email}`);
  }
  return true;
};

const seedSampleBookings = async () => {
  const customers = [
    { firstName: 'Kwame', lastName: 'Mensah', email: 'kwame.mensah@example.com', phone: '0241112233', gps: 'GA-111-2222', license: 'GHA-123456789-1' },
    { firstName: 'Abena', lastName: 'Osei', email: 'abena.osei@example.com', phone: '0204445566', gps: 'AK-222-3333', license: 'GHA-987654321-2' },
    { firstName: 'Kofi', lastName: 'Annan', email: 'kofi.annan@example.com', phone: '0277778899', gps: 'GT-333-4444', license: 'GHA-456123789-3' },
    { firstName: 'Akosua', lastName: 'Mensah', email: 'akosua.mensah@example.com', phone: '0540001122', gps: 'CC-444-5555', license: 'GHA-789321654-4' },
    { firstName: 'Yaw', lastName: 'Boateng', email: 'yaw.boateng@example.com', phone: '0261234567', gps: 'KS-555-6666', license: 'GHA-321654987-5' },
  ];

  const branches = await prisma.branch.findMany();
  const vehicles = await prisma.vehicle.findMany({ include: { vehicleType: true } });

  if (branches.length === 0 || vehicles.length === 0) {
    console.log('Skipping sample bookings seed: branches or vehicles not found');
    return;
  }

  for (let i = 0; i < customers.length; i++) {
    const cData = customers[i];
    const vehicle = vehicles[i % vehicles.length];
    const pickupBranch = branches[i % branches.length];
    const dropoffBranch = branches[(i + 1) % branches.length];

    let customer = await prisma.customer.findUnique({ where: { email: cData.email } });
    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          email: cData.email,
          fullName: `${cData.firstName} ${cData.lastName}`,
          firstName: cData.firstName,
          lastName: cData.lastName,
          phone: cData.phone,
          dateOfBirth: new Date('1990-05-15'),
          emailVerified: true,
          verificationStatus: 'VERIFIED',
          accountType: 'INDIVIDUAL',
          residentialAddress: '15 Liberation Road, Accra',
          ghanaPostGpsCode: cData.gps,
          idType: 'GHANA_CARD',
          idNumber: cData.license,
          licenseNumber: cData.license,
          licenseExpiry: new Date('2030-12-31'),
        },
      });
    }

    const existingBookingCount = await prisma.booking.count({ where: { customerId: customer.id, vehicleId: vehicle.id } });
    if (existingBookingCount === 0) {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + (i * 2 - 2)); // Some past, some future
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 3); // 3-day rental

      const dailyRate = Number(vehicle.vehicleType.baseDailyRateGhs);
      const totalGhs = dailyRate * 3;
      const depositGhs = Number(vehicle.vehicleType.depositGhs);

      const statuses = ['CONFIRMED', 'PENDING', 'ACTIVE', 'COMPLETED', 'CONFIRMED'] as const;
      const status = statuses[i % statuses.length];

      const booking = await prisma.booking.create({
        data: {
          customerId: customer.id,
          vehicleId: vehicle.id,
          pickupBranchId: pickupBranch.id,
          dropoffBranchId: dropoffBranch.id,
          startDate,
          endDate,
          status,
          baseAmountGhs: totalGhs,
          discountGhs: 0,
          depositGhs,
          oneWayFeeGhs: 0,
          vatGhs: totalGhs * 0.15,
          nhilGhs: totalGhs * 0.025,
          getfundGhs: totalGhs * 0.025,
          totalGhs: totalGhs * 1.2,
          gpsConsentAcceptedAt: new Date(),
          sourceChannel: 'DIRECT',
        },
      });

      await prisma.payment.create({
        data: {
          bookingId: booking.id,
          amountGhs: totalGhs * 1.2,
          method: 'MOMO',
          status: status === 'PENDING' ? 'PENDING' : 'PAID',
          paystackReference: `TEST-REF-${Date.now()}-${i}`,
        },
      });

      console.log(`Seeded sample booking ${booking.id} for ${customer.fullName} (${status})`);
    }
  }
};

const main = async () => {
  await seedBranches();
  await seedVehicleTypesAndFleet();
  await seedTaxRules();
  await seedFeeRules();
  const superAdminSeeded = await seedSuperAdmin();
  const branchAdminSeeded = await seedBranchAdmin();
  const additionalSeeded = await seedAdditionalDemoUsers();
  await seedSampleBookings();
  if (!superAdminSeeded || !branchAdminSeeded || !additionalSeeded) {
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
