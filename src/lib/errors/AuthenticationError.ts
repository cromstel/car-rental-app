import { AppError } from './AppError';
import { ErrorCode } from './codes';

/**
 * Authentication error - 401 Unauthorized (or 429 for rate limiting)
 */
export class AuthenticationError extends AppError {
  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(code, message, { statusCode: code === ErrorCode.RATE_LIMITED ? 429 : 401, details });
    this.name = 'AuthenticationError';
  }
}
