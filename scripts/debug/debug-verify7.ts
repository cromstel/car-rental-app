import 'dotenv/config';
import { prisma } from '@/lib/db/prisma';
import { createSharedHttpClient } from './lib/verify-http';

const BASE = 'http://localhost:3030';
const EMAIL = 'admin@citcar-rentals.com';
const PASSWORD = '3P!2vs5eqZ%oYY5zP4';

const { call, jar } = createSharedHttpClient(BASE);

async function main() {
  // Exact same flow as verify-auth.ts
  const user = await prisma.user.findUnique({ where: { email: EMAIL } });
  console.log('Initial user:', { id: user?.id, mfaEnabled: user?.mfaEnabled });
  
  await prisma.staffTwoFactor.deleteMany({ where: { userId: user?.id } });
  console.log('After deleting 2FA');
  
  await prisma.user.update({ where: { id: user?.id }, data: { mfaEnabled: false } });
  console.log('After mfaEnabled=false');
  
  await prisma.user.update({
    where: { email: EMAIL },
    data: { role: 'ADMIN', department: 'EXECUTIVE', branchId: null },
  });
  console.log('After setRole');
  
  const user2 = await prisma.user.findUnique({ where: { email: EMAIL } });
  console.log('Final state:', { id: user2?.id, mfaEnabled: user2?.mfaEnabled });
  
  // Sign in
  const signIn = await call('/api/auth/staff/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  console.log('\nSign in status:', signIn.status);
  console.log('Set-Cookie:', signIn.headers.getSetCookie());
  console.log('Cookies:', Array.from(jar.entries()));
  
  // Check session
  const sessionCheck = await call('/api/auth/staff/get-session?disableCookieCache=true');
  console.log('Session check status:', sessionCheck.status);
  console.log('Session check body:', await sessionCheck.text());
  
  // Try /admin
  const admin = await call('/admin');
  console.log('/admin status:', admin.status, admin.headers.get('location'));
}

main().catch(console.error).finally(() => prisma.$disconnect());
