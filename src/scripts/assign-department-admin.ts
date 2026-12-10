import pg from 'pg'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env' })

const { Pool } = pg
const databaseUrl = process.env.DATABASE_URL

if (!databaseUrl) {
  console.error('Error: DATABASE_URL is missing from .env.local or environment')
  process.exit(1)
}

const targetEmail = process.argv[2]?.trim().toLowerCase()
const targetDeptCode = process.argv[3]?.trim().toUpperCase()

if (!targetEmail || !targetDeptCode) {
  console.log('\n======================================================')
  console.log('RUET Room Reservation — Department Admin Assignment Tool')
  console.log('======================================================')
  console.log('Usage: npm run admin:assign-dept <user-email> <department-code>')
  console.log('Example: npm run admin:assign-dept csehead@ruet.ac.bd CSE')
  console.log('\nAvailable RUET Department Codes:')
  console.log('  CSE, EEE, CE, ME, ARCH, URP, BECM, ECE, ETE,')
  console.log('  IPE, GCE, MTE, ChE, MSE, MATH, PHY, CHEM, HUM\n')
  process.exit(1)
}

const pool = new Pool({ connectionString: databaseUrl })

async function assignDepartmentAdmin() {
  const client = await pool.connect()
  try {
    console.log(`\n[1/4] Looking up user: ${targetEmail}...`)
    const { rows: profiles } = await client.query(
      'SELECT id, full_name, email_normalized FROM public.profiles WHERE email_normalized = $1 LIMIT 1',
      [targetEmail]
    )
    const profile = profiles[0]
    if (!profile) {
      console.error(`Error: User not found in profiles table with email: "${targetEmail}"`)
      process.exit(1)
    }
    console.log(`✓ Found user: ${profile.full_name} (${profile.id})`)

    console.log(`\n[2/4] Looking up department code: ${targetDeptCode}...`)
    const { rows: depts } = await client.query(
      'SELECT id, name, code FROM public.departments WHERE UPPER(code) = $1 LIMIT 1',
      [targetDeptCode]
    )
    const dept = depts[0]
    if (!dept) {
      console.error(`Error: Department with code "${targetDeptCode}" not found.`)
      process.exit(1)
    }
    console.log(`✓ Found department: ${dept.name} (${dept.code})`)

    console.log(`\n[3/4] Finding departmental facility unit...`)
    const { rows: units } = await client.query(
      `SELECT id, name FROM public.facility_units
       WHERE department_id = $1 AND unit_type = 'department'
       LIMIT 1`,
      [dept.id]
    )

    let unitId: string
    if (units.length === 0) {
      const { rows: created } = await client.query(
        `INSERT INTO public.facility_units (name, unit_type, department_id, is_active)
         VALUES ($1, 'department', $2, TRUE)
         RETURNING id, name`,
        [`Department of ${dept.name}`, dept.id]
      )
      unitId = created[0].id
      console.log(`✓ Created facility unit: ${created[0].name}`)
    } else {
      unitId = units[0].id
      console.log(`✓ Linked facility unit: ${units[0].name} (${unitId})`)
    }

    console.log(`\n[4/4] Assigning department_admin role...`)
    const { rows: existing } = await client.query(
      `SELECT id FROM public.role_assignments
       WHERE user_id = $1 AND role_key = 'department_admin' AND scope_type = 'facility_unit' AND scope_id = $2 AND revoked_at IS NULL
       LIMIT 1`,
      [profile.id, unitId]
    )

    if (existing.length > 0) {
      console.log(`\nNotice: ${profile.full_name} (${targetEmail}) is ALREADY an active Department Admin for ${dept.name}!`)
      process.exit(0)
    }

    await client.query('BEGIN')
    await client.query(
      `INSERT INTO public.role_assignments (user_id, role_key, scope_type, scope_id, valid_from)
       VALUES ($1, 'department_admin', 'facility_unit', $2, NOW())`,
      [profile.id, unitId]
    )

    await client.query(
      `UPDATE public.profiles
       SET department_id = $1, institutional_status = 'verified', institutional_verified_at = NOW(), updated_at = NOW()
       WHERE id = $2`,
      [dept.id, profile.id]
    )

    await client.query(
      `INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, changes_after)
       VALUES ($1, 'role.assign_department_admin', 'role_assignment', $1, $2::jsonb)`,
      [profile.id, JSON.stringify({ department: dept.code, scope_id: unitId })]
    )
    await client.query('COMMIT')

    console.log(`\n======================================================`)
    console.log(`SUCCESS: Department Admin Access Granted!`)
    console.log(`Admin User:      ${profile.full_name} (${targetEmail})`)
    console.log(`Department:      ${dept.name} [${dept.code}]`)
    console.log(`Role Key:        department_admin`)
    console.log(`Scope:           facility_unit (${unitId})`)
    console.log(`======================================================\n`)
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Failed to assign department_admin role:', err)
    process.exit(1)
  } finally {
    client.release()
    await pool.end()
  }
}

assignDepartmentAdmin()
