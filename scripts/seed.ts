/**
 * Database seed script — TODO-CHECKLIST.md §0 and §16 ("Seed staging
 * environment with sample branches/fleet/pricing"). Run via `npm run
 * db:seed`. Idempotent: safe to re-run (uses upsert / existence checks
 * throughout) rather than accumulating duplicate rows on every run.
 */

import 'dotenv/config';

import { prisma } from '../src/lib/db/prisma';
import { customerAuth } from '../src/lib/auth/customer';
import { staffAuth } from '../src/lib/auth/staff';
import { Permissions, type Permission } from '../src/lib/auth/rbac';
import type { UserRole } from '../src/types/user';

const seedRolesAndPermissions = async () => {
  // 1. Seed all canonical permissions
  const permissionDefinitions: {
    slug: Permission;
    module: string;
    name: string;
    description: string;
  }[] = [
    // Bookings
    {
      slug: Permissions.BOOKINGS_VIEW,
      module: 'bookings',
      name: 'View Bookings',
      description: 'View rental bookings and details',
    },
    {
      slug: Permissions.BOOKINGS_CREATE,
      module: 'bookings',
      name: 'Create Bookings',
      description: 'Create new rental bookings',
    },
    {
      slug: Permissions.BOOKINGS_UPDATE,
      module: 'bookings',
      name: 'Update Bookings',
      description: 'Update and modify bookings',
    },
    {
      slug: Permissions.BOOKINGS_CANCEL,
      module: 'bookings',
      name: 'Cancel Bookings',
      description: 'Cancel existing bookings and issue refunds',
    },
    {
      slug: Permissions.BOOKINGS_APPROVE_OVERRIDE,
      module: 'bookings',
      name: 'Approve Booking Override',
      description: 'Override booking pricing or availability restrictions',
    },

    // Fleet & Vehicles
    {
      slug: Permissions.FLEET_VIEW,
      module: 'fleet',
      name: 'View Fleet',
      description: 'View vehicle inventory and statuses',
    },
    {
      slug: Permissions.FLEET_CREATE,
      module: 'fleet',
      name: 'Create Fleet Vehicle',
      description: 'Add new vehicles to inventory',
    },
    {
      slug: Permissions.FLEET_UPDATE,
      module: 'fleet',
      name: 'Update Fleet Vehicle',
      description: 'Update vehicle details and specifications',
    },
    {
      slug: Permissions.FLEET_MAINTENANCE,
      module: 'fleet',
      name: 'Manage Fleet Maintenance',
      description: 'Record maintenance logs and inspections',
    },

    // Financial & Corporate
    {
      slug: Permissions.FINANCE_VIEW,
      module: 'finance',
      name: 'View Financials',
      description: 'View financial statements and payment logs',
    },
    {
      slug: Permissions.FINANCE_INVOICE_MANAGE,
      module: 'finance',
      name: 'Manage Invoices',
      description: 'Create and manage corporate invoices',
    },
    {
      slug: Permissions.FINANCE_REFUND_PROCESS,
      module: 'finance',
      name: 'Process Refunds',
      description: 'Process payment refunds and reversals',
    },
    {
      slug: Permissions.FINANCE_APPROVE_HIGH_VALUE,
      module: 'finance',
      name: 'Approve High Value Transactions',
      description: 'Approve high-value refunds and credit limits exceeding threshold',
    },
    {
      slug: Permissions.CORPORATE_REVIEW,
      module: 'finance',
      name: 'Review Corporate Profiles',
      description: 'Review corporate account applications',
    },
    {
      slug: Permissions.CORPORATE_APPROVE,
      module: 'finance',
      name: 'Approve Corporate Profiles',
      description: 'Approve or reject corporate accounts and credit terms',
    },

    // Verification & KYC
    {
      slug: Permissions.KYC_VIEW,
      module: 'kyc',
      name: 'View KYC Records',
      description: 'View customer identity verification records',
    },
    {
      slug: Permissions.KYC_REVIEW,
      module: 'kyc',
      name: 'Review KYC',
      description: 'Review manual customer KYC verification submissions',
    },
    {
      slug: Permissions.KYC_OVERRIDE,
      module: 'kyc',
      name: 'Override KYC',
      description: 'Override customer KYC verification status',
    },

    // Support
    {
      slug: Permissions.SUPPORT_VIEW,
      module: 'support',
      name: 'View Support Threads',
      description: 'View customer support conversations',
    },
    {
      slug: Permissions.SUPPORT_MANAGE,
      module: 'support',
      name: 'Manage Support Threads',
      description: 'Reply to and manage support conversations',
    },
    {
      slug: Permissions.SUPPORT_ESCALATE,
      module: 'support',
      name: 'Escalate Support Threads',
      description: 'Escalate support tickets to senior staff',
    },

    // System & Administration
    {
      slug: Permissions.ADMIN_USERS_MANAGE,
      module: 'admin',
      name: 'Manage Users',
      description: 'Provision and manage staff accounts and roles',
    },
    {
      slug: Permissions.ADMIN_PRICING_MANAGE,
      module: 'admin',
      name: 'Manage Pricing Rules',
      description: 'Configure tax rules, fee rules, and daily rates',
    },
    {
      slug: Permissions.ADMIN_GEOFENCE_MANAGE,
      module: 'admin',
      name: 'Manage Geofences',
      description: 'Configure operational geofences and boundaries',
    },
    {
      slug: Permissions.ADMIN_SETTINGS_MANAGE,
      module: 'admin',
      name: 'Manage Site Settings',
      description: 'Configure global platform settings',
    },
    {
      slug: Permissions.ADMIN_AUDIT_VIEW,
      module: 'admin',
      name: 'View Audit Logs',
      description: 'View system audit logs and pricing change history',
    },
  ];

  const permissionMap = new Map<string, string>(); // slug -> id
  for (const p of permissionDefinitions) {
    const permRecord = await prisma.permission.upsert({
      where: { slug: p.slug },
      update: { module: p.module, name: p.name, description: p.description },
      create: { slug: p.slug, module: p.module, name: p.name, description: p.description },
    });
    permissionMap.set(p.slug, permRecord.id);
  }
  console.log(`Seeded ${permissionDefinitions.length} permissions`);

  // 2. Define role permissions mapping (matching src/lib/auth/rbac.ts)
  const rolePermissionsMap: Record<UserRole, Permission[]> = {
    STAFF: [
      Permissions.BOOKINGS_VIEW,
      Permissions.BOOKINGS_CREATE,
      Permissions.BOOKINGS_UPDATE,
      Permissions.FLEET_VIEW,
      Permissions.KYC_VIEW,
      Permissions.SUPPORT_VIEW,
      Permissions.SUPPORT_MANAGE,
    ],
    BRANCH_MANAGER: [
      Permissions.BOOKINGS_VIEW,
      Permissions.BOOKINGS_CREATE,
      Permissions.BOOKINGS_UPDATE,
      Permissions.BOOKINGS_CANCEL,
      Permissions.FLEET_VIEW,
      Permissions.FLEET_UPDATE,
      Permissions.FINANCE_VIEW,
      Permissions.KYC_VIEW,
      Permissions.KYC_REVIEW,
      Permissions.SUPPORT_VIEW,
      Permissions.SUPPORT_MANAGE,
      Permissions.SUPPORT_ESCALATE,
    ],
    BRANCH_ADMIN: [
      Permissions.BOOKINGS_VIEW,
      Permissions.BOOKINGS_CREATE,
      Permissions.BOOKINGS_UPDATE,
      Permissions.BOOKINGS_CANCEL,
      Permissions.FLEET_VIEW,
      Permissions.FLEET_UPDATE,
      Permissions.FINANCE_VIEW,
      Permissions.KYC_VIEW,
      Permissions.KYC_REVIEW,
      Permissions.SUPPORT_VIEW,
      Permissions.SUPPORT_MANAGE,
      Permissions.SUPPORT_ESCALATE,
    ],
    FLEET_MANAGER: [
      Permissions.BOOKINGS_VIEW,
      Permissions.FLEET_VIEW,
      Permissions.FLEET_CREATE,
      Permissions.FLEET_UPDATE,
      Permissions.FLEET_MAINTENANCE,
      Permissions.ADMIN_GEOFENCE_MANAGE,
      Permissions.SUPPORT_VIEW,
    ],
    FINANCE_ADMIN: [
      Permissions.BOOKINGS_VIEW,
      Permissions.FINANCE_VIEW,
      Permissions.FINANCE_INVOICE_MANAGE,
      Permissions.FINANCE_REFUND_PROCESS,
      Permissions.FINANCE_APPROVE_HIGH_VALUE,
      Permissions.CORPORATE_REVIEW,
      Permissions.CORPORATE_APPROVE,
      Permissions.ADMIN_PRICING_MANAGE,
      Permissions.ADMIN_AUDIT_VIEW,
      Permissions.SUPPORT_VIEW,
    ],
    CUSTOMER_SUPPORT: [
      Permissions.BOOKINGS_VIEW,
      Permissions.KYC_VIEW,
      Permissions.SUPPORT_VIEW,
      Permissions.SUPPORT_MANAGE,
      Permissions.SUPPORT_ESCALATE,
    ],
    ADMIN: Object.values(Permissions),
    GLOBAL_SUPER_ADMIN: Object.values(Permissions),
  };

  const roleDefinitions: { slug: UserRole; name: string; description: string }[] = [
    { slug: 'STAFF', name: 'Staff Member', description: 'General operations staff member' },
    {
      slug: 'BRANCH_MANAGER',
      name: 'Branch Manager',
      description: 'Branch manager with approval and branch oversight',
    },
    { slug: 'BRANCH_ADMIN', name: 'Branch Administrator', description: 'Branch administrator' },
    { slug: 'FLEET_MANAGER', name: 'Fleet Manager', description: 'Fleet and geofence manager' },
    {
      slug: 'FINANCE_ADMIN',
      name: 'Finance Administrator',
      description: 'Finance, refunds, and corporate billing administrator',
    },
    { slug: 'CUSTOMER_SUPPORT', name: 'Customer Support', description: 'Customer support agent' },
    {
      slug: 'ADMIN',
      name: 'System Administrator',
      description: 'Global system administrator with full access',
    },
    {
      slug: 'GLOBAL_SUPER_ADMIN',
      name: 'Global Super Administrator',
      description: 'Global super administrator with full system privileges',
    },
  ];

  for (const rDef of roleDefinitions) {
    const roleRecord = await prisma.role.upsert({
      where: { slug: rDef.slug },
      update: { name: rDef.name, description: rDef.description },
      create: { slug: rDef.slug, name: rDef.name, description: rDef.description },
    });

    // Assign permissions to role
    const assignedPerms = rolePermissionsMap[rDef.slug] || [];
    // Clear existing role permissions or sync
    await prisma.rolePermission.deleteMany({ where: { roleId: roleRecord.id } });
    for (const permSlug of assignedPerms) {
      const permId = permissionMap.get(permSlug);
      if (permId) {
        await prisma.rolePermission.create({
          data: {
            roleId: roleRecord.id,
            permissionId: permId,
          },
        });
      }
    }
  }
  console.log(`Seeded ${roleDefinitions.length} roles and their permission mappings`);
};

const backfillStaffUserRoleAssignments = async () => {
  const users = await prisma.user.findMany({ select: { id: true, role: true, branchId: true } });
  const roles = await prisma.role.findMany({ select: { id: true, slug: true } });
  const roleSlugToId = new Map(roles.map((r) => [r.slug, r.id]));

  let backfilledCount = 0;
  for (const u of users) {
    const roleId = roleSlugToId.get(u.role);
    if (!roleId) continue;

    // Check if UserRoleAssignment already exists
    const existingAssignment = await prisma.userRoleAssignment.findUnique({
      where: {
        userId_roleId: {
          userId: u.id,
          roleId: roleId,
        },
      },
    });

    if (!existingAssignment) {
      await prisma.userRoleAssignment.create({
        data: {
          userId: u.id,
          roleId: roleId,
          scopeType: u.branchId ? 'BRANCH' : 'GLOBAL',
          scopeId: u.branchId ?? null,
        },
      });
      backfilledCount++;
    }
  }
  console.log(`Backfilled UserRoleAssignment records for ${backfilledCount} staff users`);
};

const seedApprovalPolicies = async () => {
  const policies = [
    {
      actionType: 'REFUND_HIGH_VALUE',
      thresholdGhs: 5000,
      currency: 'GHS',
      requiredRoleSlug: 'FINANCE_ADMIN',
    },
    {
      actionType: 'CORPORATE_CREDIT_LIMIT_HIGH',
      thresholdGhs: 20000,
      currency: 'GHS',
      requiredRoleSlug: 'FINANCE_ADMIN',
    },
    {
      actionType: 'BOOKING_OVERRIDE',
      thresholdGhs: 1000,
      currency: 'GHS',
      requiredRoleSlug: 'BRANCH_MANAGER',
    },
  ];

  for (const policy of policies) {
    await prisma.approvalPolicy.upsert({
      where: { actionType: policy.actionType },
      update: {
        thresholdGhs: policy.thresholdGhs,
        currency: policy.currency,
        requiredRoleSlug: policy.requiredRoleSlug,
      },
      create: {
        actionType: policy.actionType,
        thresholdGhs: policy.thresholdGhs,
        currency: policy.currency,
        requiredRoleSlug: policy.requiredRoleSlug,
      },
    });
  }
  console.log(`Seeded ${policies.length} default approval policies`);
};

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
      await prisma.vehicle.updateMany({
        where: { branchId: existingByName.id },
        data: { branchId: branch.id },
      });
      await prisma.user.updateMany({
        where: { branchId: existingByName.id },
        data: { branchId: branch.id },
      });
      await prisma.geofence.updateMany({
        where: { branchId: existingByName.id },
        data: { branchId: branch.id },
      });
      await prisma.booking.updateMany({
        where: { pickupBranchId: existingByName.id },
        data: { pickupBranchId: branch.id },
      });
      await prisma.booking.updateMany({
        where: { dropoffBranchId: existingByName.id },
        data: { dropoffBranchId: branch.id },
      });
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
      const samplePhotos = [
        [
          '/assets/fleet/toyota-land-cruiser-prado.webp',
          '/assets/fleet/toyota-land-cruiser-prado_thumb.webp',
        ],
        [
          '/assets/fleet/mercedes-benz-e-class.webp',
          '/assets/fleet/mercedes-benz-e-class_thumb.webp',
        ],
        [
          '/assets/fleet/toyota-land-cruiser-vx.webp',
          '/assets/fleet/toyota-land-cruiser-vx_thumb.webp',
        ],
        [
          '/assets/fleet/toyota-hiace-commuter.webp',
          '/assets/fleet/toyota-hiace-commuter_thumb.webp',
        ],
        ['/assets/fleet/toyota-camry-luxury.webp', '/assets/fleet/toyota-camry-luxury_thumb.webp'],
        ['/assets/fleet/toyota-hilux-pickup.webp', '/assets/fleet/toyota-hilux-pickup_thumb.webp'],
        ['/assets/fleet/hyundai-tucson-suv.webp', '/assets/fleet/hyundai-tucson-suv_thumb.webp'],
        [
          '/assets/fleet/kia-sportage-crossover.webp',
          '/assets/fleet/kia-sportage-crossover_thumb.webp',
        ],
        [
          '/assets/fleet/mitsubishi-l200-pickup.webp',
          '/assets/fleet/mitsubishi-l200-pickup_thumb.webp',
        ],
        ['/assets/fleet/nissan-patrol-v8.webp', '/assets/fleet/nissan-patrol-v8_thumb.webp'],
      ];
      for (let i = 1; i <= 10; i++) {
        const branch = branches[(i - 1) % branches.length];
        const plateNumber = `GH-${Math.floor(1000 + Math.random() * 9000)}-${i}`;
        const color = colors[(i - 1) % colors.length];
        const photos = samplePhotos[(i - 1) % samplePhotos.length];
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
            photos: JSON.stringify(photos),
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
  const ctx = await import('../src/lib/auth/staff').then((m) => m.staffAuth.$context);
  const passwordHash = await ctx.password.hash(password);

  const user = await prisma.user.create({
    data: {
      fullName: 'System Super Administrator',
      email,
      role: 'GLOBAL_SUPER_ADMIN',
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
  const ctx = await import('../src/lib/auth/staff').then((m) => m.staffAuth.$context);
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
    {
      name: 'Demo Branch Manager',
      email: 'branch-manager@cit-car-rentals.com',
      role: 'BRANCH_MANAGER' as const,
      dept: 'OPERATIONS' as const,
    },
    {
      name: 'Demo Fleet Manager',
      email: 'fleet-manager@cit-car-rentals.com',
      role: 'FLEET_MANAGER' as const,
      dept: 'FLEET_MAINTENANCE' as const,
    },
    {
      name: 'Demo Finance Administrator',
      email: 'finance-admin@cit-car-rentals.com',
      role: 'FINANCE_ADMIN' as const,
      dept: 'FINANCE_BILLING' as const,
    },
    {
      name: 'Demo Customer Support',
      email: 'support@cit-car-rentals.com',
      role: 'CUSTOMER_SUPPORT' as const,
      dept: 'CUSTOMER_SUPPORT' as const,
    },
    {
      name: 'Demo Staff Member',
      email: 'staff@cit-car-rentals.com',
      role: 'STAFF' as const,
      dept: 'OPERATIONS' as const,
    },
  ];

  const password = process.env.SEED_ADMIN_PASSWORD ?? 'CHANGEME';
  const ctx = await import('../src/lib/auth/staff').then((m) => m.staffAuth.$context);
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
    {
      firstName: 'Kwame',
      lastName: 'Mensah',
      email: 'kwame.mensah@example.com',
      phone: '0241112233',
      gps: 'GA-111-2222',
      license: 'GHA-123456789-1',
    },
    {
      firstName: 'Abena',
      lastName: 'Osei',
      email: 'abena.osei@example.com',
      phone: '0204445566',
      gps: 'AK-222-3333',
      license: 'GHA-987654321-2',
    },
    {
      firstName: 'Kofi',
      lastName: 'Annan',
      email: 'kofi.annan@example.com',
      phone: '0277778899',
      gps: 'GT-333-4444',
      license: 'GHA-456123789-3',
    },
    {
      firstName: 'Akosua',
      lastName: 'Mensah',
      email: 'akosua.mensah@example.com',
      phone: '0540001122',
      gps: 'CC-444-5555',
      license: 'GHA-789321654-4',
    },
    {
      firstName: 'Yaw',
      lastName: 'Boateng',
      email: 'yaw.boateng@example.com',
      phone: '0261234567',
      gps: 'KS-555-6666',
      license: 'GHA-321654987-5',
    },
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
          accountType: 'PRIVATE',
          residentialAddress: '15 Liberation Road, Accra',
          ghanaPostGpsCode: cData.gps,
          idType: 'GHANA_CARD',
          idNumber: cData.license,
          licenseNumber: cData.license,
          licenseExpiry: new Date('2030-12-31'),
        },
      });
    }

    const existingBookingCount = await prisma.booking.count({
      where: { customerId: customer.id, vehicleId: vehicle.id },
    });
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

const seedDemoCustomerAndBooking = async () => {
  const email = 'demo.customer@cit-car-rentals.com';
  const password = 'CHANGEME';

  let customer = await prisma.customer.findUnique({ where: { email } });
  if (!customer) {
    const ctx = await customerAuth.$context;
    const passwordHash = await ctx.password.hash(password);

    customer = await prisma.customer.create({
      data: {
        email,
        fullName: 'Demo Customer',
        firstName: 'Demo',
        lastName: 'Customer',
        phone: '+233241234567',
        accountType: 'PRIVATE',
        verificationStatus: 'VERIFIED',
        emailVerified: true,
        dateOfBirth: new Date('1990-01-01'),
        idType: 'GHANA_CARD',
        idNumber: 'GHA-111222333-9',
        licenseNumber: 'GHA-111222333-9',
        licenseExpiry: new Date('2030-12-31'),
      },
    });

    await prisma.customerAccount.create({
      data: {
        customerId: customer.id,
        issuer: 'credential',
        providerId: 'credential',
        accountId: customer.id,
        password: passwordHash,
      },
    });
    console.log(`Seeded demo customer: ${email}`);
  } else {
    console.log(`Demo customer ${email} already exists — skipping`);
  }

  const vehicle = await prisma.vehicle.findFirst({ include: { vehicleType: true } });
  const branch = await prisma.branch.findFirst();

  if (vehicle && branch) {
    const existingBooking = await prisma.booking.findFirst({ where: { customerId: customer.id } });
    if (!existingBooking) {
      const dailyRate = Number(vehicle.vehicleType.baseDailyRateGhs);
      const totalGhs = dailyRate * 3;
      const depositGhs = Number(vehicle.vehicleType.depositGhs);

      const booking = await prisma.booking.create({
        data: {
          customerId: customer.id,
          vehicleId: vehicle.id,
          pickupBranchId: branch.id,
          dropoffBranchId: branch.id,
          startDate: new Date(Date.now() + 86400000 * 2),
          endDate: new Date(Date.now() + 86400000 * 5),
          status: 'CONFIRMED',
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
          method: 'CARD',
          status: 'PAID',
          paystackReference: `DEMO-REF-${Date.now()}`,
        },
      });

      console.log(`Seeded demo booking ${booking.id} for demo customer`);
    } else {
      console.log('Demo booking already exists for demo customer — skipping');
    }
  }
};

const main = async () => {
  await seedRolesAndPermissions();
  await seedBranches();
  await seedVehicleTypesAndFleet();
  await seedTaxRules();
  await seedFeeRules();
  const superAdminSeeded = await seedSuperAdmin();
  const branchAdminSeeded = await seedBranchAdmin();
  const additionalSeeded = await seedAdditionalDemoUsers();
  await backfillStaffUserRoleAssignments();
  await seedApprovalPolicies();
  await seedSampleBookings();
  await seedDemoCustomerAndBooking();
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
