import { NextRequest, NextResponse } from 'next/server'
import { queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canApproveRoom } from '@/backend/permissions/authorization'

function formatIcsDateTime(dateStr: string): string {
  const d = new Date(dateStr)
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(true)
    if (!user) {
      return new NextResponse('Unauthorized', { status: 401 })
    }

    const booking = await queryOne<{
      id: string
      request_code: string
      applicant_user_id: string
      event_title: string
      purpose: string
      start_at: string
      end_at: string
      status: string
      room_name: string
      room_code: string
      building: string
      floor: string
      owner_unit_id: string
    }>(
      `SELECT br.id, br.request_code, br.applicant_user_id, br.event_title, br.purpose,
              br.start_at, br.end_at, br.status,
              r.name AS room_name, r.room_code, r.building, r.floor, r.owner_unit_id
       FROM public.booking_requests br
       JOIN public.rooms r ON r.id = br.room_id
       WHERE br.id = $1
       LIMIT 1`,
      [id]
    )

    if (!booking) {
      return new NextResponse('Booking request not found', { status: 404 })
    }

    const allowed =
      booking.applicant_user_id === user.id || (await canApproveRoom(user.id, booking.owner_unit_id))
    if (!allowed) {
      return new NextResponse('Forbidden', { status: 403 })
    }

    const dtStart = formatIcsDateTime(booking.start_at)
    const dtEnd = formatIcsDateTime(booking.end_at)
    const dtStamp = formatIcsDateTime(new Date().toISOString())
    const summary = `${booking.event_title} (${booking.room_code || 'RUET Room'})`
    const location = `${booking.room_name || 'Academic Room'}, ${booking.building || 'Main Campus'}, Floor ${booking.floor || 'G'}, RUET, Rajshahi-6204`
    const description = `RUET Room Booking Permit\\nTracking Code: ${booking.request_code}\\nPurpose: ${booking.purpose.replace(/\n/g, ' ')}\\nStatus: ${booking.status.toUpperCase()}`

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//RUET//Room Reservation System//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${booking.id}@ruet.ac.bd`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${description}`,
      `LOCATION:${location}`,
      'STATUS:CONFIRMED',
      'TRANSP:OPAQUE',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')

    return new NextResponse(icsContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${booking.request_code}.ics"`,
        'Cache-Control': 'no-cache, no-store, max-age=0, must-revalidate',
      },
    })
  } catch {
    return new NextResponse('Failed to generate calendar file', { status: 500 })
  }
}
