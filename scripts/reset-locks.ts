import 'dotenv/config';
import { prisma } from '../src/lib/db/prisma';

const main = async () => {
  await prisma.user.updateMany({
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
    },
  });
  console.log('Reset failed login attempts and locks for all users.');
  await prisma.$disconnect();
};

main();
