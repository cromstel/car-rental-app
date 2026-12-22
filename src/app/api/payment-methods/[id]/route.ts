import { NextResponse, type NextRequest } from 'next/server';
import { getCustomerSessionOrNull } from '@/lib/auth/require-customer-session';

// Matches demo store in route.ts
const demoMomoStore = new Map<
  string,
  Array<{
    id: string;
    provider: 'MTN' | 'AIRTELTIGO' | 'TELECEL';
    number: string;
    isDefault: boolean;
  }>
>();

export const DELETE = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  }

  const { id } = await params;
  const existing = demoMomoStore.get(customer.id) ?? [];
  const filtered = existing.filter((m) => m.id !== id);
  demoMomoStore.set(customer.id, filtered);

  return NextResponse.json({ success: true });
};
