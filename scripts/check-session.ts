import 'dotenv/config';
import { prisma } from '@/lib/db/prisma';

async function main() {
  // Get the session with user data
  const session = await prisma.staffSession.findUnique({
    where: { token: '8Ta6fKZevtgjxXDmCTb1MSjX70bWKfGp' },
    include: { user: true },
  });
  console.log('Session with user:', JSON.stringify(session, null, 2));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
