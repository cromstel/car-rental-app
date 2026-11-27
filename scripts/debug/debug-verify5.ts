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
  
  // Check session to see mfaEnabled
  const sessionCheck = await call('/api/auth/staff/get-session?disableCookieCache=true');
  console.log('Session check status:', sessionCheck.status);
  console.log('Session check body:', await sessionCheck.text());
  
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
  
  // Now try /admin/tax (admin route)
  const adminTax = await call('/admin/tax');
  console.log('/admin/tax status:', adminTax.status, adminTax.headers.get('location'));
  
  // Now try /admin/invoices
  const adminInvoices = await call('/admin/invoices');
  console.log('/admin/invoices status:', adminInvoices.status, adminInvoices.headers.get('location'));
  
  // Now try /admin/pricing
  const adminPricing = await call('/admin/pricing');
  console.log('/admin/pricing status:', adminPricing.status, adminPricing.headers.get('location'));
}

main().catch(console.error);
