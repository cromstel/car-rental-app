import 'dotenv/config';
import { prisma } from '@/lib/db/prisma';

async function main() {
  const session = await prisma.staffSession.findUnique({
    where: { token: 'uOzvDjiivMuN4D7kyzuPEUCjV4tf2Mza' },
    include: { user: true },
  });
  console.log('Session with user:', JSON.stringify(session, null, 2));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
