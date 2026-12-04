-- Sisu Rally world leaderboard (Cloudflare D1)
-- npx wrangler d1 execute sisurally-lb --remote --file=worker/schema.sql

CREATE TABLE IF NOT EXISTS names (
  pid  TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  ts   INTEGER NOT NULL
);

-- one row per player and stage: the player's best time
CREATE TABLE IF NOT EXISTS times (
  pid  TEXT NOT NULL,
  ti   INTEGER NOT NULL,
  t    REAL NOT NULL,
  car  TEXT NOT NULL,
  v    TEXT NOT NULL,
  ts   INTEGER NOT NULL,
  PRIMARY KEY (pid, ti)
);
CREATE INDEX IF NOT EXISTS times_stage ON times (ti, t);

-- simple per-address rate limit
CREATE TABLE IF NOT EXISTS hits (
  ip TEXT NOT NULL,
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS hits_ip ON hits (ip, ts);
