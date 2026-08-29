import { readFile } from 'node:fs/promises'
import { Pool } from 'pg'
import { config } from './config.ts'

export const db = new Pool({ connectionString: config.DATABASE_URL })

export async function migrate() {
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
  await db.query(schema)
}
