import 'dotenv/config';
import { prisma } from '@/lib/db/prisma';
import { staffAuth } from '@/lib/auth/staff';

async function main() {
  // Delete existing user and staff account
  await prisma.staffAccount.deleteMany({ where: { userId: { startsWith: 'cmwxra97' } } });
  await prisma.staffTwoFactor.deleteMany({ where: { userId: { startsWith: 'cmwxra97' } } });
  await prisma.user.deleteMany({ where: { email: 'admin@citcar-rentals.com' } });

  console.log('Deleted existing admin user');

  // Re-seed
  const password = '3P!2vs5eqZ%oYY5zP4';
  const ctx = await staffAuth.$context;
  const passwordHash = await ctx.password.hash(password);

  const user = await prisma.user.create({
    data: {
      fullName: 'System Administrator',
      email: 'admin@citcar-rentals.com',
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

  console.log('Re-seeded admin user:', user.email);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
