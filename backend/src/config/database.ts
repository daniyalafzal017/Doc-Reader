import { Pool, type QueryResult, type QueryResultRow } from 'pg'
import { env } from './environment.js'

if (!env.databaseUrl) {
  console.warn('[Database] DATABASE_URL is not set. Queries will fail until configured.')
}

// Long-running Node.js Modular Monolith: use pooled DATABASE_URL for fast query handling
export const pool = new Pool({
  connectionString: env.databaseUrl || undefined,
  ssl: env.databaseUrl ? { rejectUnauthorized: false } : undefined,
  max: 15,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
})

pool.on('error', (err) => {
  console.error('[Database] Unexpected pool error:', err.message)
})

// Direct unpooled connection for schema migrations and DDL tasks
export function createDirectPool(): Pool {
  const connectionString = env.databaseUrlUnpooled || env.databaseUrl
  return new Pool({
    connectionString: connectionString || undefined,
    ssl: connectionString ? { rejectUnauthorized: false } : undefined,
    max: 3,
    connectionTimeoutMillis: 15_000,
  })
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params)
}

export async function checkDatabaseHealth(): Promise<{
  status: 'ok' | 'error'
  latencyMs: number
  database?: string
  pgVersion?: string
  tablesCount?: number
  error?: string
}> {
  const start = Date.now()
  try {
    const [infoRes, tablesRes] = await Promise.all([
      pool.query<{ db: string; version: string }>(
        'SELECT current_database() AS db, version() AS version'
      ),
      pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM information_schema.tables WHERE table_schema = 'public'`
      ),
    ])
    return {
      status: 'ok',
      latencyMs: Date.now() - start,
      database: infoRes.rows[0]?.db,
      pgVersion: infoRes.rows[0]?.version?.split(' ').slice(0, 2).join(' '),
      tablesCount: Number(tablesRes.rows[0]?.count || 0),
    }
  } catch (err) {
    return {
      status: 'error',
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'Database connection failed',
    }
  }
}
