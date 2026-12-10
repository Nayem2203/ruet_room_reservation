import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { getScopedUnitIds, getUserActiveRoles, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const superAdmin = await isSuperAdmin(user.id)
    const roles = await getUserActiveRoles(user.id)
    const isAuditor = roles.some((r) => r.role_key === 'auditor')
    const scopedUnitIds = await getScopedUnitIds(user.id, ['department_admin', 'facility_admin'])

    if (!superAdmin && !isAuditor && scopedUnitIds.length === 0) {
      throw AppError.forbidden('Operational reports are restricted to administrators and auditors.')
    }

    const { searchParams } = new URL(request.url)
    const period = searchParams.get('period') || '30'
    const globalScope = superAdmin || isAuditor

    const reqConditions: string[] = []
    const reqParams: unknown[] = []

    if (!globalScope) {
      reqParams.push(scopedUnitIds)
      reqConditions.push(`r.owner_unit_id = ANY($${reqParams.length}::uuid[])`)
    }
    if (period === '30' || period === '90') {
      reqParams.push(Number(period))
      reqConditions.push(`br.created_at >= NOW() - ($${reqParams.length} || ' days')::interval`)
    }

    const reqWhere = reqConditions.length > 0 ? `WHERE ${reqConditions.join(' AND ')}` : ''
    const roomWhere = globalScope ? '' : 'WHERE r.owner_unit_id = ANY($1::uuid[])'
    const roomParams = globalScope ? [] : [scopedUnitIds]

    const [requestsRes, roomsRes, inventoryRes] = await Promise.all([
      query<{
        id: string
        request_code: string
        status: string
        room_id: string
        start_at: string
        end_at: string
        submitted_at: string | null
        created_at: string
        room_owner_snapshot: { unit_name?: string } | null
        rooms: { name: string; room_code: string; room_type: string } | null
      }>(
        `SELECT br.id, br.request_code, br.status, br.room_id, br.start_at, br.end_at,
                br.submitted_at, br.created_at, br.room_owner_snapshot,
                jsonb_build_object('name', r.name, 'room_code', r.room_code, 'room_type', r.room_type) AS rooms
         FROM public.booking_requests br
         JOIN public.rooms r ON r.id = br.room_id
         ${reqWhere}
         ORDER BY br.created_at DESC`,
        reqParams
      ),
      query<{ id: string; is_active: boolean; booking_enabled: boolean }>(
        `SELECT r.id, r.is_active, r.booking_enabled FROM public.rooms r ${roomWhere}`,
        roomParams
      ),
      query(
        `SELECT fc.name AS facility_name, fc.category,
                COUNT(rf.id)::int AS room_count,
                COALESCE(SUM(rf.quantity), 0)::int AS total_units,
                COUNT(rf.id) FILTER (WHERE rf.condition_status <> 'operational')::int AS degraded_count
         FROM public.facility_catalog fc
         LEFT JOIN public.room_facilities rf ON rf.facility_id = fc.id
         LEFT JOIN public.rooms r ON r.id = rf.room_id
         ${globalScope ? '' : 'WHERE r.id IS NULL OR r.owner_unit_id = ANY($1::uuid[])'}
         GROUP BY fc.id, fc.name, fc.category
         ORDER BY fc.name ASC`,
        roomParams
      ),
    ])

    const requests = requestsRes.rows
    const rooms = roomsRes.rows
    const approvedCount = requests.filter((r) => r.status === 'approved').length
    const pendingList = requests.filter((r) => ['submitted', 'under_review'].includes(r.status))
    const pendingCount = pendingList.length
    const rejectedCount = requests.filter((r) => r.status === 'rejected').length
    const cancelledCount = requests.filter((r) => r.status === 'cancelled').length

    const nowMs = Date.now()
    const pendingDetails = pendingList.slice(0, 15).map((r) => ({
      id: r.id,
      requestCode: r.request_code,
      roomName: r.rooms?.name || 'Room',
      roomCode: r.rooms?.room_code || '',
      hoursPending: Math.round((nowMs - new Date(r.submitted_at || r.created_at).getTime()) / 3600000),
    }))

    const unitMap = new Map<string, { total: number; approved: number }>()
    for (const r of requests) {
      const unit = r.room_owner_snapshot?.unit_name || 'Central'
      const cur = unitMap.get(unit) || { total: 0, approved: 0 }
      cur.total += 1
      if (r.status === 'approved') cur.approved += 1
      unitMap.set(unit, cur)
    }

    const roomMap = new Map<string, { roomCode: string; roomName: string; count: number }>()
    for (const r of requests) {
      if (!r.rooms) continue
      const cur = roomMap.get(r.rooms.room_code) || {
        roomCode: r.rooms.room_code,
        roomName: r.rooms.name,
        count: 0,
      }
      cur.count += 1
      roomMap.set(r.rooms.room_code, cur)
    }

    return NextResponse.json({
      scope: globalScope ? 'global' : 'scoped',
      summary: {
        totalRequests: requests.length,
        approvedCount,
        pendingCount,
        rejectedCount,
        cancelledCount,
        totalRooms: rooms.length,
        activeRooms: rooms.filter((r) => r.is_active && r.booking_enabled).length,
        unitBreakdown: Array.from(unitMap.entries()).map(([unitName, s]) => ({
          unitName,
          total: s.total,
          approved: s.approved,
        })),
        roomUsage: Array.from(roomMap.values())
          .sort((a, b) => b.count - a.count)
          .slice(0, 10),
        pendingDetails,
        inventorySummary: inventoryRes.rows,
      },
      requests,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
