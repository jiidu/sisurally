/* Sisu Rally: world leaderboard API on Cloudflare Workers + D1.
   Everything except /api/* is served from the static assets. */

/* reference times from a bot in the fastest cars, same order as TRACKS in js/data.js, then the test area lap.
   A time far below these is not believed. */
const REC = [36.0, 35.1, 49.0, 25.6, 62.2, 30.5, 38.2, 37.8, 38.6, 40.1];
const MIN_FACTOR = 0.9;
const MAX_TIME = 900;
const TOP = 10;
const HITS_PER_HOUR = 60;

const NAME_RE = /^[A-Z0-9][A-Z0-9 ]{1,10}[A-Z0-9]$/;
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
    'SELECT t.pid, n.name, t.t, t.car FROM times t JOIN names n ON n.pid = t.pid WHERE t.ti = ?1 ORDER BY t.t ASC, t.ts ASC LIMIT ?2'
  ).bind(ti, TOP).all()).results || [];
  const out = { ti, rows: rows.map(r => ({ name: r.name, t: r.t, car: r.car, me: !!pid && r.pid === pid })) };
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

async function api(req, env, url) {
  if (!env.DB) return bad('offline', 503);
  const path = url.pathname;

  if (req.method === 'GET' && path === '/api/top') {
    const ti = +url.searchParams.get('ti'), pid = url.searchParams.get('pid');
    if (!Number.isInteger(ti) || ti < 0 || ti >= REC.length) return bad('stage');
    return json(await top(env, ti, pid && PID_RE.test(pid) ? pid : null));
  }

  if (req.method !== 'POST') return bad('not found', 404);
  /* only the game's own pages may write */
  const origin = req.headers.get('origin');
  if (origin && origin !== url.origin) return bad('origin', 403);
  const b = await readBody(req);
  if (!b || typeof b !== 'object') return bad('body');
  if (!PID_RE.test(b.pid || '')) return bad('player');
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

  if (path === '/api/time') {
    const ti = b.ti, t = b.t;
    if (!Number.isInteger(ti) || ti < 0 || ti >= REC.length) return bad('stage');
    if (typeof t !== 'number' || !isFinite(t) || t < REC[ti] * MIN_FACTOR || t > MAX_TIME) return bad('time');
    if (!CAR_RE.test(b.car || '') || !VER_RE.test(b.v || '')) return bad('car');
    const named = await env.DB.prepare('SELECT 1 FROM names WHERE pid = ?1').bind(b.pid).first();
    if (!named) return bad('no name', 409);
    const tt = Math.round(t * 1000) / 1000;
    await env.DB.prepare(
      'INSERT INTO times (pid, ti, t, car, v, ts) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ' +
      'ON CONFLICT(pid, ti) DO UPDATE SET t = excluded.t, car = excluded.car, v = excluded.v, ts = excluded.ts WHERE excluded.t < times.t'
    ).bind(b.pid, ti, tt, b.car, b.v, Date.now()).run();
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
