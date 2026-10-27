import { NextResponse } from 'next/server'

export async function GET() {
  const timestamp = new Date().toISOString()
  const timezone = process.env.NEXT_PUBLIC_DEFAULT_TIMEZONE || 'Asia/Dhaka'

  return NextResponse.json({
    status: 'healthy',
    system: 'RUET Room Reservation System',
    version: '0.1.0',
    timestamp,
    timezone,
    environment: process.env.NODE_ENV || 'development',
  })
}
