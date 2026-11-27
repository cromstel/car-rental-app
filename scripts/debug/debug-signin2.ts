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

  // Check session directly
  const sessionCheck = await call('/api/auth/staff/get-session');
  console.log('Session check status:', sessionCheck.status);
  console.log('Session check body:', await sessionCheck.text());

  // Check if two_factor cookie exists
  console.log('Two factor cookie in jar:', jar.get('cit-staff.two_factor'));

  // Try /admin/mfa-setup
  const mfaSetup = await call('/admin/mfa-setup');
  console.log('/admin/mfa-setup status:', mfaSetup.status);
  console.log('/admin/mfa-setup location:', mfaSetup.headers.get('location'));
}

main().catch(console.error);
