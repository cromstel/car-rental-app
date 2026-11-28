import { AppError } from './AppError';
import { ErrorCode } from './codes';

/**
 * Authorization error - 403 Forbidden
 */
export class AuthorizationError extends AppError {
  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(code, message, { statusCode: 403, details });
    this.name = 'AuthorizationError';
  }
}
