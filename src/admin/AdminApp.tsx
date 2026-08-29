import { Button, Card, Chip, Form, Input, Label, Link, Modal, Spinner, Surface, TextArea, TextField } from '@heroui/react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import logo from '../assets/neural-logo.png'
import './admin.css'

type Status = 'draft' | 'published' | 'archived'
type AdminEpisode = {
  id: string; episodeNumber: number; slug: string; title: string; summary: string; description: string; topic: string
  duration: string; publishDate: string | null; coverUrl: string | null; audioUrl: string | null; quote: string
  highlights: string[]; status: Status; updatedAt: string
}

const emptyEpisode = { episodeNumber: '', slug: '', title: '', summary: '', description: '', topic: '', duration: '', publishDate: '', quote: '', highlights: '', status: 'draft' as Status }
type FormState = typeof emptyEpisode

async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { credentials: 'include', ...options })
  if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || 'Request failed.') }
  return response.status === 204 ? undefined as T : response.json()
}

export default function AdminApp() {
  const [user, setUser] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)
  const [episodes, setEpisodes] = useState<AdminEpisode[]>([])
  const [editing, setEditing] = useState<AdminEpisode | null | 'new'>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminEpisode | null>(null)
  const [notice, setNotice] = useState('')

  const loadEpisodes = useCallback(async () => {
    const data = await api<{ episodes: AdminEpisode[] }>('/api/admin/episodes')
    setEpisodes(data.episodes)
  }, [])

  useEffect(() => { api<{ user: { username: string } }>('/api/auth/me').then(({ user }) => { setUser(user.username); return loadEpisodes() }).catch(() => setUser(null)).finally(() => setChecking(false)) }, [loadEpisodes])

  if (checking) return <div className="admin-loading"><Spinner color="current" /> Loading secure workspace…</div>
  if (!user) return <AdminLogin onLogin={(username) => { setUser(username); void loadEpisodes() }} />

  const published = episodes.filter((episode) => episode.status === 'published').length
  return <div className="admin-shell">
    <aside className="admin-sidebar"><div className="admin-brand"><img src={logo} alt="" /><span>Neural<br />Labyrinth</span></div><nav><Button variant="ghost" className="active">◫ <span>Episodes</span></Button><Link href="/" target="_blank">↗ <span>View website</span></Link></nav><div className="admin-user"><div><small>Signed in as</small><strong>{user}</strong></div><Button variant="ghost" onPress={() => api('/api/auth/logout', { method: 'POST' }).finally(() => setUser(null))}>Log out</Button></div></aside>
    <main className="admin-main"><header className="admin-header"><div><p>CONTENT STUDIO</p><h1>Your episodes</h1></div><Button className="admin-primary" onPress={() => setEditing('new')}>＋ New episode</Button></header>
      {notice && <div className="admin-notice">{notice}</div>}
      <section className="admin-stats"><Surface><span>All episodes</span><strong>{episodes.length}</strong></Surface><Surface><span>Published</span><strong>{published}</strong></Surface><Surface><span>Drafts</span><strong>{episodes.filter((episode) => episode.status === 'draft').length}</strong></Surface></section>
      <Card className="admin-table-wrap"><Card.Header className="admin-table-title"><div><Card.Title>Episode library</Card.Title><Card.Description>Manage everything listeners can see</Card.Description></div></Card.Header>{episodes.length === 0 ? <Card.Content className="admin-empty"><h3>No episodes yet</h3><p>Create your first draft and publish it whenever it is ready.</p><Button className="admin-primary" onPress={() => setEditing('new')}>Create episode</Button></Card.Content> : <Card.Content className="admin-table">{episodes.map((episode) => <Card variant="transparent" role="article" key={episode.id}><div className="admin-cover">{episode.coverUrl ? <img src={episode.coverUrl} alt="" /> : <span>{String(episode.episodeNumber).padStart(2, '0')}</span>}</div><div className="admin-episode-name"><small>EP {String(episode.episodeNumber).padStart(2, '0')} · {episode.topic || 'Uncategorized'}</small><strong>{episode.title}</strong><span>{episode.summary}</span></div><Chip className={`status status--${episode.status}`} color={episode.status === 'published' ? 'success' : episode.status === 'draft' ? 'warning' : 'default'}>{episode.status}</Chip><time>{new Date(episode.updatedAt).toLocaleDateString()}</time><div className="admin-actions"><Button size="sm" variant="outline" onPress={() => setEditing(episode)}>Edit</Button><Button size="sm" variant="danger-soft" onPress={() => setDeleteTarget(episode)}>Delete</Button></div></Card>)}</Card.Content>}</Card>
    </main>
    {editing && <EpisodeEditor episode={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); await loadEpisodes(); setNotice('Episode saved successfully.') }} />}
    <Modal.Backdrop isOpen={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }} variant="blur"><Modal.Container><Modal.Dialog className="delete-dialog"><Modal.CloseTrigger /><Modal.Header><Modal.Heading>Delete this episode?</Modal.Heading></Modal.Header><Modal.Body><p>“{deleteTarget?.title}” and its uploaded files will be permanently removed.</p></Modal.Body><Modal.Footer><Button slot="close" variant="secondary">Cancel</Button><Button variant="danger" onPress={async () => { if (!deleteTarget) return; await api(`/api/admin/episodes/${deleteTarget.id}`, { method: 'DELETE' }); setDeleteTarget(null); await loadEpisodes(); setNotice('Episode deleted.') }}>Delete permanently</Button></Modal.Footer></Modal.Dialog></Modal.Container></Modal.Backdrop>
  </div>
}

function AdminLogin({ onLogin }: { onLogin: (username: string) => void }) {
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setBusy(true); setError(''); const data = new FormData(event.currentTarget); try { const result = await api<{ user: { username: string } }>('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: data.get('username'), password: data.get('password') }) }); onLogin(result.user.username) } catch (reason) { setError(reason instanceof Error ? reason.message : 'Login failed.') } finally { setBusy(false) } }
  return <main className="admin-login"><div className="login-art"><img src={logo} alt="" /><div><p>NEURAL LABYRINTH</p><h1>Shape the stories<br />behind the maze.</h1></div></div><Form aria-label="Admin login" onSubmit={submit}><p>SECURE ADMIN</p><h2>Welcome back.</h2><span>Sign in to manage and publish podcast episodes.</span><TextField isRequired name="username"><Label>Username</Label><Input autoComplete="username" variant="secondary" /></TextField><TextField isRequired name="password" type="password"><Label>Password</Label><Input autoComplete="current-password" variant="secondary" /></TextField>{error && <div className="login-error">{error}</div>}<Button className="admin-primary" type="submit" isPending={busy}>{busy ? <><Spinner color="current" size="sm" /> Signing in…</> : 'Sign in'}</Button><Link href="/">← Back to website</Link></Form></main>
}

function EpisodeEditor({ episode, onClose, onSaved }: { episode: AdminEpisode | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<FormState>(episode ? { episodeNumber: String(episode.episodeNumber), slug: episode.slug, title: episode.title, summary: episode.summary, description: episode.description, topic: episode.topic, duration: episode.duration, publishDate: episode.publishDate?.slice(0, 10) || '', quote: episode.quote, highlights: episode.highlights.join('\n'), status: episode.status } : emptyEpisode)
  const [cover, setCover] = useState<File | null>(null); const [audio, setAudio] = useState<File | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const update = (key: keyof FormState, value: string) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (event: FormEvent, status = form.status) => { event.preventDefault(); setBusy(true); setError(''); const body = new FormData(); Object.entries({ ...form, status }).forEach(([key, value]) => body.set(key, key === 'highlights' ? JSON.stringify(String(value).split('\n').map((line) => line.trim()).filter(Boolean)) : String(value))); if (cover) body.set('cover', cover); if (audio) body.set('audio', audio); try { await api(episode ? `/api/admin/episodes/${episode.id}` : '/api/admin/episodes', { method: episode ? 'PATCH' : 'POST', body }); onSaved() } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save episode.') } finally { setBusy(false) } }
  return <Modal.Backdrop isOpen onOpenChange={(open) => { if (!open) onClose() }} variant="blur"><Modal.Container size="cover" scroll="inside"><Modal.Dialog className="episode-editor"><Modal.CloseTrigger /><Form aria-label={episode ? 'Edit episode' : 'Create episode'} onSubmit={submit}><Modal.Header className="editor-header"><div><p>{episode ? `EDIT EPISODE ${episode.episodeNumber}` : 'NEW EPISODE'}</p><Modal.Heading>{episode ? episode.title : 'Create a new path'}</Modal.Heading></div></Modal.Header><Modal.Body className="editor-body"><div className="editor-grid"><AdminField label="Episode number" type="number" required value={form.episodeNumber} onChange={(value) => update('episodeNumber', value)} /><AdminField label="Topic" value={form.topic} onChange={(value) => update('topic', value)} placeholder="Habits & Identity" /><AdminField wide label="Title" required value={form.title} onChange={(value) => { update('title', value); if (!episode) update('slug', value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) }} /><AdminField wide label="URL slug" required value={form.slug} onChange={(value) => update('slug', value)} placeholder="episode-url" /><AdminField wide area label="Short summary" required value={form.summary} onChange={(value) => update('summary', value)} /><AdminField wide area label="Full description" value={form.description} onChange={(value) => update('description', value)} /><AdminField label="Duration" value={form.duration} onChange={(value) => update('duration', value)} placeholder="47 min" /><AdminField label="Publish date" type="date" value={form.publishDate} onChange={(value) => update('publishDate', value)} /><AdminField wide area label="Featured quote" value={form.quote} onChange={(value) => update('quote', value)} /><AdminField wide area label="Highlights — one item per line" value={form.highlights} onChange={(value) => update('highlights', value)} /><label className="file-field">Cover image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setCover(event.target.files?.[0] || null)} /><span>{cover?.name || episode?.coverUrl || 'Choose JPG, PNG or WebP'}</span></label><label className="file-field">Audio file<input type="file" accept="audio/mpeg,audio/mp4,audio/wav" onChange={(event) => setAudio(event.target.files?.[0] || null)} /><span>{audio?.name || episode?.audioUrl || 'Choose MP3, M4A or WAV'}</span></label></div>{error && <div className="login-error">{error}</div>}</Modal.Body><Modal.Footer className="editor-footer"><Button type="button" variant="secondary" onPress={onClose}>Cancel</Button><Button type="button" variant="outline" isDisabled={busy} onPress={(event) => void submit(event as unknown as FormEvent, 'draft')}>Save draft</Button><Button className="admin-primary" type="submit" isPending={busy} onPress={() => setForm((current) => ({ ...current, status: 'published' }))}>{busy ? <><Spinner color="current" size="sm" /> Saving…</> : 'Publish episode'}</Button></Modal.Footer></Form></Modal.Dialog></Modal.Container></Modal.Backdrop>
}

function AdminField({ label, value, onChange, placeholder, type = 'text', required = false, wide = false, area = false }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string; required?: boolean; wide?: boolean; area?: boolean }) {
  return <TextField className={wide ? 'wide' : ''} isRequired={required} type={type} value={value} onChange={onChange}><Label>{label}</Label>{area ? <TextArea rows={label.startsWith('Full') ? 8 : 3} variant="secondary" placeholder={placeholder} /> : <Input variant="secondary" placeholder={placeholder} />}</TextField>
}
