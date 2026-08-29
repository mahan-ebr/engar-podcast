import { Button, Card, Form, Input, Link } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'
import logo from './assets/neural-logo.png'
import AdminApp from './admin/AdminApp'
import './App.css'

const maze = 'https://media.base44.com/images/public/6a797a34ad1fd72fc9d0981f/6cfc3a8ce_CqHkR01.svg'
const heroTexture = 'https://media.base44.com/images/public/6a797a34ad1fd72fc9d0981f/d8e9ac80d_generated_8d91e576.png'

type Episode = { num: string; slug: string; title: string; hook: string; duration: string; date: string; topic: string; img: string; audioUrl?: string }

const episodes: Episode[] = [
  { num: '01', slug: 'the-morning-coffee-lie', title: 'The Morning Coffee Lie', hook: 'Why you lie to yourself about your morning coffee.', duration: '47 min', date: 'August 8, 2026', topic: 'Habits & Identity', img: 'https://media.base44.com/images/public/6a797a34ad1fd72fc9d0981f/c58f9fed9_generated_aa9c70ff.png' },
  { num: '02', slug: 'mirrors-and-strangers', title: 'Mirrors & Strangers', hook: "The person in the glass you've never actually met.", duration: '52 min', date: 'August 1, 2026', topic: 'Self-perception', img: 'https://media.base44.com/images/public/6a797a34ad1fd72fc9d0981f/d4c674cc6_generated_41db2a20.png' },
  { num: '03', slug: 'the-comfort-trap', title: 'The Comfort Trap', hook: 'How the safest feeling becomes your quietest cage.', duration: '39 min', date: 'July 25, 2026', topic: 'Growth & Fear', img: 'https://media.base44.com/images/public/6a797a34ad1fd72fc9d0981f/29078c08b_generated_34017f58.png' },
  { num: '04', slug: 'echoes-of-approval', title: 'Echoes of Approval', hook: "Why a stranger's nod can outweigh your own.", duration: '44 min', date: 'July 18, 2026', topic: 'Validation', img: 'https://media.base44.com/images/public/6a797a34ad1fd72fc9d0981f/4efde480c_generated_eff8dd5b.png' },
]

function PlayIcon({ pause = false }: { pause?: boolean }) {
  return pause ? <span className="pause-icon"><i /><i /></span> : <span className="play-icon" />
}

function Labyrinth({ className = '' }: { className?: string }) {
  const rings = Array.from({ length: 11 }, (_, index) => 16 + index * 7.8)
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
        {rings.map((radius, index) => (
          <circle key={radius} cx="100" cy="100" r={radius} strokeDasharray={`${3 + (index % 4)} ${4 + ((index * 2) % 6)}`} strokeDashoffset={(index * 7) % 24} opacity={0.9 - index * 0.045} />
        ))}
        <circle cx="100" cy="100" r="3" fill="currentColor" stroke="none" />
      </g>
    </svg>
  )
}

function App() {
  const [scrolled, setScrolled] = useState(false)
  const [current, setCurrent] = useState<Episode>(episodes[0])
  const [isPlaying, setIsPlaying] = useState(false)
  const [path, setPath] = useState(window.location.pathname)
  const [transitionClass, setTransitionClass] = useState('')
  const [siteEpisodes, setSiteEpisodes] = useState<Episode[]>(episodes)
  const audioRef = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    fetch('/api/episodes')
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then(({ episodes: apiEpisodes }) => {
        if (!Array.isArray(apiEpisodes) || apiEpisodes.length === 0) return
        setSiteEpisodes(apiEpisodes.map((episode: Record<string, unknown>) => ({
          num: String(episode.episodeNumber).padStart(2, '0'), slug: String(episode.slug), title: String(episode.title),
          hook: String(episode.summary), duration: String(episode.duration || ''), date: episode.publishDate ? new Date(String(episode.publishDate)).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '',
          topic: String(episode.topic || ''), img: String(episode.coverUrl || heroTexture), audioUrl: episode.audioUrl ? String(episode.audioUrl) : undefined,
        })))
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !current.audioUrl) return
    if (isPlaying) void audio.play().catch(() => setIsPlaying(false))
    else audio.pause()
  }, [current, isPlaying])

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = (nextPath: string) => {
    if (nextPath === path) return

    const changePage = () => {
      window.history.pushState({}, '', nextPath)
      setPath(nextPath)
      window.scrollTo({ top: 0, behavior: 'instant' })
    }

    const runFallbackTransition = () => {
      setTransitionClass('page-content--leaving')
      window.setTimeout(() => {
        changePage()
        setTransitionClass('page-content--entering')
        window.setTimeout(() => setTransitionClass(''), 580)
      }, 280)
    }

    runFallbackTransition()
  }

  const play = (episode: Episode) => {
    setCurrent(episode)
    setIsPlaying(true)
  }

  const moveEpisode = (direction: number) => {
    const index = siteEpisodes.findIndex((episode) => episode.num === current.num)
    play(siteEpisodes[(index + direction + siteEpisodes.length) % siteEpisodes.length])
  }

  if (path.startsWith('/admin')) return <AdminApp />

  return (
    <div className="site-shell">
      <header className={scrolled ? 'site-header site-header--scrolled' : 'site-header'}>
        <nav className="nav container">
          <Link href="/" onClick={(event) => { event.preventDefault(); navigate('/') }} className="brand"><span className="brand-mark"><img src={logo} alt="Neural Labyrinth logo" /></span><span>Neural <b>·</b> Labyrinth</span></Link>
          <div className="nav-links"><Link href="/episodes" onClick={(event) => { event.preventDefault(); navigate('/episodes') }}>Episodes</Link><Link href="/#labyrinth">Join</Link><Link href="/#about">About</Link></div>
          <Link className="subscribe" href="/#labyrinth">Subscribe</Link>
        </nav>
      </header>

      <div className={`page-content ${transitionClass}`}>
      {path === '/' ? <main>
        <section id="top" className="hero-section">
          <img className="hero-texture" src={heroTexture} alt="" />
          <div className="hero-shade" />
          <img className="hero-maze" src={maze} alt="" />
          <p className="hero-kicker">A Psychology Podcast · New Episodes Weekly</p>
          <div className="hero-copy container">
            <div><h1>Neural <em>Labyrinth</em></h1><p>Navigating the maze of the mind — through the texture of everyday life. Not a lecture. Just the psychology you've been living without noticing.</p></div>
            <Link href="#episodes" className="explore"><span>↓</span> Explore the labyrinth</Link>
          </div>
        </section>

        <section id="episodes" className="episodes-section">
          <div className="section-heading container"><div><p className="eyebrow">Daily Traces</p><h2>The labyrinth of past episodes</h2></div><p>Each episode is a path through a different corner of the mind. Scroll sideways to wander.</p></div>
          <div className="episode-row">
            {siteEpisodes.map((episode) => (
              <Card role="article" variant="transparent" className="episode-card" key={episode.num} onClick={() => navigate(`/episodes/${episode.slug}`)}>
                <div className="episode-art"><img src={episode.img} alt={episode.title} /><div className="episode-gradient" /><span className="episode-number">{episode.num}</span><p className="episode-hook">“{episode.hook}”</p></div>
                <div className="episode-info"><div><p>Episode {episode.num} · {episode.duration}</p><h3>{episode.title}</h3></div><Button isIconOnly className="round-play" aria-label={`Play episode ${episode.num}`} onPress={() => play(episode)} onClick={(event) => event.stopPropagation()}><PlayIcon /></Button></div>
              </Card>
            ))}
          </div>
        </section>

        <section id="labyrinth" className="join-section">
          <Labyrinth className="join-maze join-maze--right" /><Labyrinth className="join-maze join-maze--left" />
          <div className="join-content"><p className="join-eyebrow">Inner Labyrinth</p><h2>Step inside the maze.</h2><p>Join listeners who get one short, sharp reflection each week — a single thread to follow through the labyrinth. No spam, no textbook. Just a thought worth carrying.</p>
            <Form aria-label="Newsletter signup" className="join-form" onSubmit={(event) => event.preventDefault()}><Input type="email" aria-label="Email address" placeholder="your@email.com" className="email-input" /><Button type="submit" className="enter-button">Enter</Button></Form>
            <div className="join-meta"><span>Weekly reflections</span><i /><span>2,400+ listeners</span><i /><span>Unsubscribe anytime</span></div>
          </div>
        </section>
      </main> : path === '/episodes' ? <EpisodesPage episodes={siteEpisodes} navigate={navigate} play={play} /> : path.startsWith('/episodes/') ? <EpisodeDetail episodes={siteEpisodes} episode={siteEpisodes.find((episode) => `/episodes/${episode.slug}` === path)} navigate={navigate} play={play} /> : <NotFound navigate={navigate} />}
      </div>

      <footer id="about" className="footer"><Labyrinth className="footer-maze" /><div className="container footer-grid"><div className="footer-brand"><div className="brand"><span className="brand-mark"><img src={logo} alt="" /></span><span>Neural <b>·</b> Labyrinth</span></div><p>A podcast about the psychology hiding in plain sight — the lies we tell ourselves and the quiet chaos of being human.</p></div><FooterLinks title="Listen" links={['Latest Episode', 'Archive', 'Apple Podcasts', 'Spotify']} /><FooterLinks title="Explore" links={['About', 'Topics', 'Guests', 'Contact']} /><FooterLinks title="Follow" links={['Instagram', 'Twitter', 'YouTube', 'RSS']} /></div><div className="container copyright"><p>© 2026 Neural Labyrinth. All rights reserved.</p><p>Made with intention · 2026</p></div></footer>

      <div className="player"><audio ref={audioRef} src={current.audioUrl} onEnded={() => moveEpisode(1)} /><div className="player-controls"><Button isIconOnly variant="ghost" onPress={() => moveEpisode(-1)} aria-label="Previous episode">‹</Button><Button isIconOnly className="player-main" onPress={() => setIsPlaying(!isPlaying)} aria-label={isPlaying ? 'Pause' : 'Play'}><PlayIcon pause={isPlaying} /></Button><Button isIconOnly variant="ghost" onPress={() => moveEpisode(1)} aria-label="Next episode">›</Button></div><div className="player-title"><p>{current.title}</p><small>EP {current.num} · Neural Labyrinth</small></div><div className="wave"><svg viewBox="0 0 480 32" preserveAspectRatio="none"><path d="M0 16 Q20 4 40 16 T80 16 T120 16 T160 16 T200 16 T240 16 T280 16 T320 16 T360 16 T400 16 T440 16 T480 16" /></svg></div><span className="duration">◷ {current.duration}</span></div>
    </div>
  )
}

function FooterLinks({ title, links }: { title: string; links: string[] }) {
  return <div className="footer-links"><h4>{title}</h4><ul>{links.map((link) => <li key={link}><Link href="#top">{link}</Link></li>)}</ul></div>
}

type Navigate = (path: string) => void

function EpisodesPage({ episodes, navigate, play }: { episodes: Episode[]; navigate: Navigate; play: (episode: Episode) => void }) {
  return <main className="archive-page">
    <section className="archive-hero"><Labyrinth className="archive-maze" /><div className="container archive-heading"><p className="eyebrow">Every trace, in one place</p><h1>Episode <em>Archive</em></h1><p>Stories and conversations about the patterns we repeat, the lies we believe, and the psychology hiding inside ordinary life.</p></div></section>
    <section className="archive-list container">
      <div className="archive-toolbar"><p>{episodes.length} paths through the mind</p><span>Newest first</span></div>
      {episodes.map((episode) => <Card variant="transparent" className="archive-item" key={episode.num} onClick={() => navigate(`/episodes/${episode.slug}`)}>
        <span className="archive-number">{episode.num}</span><div className="archive-cover"><img src={episode.img} alt={episode.title} /></div><div className="archive-copy"><p>{episode.topic} · {episode.date}</p><h2>{episode.title}</h2><span>“{episode.hook}”</span></div><span className="archive-duration">{episode.duration}</span><Button isIconOnly className="round-play" aria-label={`Play ${episode.title}`} onPress={() => play(episode)} onClick={(event) => event.stopPropagation()}><PlayIcon /></Button>
      </Card>)}
    </section>
  </main>
}

function EpisodeDetail({ episodes, episode, navigate, play }: { episodes: Episode[]; episode?: Episode; navigate: Navigate; play: (episode: Episode) => void }) {
  if (!episode) return <NotFound navigate={navigate} />
  const next = episodes[(episodes.findIndex((item) => item.num === episode.num) + 1) % episodes.length]
  return <main className="detail-page">
    <section className="detail-hero"><div className="detail-backdrop" style={{ backgroundImage: `url(${episode.img})` }} /><div className="detail-overlay" /><div className="container detail-grid"><div className="detail-cover"><img src={episode.img} alt={episode.title} /><span>{episode.num}</span></div><div className="detail-copy"><Button variant="ghost" className="back-link" onPress={() => navigate('/episodes')}>← All episodes</Button><p className="eyebrow">Episode {episode.num} · {episode.topic}</p><h1>{episode.title}</h1><blockquote>“{episode.hook}”</blockquote><div className="detail-meta"><span>{episode.date}</span><i /><span>{episode.duration}</span></div><Button className="detail-play" onPress={() => play(episode)}><PlayIcon /> Listen now</Button></div></div></section>
    <section className="episode-story container"><div className="story-main"><p className="eyebrow">Inside this episode</p><h2>The familiar things are rarely as simple as they look.</h2><p>We begin with an ordinary moment and follow it inward—past habit, memory, and the stories we quietly repeat to ourselves. This episode is an invitation to notice what has been operating just outside your attention.</p><p>There are no quick fixes here. Just a sharper question, a different angle, and enough space to hear your own answer.</p><div className="story-quote">“Awareness is the first thread out of every maze.”</div></div><aside><h3>In this episode</h3><ul><li>How invisible patterns become identity</li><li>Why familiar choices feel safer</li><li>The gap between noticing and changing</li><li>A reflection to carry into the week</li></ul></aside></section>
    <section className="next-episode"><div className="container next-inner"><div><p className="eyebrow">Continue wandering</p><h2>{next.title}</h2><p>{next.hook}</p></div><Button variant="outline" onPress={() => navigate(`/episodes/${next.slug}`)}>Next episode <span>→</span></Button></div></section>
  </main>
}

function NotFound({ navigate }: { navigate: Navigate }) {
  return <main className="not-found"><Labyrinth className="not-found-maze" /><p className="eyebrow">A wrong turn</p><h1>Lost in the labyrinth?</h1><p>This path doesn’t exist yet.</p><Button className="enter-button" onPress={() => navigate('/')}>Return home</Button></main>
}

export default App
