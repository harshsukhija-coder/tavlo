import { Pool } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
const scope = globalThis as typeof globalThis & { tavloPool?: Pool }
const ca = process.env.TAVLO_DB_CA
export const pool = (scope.tavloPool ??= new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost/tavlo',
  ssl: ca ? { ca: Buffer.from(ca, 'base64').toString('utf8'), rejectUnauthorized: true } : undefined,
  max: ca ? 3 : 8,
  idleTimeoutMillis: ca ? 5000 : 10000,
  connectionTimeoutMillis: 10000,
}))
pool.on('error', (err) => console.error('Idle PostgreSQL connection closed', err.name))
export const db = drizzle(pool)
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
