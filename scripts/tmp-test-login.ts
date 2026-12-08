import 'dotenv/config';
import { prisma } from '../src/lib/db/prisma';
import { staffAuth } from '../src/lib/auth/staff';

const main = async () => {
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@citcar-rentals.com';
  const password = process.env.SEED_ADMIN_PASSWORD ?? '3P!2vs5eqZ%oYY5zP4';

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    console.error('User not found');
    return;
  }

  // Clear existing staff accounts
  await prisma.staffAccount.deleteMany({ where: { userId: user.id } });

  const ctx = await staffAuth.$context;
  const passwordHash = await ctx.password.hash(password);

  // Let's test creating StaffAccount with issuer 'local:credential'
  await prisma.staffAccount.create({
    data: {
      userId: user.id,
      issuer: 'local:credential',
      providerId: 'credential',
      accountId: user.id,
      password: passwordHash,
    },
  });

  console.log('StaffAccount created with issuer: local:credential');

  // Test sign in via staffAuth.api.signInEmail
  try {
    const res = await staffAuth.api.signInEmail({
      body: {
        email,
        password,
      },
    });
    console.log('SignIn result:', res);
  } catch (err) {
    console.error('SignIn error:', err);
  }

  await prisma.$disconnect();
};

main();
