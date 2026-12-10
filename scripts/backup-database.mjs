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

const TABLES = [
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
  'rooms',
  'room_facilities',
  'room_availability_rules',
  'room_blocks',
  'approval_workflows',
  'approval_workflow_steps',
  'application_templates',
  'booking_requests',
  'confirmed_bookings',
  'approval_actions',
  'application_documents',
  'notifications',
  'audit_logs',
]

async function backup() {
  console.log('--- Starting Automated PostgreSQL Backup ---')
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupDir = path.resolve(process.cwd(), 'backups')
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true })
  }

  const pool = new Pool({ connectionString: databaseUrl })
  const client = await pool.connect()

  const archive = {
    metadata: {
      generated_at: new Date().toISOString(),
      system: 'RUET Room Reservation System',
      engine: 'PostgreSQL',
      version: '2.0.0',
      tables_count: TABLES.length,
    },
    tables: {},
  }

  try {
    for (const table of TABLES) {
      process.stdout.write(`Exporting table public.${table}... `)
      try {
        const { rows } = await client.query(`SELECT * FROM public.${table}`)
        console.log(`OK (${rows.length} rows)`)
        archive.tables[table] = { count: rows.length, rows }
      } catch (error) {
        console.error(`FAILED (${error.message})`)
        archive.tables[table] = { error: error.message, count: 0, rows: [] }
      }
    }
  } finally {
    client.release()
    await pool.end()
  }

  const filename = `backup-${timestamp}.json`
  const filePath = path.join(backupDir, filename)
  fs.writeFileSync(filePath, JSON.stringify(archive, null, 2), 'utf-8')

  console.log(`\nBackup completed successfully! Saved to: ${filePath}`)
}

backup().catch((err) => {
  console.error('Backup crashed:', err)
  process.exit(1)
})
