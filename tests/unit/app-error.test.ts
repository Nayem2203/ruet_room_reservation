import { describe, it, expect } from 'vitest'
import { AppError } from '@/backend/errors/app-error'

describe('AppError Suite', () => {
  it('should construct a standard bad request error', () => {
    const error = AppError.badRequest('Invalid room selection')
    expect(error.statusCode).toBe(400)
    expect(error.code).toBe('BAD_REQUEST')
    expect(error.toResponse()).toEqual({
      error: {
        code: 'BAD_REQUEST',
        message: 'Invalid room selection',
      },
    })
  })

  it('should construct a 409 ROOM_TIME_CONFLICT error', () => {
    const error = AppError.roomTimeConflict()
    expect(error.statusCode).toBe(409)
    expect(error.code).toBe('ROOM_TIME_CONFLICT')
    expect(error.message).toContain('already booked')
  })

  it('should construct a validation error with field errors', () => {
    const fieldErrors = { capacity: ['Capacity must be greater than zero'] }
    const error = AppError.validation(fieldErrors)
    expect(error.statusCode).toBe(422)
    expect(error.code).toBe('VALIDATION_ERROR')
    expect(error.toResponse().error.fieldErrors).toEqual(fieldErrors)
  })

  it('should construct unauthenticated and forbidden errors with correct status codes', () => {
    const unauth = AppError.unauthenticated()
    const forbidden = AppError.forbidden()

    expect(unauth.statusCode).toBe(401)
    expect(unauth.code).toBe('UNAUTHENTICATED')

    expect(forbidden.statusCode).toBe(403)
    expect(forbidden.code).toBe('FORBIDDEN')
  })
})
