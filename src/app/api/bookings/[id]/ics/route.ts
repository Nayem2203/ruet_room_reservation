import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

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
    const supabase = await createClient()

    const { data: booking, error } = await supabase
      .from('booking_requests')
      .select('id, request_code, event_title, purpose, start_at, end_at, status, room_id')
      .eq('id', id)
      .single()

    if (error || !booking) {
      return new NextResponse('Booking request not found', { status: 404 })
    }

    const { data: room } = await supabase
      .from('rooms')
      .select('name, room_code, building, floor')
      .eq('id', booking.room_id)
      .single()

    const dtStart = formatIcsDateTime(booking.start_at)
    const dtEnd = formatIcsDateTime(booking.end_at)
    const dtStamp = formatIcsDateTime(new Date().toISOString())
    const summary = `${booking.event_title} (${room?.room_code || 'RUET Room'})`
    const location = `${room?.name || 'Academic Room'}, ${room?.building || 'Main Campus'}, Floor ${room?.floor || 'G'}, RUET, Rajshahi-6204`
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
  } catch (err) {
    return new NextResponse('Failed to generate calendar file', { status: 500 })
  }
}
