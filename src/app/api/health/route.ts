import { NextResponse } from 'next/server'
import { queryOne } from '@/backend/db/pool'

export async function GET() {
  const timestamp = new Date().toISOString()
  const timezone = process.env.NEXT_PUBLIC_DEFAULT_TIMEZONE || 'Asia/Dhaka'

  let dbConnected = false
  if (process.env.DATABASE_URL) {
    try {
      const res = await queryOne<{ ok: number }>('SELECT 1 AS ok')
      dbConnected = res?.ok === 1
    } catch {
      dbConnected = false
    }
  }

  return NextResponse.json({
    status: 'healthy',
    system: 'RUET Room Reservation System',
    version: '0.1.0',
    timestamp,
    timezone,
    environment: process.env.NODE_ENV || 'development',
    database: dbConnected ? 'connected' : 'unconfigured',
  })
}
