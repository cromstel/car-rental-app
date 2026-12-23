import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const adapter = new PrismaBetterSqlite3({ url: './dev.db' });
const prisma = new PrismaClient({ adapter });

async function main() {
  const staffCount = await prisma.user.count();
  const customerCount = await prisma.customer.count();
  const staffUsers = await prisma.user.findMany({ select: { email: true, role: true, department: true } });
  const customers = await prisma.customer.findMany({ select: { email: true, fullName: true } });
  console.log(JSON.stringify({ staffCount, customerCount, staffUsers, customers }, null, 2));
  await prisma.$disconnect();
}

main().catch(console.error);
