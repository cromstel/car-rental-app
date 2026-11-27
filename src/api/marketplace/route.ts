import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { checkBookingEligibility } from '@/lib/booking/eligibility';
import { handleApiError } from '@/lib/api-error';

/**
 * Fleet Marketplace Integration — PRD §6.12.
 *
 * Generic API/webhook layer for publishing vehicle availability and pricing
 * to external partners. Designed as ready-to-connect infrastructure, not
 * tied to a named integration.
 *
 * Partners can:
 * - Query available vehicles by branch, date range, and vehicle type
 * - Get pricing quotes (base rate, discounts, taxes, fees)
 * - Create bookings that flow through the standard KYC/payment/GPS workflow
 * - Track sourceChannel (Direct vs Marketplace) on created bookings
 */
export const GET = async (request: NextRequest) => {
  try {
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get('branchId');
    const startDateParam = searchParams.get('startDate');
    const endDateParam = searchParams.get('endDate');
    const vehicleTypeId = searchParams.get('vehicleTypeId');

    if (!branchId || !startDateParam || !endDateParam) {
      return NextResponse.json(
        { error: 'branchId, startDate, and endDate are required' },
        { status: 400 },
      );
    }

    // Build availability query parameters
    const params = new URLSearchParams();
    params.append('branchId', branchId);
    params.append('startDate', startDateParam);
    params.append('endDate', endDateParam);
    if (vehicleTypeId) {
      params.append('vehicleTypeId', vehicleTypeId);
    }

    // Use the existing availability endpoint with sourceChannel prefix
    const availabilityRes = await fetch(
      `/api/availability?${params.toString()}`,
      {
        headers: { 'Accept': 'application/json' },
      },
    );

    if (!availabilityRes.ok) {
      return handleApiError(
        new Error('Availability check failed'),
        request.headers.get('x-request-id') ?? 'unknown',
      );
    }

    const availabilityData = await availabilityRes.json();

    return NextResponse.json({
      success: true,
      source: 'marketplace',
      data: availabilityData,
    });
  } catch (error) {
    return handleApiError(error, request.headers.get('x-request-id') ?? 'unknown');
  }
};

export const POST = async (request: NextRequest) => {
  try {
    const body = await request.json();

    if (!body.vehicleId || !body.startDate || !body.endDate || !body.customerId) {
      return NextResponse.json(
        { error: 'vehicleId, startDate, endDate, and customerId are required' },
        { status: 400 },
      );
    }

    const customerSession = await getCustomerSession();
    let eligibilityIssues: any[] = [];

    if (customerSession) {
      const customer = await prisma.customer.findUniqueOrThrow({
        where: { id: customerSession.id },
        include: { corporateProfile: true },
      });

      const startDate = new Date(body.startDate);
      const endDate = new Date(body.endDate);

      eligibilityIssues = checkBookingEligibility({
        verificationStatus: customer.verificationStatus,
        emailVerified: customer.emailVerified,
        phoneVerified: customer.phoneVerified,
        blacklisted: customer.blacklisted,
        licenseExpiry: customer.licenseExpiry,
      }, endDate);

      if (eligibilityIssues.length > 0) {
        return NextResponse.json(
          {
            error: 'Booking not permitted',
            details: { issues: eligibilityIssues },
          },
          { status: 403 },
        );
      }
    }

    const bookingRes = await fetch('/api/bookings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(customerSession ? { 'x-customer-session': customerSession.id } : {}),
      },
      body: JSON.stringify({
        ...body,
        addOns: {
          ...(body.addOns || {}),
          sourceChannel: 'MARKETPLACE',
        },
      }),
    });

    const bookingData = await bookingRes.json().catch(() => ({}));

    if (!bookingRes.ok) {
      return NextResponse.json(
        {
          error: bookingData.error || 'Failed to create marketplace booking',
          code: bookingData.code,
        },
        { status: bookingRes.status },
      );
    }

    return NextResponse.json({
      success: true,
      booking: bookingData.data?.booking,
      quote: bookingData.data?.quote,
      source: 'marketplace',
      message: 'Marketplace booking created - flows through standard KYC/payment/GPS workflow',
    });
  } catch (error) {
    return handleApiError(error, request.headers.get('x-request-id') ?? 'unknown');
  }
};