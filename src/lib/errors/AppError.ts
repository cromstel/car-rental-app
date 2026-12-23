import { ErrorCode, getDefaultStatusCode } from './codes';

/**
 * Base application error class with standardized HTTP status codes,
 * error codes, and structured error responses.
 */
export class AppError extends Error {
  public readonly code: ErrorCode;

  public readonly statusCode: number;

  public readonly details?: Record<string, unknown>;

  public readonly isOperational: boolean;

  constructor(
    code: ErrorCode,
    message: string,
    options: {
      statusCode?: number;
      details?: Record<string, unknown>;
      isOperational?: boolean;
    } = {},
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = options.statusCode ?? getDefaultStatusCode(code);
    this.details = options.details;
    this.isOperational = options.isOperational ?? true;
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      details: this.details,
    };
  }
}
