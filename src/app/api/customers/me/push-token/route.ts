import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSessionOrNull } from '@/lib/auth/require-customer-session';

/**
 * Register (or re-register) a device for push notifications — PRD §6.13,
 * §6.15.
 *
 * **The customer is derived from the session, never from the body.** A
 * request that carried its own `customerId` would let anyone register a
 * device against anybody else's account and receive that person's
 * booking notifications. The only thing the body may carry is the token
 * itself and the platform it came from.
 *
 * The token is unique across the whole table, so registering the same
 * token twice is an upsert rather than a conflict — which is what
 * happens when a customer signs in on a second device, or when the app
 * re-registers on every launch.
 *
 * `platform` is `ANDROID` or `IOS`. The Expo push service routes to
 * both, but the record is kept because Android needs a notification
 * channel id and iOS does not, and because a device that reports an
 * unknown platform is a client bug worth surfacing rather than filing
 * silently.
 */

const pushTokenSchema = z.object({
  token: z
    .string()
    // A real Expo push token is `ExponentPushToken[…]` / `ExpoPushToken[…]`
    // with a long opaque body — well over 40 characters. The floor here
    // is deliberately below that so a future token format is not
    // refused, but well above the length of a hand-typed near-miss.
    .min(24)
    .max(200)
    // Expo push tokens are `ExponentPushToken[…]` (legacy) or
    // `ExpoPushToken[…]`. The shape is checked rather than merely the
    // length, so a nonsense value cannot be filed as a device.
    .regex(/^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$/, {
      message: 'That is not an Expo push token.',
    }),
  platform: z.enum(['ANDROID', 'IOS']),
});

export const POST = async (request: NextRequest) => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const parsed = pushTokenSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { token, platform } = parsed.data;

  // The customer id comes from the session, never from the request body.
  const device = await prisma.pushDevice.upsert({
    where: { token },
    create: { token, platform, customerId: customer.id },
    // A token that was previously registered to somebody else is being
    // re-issued (the customer reinstalled the app on a handset that was
    // signed into another account, or the token rotated). The row moves
    // to the current session's customer rather than being refused —
    // refusing would leave the new owner with a device that silently
    // never receives anything.
    update: { platform, customerId: customer.id },
    select: { id: true, token: true, platform: true, createdAt: true },
  });

  return NextResponse.json({ device });
};

/**
 * Remove a device from push notifications.
 *
 * The body carries only the token to remove; the customer is still the
 * session's, and the delete is additionally scoped to
 * `customerId: customer.id` so that a token that has since been
 * re-registered to a DIFFERENT account (see the upsert above) is left
 * alone — signing out of this account must not stop the new owner's
 * notifications.
 */
const deleteSchema = z.object({
  token: z.string().min(24).max(200),
});

export const DELETE = async (request: NextRequest) => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const removed = await prisma.pushDevice.deleteMany({
    where: { token: parsed.data.token, customerId: customer.id },
  });

  return NextResponse.json({ removed: removed.count });
};
