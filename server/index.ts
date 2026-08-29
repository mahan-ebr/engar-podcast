import bcrypt from 'bcryptjs'
import connectPgSimple from 'connect-pg-simple'
import { randomUUID } from 'node:crypto'
import { mkdir, unlink } from 'node:fs/promises'
import path from 'node:path'
import express, { type NextFunction, type Request, type Response } from 'express'
import rateLimit from 'express-rate-limit'
import session from 'express-session'
import helmet from 'helmet'
import multer from 'multer'
import { z } from 'zod'
import { config, uploadRoot } from './config.ts'
import { db, migrate } from './db.ts'

declare module 'express-session' { interface SessionData { adminId: string; username: string } }

await mkdir(path.join(uploadRoot, 'audio'), { recursive: true })
await mkdir(path.join(uploadRoot, 'covers'), { recursive: true })
await migrate()

const app = express()
const PgStore = connectPgSimple(session)
app.set('trust proxy', 1)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(express.json({ limit: '1mb' }))
app.use(session({
  store: new PgStore({ pool: db, createTableIfMissing: true }),
  name: 'neural_admin',
  secret: config.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: config.NODE_ENV === 'production', sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 },
}))
app.use('/uploads', express.static(uploadRoot, { fallthrough: false, maxAge: config.NODE_ENV === 'production' ? '7d' : 0 }))

const asyncRoute = (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => void handler(req, res, next).catch(next)

const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (!req.session.adminId) return res.status(401).json({ error: 'Authentication required.' })
  next()
}

const requireTrustedOrigin = (req: Request, res: Response, next: NextFunction) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  const origin = req.get('origin')
  if (origin && origin !== config.APP_ORIGIN) return res.status(403).json({ error: 'Invalid request origin.' })
  next()
}
app.use('/api', requireTrustedOrigin)

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false })
app.post('/api/auth/login', loginLimiter, asyncRoute(async (req, res) => {
  const values = z.object({ username: z.string().min(1).max(80), password: z.string().min(1).max(200) }).parse(req.body)
  const result = await db.query('SELECT id, username, password_hash FROM admins WHERE username=$1', [values.username])
  const admin = result.rows[0]
  if (!admin || !(await bcrypt.compare(values.password, admin.password_hash))) return res.status(401).json({ error: 'Invalid username or password.' })
  await new Promise<void>((resolve, reject) => req.session.regenerate((error) => error ? reject(error) : resolve()))
  req.session.adminId = admin.id
  req.session.username = admin.username
  res.json({ user: { username: admin.username } })
}))
app.post('/api/auth/logout', requireAdmin, (req, res, next) => req.session.destroy((error) => error ? next(error) : res.status(204).end()))
app.get('/api/auth/me', (req, res) => req.session.adminId ? res.json({ user: { username: req.session.username } }) : res.status(401).json({ error: 'Authentication required.' }))

const episodeSelect = `id, episode_number AS "episodeNumber", slug, title, summary, description, topic, duration,
  publish_date AS "publishDate", cover_url AS "coverUrl", audio_url AS "audioUrl", quote, highlights, status,
  published_at AS "publishedAt", created_at AS "createdAt", updated_at AS "updatedAt"`

app.get('/api/episodes', asyncRoute(async (_req, res) => {
  const result = await db.query(`SELECT ${episodeSelect} FROM episodes WHERE status='published' ORDER BY published_at DESC NULLS LAST, episode_number DESC`)
  res.json({ episodes: result.rows })
}))
app.get('/api/episodes/:slug', asyncRoute(async (req, res) => {
  const result = await db.query(`SELECT ${episodeSelect} FROM episodes WHERE slug=$1 AND status='published'`, [req.params.slug])
  if (!result.rows[0]) return res.status(404).json({ error: 'Episode not found.' })
  res.json({ episode: result.rows[0] })
}))
app.get('/api/admin/episodes', requireAdmin, asyncRoute(async (_req, res) => {
  const result = await db.query(`SELECT ${episodeSelect} FROM episodes ORDER BY episode_number DESC`)
  res.json({ episodes: result.rows })
}))

const storage = multer.diskStorage({
  destination: (_req, file, callback) => callback(null, path.join(uploadRoot, file.fieldname === 'audio' ? 'audio' : 'covers')),
  filename: (_req, file, callback) => callback(null, `${Date.now()}-${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
})
const upload = multer({
  storage,
  limits: { fileSize: config.MAX_AUDIO_MB * 1024 * 1024, files: 2 },
  fileFilter: (_req, file, callback) => {
    const allowed = file.fieldname === 'audio' ? ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-m4a'] : ['image/jpeg', 'image/png', 'image/webp']
    if (allowed.includes(file.mimetype)) callback(null, true)
    else callback(new Error(`Unsupported ${file.fieldname} file type.`))
  },
}).fields([{ name: 'cover', maxCount: 1 }, { name: 'audio', maxCount: 1 }])

const episodeInput = z.object({
  episodeNumber: z.coerce.number().int().positive(), slug: z.string().trim().min(2).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(2).max(180), summary: z.string().trim().min(2).max(320), description: z.string().max(30000).default(''),
  topic: z.string().max(120).default(''), duration: z.string().max(40).default(''), publishDate: z.string().optional().default(''),
  quote: z.string().max(500).default(''), highlights: z.string().default('[]').transform((value, context) => { try { return z.array(z.string().max(240)).max(12).parse(JSON.parse(value)) } catch { context.addIssue({ code: 'custom', message: 'Invalid highlights.' }); return z.NEVER } }),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
})

function uploadFiles(req: Request) {
  const files = (req.files ?? {}) as Record<string, Express.Multer.File[]>
  return { cover: files.cover?.[0], audio: files.audio?.[0] }
}
const fileUrl = (file?: Express.Multer.File) => file ? `/uploads/${file.fieldname === 'audio' ? 'audio' : 'covers'}/${file.filename}` : null

app.post('/api/admin/episodes', requireAdmin, upload, asyncRoute(async (req, res) => {
  const data = episodeInput.parse(req.body); const files = uploadFiles(req); const id = randomUUID()
  const result = await db.query(`INSERT INTO episodes (id,episode_number,slug,title,summary,description,topic,duration,publish_date,cover_url,audio_url,quote,highlights,status,published_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NULLIF($9,''),$10,$11,$12,$13,$14,CASE WHEN $14='published' THEN NOW() ELSE NULL END) RETURNING ${episodeSelect}`,
    [id,data.episodeNumber,data.slug,data.title,data.summary,data.description,data.topic,data.duration,data.publishDate,fileUrl(files.cover),fileUrl(files.audio),data.quote,JSON.stringify(data.highlights),data.status])
  res.status(201).json({ episode: result.rows[0] })
}))

app.patch('/api/admin/episodes/:id', requireAdmin, upload, asyncRoute(async (req, res) => {
  const data = episodeInput.parse(req.body); const files = uploadFiles(req)
  const existing = await db.query('SELECT cover_url,audio_url FROM episodes WHERE id=$1', [req.params.id])
  if (!existing.rows[0]) return res.status(404).json({ error: 'Episode not found.' })
  const coverUrl = fileUrl(files.cover) ?? existing.rows[0].cover_url; const audioUrl = fileUrl(files.audio) ?? existing.rows[0].audio_url
  const result = await db.query(`UPDATE episodes SET episode_number=$2,slug=$3,title=$4,summary=$5,description=$6,topic=$7,duration=$8,publish_date=NULLIF($9,''),cover_url=$10,audio_url=$11,quote=$12,highlights=$13,status=$14,published_at=CASE WHEN $14='published' THEN COALESCE(published_at,NOW()) ELSE NULL END,updated_at=NOW() WHERE id=$1 RETURNING ${episodeSelect}`,
    [req.params.id,data.episodeNumber,data.slug,data.title,data.summary,data.description,data.topic,data.duration,data.publishDate,coverUrl,audioUrl,data.quote,JSON.stringify(data.highlights),data.status])
  res.json({ episode: result.rows[0] })
}))

app.delete('/api/admin/episodes/:id', requireAdmin, asyncRoute(async (req, res) => {
  const result = await db.query('DELETE FROM episodes WHERE id=$1 RETURNING cover_url,audio_url', [req.params.id])
  if (!result.rows[0]) return res.status(404).json({ error: 'Episode not found.' })
  for (const url of [result.rows[0].cover_url, result.rows[0].audio_url]) if (url?.startsWith('/uploads/')) await unlink(path.join(process.cwd(), url)).catch(() => undefined)
  res.status(204).end()
}))

if (config.NODE_ENV === 'production') {
  const frontendRoot = path.resolve(process.cwd(), 'dist')
  app.use(express.static(frontendRoot, { index: false, maxAge: '1d' }))
  app.get(/^(?!\/api(?:\/|$)|\/uploads(?:\/|$)).*/, (_req, res) => res.sendFile(path.join(frontendRoot, 'index.html')))
}

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(error)
  if (error instanceof z.ZodError) return res.status(400).json({ error: 'Please check the submitted fields.', details: error.flatten() })
  if (error instanceof multer.MulterError) return res.status(400).json({ error: error.message })
  if (error instanceof Error && error.message.startsWith('Unsupported')) return res.status(400).json({ error: error.message })
  if (typeof error === 'object' && error && 'code' in error && error.code === '23505') return res.status(409).json({ error: 'Episode number or slug already exists.' })
  res.status(500).json({ error: 'Unexpected server error.' })
})

app.listen(config.PORT, () => console.log(`API listening on http://localhost:${config.PORT}`))
