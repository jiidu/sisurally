/* Sisu Rally: world leaderboard API on Cloudflare Workers + D1.
   Everything except /api/* is served from the static assets. */

/* the boards: every stage in TRACKS (js/data.js), then the test area lap. Every finished time is accepted. */
const BOARDS = 10;
const TOP = 10;
const HITS_PER_HOUR = 60;
const ONLINE_MS = 150e3;   /* a player counts as online this long after the last ping */
const PING_MS = 40e3;      /* pings closer together than this from one player are ignored */
const RUNS_PER_PING = 4;

const NAME_RE = /^[A-Z0-9][A-Z0-9 ]{1,10}[A-Z0-9]$/;
/* recovery codes: 12 characters without the easily confused I, O, 0 and 1 (60 bits); only a SHA-256 of the code is stored */
const CODE_AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[A-HJ-NP-Z2-9]{12}$/;
const PID_RE = /^[a-f0-9]{32}$/;
const CAR_RE = /^[a-z0-9]{2,16}$/;
const VER_RE = /^[0-9.]{1,12}$/;
const BAD = ['FUCK', 'SHIT', 'CUNT', 'DICK', 'COCK', 'PUSSY', 'NIGG', 'NEGER', 'NEEKERI', 'FAGG', 'HITLER', 'NAZI', 'RAPE',
  'VITTU', 'KYRPA', 'KYRVA', 'HUORA', 'PILLU', 'MULKKU', 'PASKA', 'NUSSI', 'HOMO', 'RUNKK', 'ADMIN', 'MODERATOR'];

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
});
const bad = (msg, status = 400) => json({ error: msg }, status);

function cleanName(n) {
  if (typeof n !== 'string') return null;
  n = n.toUpperCase().replace(/\s+/g, ' ').trim();
  if (!NAME_RE.test(n)) return null;
  const flat = n.replace(/ /g, '').replace(/0/g, 'O').replace(/1/g, 'I').replace(/3/g, 'E').replace(/4/g, 'A').replace(/5/g, 'S');
  if (BAD.some(w => flat.includes(w))) return null;
  return n;
}

function newCode() {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, b => CODE_AB[b & 31]).join('');
}
async function sha(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sisurally-code:' + s));
  return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, '0')).join('');
}
const cleanCode = c => typeof c === 'string' ? c.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';

async function readBody(req) {
  const len = +(req.headers.get('content-length') || 0);
  if (len > 2048) return null;
  const txt = await req.text();
  if (txt.length > 2048) return null;
  try { return JSON.parse(txt); } catch (e) { return null; }
}

/* at most HITS_PER_HOUR writes per address and hour */
async function limited(env, req) {
  const ip = req.headers.get('cf-connecting-ip') || 'unknown', now = Date.now();
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM hits WHERE ip = ?1 AND ts > ?2').bind(ip, now - 3600e3).first();
  if (r && r.n >= HITS_PER_HOUR) return true;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO hits (ip, ts) VALUES (?1, ?2)').bind(ip, now),
    env.DB.prepare('DELETE FROM hits WHERE ts < ?1').bind(now - 86400e3)
  ]);
  return false;
}

async function top(env, ti, pid) {
  const rows = (await env.DB.prepare(
    'SELECT t.pid, n.name, t.t, t.car, t.s FROM times t JOIN names n ON n.pid = t.pid WHERE t.ti = ?1 ORDER BY t.t ASC, t.ts ASC LIMIT ?2'
  ).bind(ti, TOP).all()).results || [];
    /* the world record's split times, for the split comparison in the game */
  const out = { ti, rows: rows.map((r, i) => ({ name: r.name, t: r.t, car: r.car, me: !!pid && r.pid === pid, s: i === 0 ? readSplits(r.s) : undefined })) };
  if (pid) {
    const mine = await env.DB.prepare('SELECT t FROM times WHERE ti = ?1 AND pid = ?2').bind(ti, pid).first();
    if (mine) {
      const ahead = await env.DB.prepare('SELECT COUNT(*) AS n FROM times WHERE ti = ?1 AND t < ?2').bind(ti, mine.t).first();
      out.me = { t: mine.t, rank: (ahead ? ahead.n : 0) + 1 };
    }
  }
  const all = await env.DB.prepare('SELECT COUNT(*) AS n FROM times WHERE ti = ?1').bind(ti).first();
  out.total = all ? all.n : 0;
  return out;
}

/* split times: three rising times inside the run, kept as JSON text */
function cleanSplits(s, t) {
  if (!Array.isArray(s) || s.length !== 3) return null;
  let prev = 0;
  for (const x of s) { if (typeof x !== 'number' || !isFinite(x) || x <= prev || x >= t) return null; prev = x; }
  return JSON.stringify(s.map(x => Math.round(x * 1000) / 1000));
}
function readSplits(txt) { try { const s = JSON.parse(txt); return Array.isArray(s) ? s : null; } catch (e) { return null; } }

/* who is playing: the tables are made on first use, so no manual migration is needed */
let ready = false;
async function ensure(env) {
  if (ready) return;
  /* the split column came later: adding it fails once it is there */
  try { await env.DB.prepare('ALTER TABLE times ADD COLUMN s TEXT').run(); } catch (e) {}
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS seen (pid TEXT PRIMARY KEY, ts INTEGER NOT NULL, first INTEGER NOT NULL)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS seen_ts ON seen (ts)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS counters (k TEXT PRIMARY KEY, v INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS codes (pid TEXT PRIMARY KEY, h TEXT NOT NULL UNIQUE, ts INTEGER NOT NULL)')
  ]);
  ready = true;
}

async function stats(env) {
  await ensure(env);
  const now = Date.now();
  const on = await env.DB.prepare('SELECT COUNT(*) AS c FROM seen WHERE ts > ?1').bind(now - ONLINE_MS).first();
  const all = await env.DB.prepare('SELECT COUNT(*) AS c FROM (SELECT pid FROM seen UNION SELECT pid FROM names)').first();
  const runs = await env.DB.prepare("SELECT v FROM counters WHERE k = 'runs'").first();
  const today = await env.DB.prepare('SELECT COUNT(*) AS c FROM seen WHERE ts > ?1').bind(now - 86400e3).first();
  /* the most players ever online at the same time */
  const online = on ? on.c : 0, pk = await env.DB.prepare("SELECT v FROM counters WHERE k = 'peak'").first();
  let peak = pk ? pk.v : 0;
  if (online > peak) { peak = online; await env.DB.prepare("INSERT INTO counters (k, v) VALUES ('peak', ?1) ON CONFLICT(k) DO UPDATE SET v = MAX(v, excluded.v)").bind(peak).run(); }
  return { online, players: all ? all.c : 0, runs: runs ? runs.v : 0, today: today ? today.c : 0, peak };
}

/* a ping says the player has the game open, and how many runs were finished since the last one */
async function ping(env, pid, runs) {
  await ensure(env);
  const now = Date.now();
  const last = await env.DB.prepare('SELECT ts FROM seen WHERE pid = ?1').bind(pid).first();
  if (last && now - last.ts < PING_MS) return stats(env);
  const n = Number.isInteger(runs) ? Math.max(0, Math.min(RUNS_PER_PING, runs)) : 0;
  const q = [env.DB.prepare('INSERT INTO seen (pid, ts, first) VALUES (?1, ?2, ?2) ON CONFLICT(pid) DO UPDATE SET ts = excluded.ts').bind(pid, now)];
  if (n) q.push(env.DB.prepare("INSERT INTO counters (k, v) VALUES ('runs', ?1) ON CONFLICT(k) DO UPDATE SET v = v + excluded.v").bind(n));
  await env.DB.batch(q);
  return stats(env);
}

/* world ranking: every board gives 1000 x world record / your time, added up over all boards */
const SCORES =
  'WITH wr AS (SELECT ti, MIN(t) AS w FROM times GROUP BY ti), ' +
  'sc AS (SELECT t.pid, SUM(1000.0 * wr.w / t.t) AS pts, COUNT(*) AS n, SUM(CASE WHEN t.t <= wr.w THEN 1 ELSE 0 END) AS wrs FROM times t JOIN wr ON wr.ti = t.ti GROUP BY t.pid) ';

async function ranking(env, pid) {
  const rows = (await env.DB.prepare(SCORES +
    'SELECT sc.pid, n.name, sc.pts, sc.n, sc.wrs FROM sc JOIN names n ON n.pid = sc.pid ORDER BY sc.pts DESC LIMIT ?1'
  ).bind(TOP).all()).results || [];
  const out = { rows: rows.map(r => ({ name: r.name, pts: Math.round(r.pts), n: r.n, wrs: r.wrs, me: !!pid && r.pid === pid })) };
  if (pid) {
    const mine = await env.DB.prepare(SCORES + 'SELECT pts, n, wrs FROM sc WHERE pid = ?1').bind(pid).first();
    if (mine) {
      const ahead = await env.DB.prepare(SCORES + 'SELECT COUNT(*) AS c FROM sc WHERE pts > ?1').bind(mine.pts).first();
      out.me = { pts: Math.round(mine.pts), n: mine.n, wrs: mine.wrs, rank: (ahead ? ahead.c : 0) + 1 };
    }
  }
  const all = await env.DB.prepare('SELECT COUNT(DISTINCT pid) AS c FROM times').first();
  out.total = all ? all.c : 0;
  return out;
}

async function api(req, env, url) {
  if (!env.DB) return bad('offline', 503);
  const path = url.pathname;

  await ensure(env);
  if (req.method === 'GET' && path === '/api/stats') return json(await stats(env));

  if (req.method === 'GET' && path === '/api/rank') {
    const pid = url.searchParams.get('pid');
    return json(await ranking(env, pid && PID_RE.test(pid) ? pid : null));
  }

  if (req.method === 'GET' && path === '/api/top') {
    const ti = +url.searchParams.get('ti'), pid = url.searchParams.get('pid');
    if (!Number.isInteger(ti) || ti < 0 || ti >= BOARDS) return bad('stage');
    return json(await top(env, ti, pid && PID_RE.test(pid) ? pid : null));
  }

  if (req.method !== 'POST') return bad('not found', 404);
  /* only the game's own pages may write */
  const origin = req.headers.get('origin');
  if (origin && origin !== url.origin) return bad('origin', 403);
  const b = await readBody(req);
  if (!b || typeof b !== 'object') return bad('body');
  if (!PID_RE.test(b.pid || '')) return bad('player');
  /* pings have their own limit: one counted per player every PING_MS */
  if (path === '/api/ping') return json(await ping(env, b.pid, b.runs));
  if (await limited(env, req)) return bad('slow down', 429);

  if (path === '/api/name') {
    const name = cleanName(b.name);
    if (!name) return bad('name');
    const taken = await env.DB.prepare('SELECT pid FROM names WHERE name = ?1').bind(name).first();
    if (taken && taken.pid !== b.pid) return bad('taken', 409);
    await env.DB.prepare('INSERT INTO names (pid, name, ts) VALUES (?1, ?2, ?3) ON CONFLICT(pid) DO UPDATE SET name = excluded.name, ts = excluded.ts')
      .bind(b.pid, name, Date.now()).run();
    return json({ ok: true, name });
  }

  /* a new recovery code for a named player; the old one stops working */
  if (path === '/api/code') {
    await ensure(env);
    const named = await env.DB.prepare('SELECT 1 FROM names WHERE pid = ?1').bind(b.pid).first();
    if (!named) return bad('no name', 409);
    const code = newCode();
    await env.DB.prepare('INSERT INTO codes (pid, h, ts) VALUES (?1, ?2, ?3) ON CONFLICT(pid) DO UPDATE SET h = excluded.h, ts = excluded.ts')
      .bind(b.pid, await sha(code), Date.now()).run();
    return json({ code });
  }

  /* a recovery code gives back the player id it belongs to, with its name and records */
  if (path === '/api/claim') {
    await ensure(env);
    const code = cleanCode(b.code);
    if (!CODE_RE.test(code)) return bad('code');
    const row = await env.DB.prepare('SELECT c.pid, n.name FROM codes c JOIN names n ON n.pid = c.pid WHERE c.h = ?1').bind(await sha(code)).first();
    if (!row) return bad('code', 404);
    return json({ pid: row.pid, name: row.name });
  }

  if (path === '/api/time') {
    const ti = b.ti, t = b.t;
    if (!Number.isInteger(ti) || ti < 0 || ti >= BOARDS) return bad('stage');
    if (typeof t !== 'number' || !isFinite(t) || t <= 0) return bad('time');
    if (!CAR_RE.test(b.car || '') || !VER_RE.test(b.v || '')) return bad('car');
    const named = await env.DB.prepare('SELECT 1 FROM names WHERE pid = ?1').bind(b.pid).first();
    if (!named) return bad('no name', 409);
    const tt = Math.round(t * 1000) / 1000;
    await env.DB.prepare(
      'INSERT INTO times (pid, ti, t, car, v, ts, s) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ' +
      'ON CONFLICT(pid, ti) DO UPDATE SET t = excluded.t, car = excluded.car, v = excluded.v, ts = excluded.ts, s = excluded.s WHERE excluded.t < times.t'
    ).bind(b.pid, ti, tt, b.car, b.v, Date.now(), cleanSplits(b.s, tt)).run();
    return json(await top(env, ti, b.pid));
  }

  return bad('not found', 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url); }
      catch (e) { return bad('server', 500); }
    }
    return env.ASSETS.fetch(req);
  }
};
