import { prisma } from '../src/lib/db/prisma.js';

async function run() {
  const staffCount = await prisma.user.count();
  const customerCount = await prisma.customer.count();
  const staffUsers = await prisma.user.findMany({ select: { email: true, role: true, department: true } });
  const customers = await prisma.customer.findMany({ select: { email: true, fullName: true } });
  console.log(JSON.stringify({ staffCount, customerCount, staffUsers, customers }, null, 2));
  await prisma.$disconnect();
}
run();
