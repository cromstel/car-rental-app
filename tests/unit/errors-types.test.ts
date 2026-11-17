import { describe, it, expect } from 'vitest';

import {
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  ExternalServiceError,
  InternalError,
  ErrorCode,
  isAppError,
  isOperationalError,
  errorToResponse,
} from '@/lib/errors';

describe('Error Types', () => {
  describe('AppError', () => {
    it('creates an error with code, message, and statusCode', () => {
      const error = new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid input');
      expect(error.code).toBe(ErrorCode.VALIDATION_FAILED);
      expect(error.message).toBe('Invalid input');
      expect(error.statusCode).toBe(400);
      expect(error.isOperational).toBe(true);
      expect(error.name).toBe('AppError');
    });

    it('uses default status code based on error code', () => {
      expect(new AppError(ErrorCode.RATE_LIMITED, 'Too many').statusCode).toBe(429);
      expect(new AppError(ErrorCode.SESSION_EXPIRED, 'Expired').statusCode).toBe(401);
      expect(new AppError(ErrorCode.FORBIDDEN, 'Forbidden').statusCode).toBe(403);
      expect(new AppError(ErrorCode.VEHICLE_NOT_FOUND, 'Not found').statusCode).toBe(404);
      expect(new AppError(ErrorCode.RESOURCE_CONFLICT, 'Conflict').statusCode).toBe(409);
      expect(new AppError(ErrorCode.PAYMENT_FAILED, 'Failed').statusCode).toBe(502);
      expect(new AppError(ErrorCode.INTERNAL_ERROR, 'Internal').statusCode).toBe(500);
      expect(new AppError(ErrorCode.NOT_IMPLEMENTED, 'Not impl').statusCode).toBe(501);
    });

    it('includes details when provided', () => {
      const error = new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid', {
        details: { field: 'email' },
      });
      expect(error.details).toEqual({ field: 'email' });
    });

    it('serializes to JSON correctly', () => {
      const error = new AppError(ErrorCode.VEHICLE_NOT_FOUND, 'Vehicle not found');
      const json = error.toJSON();
      expect(json.code).toBe(ErrorCode.VEHICLE_NOT_FOUND);
      expect(json.message).toBe('Vehicle not found');
      expect(json.statusCode).toBe(404);
    });
  });

  describe('Specialized Errors', () => {
    it('ValidationError uses 400 status', () => {
      const error = new ValidationError('Invalid email', { field: 'email' });
      expect(error.statusCode).toBe(400);
      expect(error.code).toBe(ErrorCode.VALIDATION_FAILED);
      expect(error.details).toEqual({ field: 'email' });
    });

    it('AuthenticationError uses 401 status', () => {
      const error = new AuthenticationError(ErrorCode.INVALID_CREDENTIALS, 'Invalid credentials');
      expect(error.statusCode).toBe(401);
      expect(error.code).toBe(ErrorCode.INVALID_CREDENTIALS);
    });

    it('AuthenticationError for RATE_LIMITED uses 429', () => {
      const error = new AuthenticationError(ErrorCode.RATE_LIMITED, 'Too many attempts');
      expect(error.statusCode).toBe(429);
    });

    it('AuthorizationError uses 403 status', () => {
      const error = new AuthorizationError(ErrorCode.INSUFFICIENT_ROLE, 'Forbidden');
      expect(error.statusCode).toBe(403);
    });

    it('NotFoundError uses 404 status', () => {
      const error = new NotFoundError(ErrorCode.VEHICLE_NOT_FOUND, 'Vehicle not found');
      expect(error.statusCode).toBe(404);
    });

    it('ConflictError uses 409 status', () => {
      const error = new ConflictError(ErrorCode.RESOURCE_CONFLICT, 'Already exists');
      expect(error.statusCode).toBe(409);
    });

    it('ExternalServiceError uses 502 status', () => {
      const error = new ExternalServiceError(ErrorCode.PAYSTACK_ERROR, 'Payment failed');
      expect(error.statusCode).toBe(502);
      expect(error.isOperational).toBe(true);
    });

    it('InternalError uses 500 status and is not operational', () => {
      const error = new InternalError('Unexpected error');
      expect(error.statusCode).toBe(500);
      expect(error.isOperational).toBe(false);
    });
  });

  describe('Guards and Helpers', () => {
    it('isAppError returns true for AppError instances', () => {
      const error = new AppError(ErrorCode.INTERNAL_ERROR, 'Internal');
      expect(isAppError(error)).toBe(true);
    });

    it('isAppError returns false for regular Errors', () => {
      expect(isAppError(new Error('Regular'))).toBe(false);
      expect(isAppError(null)).toBe(false);
      expect(isAppError(undefined)).toBe(false);
    });

    it('isOperationalError returns true for operational AppErrors', () => {
      const error = new AppError(ErrorCode.VEHICLE_NOT_FOUND, 'Not found');
      expect(isOperationalError(error)).toBe(true);
    });

    it('isOperationalError returns false for non-operational AppErrors', () => {
      const error = new InternalError('Unexpected');
      expect(isOperationalError(error)).toBe(false);
    });

    it('errorToResponse converts AppError to response object', () => {
      const error = new AppError(ErrorCode.VEHICLE_NOT_FOUND, 'Vehicle not found');
      const response = errorToResponse(error);
      expect(response.code).toBe(ErrorCode.VEHICLE_NOT_FOUND);
      expect(response.message).toBe('Vehicle not found');
      expect(response.statusCode).toBe(404);
    });

    it('errorToResponse handles non-AppError gracefully', () => {
      const response = errorToResponse(new Error('Something broke'));
      expect(response.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(response.statusCode).toBe(500);
    });

    it('errorToResponse handles null/undefined', () => {
      const response = errorToResponse(null);
      expect(response.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(response.statusCode).toBe(500);
    });
  });
});
