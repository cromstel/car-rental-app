import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { requireStaffSession } from '@/lib/auth/require-staff-session';
import { createBooking } from '@/lib/booking/create-booking';
import { paymentMethodSchema, type PaymentMethodName } from '@/types/payment';
import { getLogger } from '@/lib/logger';

interface PosBookingBody {
  customerEmail?: string;
  customerFirstName?: string;
  customerLastName?: string;
  customerPhone?: string;
  vehicleId?: string;
  pickupBranchId?: string;
  dropoffBranchId?: string;
  startDate?: string;
  endDate?: string;
  paymentMethod?: string;
  amountReceived?: string;
}

export async function POST(req: Request) {
  try {
    const staff = await requireStaffSession();
    if (!staff) {
      return NextResponse.json({ error: 'Unauthorized staff session' }, { status: 401 });
    }

    const body = (await req.json()) as PosBookingBody;
    const {
      customerEmail,
      customerFirstName,
      customerLastName,
      customerPhone,
      vehicleId,
      pickupBranchId,
      dropoffBranchId,
      startDate,
      endDate,
      paymentMethod,
      amountReceived,
    } = body;

    if (
      !customerEmail ||
      !customerFirstName ||
      !customerLastName ||
      !vehicleId ||
      !pickupBranchId ||
      !dropoffBranchId ||
      !startDate ||
      !endDate
    ) {
      return NextResponse.json(
        { error: 'Missing required booking fields (including First and Last name)' },
        { status: 400 },
      );
    }

    const parsedAmount = Number(amountReceived);
    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
      return NextResponse.json({ error: 'Invalid payment amount received' }, { status: 400 });
    }

    const fullName = `${customerFirstName.trim()} ${customerLastName.trim()}`;

    // 1. Find or create customer account for walk-in with separate first and last name
    let customer = await prisma.customer.findUnique({
      where: { email: customerEmail.toLowerCase() },
    });

    if (!customer) {
      // Auto-register walk-in customer with verified status for counter booking
      customer = await prisma.customer.create({
        data: {
          email: customerEmail.toLowerCase(),
          fullName,
          firstName: customerFirstName.trim(),
          lastName: customerLastName.trim(),
          phone: customerPhone || '',
          dateOfBirth: new Date('1990-01-01'), // Default temporary DOB for walk-in counter registration
          emailVerified: true,
          verificationStatus: 'VERIFIED',
          accountType: 'PRIVATE',
        },
      });
    } else {
      // Update customer name if provided and different
      customer = await prisma.customer.update({
        where: { id: customer.id },
        data: {
          fullName,
          firstName: customerFirstName.trim(),
          lastName: customerLastName.trim(),
          phone: customerPhone || customer.phone,
        },
      });
    }

    // Validate and default payment method
    const resolvedPaymentMethod: PaymentMethodName = paymentMethodSchema.parse(
      paymentMethod || 'CASH',
    );

    // 2. Execute standard booking creation with validation rules
    const result = await createBooking({
      customerId: customer.id,
      vehicleId,
      pickupBranchId,
      dropoffBranchId,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      paymentMethod: resolvedPaymentMethod,
      gpsConsentAcceptedAt: new Date(), // Staff secured consent at desk
      sourceChannel: 'DIRECT',
    });

    // 3. Record immediate payment via POS & tie to staff ID for audit trail
    await prisma.payment.create({
      data: {
        bookingId: result.booking.id,
        amountGhs: parsedAmount > 0 ? parsedAmount : result.quote.totalGhs,
        method: resolvedPaymentMethod,
        status: 'COMPLETED',
        paystackReference: `POS-STAFF-${staff.id}-${Date.now()}`,
      },
    });

    // 4. Update booking status to CONFIRMED
    const confirmedBooking = await prisma.booking.update({
      where: { id: result.booking.id },
      data: { status: 'CONFIRMED' },
    });

    // 5. Update vehicle status to BOOKED
    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { status: 'BOOKED' },
    });

    return NextResponse.json({
      success: true,
      booking: confirmedBooking,
      quote: result.quote,
    });
  } catch (error: unknown) {
    const logger = getLogger();
    const err = error as Error & { message: string };
    logger.error({ error: err.message, context: 'POS Booking error' });
    return NextResponse.json(
      { error: err.message || 'Internal server error while creating POS booking' },
      { status: 500 },
    );
  }
}
