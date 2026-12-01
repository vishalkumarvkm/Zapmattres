import { Pool } from 'pg'

// Single shared connection pool for the whole server process. Next.js can
// hot-reload server modules in dev, so we stash the pool on `global` to
// avoid opening a fresh pool (and leaking connections) on every reload.

declare global {
  // eslint-disable-next-line no-var
  var __zmPgPool: Pool | undefined
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL is not set. Set it to a Postgres connection string, e.g.\n' +
        '  postgresql://zapmattress:yourpassword@localhost:5432/zapmattress\n' +
        'See PROJECT_HANDOFF.md section "PostgreSQL setup" for details.'
    )
  }
  return new Pool({
    connectionString,
    // Default: no SSL — correct for a self-hosted Postgres on the same VPS
    // as the app (connecting over localhost) or on your local machine for
    // dev. If you move to a managed provider that requires SSL (Supabase,
    // Neon, RDS, etc.), set DATABASE_SSL=true.
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  })
}

export function getPool(): Pool {
  if (!global.__zmPgPool) {
    global.__zmPgPool = createPool()
  }
  return global.__zmPgPool
}

export async function query<T = unknown>(text: string, params?: unknown[]): Promise<T[]> {
  const pool = getPool()
  const res = await pool.query(text, params)
  return res.rows as T[]
}
