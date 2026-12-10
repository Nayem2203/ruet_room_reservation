import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { campusDateKey, campusToIso, checkBookingWindow } from '@/shared/booking/utils'

const room = {
  capacity: 50,
  min_duration_minutes: 30,
  max_duration_minutes: 240,
  advance_booking_days: 30,
  buffer_before_minutes: 15,
  buffer_after_minutes: 15,
}

const now = new Date('2026-11-01T00:00:00Z')

function check(overrides: Partial<Parameters<typeof checkBookingWindow>[0]> = {}) {
  return checkBookingWindow({
    startIso: campusToIso('2026-11-10', '10:00'),
    endIso: campusToIso('2026-11-10', '12:00'),
    attendees: 20,
    room,
    busy: [],
    now,
    ...overrides,
  })
}

describe('campus time helpers', () => {
  it('converts campus local time (UTC+6) to UTC', () => {
    expect(campusToIso('2026-11-10', '10:00')).toBe('2026-11-10T04:00:00.000Z')
  })

  it('derives the campus date for late-evening UTC instants', () => {
    expect(campusDateKey('2026-11-10T19:00:00Z')).toBe('2026-11-11')
  })
})

describe('checkBookingWindow', () => {
  it('accepts a valid window', () => {
    expect(check()).toBeNull()
  })

  it('rejects end before start', () => {
    expect(check({ endIso: campusToIso('2026-11-10', '09:00') })).toMatch(/after start/)
  })

  it('rejects past start times', () => {
    expect(check({ now: new Date('2026-11-11T00:00:00Z') })).toMatch(/future/)
  })

  it('enforces min and max duration', () => {
    expect(check({ endIso: campusToIso('2026-11-10', '10:15') })).toMatch(/Minimum/)
    expect(check({ endIso: campusToIso('2026-11-10', '15:00') })).toMatch(/Maximum/)
  })

  it('enforces the advance booking window', () => {
    expect(
      check({
        startIso: campusToIso('2026-12-20', '10:00'),
        endIso: campusToIso('2026-12-20', '11:00'),
      })
    ).toMatch(/days ahead/)
  })

  it('enforces capacity', () => {
    expect(check({ attendees: 51 })).toMatch(/Capacity/)
    expect(check({ attendees: 0 })).toMatch(/attendees/)
  })

  it('rejects overlap with a confirmed booking, including buffers', () => {
    const busy = [
      {
        kind: 'booked' as const,
        start_at: campusToIso('2026-11-10', '12:10'),
        end_at: campusToIso('2026-11-10', '13:00'),
      },
    ]
    expect(check({ busy })).toMatch(/overlaps/)
  })

  it('allows a booking that clears the buffer', () => {
    const busy = [
      {
        kind: 'booked' as const,
        start_at: campusToIso('2026-11-10', '12:15'),
        end_at: campusToIso('2026-11-10', '13:00'),
      },
    ]
    expect(check({ busy })).toBeNull()
  })

  it('rejects overlap with a maintenance block', () => {
    const busy = [
      {
        kind: 'blocked' as const,
        label: 'Maintenance',
        start_at: campusToIso('2026-11-10', '11:00'),
        end_at: campusToIso('2026-11-10', '14:00'),
      },
    ]
    expect(check({ busy })).toMatch(/Maintenance/)
  })
})

describe('PostgreSQL booking engine migration', () => {
  const sql = readFileSync(
    join(process.cwd(), 'db/migrations/20261027000008_booking_engine.sql'),
    'utf8'
  )

  const rlsSql = readFileSync(
    join(process.cwd(), 'db/migrations/20261027000007_row_level_security.sql'),
    'utf8'
  )

  it('does not allow direct client INSERT/UPDATE policies on booking_requests', () => {
    expect(rlsSql).toMatch(/ON public\.booking_requests\s+FOR SELECT/i)
    expect(rlsSql).not.toMatch(/ON public\.booking_requests\s+FOR INSERT/i)
    expect(rlsSql).not.toMatch(/ON public\.booking_requests\s+FOR UPDATE/i)
  })

  it('locks the request row and handles exclusion violations on final approval', () => {
    expect(sql).toMatch(/FOR UPDATE/)
    expect(sql).toMatch(/exclusion_violation/)
    expect(sql).toMatch(/ROOM_TIME_CONFLICT/)
  })

  it('re-checks blocks and conflicts at approval time', () => {
    const decide = sql.slice(sql.indexOf('FUNCTION public.decide_booking_request'))
    expect(decide).toMatch(/room_blocks/)
    expect(decide).toMatch(/confirmed_bookings/)
  })

  it('supports draft submission and time updates on resubmission', () => {
    expect(sql).toMatch(/FUNCTION public\.submit_booking_draft/)
    expect(sql).toMatch(/FUNCTION public\.resubmit_booking_request/)
  })

  it('verifies organization authorization on the server', () => {
    expect(sql).toMatch(/can_apply_for_bookings = TRUE/)
    expect(sql).toMatch(/verification_status = 'verified'/)
  })
})
