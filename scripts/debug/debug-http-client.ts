import 'dotenv/config';
import { prisma } from '../src/lib/db/prisma';

const BASE = 'http://localhost:3030';

async function main() {
  const email = `debug-http-${Date.now()}@test.local`;
  const password = 'TestPassword123!';
  const phone = `+233${Math.floor(Math.random() * 900000000 + 100000000)}`;

  // Step 1: Sign up via registration API route instead of direct better-auth
  console.log('1. Signing up via /api/customers/register...');
  const signUp = await fetch(`${BASE}/api/customers/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: BASE,
    },
    body: JSON.stringify({
      email,
      password,
      fullName: 'Debug HTTP',
      dateOfBirth: '2000-01-01',
      phone,
      residentialAddress: '1 Test Road, Accra',
      ghanaPostGpsCode: 'GA-000-0001',
      idType: 'GHANA_CARD',
      idNumber: `DEBUG-HTTP-${Date.now()}`,
      licenseNumber: `DL-DEBUG-HTTP-${Date.now()}`,
      licenseExpiry: '2030-01-01',
      accountType: 'INDIVIDUAL',
      emergencyContactName: 'Test Contact',
      emergencyContactPhone: '+233555987654',
      emergencyContactRelation: 'Friend',
      turnstileToken: 'bypass',
    }),
  });
  console.log('SignUp status:', signUp.status);
  const signUpData = await signUp.json();
  console.log('SignUp data:', JSON.stringify(signUpData, null, 2));
  if (!signUp.ok) {
    process.exit(1);
  }
  const userId =
    signUpData.user?.id || (await prisma.customer.findUnique({ where: { email } }))?.id;
  console.log('SignUp user ID:', userId);

  // Step 2: Update verification
  console.log('2. Updating verification...');
  if (!userId) {
    console.log('No user ID found, skipping verification update');
    process.exit(1);
  }
  await prisma.customer.update({
    where: { id: userId },
    data: { emailVerified: true, verificationStatus: 'VERIFIED' },
  });

  // Step 3: Sign in with cookie jar
  console.log('3. Signing in with cookie jar...');
  const jar = new Map<string, string>();

  const cookieHeader = () =>
    [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ');

  const signIn = await fetch(`${BASE}/api/auth/customer/sign-in/email`, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
      Origin: BASE,
      ...(jar.size ? { Cookie: cookieHeader() } : {}),
    },
    body: JSON.stringify({ email, password }),
  });
  console.log('SignIn status:', signIn.status);
  console.log('SignIn set-cookie:', signIn.headers.getSetCookie?.());

  signIn.headers.getSetCookie?.().forEach((raw) => {
    const [pair] = raw.split(';');
    const index = pair.indexOf('=');
    jar.set(pair.slice(0, index), pair.slice(index + 1));
  });

  console.log('Jar after signIn:', [...jar.entries()]);

  // Step 4: Call loyalty endpoint
  console.log('4. Calling loyalty endpoint...');
  const loyalty = await fetch(`${BASE}/api/customers/me/loyalty`, {
    method: 'GET',
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
      Origin: BASE,
      ...(jar.size ? { Cookie: cookieHeader() } : {}),
    },
  });
  console.log('Loyalty status:', loyalty.status);
  const loyaltyData = await loyalty.json();
  console.log('Loyalty data:', JSON.stringify(loyaltyData, null, 2));
}

main().catch(console.error);
