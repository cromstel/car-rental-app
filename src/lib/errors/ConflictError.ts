import { AppError } from './AppError';
import { ErrorCode } from './codes';

/**
 * Conflict error - 409 Conflict
 */
export class ConflictError extends AppError {
  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(code, message, { statusCode: 409, details });
    this.name = 'ConflictError';
  }
}
