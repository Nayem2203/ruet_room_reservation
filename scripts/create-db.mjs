import pg from 'pg'
import path from 'node:path'
import dotenv from 'dotenv'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })
dotenv.config({ path: path.resolve(process.cwd(), '.env') })

const { Client } = pg

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('Error: DATABASE_URL is missing from .env.local or environment.')
  process.exit(1)
}

async function createDatabaseIfMissing() {
  let parsed
  try {
    parsed = new URL(databaseUrl)
  } catch {
    console.error('Error: DATABASE_URL is not a valid PostgreSQL connection string.')
    process.exit(1)
  }

  const dbName = parsed.pathname.replace(/^\//, '').trim()
  if (!dbName || !/^[a-zA-Z0-9_]+$/.test(dbName)) {
    console.error(
      `Error: Invalid database name "${dbName}". Use only letters, numbers, and underscores.`
    )
    process.exit(1)
  }

  const adminUrl = new URL(parsed.toString())
  adminUrl.pathname = '/postgres'

  const client = new Client({ connectionString: adminUrl.toString() })

  try {
    await client.connect()
    const check = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName])
    if (check.rowCount === 0) {
      await client.query(`CREATE DATABASE "${dbName}"`)
      console.log(`[OK] Created database "${dbName}".`)
    } else {
      console.log(`[SKIP] Database "${dbName}" already exists.`)
    }
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && err.code === '28P01') {
      console.error(
        'Error: PostgreSQL password authentication failed. Check the password in DATABASE_URL inside .env.local.'
      )
    } else {
      console.error('Failed to connect/create database:', err instanceof Error ? err.message : err)
    }
    process.exit(1)
  } finally {
    await client.end().catch(() => {})
  }
}

createDatabaseIfMissing()
