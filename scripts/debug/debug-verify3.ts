import 'dotenv/config';
import { createSharedHttpClient } from './lib/verify-http';

const BASE = 'http://localhost:3030';
const { call, jar } = createSharedHttpClient(BASE);

async function main() {
  // Sign in
  const signIn = await call('/api/auth/staff/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@citcar-rentals.com', password: '3P!2vs5eqZ%oYY5zP4' }),
  });
  console.log('Sign in status:', signIn.status);
  console.log('Set-Cookie headers:', signIn.headers.getSetCookie());
  console.log('Cookies after sign-in:', Array.from(jar.entries()));

  // Check session directly
  const sessionCheck = await call('/api/auth/staff/get-session');
  console.log('Session check status:', sessionCheck.status);
  console.log('Session check body:', await sessionCheck.text());

  // Try /admin
  const admin = await call('/admin');
  console.log('/admin status:', admin.status);
  console.log('/admin location:', admin.headers.get('location'));
  console.log('Cookies after /admin:', Array.from(jar.entries()));
}

main().catch(console.error);
