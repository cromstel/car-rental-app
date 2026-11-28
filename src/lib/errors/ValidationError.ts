import { AppError } from './AppError';
import { ErrorCode } from './codes';

/**
 * Validation error - 400 Bad Request
 */
export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(ErrorCode.VALIDATION_FAILED, message, { statusCode: 400, details });
    this.name = 'ValidationError';
  }
}
