import 'dotenv/config';
import { prisma } from '@/lib/db/prisma';

async function main() {
  const user = await prisma.user.findUnique({ where: { email: 'admin@citcar-rentals.com' } });
  if (!user) {
    console.log('User not found');
    return;
  }
  console.log('User:', {
    id: user.id,
    email: user.email,
    role: user.role,
    mfaEnabled: user.mfaEnabled,
    emailVerified: user.emailVerified,
    active: user.active,
  });

  const account = await prisma.staffAccount.findFirst({ where: { userId: user.id } });
  console.log(
    'StaffAccount:',
    account
      ? {
          id: account.id,
          issuer: account.issuer,
          providerId: account.providerId,
          accountId: account.accountId,
          password: account.password,
        }
      : 'NOT FOUND',
  );
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
