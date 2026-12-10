import { NextResponse } from 'next/server'
import { revokeCurrentSession } from '@/backend/auth/session'
import { handleApiError } from '@/backend/errors/http-handler'

export async function POST() {
  try {
    await revokeCurrentSession()
    return NextResponse.json({ success: true })
  } catch (err) {
    return handleApiError(err)
  }
}
