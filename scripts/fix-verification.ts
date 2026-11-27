import 'dotenv/config';
import { prisma } from '../src/lib/db/prisma';

async function main() {
  const c = await prisma.customer.update({
    where: { email: 'test2@test.com' },
    data: { emailVerified: true, verificationStatus: 'VERIFIED' },
  });
  console.log(JSON.stringify(c, null, 2));
}

main().catch(console.error);
