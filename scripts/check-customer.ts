import 'dotenv/config';
import { prisma } from '../src/lib/db/prisma';

async function main() {
  const c = await prisma.customer.findFirst();
  console.log(JSON.stringify(c, null, 2));
}

main().catch(console.error);
