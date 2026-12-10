export type ErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'ROOM_TIME_CONFLICT'
  | 'VALIDATION_ERROR'
  | 'INTERNAL_SERVER_ERROR'
  | 'EMAIL_NOT_CONFIRMED'
  | 'INSTITUTIONAL_VERIFICATION_REQUIRED'
  | 'ORGANIZATION_NOT_VERIFIED'
  | 'MEMBERSHIP_NOT_ACTIVE'
  | 'BOOKING_PERMISSION_REQUIRED'
  | 'AUTHORITY_SCOPE_DENIED'
  | 'RATE_LIMITED'

export interface ApiErrorResponse {
  error: {
    code: ErrorCode
    message: string
    fieldErrors?: Record<string, string[]>
  }
}

export class AppError extends Error {
  public readonly code: ErrorCode
  public readonly statusCode: number
  public readonly fieldErrors?: Record<string, string[]>

  constructor(
    message: string,
    code: ErrorCode = 'BAD_REQUEST',
    statusCode: number = 400,
    fieldErrors?: Record<string, string[]>
  ) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.statusCode = statusCode
    this.fieldErrors = fieldErrors
  }

  static badRequest(message: string, fieldErrors?: Record<string, string[]>) {
    return new AppError(message, 'BAD_REQUEST', 400, fieldErrors)
  }

  static unauthenticated(message = 'Authentication required') {
    return new AppError(message, 'UNAUTHENTICATED', 401)
  }

  static forbidden(
    message = 'Access denied: insufficient permissions or scope',
    code: ErrorCode = 'FORBIDDEN'
  ) {
    return new AppError(message, code, 403)
  }

  static notFound(message = 'Resource not found') {
    return new AppError(message, 'NOT_FOUND', 404)
  }

  static conflict(message: string, code: ErrorCode = 'CONFLICT') {
    return new AppError(message, code, 409)
  }

  static roomTimeConflict(message = 'The requested room is already booked for this time interval') {
    return new AppError(message, 'ROOM_TIME_CONFLICT', 409)
  }

  static validation(fieldErrors: Record<string, string[]>, message = 'Validation failed') {
    return new AppError(message, 'VALIDATION_ERROR', 422, fieldErrors)
  }

  static rateLimited(message = 'Too many requests. Please wait a moment and try again.') {
    return new AppError(message, 'RATE_LIMITED', 429)
  }

  static internal(message = 'Internal server error occurred') {
    return new AppError(message, 'INTERNAL_SERVER_ERROR', 500)
  }

  toResponse(): ApiErrorResponse {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.fieldErrors ? { fieldErrors: this.fieldErrors } : {}),
      },
    }
  }
}
