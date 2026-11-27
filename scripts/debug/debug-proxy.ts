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
  console.log('Cookies:', Array.from(jar.entries()));
  
  // Try /admin
  const admin = await call('/admin');
  console.log('/admin status:', admin.status);
  console.log('/admin location:', admin.headers.get('location'));
  console.log('Cookies after /admin:', Array.from(jar.entries()));
  
  // Try /admin/fleet
  const fleet = await call('/admin/fleet');
  console.log('/admin/fleet status:', fleet.status);
  console.log('/admin/fleet location:', fleet.headers.get('location'));
  
  // Try /admin/tax
  const tax = await call('/admin/tax');
  console.log('/admin/tax status:', tax.status);
  console.log('/admin/tax location:', tax.headers.get('location'));
}

main().catch(console.error);
