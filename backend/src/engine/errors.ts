/**
 * Error codes defined by Document 03 §8.2 and Document 02 §5.1, §11
 */
export enum CalculationErrorCode {
  TARGET_NOT_CONFIGURED = 'TARGET_NOT_CONFIGURED',
  POOL_BASIS_NOT_CONFIGURED = 'POOL_BASIS_NOT_CONFIGURED',
  ALLOCATION_NOT_RECONCILED = 'ALLOCATION_NOT_RECONCILED',
  INVALID_INPUT = 'INVALID_INPUT',
  UNSUPPORTED_BUSINESS_RULE = 'UNSUPPORTED_BUSINESS_RULE',
  NEGATIVE_POOL_PRODUCED = 'NEGATIVE_POOL_PRODUCED',
  REASON_REQUIRED = 'REASON_REQUIRED',
}

export class CalculationError extends Error {
  public readonly code: CalculationErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(code: CalculationErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'CalculationError';
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, CalculationError.prototype);
  }
}
