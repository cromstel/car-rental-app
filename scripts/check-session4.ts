import 'dotenv/config';
import { prisma } from '@/lib/db/prisma';

async function main() {
  const user = await prisma.user.findUnique({ where: { email: 'admin@citcar-rentals.com' } });
  console.log('User mfaEnabled:', user?.mfaEnabled);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
