import pg from 'pg'
import fs from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })
dotenv.config({ path: path.resolve(process.cwd(), '.env') })

const { Pool } = pg

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('Error: DATABASE_URL is missing from environment (.env.local or .env)')
  process.exit(1)
}

const migrationsDir = path.resolve(process.cwd(), 'db/migrations')
if (!fs.existsSync(migrationsDir)) {
  console.error('Error: db/migrations directory not found')
  process.exit(1)
}

async function runMigrations() {
  const pool = new Pool({ connectionString: databaseUrl })
  const client = await pool.connect()

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `)

    const { rows: appliedRows } = await client.query('SELECT version FROM public.schema_migrations')
    const applied = new Set(appliedRows.map((r) => r.version))

    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort()

    let count = 0
    for (const file of files) {
      if (applied.has(file)) {
        console.log(`[SKIP] ${file} (already applied)`)
        continue
      }

      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8')
      console.log(`[APPLY] ${file}...`)
      await client.query('BEGIN')
      try {
        await client.query(sql)
        await client.query('INSERT INTO public.schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING', [file])
        await client.query('COMMIT')
        count++
        console.log(`[OK] ${file}`)
      } catch (err) {
        await client.query('ROLLBACK')
        console.error(`[FAIL] ${file}:`, err.message)
        throw err
      }
    }

    console.log(`\nMigrations complete. ${count} new migration(s) applied.`)
  } finally {
    client.release()
    await pool.end()
  }
}

runMigrations().catch((err) => {
  console.error('Migration runner failed:', err)
  process.exit(1)
})
