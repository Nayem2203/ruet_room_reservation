import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { handleApiError } from '@/backend/errors/http-handler'
import { campusToIso } from '@/shared/booking/utils'

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(false)
    const { searchParams } = new URL(request.url)

    const q = searchParams.get('q')?.trim().toLowerCase() || ''
    const roomType = searchParams.get('roomType') || 'all'
    const ownerType = searchParams.get('ownerType') || 'all'
    const department = searchParams.get('department')?.trim().toLowerCase() || 'all'
    const minCapacity = Number(searchParams.get('minCapacity') || '0')
    const facility = searchParams.get('facility') || 'all'
    const bookingEnabledOnly = searchParams.get('bookingEnabled') === 'true'
    const date = searchParams.get('date') || ''
    const startTime = searchParams.get('startTime') || ''
    const endTime = searchParams.get('endTime') || ''
    const sort = searchParams.get('sort') || 'name_asc'
    const limitParam = Number(searchParams.get('limit') || '100')
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 200) : 100

    const allowedVisibilities = user ? ['public', 'authenticated'] : ['public']

    const params: unknown[] = [allowedVisibilities]
    const conditions: string[] = ['r.is_active = TRUE', 'r.visibility = ANY($1::text[])']

    if (bookingEnabledOnly) {
      conditions.push('r.booking_enabled = TRUE')
    }
    if (roomType !== 'all') {
      params.push(roomType)
      conditions.push(`r.room_type = $${params.length}`)
    }
    if (ownerType !== 'all') {
      params.push(ownerType)
      conditions.push(`fu.unit_type = $${params.length}`)
    }
    if (minCapacity > 0 && Number.isFinite(minCapacity)) {
      params.push(minCapacity)
      conditions.push(`r.capacity >= $${params.length}`)
    }
    if (q) {
      params.push(`%${q}%`)
      const idx = params.length
      conditions.push(
        `(LOWER(r.name) LIKE $${idx} OR LOWER(r.room_code) LIKE $${idx} OR LOWER(r.building) LIKE $${idx} OR LOWER(fu.name) LIKE $${idx})`
      )
    }
    if (ownerType === 'department' && department !== 'all') {
      params.push(department, `${department}%`, `%${department}%`)
      const idx = params.length - 2
      conditions.push(
        `(LOWER(COALESCE(d.code, '')) = $${idx} OR LOWER(r.room_code) LIKE $${idx + 1} OR LOWER(fu.name) LIKE $${idx + 2})`
      )
    }
    if (facility !== 'all') {
      params.push(facility)
      conditions.push(
        `EXISTS (SELECT 1 FROM public.room_facilities rf2 JOIN public.facility_catalog fc2 ON fc2.id = rf2.facility_id WHERE rf2.room_id = r.id AND fc2.name = $${params.length} AND rf2.quantity > 0)`
      )
    }

    if (date && startTime && endTime && endTime > startTime) {
      const startIso = campusToIso(date, startTime)
      const endIso = campusToIso(date, endTime)
      params.push(startIso, endIso)
      const sIdx = params.length - 1
      const eIdx = params.length
      conditions.push(`
        NOT EXISTS (
          SELECT 1 FROM public.confirmed_bookings cb
          WHERE cb.room_id = r.id AND cb.status = 'confirmed'
            AND cb.start_at < $${eIdx}::timestamptz + (r.buffer_after_minutes || ' minutes')::interval
            AND cb.end_at > $${sIdx}::timestamptz - (r.buffer_before_minutes || ' minutes')::interval
        )
        AND NOT EXISTS (
          SELECT 1 FROM public.room_blocks rb
          WHERE rb.room_id = r.id
            AND rb.start_at < $${eIdx}::timestamptz
            AND rb.end_at > $${sIdx}::timestamptz
        )
      `)
    }

    let orderClause = 'r.name ASC'
    if (sort === 'capacity_desc') orderClause = 'r.capacity DESC, r.name ASC'
    else if (sort === 'capacity_asc') orderClause = 'r.capacity ASC, r.name ASC'
    else if (sort === 'code_asc') orderClause = 'r.room_code ASC'

    params.push(limit)
    const limitIdx = params.length

    const sql = `
      SELECT
        r.id, r.room_code, r.name, r.description, r.room_type, r.building, r.floor,
        r.map_location, r.capacity, r.owner_unit_id, r.approval_workflow_id,
        r.is_active, r.visibility, r.booking_enabled, r.min_duration_minutes,
        r.max_duration_minutes, r.buffer_before_minutes, r.buffer_after_minutes,
        r.advance_booking_days, r.cancellation_policy,
        jsonb_build_object(
          'name', fu.name,
          'unit_type', fu.unit_type,
          'department_id', fu.department_id,
          'departments', CASE WHEN d.id IS NULL THEN NULL ELSE jsonb_build_object('id', d.id, 'name', d.name, 'code', d.code) END
        ) AS facility_units,
        COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'quantity', rf.quantity,
                'condition_status', rf.condition_status,
                'facility_catalog', jsonb_build_object('name', fc.name, 'unit_label', fc.unit_label)
              )
              ORDER BY fc.name
            )
            FROM public.room_facilities rf
            JOIN public.facility_catalog fc ON fc.id = rf.facility_id
            WHERE rf.room_id = r.id
          ),
          '[]'::jsonb
        ) AS room_facilities
      FROM public.rooms r
      JOIN public.facility_units fu ON fu.id = r.owner_unit_id
      LEFT JOIN public.departments d ON d.id = fu.department_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY ${orderClause}
      LIMIT $${limitIdx}
    `

    const { rows } = await query(sql, params)
    const { rows: catalogRows } = await query(
      'SELECT id, name, category, unit_label FROM public.facility_catalog WHERE is_active = TRUE ORDER BY name ASC'
    )

    return NextResponse.json({ rooms: rows, facilityCatalog: catalogRows })
  } catch (err) {
    return handleApiError(err)
  }
}
