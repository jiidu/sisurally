/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
/* Sisu Rally: the world leaderboard's replay check. tools/build-sim.js puts this after the game's own scripts (js/*.js)
   inside makeSim() in worker/sim.mjs, so it sees the game exactly as a browser does, one fresh copy per check.
   A run is driven again from its recorded inputs alone (physics.js: session.vin); the finish time the game gets here is the official one. */

/* nobody averages this much from a standing start (m/s, 216 km/h): the best real times are under 36 m/s on every stage */
const IMPOSSIBLE_AVERAGE = 60;

/* seconds: a time below this cannot have been driven. ti: a stage, or -1 for the test area */
function shortestTime(ti) {
  build(ti);
  const metres = isOpenRoad
    ? roadDistances[finishIndex] - roadDistances[startIndex]
    : roadDistances[ROAD_POINTS - 1] + roadSegmentLengths[ROAD_POINTS - 1];
  return Math.round((metres / IMPOSSIBLE_AVERAGE) * 1000) / 1000;
}

/* what the checks need to know about the game, without driving anything */
function simMeta() {
  /* the stage of every board, in the order of the boards */
  const boards = [];
  for (let ti = -1; ti < TRACKS.length; ti++) boards[boardOf(ti)] = ti;
  return {
    version: VERSION,
    stages: TRACKS.length,
    boards,
    testBoard: TEST_BOARD,
    names: boards.map(ti => TRACKS[ti].n),
    classes: CLASSES.length,
    vinMax: VIN_MAX,
    minTimes: boards.map(shortestTime),
    splits: SPLITS.length,
    cars: CARS.map(d => d.id),
    parts: PARTS.map(p => p.id),
    wx: Object.keys(WXS),
    tune: Object.fromEntries(TUNE.map(r => [r.k, [r.min, r.max]]))
  };
}

/* run: {cfg, lap, bytes}. progress(share) is awaited now and then, so the answer can stream.
   Returns {t, s} (the time and its split times) or {why} */
async function simReplay(run, progress) {
  const c = run.cfg,
    v = run.bytes,
    total = v.length >> 2;
  const def = carBy(c.car);
  save = newSave();
  save.cls = c.cls;
  save.car = c.car;
  save.raceN = c.raceN;
  save.coffee = c.coffee;
  save.sabo = c.sabo;
  save.owned = {};
  save.owned[c.car] = Object.assign(newOwn(), { parts: c.pr, setups: {}, look: defLook(def) });
  save.owned[c.car].setups[c.ti] = c.su;
  currentWeather = WXS[c.wx] || WXS.clear;
  NIGHT = !!c.night;
  DAWN = c.sky || false;
  fade = null;
  PAD = null;
  TCH = null;
  /* no leaderboard inside the check itself */
  lbQueue = null;
  lbJudge = null;
  const laps = [];
  const opl = onPlayerLap;
  onPlayerLap = function (lt) {
    const R = session;
    laps.push({ n: R.player.laps, lt, off: !!R.lapOff, s: (R.spl || []).slice() });
    return opl(lt);
  };
  startSession(c.mode, c.ti, c.cls, c.slot);
  session.vin = v;
  let k = 0;
  for (;;) {
    const R = session;
    if (!R) return { why: 'ended' };
    const p = R.player;
    if (R.mode != 'test' && p.fin != null)
      return { t: p.fin, s: R.spl && R.spl.length == SPLITS.length ? R.spl.slice() : null };
    if (R.mode == 'test') {
      const L = laps.find(q => q.n == run.lap);
      if (L) return L.off ? { why: 'off' } : { t: L.lt, s: L.s.length == SPLITS.length ? L.s : null };
    }
    if (R.t >= total + 600) return { why: 'nofinish' };
    /* the player's reset (R) starts before the fade moves on, as in step() in main.js */
    const i = R.t * 4;
    if (i + 3 < v.length && v[i + 3] & VIN_RESET && !fade && R.phase == 'go' && p.fin == null) fadeTo(plReset);
    if (fade) {
      fade.t++;
      if (fade.t == 20) fade.cb();
      if (fade.t >= 40) fade = null;
    }
    stepRace();
    if (++k % 900 == 0 && progress) await progress(Math.min(1, R.t / total));
  }
}
