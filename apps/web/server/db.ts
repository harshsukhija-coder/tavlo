import { Pool } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
const scope = globalThis as typeof globalThis & { tavloPool?: Pool }
export const pool = (scope.tavloPool ??= new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost/tavlo',
  max: 8,
}))
export const db = drizzle(pool)
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
