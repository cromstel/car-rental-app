import 'dotenv/config';
import { prisma } from '@/lib/db/prisma';
import { createSharedHttpClient } from './lib/verify-http';

const BASE = 'http://localhost:3030';
const EMAIL = 'admin@citcar-rentals.com';
const PASSWORD = '3P!2vs5eqZ%oYY5zP4';

const { call, jar } = createSharedHttpClient(BASE);

async function main() {
  // Step 1: Check initial state
  let user = await prisma.user.findUnique({ where: { email: EMAIL } });
  console.log('Initial state:', { mfaEnabled: user?.mfaEnabled });
  
  // Step 2: Delete staffTwoFactor
  await prisma.staffTwoFactor.deleteMany({ where: { userId: user?.id } });
  console.log('After deleting 2FA records');
  
  // Step 3: Set mfaEnabled to false
  await prisma.user.update({ where: { id: user?.id }, data: { mfaEnabled: false } });
  console.log('After setting mfaEnabled=false');
  
  // Step 4: setRole
  await prisma.user.update({
    where: { email: EMAIL },
    data: { role: 'ADMIN', department: 'EXECUTIVE', branchId: null },
  });
  console.log('After setRole');
  
  // Step 5: Check final state
  user = await prisma.user.findUnique({ where: { email: EMAIL } });
  console.log('Final state:', { mfaEnabled: user?.mfaEnabled });
  
  // Step 6: Sign in
  const signIn = await call('/api/auth/staff/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  console.log('\nSign in status:', signIn.status);
  console.log('Cookies:', Array.from(jar.entries()));
  
  // Step 7: Check session
  const sessionCheck = await call('/api/auth/staff/get-session?disableCookieCache=true');
  console.log('Session check status:', sessionCheck.status);
  console.log('Session check body:', await sessionCheck.text());
  
  // Step 8: Try /admin
  const admin = await call('/admin');
  console.log('/admin status:', admin.status, admin.headers.get('location'));
}

main().catch(console.error).finally(() => prisma.$disconnect());
