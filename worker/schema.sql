-- SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto. See LICENSE and ADDITIONAL-TERMS.txt.
-- Sisu Rally world leaderboard (Cloudflare D1)
-- npx wrangler d1 execute sisurally-lb --remote --file=worker/schema.sql

-- recovery codes: only a hash of the code is kept (the worker also makes this table itself)
CREATE TABLE IF NOT EXISTS codes (
  pid TEXT PRIMARY KEY,
  h   TEXT NOT NULL UNIQUE,
  ts  INTEGER NOT NULL
);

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
  s    TEXT,              -- split times of the run as JSON, e.g. [8.1,16.4,24.9] (the worker adds this column itself)
  PRIMARY KEY (pid, ti)
);
CREATE INDEX IF NOT EXISTS times_stage ON times (ti, t);

-- the recorded run behind each time on the board: {cfg, lap, z, d} as the game sent it (the worker also makes this table itself)
CREATE TABLE IF NOT EXISTS runs (
  pid  TEXT NOT NULL,
  ti   INTEGER NOT NULL,
  t    REAL NOT NULL,
  run  TEXT NOT NULL,
  v    TEXT NOT NULL,
  ts   INTEGER NOT NULL,
  PRIMARY KEY (pid, ti)
);

-- runs that did not pass the checks, the newest 500, with the reason (the worker also makes this table itself)
CREATE TABLE IF NOT EXISTS rejects (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  pid  TEXT NOT NULL,
  ti   INTEGER NOT NULL,
  t    REAL,
  rt   REAL,              -- the time the replay got, when it got one
  why  TEXT NOT NULL,
  v    TEXT,
  run  TEXT,
  ts   INTEGER NOT NULL
);

-- simple per-address rate limit
CREATE TABLE IF NOT EXISTS hits (
  ip TEXT NOT NULL,
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS hits_ip ON hits (ip, ts);

-- who has the game open, and counters such as runs driven (the worker also makes these itself)
CREATE TABLE IF NOT EXISTS seen (
  pid   TEXT PRIMARY KEY,
  ts    INTEGER NOT NULL,
  first INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS seen_ts ON seen (ts);
CREATE TABLE IF NOT EXISTS counters (
  k TEXT PRIMARY KEY,
  v INTEGER NOT NULL
);
