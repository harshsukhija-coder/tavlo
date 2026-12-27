import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { db, pool } from './db'

async function apply() {
  if (!process.env.DATABASE_URL || !process.env.TAVLO_DB_CA || process.env.TAVLO_SEED_DEMO) {
    throw Error('Production requires a database URL and CA, with demo mode disabled.')
  }
  await migrate(db, { migrationsFolder: './drizzle' })
  console.log('Production migrations complete.')
}

apply()
  .catch((err) => {
    console.error('Migration failed', err.cause?.code ?? err.code ?? err.name)
    process.exitCode = 1
  })
  .finally(() => pool.end())
