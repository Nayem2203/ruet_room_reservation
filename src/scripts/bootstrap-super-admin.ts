import pg from 'pg'
import dotenv from 'dotenv'
import { hashPassword } from '../backend/auth/password'

dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env' })

const { Pool } = pg
const databaseUrl = process.env.DATABASE_URL

if (!databaseUrl) {
  console.error('Error: DATABASE_URL is missing from .env.local or environment')
  process.exit(1)
}

const targetEmail = process.argv[2]?.trim().toLowerCase()
const targetPassword = process.argv[3]?.trim()
const targetFullName = process.argv[4]?.trim()

if (!targetEmail) {
  console.log('Usage: npm run admin:bootstrap <user-email> [password] [full-name]')
  console.log('Example: npm run admin:bootstrap nayem@gmail.com 123456 "Nayem"')
  process.exit(1)
}

const pool = new Pool({ connectionString: databaseUrl })

async function bootstrapSuperAdmin() {
  const client = await pool.connect()
  try {
    console.log(`Looking up user by email: ${targetEmail}...`)
    await client.query('BEGIN')

    const { rows: existingAuth } = await client.query<{ id: string }>(
      'SELECT id FROM public.auth_users WHERE email = $1 LIMIT 1',
      [targetEmail]
    )

    let userId = existingAuth[0]?.id

    if (!userId) {
      if (!targetPassword) {
        await client.query('ROLLBACK')
        console.error(`User not found in auth_users with email: ${targetEmail}`)
        console.error('Provide a password as 2nd argument to create this account automatically.')
        process.exit(1)
      }

      const displayName =
        targetFullName ||
        targetEmail
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase())
      const passwordHash = await hashPassword(targetPassword)
      const meta = {
        full_name: displayName,
        user_category: 'staff',
        department_id: null,
        student_or_staff_id: null,
      }

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO public.auth_users (
           email, password_hash, raw_user_meta_data, email_verified_at
         ) VALUES ($1, $2, $3::jsonb, NOW())
         RETURNING id`,
        [targetEmail, passwordHash, JSON.stringify(meta)]
      )
      userId = inserted.rows[0].id
      console.log(`Created verified auth account for ${targetEmail} (${userId})`)
    } else if (targetPassword) {
      const passwordHash = await hashPassword(targetPassword)
      await client.query(
        `UPDATE public.auth_users
         SET password_hash = $2,
             email_verified_at = COALESCE(email_verified_at, NOW()),
             updated_at = NOW()
         WHERE id = $1`,
        [userId, passwordHash]
      )
      console.log(`Updated password and verified email for ${targetEmail} (${userId})`)
    } else {
      await client.query(
        `UPDATE public.auth_users
         SET email_verified_at = COALESCE(email_verified_at, NOW()),
             updated_at = NOW()
         WHERE id = $1`,
        [userId]
      )
    }

    const fallbackName =
      targetFullName ||
      targetEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())

    await client.query(
      `INSERT INTO public.profiles (id, full_name, email_normalized, user_category, institutional_status, institutional_verified_at)
       VALUES ($1, $2, $3, 'staff', 'verified', NOW())
       ON CONFLICT (id) DO UPDATE
       SET full_name = COALESCE(NULLIF($4, ''), public.profiles.full_name),
           institutional_status = 'verified',
           institutional_verified_at = COALESCE(public.profiles.institutional_verified_at, NOW()),
           updated_at = NOW()`,
      [userId, fallbackName, targetEmail, targetFullName ?? '']
    )

    const { rows: existingRoles } = await client.query(
      `SELECT id FROM public.role_assignments
       WHERE user_id = $1 AND role_key = 'super_admin' AND revoked_at IS NULL
       LIMIT 1`,
      [userId]
    )

    if (existingRoles.length === 0) {
      await client.query(
        `INSERT INTO public.role_assignments (user_id, role_key, scope_type, valid_from)
         VALUES ($1, 'super_admin', 'global', NOW())`,
        [userId]
      )
    }

    await client.query(
      `INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, changes_after)
       VALUES ($1, 'role.bootstrap_super_admin', 'profile', $1, $2::jsonb)`,
      [userId, JSON.stringify({ role_key: 'super_admin', scope_type: 'global', email: targetEmail })]
    )

    await client.query('COMMIT')

    console.log(`\n======================================================`)
    console.log(`SUCCESS: User ${targetEmail} is ready as a verified Super Admin!`)
    console.log(`Role: super_admin | Scope: global | Email Verified: true`)
    console.log(`======================================================\n`)
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Failed to assign super_admin role:', err)
    process.exit(1)
  } finally {
    client.release()
    await pool.end()
  }
}

bootstrapSuperAdmin()
