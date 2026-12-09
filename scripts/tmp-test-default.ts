import 'dotenv/config';
import { prisma } from '../src/lib/db/prisma';
import { staffAuth } from '../src/lib/auth/staff';

const main = async () => {
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@citcar-rentals.com';
  const password = process.env.SEED_ADMIN_PASSWORD ?? '3P!2vs5eqZ%oYY5zP4';

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    console.error('User not found:', email);
    return;
  }
  await prisma.staffAccount.deleteMany({ where: { userId: user.id } });

  const ctx = await staffAuth.$context;
  const passwordHash = await ctx.password.hash(password);

  await prisma.staffAccount.create({
    data: {
      userId: user.id,
      issuer: 'local:credential',
      providerId: 'credential',
      accountId: user.id,
      password: passwordHash,
    },
  });

  try {
    const res = await staffAuth.api.signInEmail({
      body: { email, password },
    });
    console.log('SignIn with issuer "local:credential" result:', res);
  } catch (err) {
    console.error('SignIn with issuer "local:credential" error:', err);
  }

  await prisma.$disconnect();
};

main();
