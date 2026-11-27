import 'dotenv/config';
import { prisma } from '@/lib/db/prisma';

async function main() {
  await prisma.staffTwoFactor.deleteMany({ where: { userId: { startsWith: 'cmwy03' } } });
  await prisma.user.updateMany({
    where: { email: 'admin@citcar-rentals.com' },
    data: { mfaEnabled: false },
  });
  console.log('Reset MFA for admin');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
