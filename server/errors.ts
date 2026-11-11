/**
 * Typed application errors. `code` is stable and machine-readable; `message`
 * is safe to show to the user (Arabic). Never put PII or secrets in either.
 */
export const ErrorCodes = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_FAILED: 400,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INSUFFICIENT_CREDITS: 402,
  TRIAL_EXHAUSTED: 402,
  TRIAL_USED: 402,
  TRIAL_BUSY: 429,
  TRIAL_UNAVAILABLE: 503,
  INVALID_TRANSITION: 409,
  ALREADY_PROCESSED: 409,
  CHECKOUT_DISABLED: 503,
  ORDER_EXPIRED: 410,
  AMOUNT_MISMATCH: 422,
  DUPLICATE_REFERENCE: 409,
  INVALID_FILE: 422,
  PROVIDER_UNAVAILABLE: 503,
  KILL_SWITCH: 503,
  BUDGET_EXCEEDED: 503,
  AI_UNAVAILABLE: 503,
  EXPORT_NOT_ALLOWED: 403,
  EXPIRED: 410,
  LIMIT_REACHED: 429,
  PLAN_FAILED: 503,
  PAYMENT_GATEWAY_DISABLED: 503,
  INVALID_SIGNATURE: 401,
  INTERNAL: 500,
} as const

export type ErrorCode = keyof typeof ErrorCodes

export class AppError extends Error {
  readonly code: ErrorCode
  readonly status: number
  readonly details?: Record<string, unknown>

  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(message)
    this.name = "AppError"
    this.code = code
    this.status = ErrorCodes[code]
    this.details = details
  }
}

export function isAppError(e: unknown): e is AppError {
  return e instanceof AppError
}
