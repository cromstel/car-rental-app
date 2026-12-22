import 'dotenv/config';
import { prisma } from '../src/lib/db/prisma';

async function main() {
  const staffUsers = await prisma.user.findMany({
    select: { email: true, role: true, department: true },
  });
  const customers = await prisma.customer.findMany({
    select: { email: true, fullName: true, accountType: true, verificationStatus: true },
  });

  console.log('=== STAFF/ADMIN USERS (User table) ===');
  staffUsers.forEach((u) =>
    console.log('  ' + u.email + ' - ' + u.role + ' (' + u.department + ')'),
  );
  console.log('Total: ' + staffUsers.length);

  console.log('\n=== CUSTOMER USERS (Customer table) ===');
  customers.forEach((c) =>
    console.log(
      '  ' +
        c.email +
        ' - ' +
        c.fullName +
        ' (' +
        c.accountType +
        ', ' +
        c.verificationStatus +
        ')',
    ),
  );
  console.log('Total: ' + customers.length);

  await prisma.$disconnect();
}

main().catch(console.error);
