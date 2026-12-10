import { NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { handleApiError } from '@/backend/errors/http-handler'

export async function GET() {
  try {
    const [facultiesRes, deptsRes, unitsRes] = await Promise.all([
      query('SELECT id, name, code, is_active FROM public.faculties WHERE is_active = TRUE ORDER BY name ASC'),
      query(
        `SELECT d.id, d.faculty_id, d.name, d.code, d.official_website_url, d.needs_admin_review,
                d.source_url, f.name AS faculty_name, f.code AS faculty_code
         FROM public.departments d
         JOIN public.faculties f ON f.id = d.faculty_id
         WHERE d.is_active = TRUE
         ORDER BY d.name ASC`
      ),
      query('SELECT id, name, unit_type, department_id FROM public.facility_units WHERE is_active = TRUE ORDER BY name ASC'),
    ])

    return NextResponse.json({
      faculties: facultiesRes.rows,
      departments: deptsRes.rows,
      facilityUnits: unitsRes.rows,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
