import 'dotenv/config';
import { prisma } from '../src/lib/db/prisma';

const main = async () => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      department: true,
      mfaEnabled: true,
      active: true,
      failedLoginAttempts: true,
      lockedUntil: true,
      emailVerified: true,
    },
  });
  console.log(`USERS: ${  JSON.stringify(users, null, 2)}`);

  const accounts = await prisma.staffAccount.findMany();
  console.log(`STAFF_ACCOUNTS: ${  JSON.stringify(accounts, null, 2)}`);

  const customerAccounts = await prisma.customerAccount.findMany({
    select: { id: true, issuer: true, providerId: true, accountId: true },
  });
  console.log(`CUSTOMER_ACCOUNTS: ${  JSON.stringify(customerAccounts, null, 2)}`);

  await prisma.$disconnect();
};

main().catch(async (e) => {
  console.error('ERR', e);
  await prisma.$disconnect();
});
