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
  console.log('Cookies:', Array.from(jar.entries()));
  
  // Try /admin
  const admin = await call('/admin');
  console.log('/admin status:', admin.status, admin.headers.get('location'));
  
  // Try /admin/fleet
  const fleet = await call('/admin/fleet');
  console.log('/admin/fleet status:', fleet.status, fleet.headers.get('location'));
  
  // Try /admin/no-shows
  const noshows = await call('/admin/no-shows');
  console.log('/admin/no-shows status:', noshows.status, noshows.headers.get('location'));
  
  // Try /api/tax-rules
  const tax = await call('/api/tax-rules');
  console.log('/api/tax-rules status:', tax.status, tax.headers.get('location'));
}

main().catch(console.error);
