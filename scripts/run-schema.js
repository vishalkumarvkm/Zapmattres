// Applies db/schema.sql against DATABASE_URL.
// Usage: npm run db:schema   (reads .env / .env.local via `dotenv/config`)
//
// This is a convenience wrapper so you don't need the `psql` CLI installed
// locally — it runs the same SQL through the `pg` driver that the app uses.

const fs = require('fs')
const path = require('path')
const { Pool } = require('pg')

async function main() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    console.error(
      'DATABASE_URL is not set. Add it to .env (or .env.local) first, e.g.\n' +
        '  DATABASE_URL=postgresql://zapmattress:yourpassword@localhost:5432/zapmattress'
    )
    process.exit(1)
  }

  const schemaPath = path.join(__dirname, '..', 'db', 'schema.sql')
  const sql = fs.readFileSync(schemaPath, 'utf8')

  const pool = new Pool({
    connectionString,
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  })

  try {
    console.log(`Applying ${schemaPath} ...`)
    await pool.query(sql)
    console.log('Schema applied successfully (products + orders tables, indexes).')
  } catch (err) {
    console.error('Failed to apply schema:', err.message)
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}

main()
