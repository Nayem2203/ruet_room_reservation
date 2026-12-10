import { NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { AppError, type ErrorCode } from './app-error'
import { sanitizeErrorMessage } from '@/shared/security/safe-error'

interface PgLikeError {
  code?: string
  message?: string
  constraint?: string
}

function mapPgRaiseException(msg: string): AppError {
  if (msg.includes('ROOM_TIME_CONFLICT') || msg.includes('already booked') || msg.includes('confirmed for this time first') || msg.includes('now blocked')) {
    return AppError.roomTimeConflict(msg.replace(/^ROOM_TIME_CONFLICT:\s*/i, ''))
  }
  if (msg.includes('AUTHORITY_SCOPE_DENIED') || msg.includes('not authorized') || msg.includes('not allowed')) {
    return AppError.forbidden(msg.replace(/^AUTHORITY_SCOPE_DENIED:\s*/i, ''), 'AUTHORITY_SCOPE_DENIED')
  }
  if (msg.includes('ORGANIZATION_NOT_VERIFIED')) {
    return AppError.forbidden(msg.replace(/^ORGANIZATION_NOT_VERIFIED:\s*/i, ''), 'ORGANIZATION_NOT_VERIFIED')
  }
  if (msg.includes('BOOKING_PERMISSION_REQUIRED')) {
    return AppError.forbidden(msg.replace(/^BOOKING_PERMISSION_REQUIRED:\s*/i, ''), 'BOOKING_PERMISSION_REQUIRED')
  }
  if (msg.includes('not found')) {
    return AppError.notFound(msg)
  }
  if (msg.includes('Please sign in')) {
    return AppError.unauthenticated(msg)
  }
  return AppError.badRequest(sanitizeErrorMessage(msg))
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AppError) {
    return NextResponse.json(err.toResponse(), { status: err.statusCode })
  }

  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {}
    for (const issue of err.issues) {
      const key = issue.path.join('.') || 'form'
      if (!fieldErrors[key]) fieldErrors[key] = []
      fieldErrors[key].push(issue.message)
    }
    return NextResponse.json(AppError.validation(fieldErrors).toResponse(), { status: 422 })
  }

  const pgErr = err as PgLikeError | null
  if (pgErr && typeof pgErr === 'object' && typeof pgErr.code === 'string') {
    if (pgErr.code === '23P01') {
      return NextResponse.json(AppError.roomTimeConflict().toResponse(), { status: 409 })
    }
    if (pgErr.code === '23505') {
      return NextResponse.json(
        AppError.conflict('A record with this unique identifier already exists.').toResponse(),
        { status: 409 }
      )
    }
    if (pgErr.code === '23503') {
      return NextResponse.json(
        AppError.badRequest('Referenced record does not exist or cannot be modified.').toResponse(),
        { status: 400 }
      )
    }
    if (pgErr.code === 'P0001' && pgErr.message) {
      const mapped = mapPgRaiseException(pgErr.message)
      return NextResponse.json(mapped.toResponse(), { status: mapped.statusCode })
    }
  }

  const safeMsg = sanitizeErrorMessage(err)
  const fallbackCode: ErrorCode = 'INTERNAL_SERVER_ERROR'
  return NextResponse.json(
    {
      error: {
        code: fallbackCode,
        message: safeMsg,
      },
    },
    { status: 500 }
  )
}
