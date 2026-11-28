import { AppError } from './AppError';
import { ErrorCode } from './codes';

/**
 * Internal server error - 500 Internal Server Error
 */
export class InternalError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(ErrorCode.INTERNAL_ERROR, message, { statusCode: 500, details, isOperational: false });
    this.name = 'InternalError';
  }
}
