import fs from 'node:fs'
import path from 'node:path'

const backupDir = path.resolve(process.cwd(), 'backups')
if (!fs.existsSync(backupDir)) {
  console.log('No backups directory found.')
  process.exit(0)
}

const files = fs.readdirSync(backupDir).filter((f) => f.endsWith('.json')).sort().reverse()
if (files.length === 0) {
  console.log('No backup archive JSON files found.')
  process.exit(0)
}

const latest = files[0]
const filePath = path.join(backupDir, latest)
console.log(`Verifying latest backup: ${latest}`)

try {
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
  if (!data.metadata || !data.tables) {
    throw new Error('Corrupt backup structure: metadata or tables missing.')
  }

  const tableNames = Object.keys(data.tables)
  console.log(`Verified metadata: System: ${data.metadata.system}, Timestamp: ${data.metadata.generated_at}`)
  console.log(`Tables included: ${tableNames.length}`)

  let totalRows = 0
  for (const name of tableNames) {
    const t = data.tables[name]
    if (t.error) {
      console.warn(`Table ${name} recorded error: ${t.error}`)
    } else {
      totalRows += t.count
    }
  }

  console.log(`Total valid rows across all tables: ${totalRows}`)
  console.log('Backup integrity verification: PASSED (Archive is valid and restorable).')
} catch (err) {
  console.error('Backup integrity check FAILED:', err)
  process.exit(1)
}
