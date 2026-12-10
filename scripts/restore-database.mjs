import pg from 'pg'
import fs from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })
dotenv.config({ path: path.resolve(process.cwd(), '.env') })

const { Pool } = pg

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('Error: DATABASE_URL is missing from .env.local or environment.')
  process.exit(1)
}

const targetArg = process.argv[2]
const backupDir = path.resolve(process.cwd(), 'backups')

let filePath
if (targetArg) {
  filePath = path.resolve(process.cwd(), targetArg)
} else if (fs.existsSync(backupDir)) {
  const files = fs.readdirSync(backupDir).filter((f) => f.endsWith('.json')).sort().reverse()
  if (files.length === 0) {
    console.error('No backup JSON files found in backups/.')
    process.exit(1)
  }
  filePath = path.join(backupDir, files[0])
} else {
  console.error('No backup file specified and backups/ directory does not exist.')
  process.exit(1)
}

if (!fs.existsSync(filePath)) {
  console.error(`Backup file not found: ${filePath}`)
  process.exit(1)
}

const RESTORE_ORDER = [
  'app_settings',
  'faculties',
  'departments',
  'facility_units',
  'profiles',
  'role_assignments',
  'organizations',
  'organization_verification_documents',
  'organization_memberships',
  'organization_registration_reviews',
  'facility_catalog',
  'approval_workflows',
  'approval_workflow_steps',
  'rooms',
  'room_facilities',
  'room_availability_rules',
  'room_blocks',
  'application_templates',
  'booking_requests',
  'confirmed_bookings',
  'approval_actions',
  'application_documents',
  'notifications',
  'audit_logs',
]

async function restore() {
  const archive = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
  if (!archive.tables) {
    throw new Error('Invalid backup archive format: missing tables object.')
  }

  console.log(`Restoring from ${filePath}...`)
  const pool = new Pool({ connectionString: databaseUrl })
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    for (const table of RESTORE_ORDER) {
      const entry = archive.tables[table]
      if (!entry || !Array.isArray(entry.rows) || entry.rows.length === 0) {
        continue
      }
      let restored = 0
      for (const row of entry.rows) {
        const cols = Object.keys(row)
        if (cols.length === 0) continue
        const colList = cols.map((c) => `"${c}"`).join(', ')
        const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ')
        const values = cols.map((c) => {
          const v = row[c]
          if (v !== null && typeof v === 'object') {
            return JSON.stringify(v)
          }
          return v
        })
        await client.query(
          `INSERT INTO public.${table} (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
          values
        )
        restored++
      }
      console.log(`Restored ${restored} row(s) into public.${table}`)
    }
    await client.query('COMMIT')
    console.log('Database restore completed cleanly.')
  } catch (err) {
    await client.query('ROLLBACK')
    console.error('Restore failed and was rolled back:', err)
    process.exit(1)
  } finally {
    client.release()
    await pool.end()
  }
}

restore()
