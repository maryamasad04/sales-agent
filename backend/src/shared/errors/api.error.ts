/**
 * Application API Error matching Document 03 §8.2 error catalogue.
 */
export enum ApiErrorCode {
  VALIDATION_FAILED = 'VALIDATION_FAILED',
  UNAUTHENTICATED = 'UNAUTHENTICATED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  CONFLICT = 'CONFLICT',
  DUPLICATE_RESOURCE = 'DUPLICATE_RESOURCE',
  DUPLICATE_SOURCE_TRANSACTION = 'DUPLICATE_SOURCE_TRANSACTION',
  TARGET_NOT_CONFIGURED = 'TARGET_NOT_CONFIGURED',
  POOL_BASIS_NOT_CONFIGURED = 'POOL_BASIS_NOT_CONFIGURED',
  ALLOCATION_NOT_RECONCILED = 'ALLOCATION_NOT_RECONCILED',
  PERIOD_LOCKED = 'PERIOD_LOCKED',
  REASON_REQUIRED = 'REASON_REQUIRED',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
}

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode | string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: ApiErrorCode | string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  static badRequest(message: string, code: ApiErrorCode | string = ApiErrorCode.VALIDATION_FAILED, details?: unknown): ApiError {
    return new ApiError(400, code, message, details);
  }

  static unauthorized(message: string = 'Authentication required', code: ApiErrorCode | string = ApiErrorCode.UNAUTHENTICATED, details?: unknown): ApiError {
    return new ApiError(401, code, message, details);
  }

  static forbidden(message: string = 'Access denied', code: ApiErrorCode | string = ApiErrorCode.FORBIDDEN, details?: unknown): ApiError {
    return new ApiError(403, code, message, details);
  }

  static notFound(message: string, code: ApiErrorCode | string = ApiErrorCode.NOT_FOUND, details?: unknown): ApiError {
    return new ApiError(404, code, message, details);
  }

  static conflict(message: string, code: ApiErrorCode | string = ApiErrorCode.CONFLICT, details?: unknown): ApiError {
    return new ApiError(409, code, message, details);
  }

  static unprocessable(message: string, code: ApiErrorCode | string, details?: unknown): ApiError {
    return new ApiError(422, code, message, details);
  }

  static internal(message: string = 'Internal server error'): ApiError {
    return new ApiError(500, ApiErrorCode.INTERNAL_SERVER_ERROR, message);
  }
}
