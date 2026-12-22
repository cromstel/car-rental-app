import { NextResponse, type NextRequest } from 'next/server';
import { getCustomerSessionOrNull } from '@/lib/auth/require-customer-session';
import { z } from 'zod';
import { getLogger } from '@/lib/logger';

// In-memory or simulated store for demo customer MoMo accounts if not in DB yet
// In a full production deployment this would be persisted in a SavedMomo Prisma model.
// For now, we return standard structure matching usePaymentMethods expectations.

const addMomoSchema = z.object({
  provider: z.enum(['MTN', 'AIRTELTIGO', 'TELECEL']),
  number: z.string().min(9, 'Valid phone number required'),
});

// Mock persistent map per session for demo functionality
const demoMomoStore = new Map<
  string,
  Array<{
    id: string;
    provider: 'MTN' | 'AIRTELTIGO' | 'TELECEL';
    number: string;
    isDefault: boolean;
  }>
>();

export const GET = async () => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'Please sign in to see payment methods.' }, { status: 401 });
  }

  const momo = demoMomoStore.get(customer.id) ?? [];
  return NextResponse.json({ cards: [], momo });
};

export const POST = async (request: NextRequest) => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = addMomoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { provider, number } = parsed.data;
    const existing = demoMomoStore.get(customer.id) ?? [];

    const newMethod = {
      id: `momo_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      provider,
      number,
      isDefault: existing.length === 0,
    };

    existing.push(newMethod);
    demoMomoStore.set(customer.id, existing);

    return NextResponse.json({ success: true, momo: newMethod }, { status: 201 });
  } catch (error: unknown) {
    const err = error as Error & { message: string };
    const logger = getLogger();
    logger.error({ error: err.message, context: 'Add payment method error' });
    return NextResponse.json(
      { error: err.message || 'Failed to add payment method' },
      { status: 500 },
    );
  }
};
