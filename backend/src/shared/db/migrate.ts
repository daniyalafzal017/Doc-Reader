import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDirectPool } from '../../config/database.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

async function runMigrations() {
  const localSchemaPath = path.join(__dirname, 'schema.sql')
  const srcSchemaPath = path.resolve(__dirname, '../../../src/shared/db/schema.sql')
  const schemaPath = fs.existsSync(localSchemaPath) ? localSchemaPath : srcSchemaPath
  const sql = fs.readFileSync(schemaPath, 'utf-8')

  const directPool = createDirectPool()
  try {
    console.log('[Migrate] Applying schema.sql using direct Postgres connection...')
    await directPool.query(sql)
    console.log('[Migrate] Database schema is up to date.')
  } finally {
    await directPool.end()
  }
}

runMigrations().catch((err) => {
  console.error('[Migrate] Migration failed:', err)
  process.exit(1)
})
