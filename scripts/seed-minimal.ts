import { prisma } from '../src/lib/db/prisma.js';
import 'dotenv/config';

async function main() {
  console.log('Running seeding via prisma client...');
  // Let's inspect seed steps or run parts of seed.ts
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@cit-car-rentals.example';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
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
    console.log(`Created admin user: ${user.email}`);
  } else {
    console.log(`Admin user already exists: ${existing.email}`);
  }

  const staffCount = await prisma.user.count();
  const customerCount = await prisma.customer.count();
  const staffUsers = await prisma.user.findMany({ select: { email: true, role: true, department: true } });
  const customers = await prisma.customer.findMany({ select: { email: true, fullName: true } });
  console.log(JSON.stringify({ staffCount, customerCount, staffUsers, customers }, null, 2));

  await prisma.$disconnect();
}

main().catch(console.error);
