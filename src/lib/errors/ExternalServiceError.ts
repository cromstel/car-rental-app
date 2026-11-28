import { AppError } from './AppError';
import { ErrorCode } from './codes';

/**
 * External service error - 502 Bad Gateway
 */
export class ExternalServiceError extends AppError {
  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(code, message, { statusCode: 502, details, isOperational: true });
    this.name = 'ExternalServiceError';
  }
}
