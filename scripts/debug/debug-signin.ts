import 'dotenv/config';
import { prisma } from '@/lib/db/prisma';

async function main() {
  // Reset MFA
  await prisma.staffTwoFactor.deleteMany({ where: { userId: { startsWith: 'cmwy03' } } });
  await prisma.user.updateMany({
    where: { email: 'admin@citcar-rentals.com' },
    data: { mfaEnabled: false },
  });

  // Verify
  const user = await prisma.user.findUnique({ where: { email: 'admin@citcar-rentals.com' } });
  console.log('After reset:', { id: user?.id, mfaEnabled: user?.mfaEnabled });

  // Now simulate what verify-auth does: fetch, update, then sign in
  const user2 = await prisma.user.findUnique({ where: { email: 'admin@citcar-rentals.com' } });
  console.log('Fetched for sign-in:', { id: user2?.id, mfaEnabled: user2?.mfaEnabled });

  await prisma.staffTwoFactor.deleteMany({ where: { userId: user2?.id } });
  await prisma.user.update({ where: { id: user2?.id }, data: { mfaEnabled: false } });

  const user3 = await prisma.user.findUnique({ where: { email: 'admin@citcar-rentals.com' } });
  console.log('After update in same flow:', { id: user3?.id, mfaEnabled: user3?.mfaEnabled });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
