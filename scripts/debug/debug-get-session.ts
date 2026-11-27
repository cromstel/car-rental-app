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
  console.log('Set-Cookie:', signIn.headers.getSetCookie());

  // Try get-session with disableCookieCache
  const sessionCheck = await call('/api/auth/staff/get-session?disableCookieCache=true');
  console.log('Session check status:', sessionCheck.status);
  console.log('Session check body:', await sessionCheck.text());

  // Check all cookies
  console.log('All cookies:', Array.from(jar.entries()));
}

main().catch(console.error);
