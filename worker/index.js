/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
/* Sisu Rally: world leaderboard API on Cloudflare Workers + D1.
   Everything except /api/* is served from the static assets. */

/* the game itself, for the replay check: worker/sim.mjs is built from js/*.js by tools/build-sim.js before every deploy */
import { makeSim, META } from './sim.mjs';

/* the boards: every stage in TRACKS (js/data.js) and the test area lap, numbered by boardOf (js/data.js). ti is a board here.
   META.boards has the stage of each, -1 for the test area.
   A time goes on a board only with its recorded run. With VERIFY = "1" (wrangler.jsonc) the run is driven again in the
   Verifier (a Durable Object, free plan included) and the time the replay gets is the one that counts.
   With CHECKS = "1" the run's car, setup and length are checked. With CHECKS = "0" they are not: every time a
   named player sends goes straight on the board, unless it is too short to be driven at all (META.minTimes). */
const BOARDS = META.boards.length;
const RUN_BODY = 640 * 1024; /* a recorded run, packed: a test area session of 15 minutes fits */
const TIME_TOL = 0.05; /* the replay's time may differ this much from the game's (other browsers' maths); the replay's own time is kept */
const TOP = 10;
const HITS_PER_HOUR = 60;
const ONLINE_MS = 150e3; /* a player counts as online this long after the last ping */
const PING_MS = 40e3; /* pings closer together than this from one player are ignored */
const RUNS_PER_PING = 4;
const NEW_PER_HOUR = 10; /* new players counted from one address in an hour (a family or a school class fits) */

const NAME_RE = /^[A-Z0-9][A-Z0-9 ]{1,10}[A-Z0-9]$/;
/* recovery codes: 12 characters without the easily confused I, O, 0 and 1 (60 bits); only a SHA-256 of the code is stored */
const CODE_AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[A-HJ-NP-Z2-9]{12}$/;
const PID_RE = /^[a-f0-9]{32}$/;
const CAR_RE = /^[a-z0-9]{2,16}$/;
const VER_RE = /^[0-9.]{1,12}$/;
const BAD = [
  'FUCK',
  'SHIT',
  'CUNT',
  'DICK',
  'COCK',
  'PUSSY',
  'NIGG',
  'NEGER',
  'NEEKERI',
  'FAGG',
  'HITLER',
  'NAZI',
  'RAPE',
  'VITTU',
  'KYRPA',
  'KYRVA',
  'HUORA',
  'PILLU',
  'MULKKU',
  'PASKA',
  'NUSSI',
  'HOMO',
  'RUNKK',
  'ADMIN',
  'MODERATOR'
];

const json = (o, status = 200) =>
  new Response(JSON.stringify(o), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff'
    }
  });
const bad = (msg, status = 400) => json({ error: msg }, status);

function cleanName(n) {
  if (typeof n !== 'string') return null;
  n = n.toUpperCase().replace(/\s+/g, ' ').trim();
  if (!NAME_RE.test(n)) return null;
  const flat = n
    .replace(/ /g, '')
    .replace(/0/g, 'O')
    .replace(/1/g, 'I')
    .replace(/3/g, 'E')
    .replace(/4/g, 'A')
    .replace(/5/g, 'S');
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
const cleanCode = c => (typeof c === 'string' ? c.toUpperCase().replace(/[^A-Z0-9]/g, '') : '');

async function readBody(req, max = 2048) {
  const len = +(req.headers.get('content-length') || 0);
  if (len > max) return null;
  const txt = await req.text();
  if (txt.length > max) return null;
  try {
    return JSON.parse(txt);
  } catch (e) {
    return null;
  }
}

/* at most HITS_PER_HOUR writes per address and hour (max and a key prefix for limits of their own) */
async function limited(env, req, max = HITS_PER_HOUR, pre = '') {
  const ip = pre + (req.headers.get('cf-connecting-ip') || 'unknown'),
    now = Date.now();
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM hits WHERE ip = ?1 AND ts > ?2')
    .bind(ip, now - 3600e3)
    .first();
  if (r && r.n >= max) return true;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO hits (ip, ts) VALUES (?1, ?2)').bind(ip, now),
    env.DB.prepare('DELETE FROM hits WHERE ts < ?1').bind(now - 86400e3)
  ]);
  return false;
}

async function top(env, ti, pid) {
  const rows =
    (
      await env.DB.prepare(
        'SELECT t.pid, n.name, t.t, t.car, t.s FROM times t JOIN names n ON n.pid = t.pid WHERE t.ti = ?1 ORDER BY t.t ASC, t.ts ASC LIMIT ?2'
      )
        .bind(ti, TOP)
        .all()
    ).results || [];
  /* the world record's split times, for the split comparison in the game */
  const out = {
    ti,
    rows: rows.map((r, i) => ({
      name: r.name,
      t: r.t,
      car: r.car,
      me: !!pid && r.pid === pid,
      s: i === 0 ? readSplits(r.s) : undefined
    }))
  };
  if (pid) {
    const mine = await env.DB.prepare('SELECT t FROM times WHERE ti = ?1 AND pid = ?2').bind(ti, pid).first();
    if (mine) {
      const ahead = await env.DB.prepare('SELECT COUNT(*) AS n FROM times WHERE ti = ?1 AND t < ?2')
        .bind(ti, mine.t)
        .first();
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
  for (const x of s) {
    if (typeof x !== 'number' || !isFinite(x) || x <= prev || x >= t) return null;
    prev = x;
  }
  return JSON.stringify(s.map(x => Math.round(x * 1000) / 1000));
}
function readSplits(txt) {
  try {
    const s = JSON.parse(txt);
    return Array.isArray(s) ? s : null;
  } catch (e) {
    return null;
  }
}

/* who is playing: the tables are made on first use, so no manual migration is needed */
let ready = false;
async function ensure(env) {
  if (ready) return;
  /* the split column came later: adding it fails once it is there */
  try {
    await env.DB.prepare('ALTER TABLE times ADD COLUMN s TEXT').run();
  } catch (e) {
    /* the column is already there */
  }
  await env.DB.batch([
    env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS seen (pid TEXT PRIMARY KEY, ts INTEGER NOT NULL, first INTEGER NOT NULL)'
    ),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS seen_ts ON seen (ts)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS counters (k TEXT PRIMARY KEY, v INTEGER NOT NULL)'),
    env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS codes (pid TEXT PRIMARY KEY, h TEXT NOT NULL UNIQUE, ts INTEGER NOT NULL)'
    ),
    env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS runs (pid TEXT NOT NULL, ti INTEGER NOT NULL, t REAL NOT NULL, run TEXT NOT NULL, v TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (pid, ti))'
    ),
    env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS rejects (id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT NOT NULL, ti INTEGER NOT NULL, t REAL, rt REAL, why TEXT NOT NULL, v TEXT, run TEXT, ts INTEGER NOT NULL)'
    )
  ]);
  ready = true;
}

async function stats(env) {
  await ensure(env);
  const now = Date.now();
  const on = await env.DB.prepare('SELECT COUNT(*) AS c FROM seen WHERE ts > ?1')
    .bind(now - ONLINE_MS)
    .first();
  const all = await env.DB.prepare(
    'SELECT COUNT(*) AS c FROM (SELECT pid FROM seen UNION SELECT pid FROM names)'
  ).first();
  const runs = await env.DB.prepare("SELECT v FROM counters WHERE k = 'runs'").first();
  const today = await env.DB.prepare('SELECT COUNT(*) AS c FROM seen WHERE ts > ?1')
    .bind(now - 86400e3)
    .first();
  /* the most players ever online at the same time */
  const online = on ? on.c : 0,
    pk = await env.DB.prepare("SELECT v FROM counters WHERE k = 'peak'").first();
  let peak = pk ? pk.v : 0;
  if (online > peak) {
    peak = online;
    await env.DB.prepare(
      "INSERT INTO counters (k, v) VALUES ('peak', ?1) ON CONFLICT(k) DO UPDATE SET v = MAX(v, excluded.v)"
    )
      .bind(peak)
      .run();
  }
  return { online, players: all ? all.c : 0, runs: runs ? runs.v : 0, today: today ? today.c : 0, peak };
}

/* a ping says the player has the game open, and how many runs were finished since the last one */
async function ping(env, req, pid, runs) {
  await ensure(env);
  const now = Date.now();
  const last = await env.DB.prepare('SELECT ts FROM seen WHERE pid = ?1').bind(pid).first();
  if (last && now - last.ts < PING_MS) return stats(env);
  /* a player never seen before counts only NEW_PER_HOUR times an hour from one address: made-up ids cannot pump up the player counts */
  if (!last && (await limited(env, req, NEW_PER_HOUR, 'p:'))) return stats(env);
  const n = Number.isInteger(runs) ? Math.max(0, Math.min(RUNS_PER_PING, runs)) : 0;
  const q = [
    env.DB.prepare(
      'INSERT INTO seen (pid, ts, first) VALUES (?1, ?2, ?2) ON CONFLICT(pid) DO UPDATE SET ts = excluded.ts'
    ).bind(pid, now)
  ];
  if (n)
    q.push(
      env.DB.prepare(
        "INSERT INTO counters (k, v) VALUES ('runs', ?1) ON CONFLICT(k) DO UPDATE SET v = v + excluded.v"
      ).bind(n)
    );
  await env.DB.batch(q);
  return stats(env);
}

/* world ranking: every board gives 1000 x world record / your time, added up over all boards */
const SCORES =
  'WITH wr AS (SELECT ti, MIN(t) AS w FROM times GROUP BY ti), ' +
  'sc AS (SELECT t.pid, SUM(1000.0 * wr.w / t.t) AS pts, COUNT(*) AS n, SUM(CASE WHEN t.t <= wr.w THEN 1 ELSE 0 END) AS wrs FROM times t JOIN wr ON wr.ti = t.ti GROUP BY t.pid) ';

async function ranking(env, pid) {
  const rows =
    (
      await env.DB.prepare(
        SCORES +
          'SELECT sc.pid, n.name, sc.pts, sc.n, sc.wrs FROM sc JOIN names n ON n.pid = sc.pid ORDER BY sc.pts DESC LIMIT ?1'
      )
        .bind(TOP)
        .all()
    ).results || [];
  const out = {
    rows: rows.map(r => ({ name: r.name, pts: Math.round(r.pts), n: r.n, wrs: r.wrs, me: !!pid && r.pid === pid }))
  };
  if (pid) {
    const mine = await env.DB.prepare(SCORES + 'SELECT pts, n, wrs FROM sc WHERE pid = ?1')
      .bind(pid)
      .first();
    if (mine) {
      const ahead = await env.DB.prepare(SCORES + 'SELECT COUNT(*) AS c FROM sc WHERE pts > ?1')
        .bind(mine.pts)
        .first();
      out.me = { pts: Math.round(mine.pts), n: mine.n, wrs: mine.wrs, rank: (ahead ? ahead.c : 0) + 1 };
    }
  }
  const all = await env.DB.prepare('SELECT COUNT(DISTINCT pid) AS c FROM times').first();
  out.total = all ? all.c : 0;
  return out;
}

/* ---------- the run that goes with a time (js/physics.js: runPack, js/online.js: lbPack) ---------- */

/* gzip off, but never more than max bytes (a packed run cannot blow up in memory) */
async function gunzip(u8, max) {
  try {
    const rd = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const chunks = [];
    let n = 0;
    for (;;) {
      const { value, done } = await rd.read();
      if (done) break;
      n += value.length;
      if (n > max) {
        rd.cancel();
        return null;
      }
      chunks.push(value);
    }
    const out = new Uint8Array(n);
    let o = 0;
    for (const c of chunks) {
      out.set(c, o);
      o += c.length;
    }
    return out;
  } catch (e) {
    return null;
  }
}

/* the inputs: 4 bytes a tick (steering 0-254, throttle 0-127, brake 0-127, flags 0-7) */
async function readRun(r) {
  if (!r || typeof r !== 'object' || typeof r.d !== 'string' || (r.z !== 'gz' && r.z !== 'raw')) return { why: 'run' };
  let raw;
  try {
    const s = atob(r.d);
    raw = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i);
  } catch (e) {
    return { why: 'run' };
  }
  const bytes = r.z === 'gz' ? await gunzip(raw, (META.vinMax + 600) * 4) : raw;
  if (!bytes || bytes.length < 8 || bytes.length % 4 || bytes.length > (META.vinMax + 600) * 4) return { why: 'run' };
  for (let i = 0; i < bytes.length; i += 4)
    if (bytes[i] > 254 || bytes[i + 1] > 127 || bytes[i + 2] > 127 || bytes[i + 3] > 7) return { why: 'run' };
  return { cfg: r.cfg, lap: Number.isInteger(r.lap) ? r.lap : 0, bytes };
}

/* the car and the conditions as the game would set them; returns a reason, or null with c cleaned in place */
function checkCfg(c, ti, car) {
  if (!c || typeof c !== 'object') return 'cfg';
  const test = ti === META.testBoard;
  if (!(test ? ['test'] : ['race', 'attack', 'practice', 'record']).includes(c.mode)) return 'mode';
  if (c.ti !== META.boards[ti]) return 'stage';
  if (
    !Number.isInteger(c.cls) ||
    c.cls < 0 ||
    c.cls >= META.classes ||
    !Number.isInteger(c.slot) ||
    c.slot < 0 ||
    c.slot > 9
  )
    return 'class';
  if (c.car !== car || !META.cars.includes(c.car)) return 'car';
  if (!c.pr || typeof c.pr !== 'object' || Array.isArray(c.pr)) return 'parts';
  const pr = {};
  for (const [k, v] of Object.entries(c.pr)) {
    if (!META.parts.includes(k)) return 'parts';
    if (v) pr[k] = 1;
  }
  if (!c.su || typeof c.su !== 'object' || Array.isArray(c.su)) return 'setup';
  const su = {};
  for (const [k, v] of Object.entries(c.su)) {
    const lim = META.tune[k];
    if (!lim) continue; /* the tyre is the stage's own, and unknown keys do nothing in the game */
    if (typeof v !== 'number' || !isFinite(v) || v < lim[0] - 1e-9 || v > lim[1] + 1e-9) return 'setup';
    su[k] = v;
  }
  if (!Number.isInteger(c.raceN) || c.raceN < 0 || c.raceN > 1e7) return 'cfg';
  if (typeof c.coffee !== 'boolean' || typeof c.sabo !== 'boolean' || (c.sabo && c.mode !== 'race')) return 'cfg';
  if (
    !META.wx.includes(c.wx) ||
    typeof c.night !== 'boolean' ||
    !(c.sky === null || c.sky === 'sunrise' || c.sky === 'sunset')
  )
    return 'weather';
  /* a solo run at the record is always driven in clear daylight */
  if (c.mode === 'attack' && (c.wx !== 'clear' || c.night)) return 'weather';
  c.pr = pr;
  c.su = su;
  return null;
}

/* the run's length must fit its time: 180 ticks of countdown (the last one already racing), then 60 a second to the line */
function ticksFit(n, t, test) {
  if (test) return n >= Math.round(t * 60) && n <= META.vinMax + 1;
  return Math.abs(n - (180 + Math.round(t * 60))) <= 1;
}

/* a run that did not pass is kept for a look later; the newest 500 */
async function logReject(env, b, why, rt) {
  try {
    await env.DB.batch([
      env.DB.prepare(
        'INSERT INTO rejects (pid, ti, t, rt, why, v, run, ts) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)'
      ).bind(
        b.pid,
        b.ti,
        typeof b.t === 'number' ? b.t : null,
        rt == null ? null : rt,
        why,
        String(b.v || '').slice(0, 12),
        b.run ? JSON.stringify(b.run) : null,
        Date.now()
      ),
      env.DB.prepare('DELETE FROM rejects WHERE id <= (SELECT MAX(id) FROM rejects) - 500')
    ]);
  } catch (e) {
    /* the player gets an answer either way */
    console.error('reject not saved', e);
  }
}

/* A time that does not pass is not thrown away: it is kept in rejects for the admins to look at and approve
   (sisurally-admin: sisu-admin.js approve), and the game is told so with review. */
async function sendToReview(env, b, send, why, rt) {
  await logReject(env, b, why, rt);
  await send({ done: 1, ok: false, review: true, why });
}

/* the checks, told to the game line by line as they go: {step}, {p} during the replay, then {done, ...}.
   replay: drive the run again (only in the Verifier below, where there is CPU time for it) */
async function verifyTime(env, b, send, replay) {
  const fail = (why, rt) => sendToReview(env, b, send, why, rt);
  const tt = Math.round(b.t * 1000) / 1000,
    test = b.ti === META.testBoard;
  await send({ step: 0 });
  const run = await readRun(b.run);
  if (run.why) return fail(run.why);
  if (!ticksFit(run.bytes.length / 4, b.t, test)) return fail('ticks');
  if (test && run.lap < 1) return fail('lap');
  await send({ step: 1 });
  const bad = checkCfg(run.cfg, b.ti, b.car);
  if (bad) return fail(bad);
  let t = tt,
    s = cleanSplits(b.s, tt);
  const kept = { cfg: run.cfg, lap: run.lap, z: b.run.z, d: b.run.d };
  /* a time from an older version (a page opened before an update) counts too. It is not driven again: the game may have
     changed since, and an honest run would get another time */
  if (replay && b.v === META.version) {
    await send({ step: 2, p: 0 });
    const r = await makeSim().replay(run, p => send({ p: Math.round(p * 100) / 100 }));
    await send({ step: 3 });
    if (r.why) return fail(r.why);
    if (Math.abs(r.t - b.t) > TIME_TOL) return fail('time', r.t);
    t = Math.round(r.t * 1000) / 1000;
    s = r.s ? cleanSplits(r.s, t) : null;
  } else {
    await send({ step: 2, p: 1 });
    await send({ step: 3 });
  }
  await saveTime(env, b, send, t, s, kept);
}

/* puts the time on the board, if it beats the player's old one, and tells the game. run: the recorded run, or null */
async function saveTime(env, b, send, t, s, run) {
  const now = Date.now();
  await env.DB.prepare(
    'INSERT INTO times (pid, ti, t, car, v, ts, s) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ' +
      'ON CONFLICT(pid, ti) DO UPDATE SET t = excluded.t, car = excluded.car, v = excluded.v, ts = excluded.ts, s = excluded.s WHERE excluded.t < times.t'
  )
    .bind(b.pid, b.ti, t, b.car, b.v, now, s)
    .run();
  /* the run of the time on the board is kept with it */
  if (run)
    await env.DB.prepare(
      'INSERT INTO runs (pid, ti, t, run, v, ts) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM times WHERE pid = ?1 AND ti = ?2 AND t = ?3) ' +
        'ON CONFLICT(pid, ti) DO UPDATE SET t = excluded.t, run = excluded.run, v = excluded.v, ts = excluded.ts'
    )
      .bind(b.pid, b.ti, t, JSON.stringify(run), b.v, now)
      .run();
  const board = await top(env, b.ti, b.pid);
  const r0 = board.rows[0];
  await send({ done: 1, ok: true, t, wr: !!(r0 && r0.me && r0.t === t), top: board });
}

async function api(req, env, url, ctx) {
  if (!env.DB) return bad('offline', 503);
  const path = url.pathname;

  await ensure(env);
  if (req.method === 'GET' && path === '/api/stats') return json(await stats(env));

  if (req.method === 'GET' && path === '/api/rank') {
    const pid = url.searchParams.get('pid');
    return json(await ranking(env, pid && PID_RE.test(pid) ? pid : null));
  }

  if (req.method === 'GET' && path === '/api/top') {
    const ti = +url.searchParams.get('ti'),
      pid = url.searchParams.get('pid');
    if (!Number.isInteger(ti) || ti < 0 || ti >= BOARDS) return bad('stage');
    return json(await top(env, ti, pid && PID_RE.test(pid) ? pid : null));
  }

  if (req.method !== 'POST') return bad('not found', 404);
  /* only the game's own pages may write */
  const origin = req.headers.get('origin');
  if (origin && origin !== url.origin) return bad('origin', 403);
  const b = await readBody(req, path === '/api/time' ? RUN_BODY : 2048);
  if (!b || typeof b !== 'object') return bad('body');
  if (!PID_RE.test(b.pid || '')) return bad('player');
  /* pings have their own limit: one counted per player every PING_MS */
  if (path === '/api/ping') return json(await ping(env, req, b.pid, b.runs));
  if (await limited(env, req)) return bad('slow down', 429);

  if (path === '/api/name') {
    const name = cleanName(b.name);
    if (!name) return bad('name');
    const taken = await env.DB.prepare('SELECT pid FROM names WHERE name = ?1').bind(name).first();
    if (taken && taken.pid !== b.pid) return bad('taken', 409);
    await env.DB.prepare(
      'INSERT INTO names (pid, name, ts) VALUES (?1, ?2, ?3) ON CONFLICT(pid) DO UPDATE SET name = excluded.name, ts = excluded.ts'
    )
      .bind(b.pid, name, Date.now())
      .run();
    return json({ ok: true, name });
  }

  /* a new recovery code for a named player; the old one stops working */
  if (path === '/api/code') {
    await ensure(env);
    const named = await env.DB.prepare('SELECT 1 FROM names WHERE pid = ?1').bind(b.pid).first();
    if (!named) return bad('no name', 409);
    const code = newCode();
    await env.DB.prepare(
      'INSERT INTO codes (pid, h, ts) VALUES (?1, ?2, ?3) ON CONFLICT(pid) DO UPDATE SET h = excluded.h, ts = excluded.ts'
    )
      .bind(b.pid, await sha(code), Date.now())
      .run();
    return json({ code });
  }

  /* a recovery code gives back the player id it belongs to, with its name and records */
  if (path === '/api/claim') {
    await ensure(env);
    const code = cleanCode(b.code);
    if (!CODE_RE.test(code)) return bad('code');
    const row = await env.DB.prepare('SELECT c.pid, n.name FROM codes c JOIN names n ON n.pid = c.pid WHERE c.h = ?1')
      .bind(await sha(code))
      .first();
    if (!row) return bad('code', 404);
    return json({ pid: row.pid, name: row.name });
  }

  if (path === '/api/time') {
    const ti = b.ti,
      t = b.t;
    if (!Number.isInteger(ti) || ti < 0 || ti >= BOARDS) return bad('stage');
    if (typeof t !== 'number' || !isFinite(t) || t <= 0) return bad('time');
    if (!CAR_RE.test(b.car || '') || !VER_RE.test(b.v || '')) return bad('car');
    const named = await env.DB.prepare('SELECT 1 FROM names WHERE pid = ?1').bind(b.pid).first();
    if (!named) return bad('no name', 409);
    const checks = env.CHECKS === '1';
    /* a time without its run is from a game too old to send one */
    if (checks && !b.run) return bad('run');
    /* the answer streams, one JSON line per step, so the game can show how the check goes */
    const { readable, writable } = new TransformStream();
    const w = writable.getWriter(),
      enc = new TextEncoder();
    const send = o => w.write(enc.encode(JSON.stringify(o) + '\n'));
    const job = (async () => {
      try {
        if (t < META.minTimes[ti]) {
          await sendToReview(env, b, send, 'impossible');
          return;
        }
        if (!checks) {
          const rounded = Math.round(t * 1000) / 1000;
          await saveTime(env, b, send, rounded, cleanSplits(b.s, rounded), b.run || null);
          return;
        }
        /* the replay runs in the Verifier, a Durable Object: a plain request has 10 ms of CPU on the free plan, an object 30 s.
           Its lines are passed on as they come. Should it fail before it is done (it never should), the time still gets the
           cheap checks below, and the miss is logged as 'noreplay' */
        let done = false;
        if (env.VERIFY === '1' && env.VERIFIER) {
          try {
            const res = await env.VERIFIER.get(env.VERIFIER.idFromName(b.pid)).fetch('https://verifier/run', {
              method: 'POST',
              body: JSON.stringify(b)
            });
            if (res.ok && res.body) {
              const rd = res.body.getReader(),
                dec = new TextDecoder();
              let buf = '';
              for (;;) {
                const { value, done: end } = await rd.read();
                if (end) break;
                buf += dec.decode(value, { stream: true });
                let i;
                while ((i = buf.indexOf('\n')) >= 0) {
                  const ln = buf.slice(0, i);
                  buf = buf.slice(i + 1);
                  if (!ln) continue;
                  await w.write(enc.encode(ln + '\n'));
                  if (ln.includes('"done"')) done = true;
                }
              }
            }
          } catch (e) {
            /* done stays false, so the cheaper check below runs instead */
            console.error('verifier', e);
          }
          if (!done) await logReject(env, b, 'noreplay');
        }
        if (!done) await verifyTime(env, b, send, false);
      } catch (e) {
        try {
          await sendToReview(env, b, send, 'server');
        } catch (e2) {
          /* the player has gone or the database is down: nobody is left to tell */
        }
      } finally {
        try {
          await w.close();
        } catch (e) {
          /* the player has already gone */
        }
      }
    })();
    if (ctx && ctx.waitUntil) ctx.waitUntil(job);
    return new Response(readable, {
      headers: {
        'content-type': 'application/x-ndjson; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff'
      }
    });
  }

  return bad('not found', 404);
}

/* the replay check's own room: a Durable Object (SQLite-backed, so it is on the free plan too) gets 30 s of CPU a request,
   where the worker gets 10 ms. One object per player, so players are checked side by side. It keeps nothing itself:
   the result goes to the D1 database as from the worker */
export class Verifier {
  constructor(state, env) {
    this.env = env;
  }
  async fetch(req) {
    let b = null;
    try {
      b = await req.json();
    } catch (e) {
      /* no body: turned down below */
    }
    if (!b || typeof b !== 'object') return bad('body');
    const { readable, writable } = new TransformStream();
    const w = writable.getWriter(),
      enc = new TextEncoder();
    const send = o => w.write(enc.encode(JSON.stringify(o) + '\n'));
    (async () => {
      try {
        await ensure(this.env);
        await verifyTime(this.env, b, send, true);
      } catch (e) {
        try {
          await sendToReview(this.env, b, send, 'server');
        } catch (e2) {
          /* the player has gone or the database is down: nobody is left to tell */
        }
      } finally {
        try {
          await w.close();
        } catch (e) {
          /* the player has already gone */
        }
      }
    })();
    return new Response(readable, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8' } });
  }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await api(req, env, url, ctx);
      } catch (e) {
        return bad('server', 500);
      }
    }
    return env.ASSETS.fetch(req);
  }
};
