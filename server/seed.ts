import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import { db, migrate } from './db.ts'

const username = process.env.ADMIN_USERNAME
const password = process.env.ADMIN_PASSWORD
if (!username || !password || password.length < 12) throw new Error('Set ADMIN_USERNAME and an ADMIN_PASSWORD of at least 12 characters.')

await migrate()
const passwordHash = await bcrypt.hash(password, 12)
await db.query(
  `INSERT INTO admins (id, username, password_hash) VALUES ($1,$2,$3)
   ON CONFLICT (username) DO UPDATE SET password_hash=EXCLUDED.password_hash, updated_at=NOW()`,
  [randomUUID(), username, passwordHash],
)
console.log(`Admin "${username}" is ready.`)
await db.end()
