import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'

// Read .env.local
const envPath = path.resolve(process.cwd(), '.env.local')
if (!fs.existsSync(envPath)) {
  console.error('Error: .env.local file not found in working directory.')
  process.exit(1)
}

const env = {}
fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
  const [k, ...v] = line.split('=')
  if (k && v.length) env[k.trim()] = v.join('=').trim()
})

if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Error: Missing Supabase credentials in .env.local')
  process.exit(1)
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)

const TABLES = [
  'faculties',
  'departments',
  'facility_units',
  'profiles',
  'role_assignments',
  'organizations',
  'organization_memberships',
  'organization_registration_reviews',
  'facility_catalog',
  'rooms',
  'room_facilities',
  'room_availability_rules',
  'room_blocks',
  'approval_workflows',
  'approval_workflow_steps',
  'booking_requests',
  'confirmed_bookings',
  'approval_actions',
  'notifications',
  'audit_logs',
]

async function backup() {
  console.log('--- Starting Automated Database Backup ---')
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupDir = path.resolve(process.cwd(), 'backups')
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true })
  }

  const archive = {
    metadata: {
      generated_at: new Date().toISOString(),
      system: 'RUET Room Reservation System',
      version: '1.0.0',
      tables_count: TABLES.length,
    },
    tables: {},
  }

  for (const table of TABLES) {
    process.stdout.write(`Exporting table public.${table}... `)
    const { data, error } = await supabase.from(table).select('*')
    if (error) {
      console.error(`FAILED (${error.message})`)
      archive.tables[table] = { error: error.message, count: 0, rows: [] }
    } else {
      console.log(`OK (${data?.length ?? 0} rows)`)
      archive.tables[table] = { count: data?.length ?? 0, rows: data ?? [] }
    }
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
