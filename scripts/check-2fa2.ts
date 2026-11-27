import 'dotenv/config';
import { prisma } from '@/lib/db/prisma';

async function main() {
  const user = await prisma.user.findUnique({ where: { email: 'admin@citcar-rentals.com' } });
  console.log('User:', {
    id: user?.id,
    email: user?.email,
    mfaEnabled: user?.mfaEnabled,
    role: user?.role,
  });

  const twoFactor = await prisma.staffTwoFactor.findMany({ where: { userId: user?.id } });
  console.log('StaffTwoFactor count:', twoFactor.length);
  twoFactor.forEach((tf) => console.log('  - ', tf.id, 'verified:', tf.verified));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
