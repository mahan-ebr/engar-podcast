import path from 'node:path'
import { z } from 'zod'

const schema = z.object({
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  APP_ORIGIN: z.string().url().default('http://localhost:5173'),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_AUDIO_MB: z.coerce.number().positive().default(250),
  MAX_IMAGE_MB: z.coerce.number().positive().default(10),
})

export const config = schema.parse(process.env)
export const uploadRoot = path.resolve(process.cwd(), config.UPLOAD_DIR)
