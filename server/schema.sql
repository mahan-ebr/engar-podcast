CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY,
  username VARCHAR(80) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS episodes (
  id UUID PRIMARY KEY,
  episode_number INTEGER UNIQUE NOT NULL CHECK (episode_number > 0),
  slug VARCHAR(160) UNIQUE NOT NULL,
  title VARCHAR(180) NOT NULL,
  summary VARCHAR(320) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  topic VARCHAR(120) NOT NULL DEFAULT '',
  duration VARCHAR(40) NOT NULL DEFAULT '',
  publish_date DATE,
  cover_url TEXT,
  audio_url TEXT,
  quote TEXT NOT NULL DEFAULT '',
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS episodes_status_published_idx ON episodes(status, published_at DESC);
