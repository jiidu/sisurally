/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
/* The world leaderboard's worker with a database in memory in place of Cloudflare D1 */
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { Verifier } from '../worker/index.js';
import { makeSim, META } from '../worker/sim.mjs';
import { fullThrottle, runConfig, TICKS_PER_SECOND } from './runs.mjs';

const SCHEMA = fs.readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8');
const PLAYER = 'a'.repeat(32);

/* the part of the D1 interface that the worker uses */
function createDatabase() {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  const prepare = (sql, values = []) => ({
    bind: (...bound) => prepare(sql, bound),
    first: async () => db.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...values) }),
    run: async () => db.prepare(sql).run(...values)
  });
  return {
    prepare,
    batch: async statements => {
      for (const statement of statements) await statement.run();
    }
  };
}

function createServer({ checks = '0', verify = '0' } = {}) {
  const env = { DB: createDatabase(), CHECKS: checks, VERIFY: verify };
  env.VERIFIER = {
    idFromName: name => name,
    get: () => ({ fetch: (url, init) => new Verifier({}, env).fetch(new Request(url, init)) })
  };
  const post = async (path, body) => {
    const request = new Request(`https://sisurally.test${path}`, { method: 'POST', body: JSON.stringify(body) });
    const response = await worker.fetch(request, env, {});
    return { status: response.status, lines: (await response.text()).trim().split('\n').map(JSON.parse) };
  };
  const sendTime = async body => {
    await post('/api/name', { pid: PLAYER, name: 'TESTER' });
    return post('/api/time', { pid: PLAYER, ti: 0, car: META.cars[0], v: META.version, ...body });
  };
  return { env, post, sendTime };
}

/* a run that gets to the finish, cut at the finish as the game sends it */
async function createRun() {
  const cfg = runConfig();
  const { t } = await makeSim().replay({ cfg, bytes: fullThrottle(120), lap: 0 });
  const d = Buffer.from(fullThrottle(Math.round(t * TICKS_PER_SECOND) / TICKS_PER_SECOND)).toString('base64');
  return { t, run: { cfg, lap: 0, z: 'raw', d } };
}

test('a possible time goes on the board when the checks are off', async () => {
  const { lines } = await createServer().sendTime({ t: 24.717 });
  assert.equal(lines.at(-1).ok, true);
  assert.deepEqual(
    lines.at(-1).top.rows.map(row => [row.name, row.t]),
    [['TESTER', 24.717]]
  );
});

test('a time too short to be driven waits for the admins on every board', async () => {
  for (let ti = 0; ti < META.boards.length; ti++) {
    const server = createServer();
    const { lines } = await server.sendTime({ ti, t: META.minTimes[ti] - 0.001 });
    assert.equal(lines.at(-1).ok, false);
    assert.equal(lines.at(-1).review, true);
    const count = table => server.env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first();
    assert.equal((await count('times')).n, 0);
    assert.equal((await count('rejects')).n, 1);
  }
});

/* the numbers are in the database: a board that moved would give its times to another stage */
test('the boards keep their numbers when stages are added', () => {
  assert.deepEqual(META.names, [
    'MUSTALAMPI',
    'SARRIOJÄRVI',
    'OUNINPOHJA',
    'AITTAJÄRVI',
    'HIMOS',
    'MÖKKIPERÄ',
    'MONACO',
    'KAAMOS',
    'VESIVEHMAA',
    'TEST AREA',
    'DAKAR'
  ]);
  assert.equal(META.boards[META.testBoard], -1);
});

test('a run goes to the board of its own stage only', async () => {
  const { t, run } = await createRun();
  for (let board = 0; board < META.boards.length; board++) {
    const isTest = board === META.testBoard;
    const own = {
      ...run,
      lap: isTest ? 1 : 0,
      cfg: runConfig({ ti: META.boards[board], mode: isTest ? 'test' : 'attack' })
    };
    const answer = async sent =>
      (await createServer({ checks: '1' }).sendTime({ ti: board, t, run: sent })).lines.at(-1);
    assert.notEqual((await answer(own)).why, 'stage', META.names[board]);
    const other = { ...own, cfg: { ...own.cfg, ti: META.boards[(board + 1) % META.boards.length] } };
    assert.equal((await answer(other)).why, 'stage', META.names[board]);
  }
});

test('a player without a name cannot send a time', async () => {
  const body = { pid: PLAYER, ti: 0, t: 30, car: META.cars[0], v: META.version };
  assert.equal((await createServer().post('/api/time', body)).status, 409);
});

test('with the checks on, the length of the run must fit the time', async () => {
  const { t, run } = await createRun();
  const server = createServer({ checks: '1' });
  assert.equal((await server.sendTime({ t: t - 5, run })).lines.at(-1).why, 'ticks');
  assert.equal((await server.sendTime({ t, run })).lines.at(-1).ok, true);
});

test('with the replay on, an honest run passes and a false time does not', async () => {
  const { t, run } = await createRun();
  const server = createServer({ checks: '1', verify: '1' });
  const honest = (await server.sendTime({ t, run })).lines.at(-1);
  assert.equal(honest.ok, true, JSON.stringify(honest));
  /* the same run with its last second cut off, and a time to fit */
  const cut = {
    ...run,
    d: Buffer.from(Buffer.from(run.d, 'base64').subarray(0, -4 * TICKS_PER_SECOND)).toString('base64')
  };
  const cheat = (await server.sendTime({ t: t - 1, run: cut })).lines.at(-1);
  assert.equal(cheat.ok, false, JSON.stringify(cheat));
});
