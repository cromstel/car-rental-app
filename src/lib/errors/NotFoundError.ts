import { AppError } from './AppError';
import { ErrorCode } from './codes';

/**
 * Not found error - 404 Not Found
 */
export class NotFoundError extends AppError {
  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(code, message, { statusCode: 404, details });
    this.name = 'NotFoundError';
  }
}
