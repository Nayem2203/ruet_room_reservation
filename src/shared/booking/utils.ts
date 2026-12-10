export const CAMPUS_TZ = 'Asia/Dhaka'

export interface RoomSummary {
  id: string
  room_code: string
  name: string
  description: string | null
  room_type: string
  building: string
  floor: string
  capacity: number
  booking_enabled: boolean
  min_duration_minutes: number
  max_duration_minutes: number
  buffer_before_minutes: number
  buffer_after_minutes: number
  advance_booking_days: number
  cancellation_policy: string | null
  facility_units: {
    name: string
    unit_type: string
    department_id?: string | null
    departments?: { id?: string; name?: string; code?: string } | null
  } | null
}

export interface BusySlot {
  start_at: string
  end_at: string
  kind: 'booked' | 'blocked'
  label?: string
}

export const ROOM_TYPE_LABELS: Record<string, string> = {
  classroom: 'Classroom',
  seminar_room: 'Seminar room',
  conference_room: 'Conference room',
  exam_hall: 'Exam hall',
  laboratory: 'Laboratory',
  jury_room: 'Jury room',
  auditorium: 'Auditorium',
  event_space: 'Event space',
  other: 'Other',
}

export type RequestStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'changes_requested'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'completed'

export const STATUS_META: Record<
  RequestStatus,
  { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }
> = {
  draft: { label: 'Draft', variant: 'neutral' },
  submitted: { label: 'Submitted', variant: 'info' },
  under_review: { label: 'Under review', variant: 'info' },
  changes_requested: { label: 'Changes requested', variant: 'warning' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'danger' },
  cancelled: { label: 'Cancelled', variant: 'neutral' },
  completed: { label: 'Completed', variant: 'neutral' },
}

/** Convert a campus-local date (YYYY-MM-DD) and time (HH:mm) to a UTC ISO string. Campus time has no DST (UTC+6). */
export function campusToIso(date: string, time: string): string {
  return new Date(`${date}T${time}:00+06:00`).toISOString()
}

export function formatCampusDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: CAMPUS_TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso))
}

export function formatCampusTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: CAMPUS_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso))
}

export function formatCampusDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: CAMPUS_TZ,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(new Date(iso))
}

/** YYYY-MM-DD of an instant as seen on campus. */
export function campusDateKey(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CAMPUS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export interface WindowCheckInput {
  startIso: string
  endIso: string
  attendees: number
  room: Pick<
    RoomSummary,
    | 'capacity'
    | 'min_duration_minutes'
    | 'max_duration_minutes'
    | 'advance_booking_days'
    | 'buffer_before_minutes'
    | 'buffer_after_minutes'
  >
  busy: BusySlot[]
  now?: Date
}

/** Client-side usability checks only. The database function remains the source of truth. */
export function checkBookingWindow(input: WindowCheckInput): string | null {
  const { startIso, endIso, attendees, room, busy } = input
  const now = input.now ?? new Date()
  const start = new Date(startIso).getTime()
  const end = new Date(endIso).getTime()

  if (Number.isNaN(start) || Number.isNaN(end)) return 'Choose a date, start time, and end time'
  if (end <= start) return 'End time must be after start time'
  if (start <= now.getTime()) return 'Start time must be in the future'

  const minutes = (end - start) / 60000
  if (minutes < room.min_duration_minutes) {
    return `Minimum booking is ${room.min_duration_minutes} minutes`
  }
  if (minutes > room.max_duration_minutes) {
    return `Maximum booking is ${room.max_duration_minutes} minutes`
  }

  const horizon = now.getTime() + room.advance_booking_days * 86400000
  if (start > horizon) return `Bookings open ${room.advance_booking_days} days ahead`

  if (!Number.isFinite(attendees) || attendees < 1) return 'Enter the expected number of attendees'
  if (attendees > room.capacity) return `Capacity is ${room.capacity}`

  const before = room.buffer_before_minutes * 60000
  const after = room.buffer_after_minutes * 60000
  for (const slot of busy) {
    const s = new Date(slot.start_at).getTime()
    const e = new Date(slot.end_at).getTime()
    const padBefore = slot.kind === 'booked' ? before : 0
    const padAfter = slot.kind === 'booked' ? after : 0
    if (s < end + padAfter && e > start - padBefore) {
      return slot.kind === 'booked'
        ? 'This time overlaps an existing booking'
        : `Room unavailable: ${slot.label || 'blocked'}`
    }
  }
  return null
}

/** Format floor text cleanly without duplicating the word "floor". */
export function formatFloor(floor: string | null | undefined): string {
  const clean = floor?.trim() ?? ''
  if (!clean) return ''
  return /floor/i.test(clean) ? clean : `${clean} floor`
}

/** Whether a room can take a request right now. */
export function roomBookable(room: Pick<RoomSummary, 'booking_enabled'>): boolean {
  return room.booking_enabled
}
