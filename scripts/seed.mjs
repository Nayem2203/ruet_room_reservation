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

const seedPath = path.resolve(process.cwd(), 'db/seed.sql')
if (!fs.existsSync(seedPath)) {
  console.error('Error: db/seed.sql not found')
  process.exit(1)
}

async function runSeed() {
  const pool = new Pool({ connectionString: databaseUrl })
  const client = await pool.connect()

  try {
    const sql = fs.readFileSync(seedPath, 'utf-8')
    console.log('Executing db/seed.sql against PostgreSQL...')
    await client.query('BEGIN')
    await client.query(sql)
    await client.query('COMMIT')
    console.log('Seed completed successfully (idempotent).')
  } catch (err) {
    await client.query('ROLLBACK')
    console.error('Seed failed:', err)
    process.exit(1)
  } finally {
    client.release()
    await pool.end()
  }
}

runSeed()
