import { NextResponse } from 'next/server';
import { ErrorCode, errorToResponse, isAppError } from '@/lib/errors';

/**
 * Standardized API error response helper — ensures consistent error envelope
 * across all routes. Used by calling `handleApiError(error)` in catch blocks.
 */

export interface ApiErrorResponse {
  code: string;
  message: string;
  statusCode: number;
  details?: Record<string, unknown>;
  requestId?: string;
}

export function createErrorResponse(
  error: unknown,
  requestId?: string,
): NextResponse<ApiErrorResponse> {
  const { code, message, statusCode, details } = errorToResponse(error);
  return NextResponse.json(
    { code, message, statusCode, details, requestId },
    { status: statusCode },
  );
}

export function createSuccessResponse<T>(
  data: T,
  options: { status?: number; requestId?: string } = {},
): NextResponse<{ data: T; requestId?: string }> {
  return NextResponse.json(
    { data, requestId: options.requestId },
    { status: options.status ?? 200 },
  );
}

export function handleApiError(error: unknown, requestId?: string): NextResponse<ApiErrorResponse> {
  if (isAppError(error)) {
    return createErrorResponse(error, requestId);
  }

  // Handle Zod validation errors
  if (error && typeof error === 'object' && 'issues' in error) {
    const zodError = error as { issues: Array<{ path: (string | number)[]; message: string }> };
    return NextResponse.json(
      {
        code: ErrorCode.VALIDATION_FAILED,
        message: 'Validation failed',
        statusCode: 400,
        details: {
          issues: zodError.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
        requestId,
      },
      { status: 400 },
    );
  }

  // Handle Prisma errors
  if (error && typeof error === 'object' && 'code' in error) {
    const prismaError = error as { code: string; meta?: Record<string, unknown> };
    if (prismaError.code === 'P2002') {
      // Unique constraint violation
      const field = (prismaError.meta?.target as string[])?.join(', ') ?? 'field';
      return NextResponse.json(
        {
          code: ErrorCode.RESOURCE_CONFLICT,
          message: `A record with this ${field} already exists`,
          statusCode: 409,
          details: { field, prismaCode: prismaError.code },
          requestId,
        },
        { status: 409 },
      );
    }
    if (prismaError.code === 'P2025') {
      // Record not found
      return NextResponse.json(
        {
          code: ErrorCode.RESOURCE_NOT_FOUND,
          message: 'Record not found',
          statusCode: 404,
          details: { prismaCode: prismaError.code },
          requestId,
        },
        { status: 404 },
      );
    }
  }

  // Default internal error
  // eslint-disable-next-line no-console -- intentional error logging
  console.error('Unhandled API error:', error);
  return createErrorResponse(new Error('Internal server error'), requestId);
}

/**
 * Wrapper for API route handlers that ensures:
 * 1. Consistent error responses
 * 2. Request ID propagation
 * 3. Proper error logging
 */
export function withApiHandler<T>(
  handler: (request: Request, context?: unknown) => Promise<NextResponse<T>>,
  options: { requestIdHeader?: string } = {},
) {
  return async (
    request: Request,
    context?: unknown,
  ): Promise<NextResponse<T | ApiErrorResponse>> => {
    const requestId =
      request.headers.get(options.requestIdHeader ?? 'x-request-id') ?? crypto.randomUUID();

    try {
      const response = await handler(request, context);
      // Add request ID to successful responses if not present
      if (!response.headers.has('x-request-id')) {
        const newResponse = new NextResponse(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
        });
        newResponse.headers.set('x-request-id', requestId);
        return newResponse as NextResponse<T | ApiErrorResponse>;
      }
      return response as NextResponse<T | ApiErrorResponse>;
    } catch (error) {
      return handleApiError(error, requestId);
    }
  };
}
