/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* World: the terrain, the road and the track built from the data. */
const FOC = 248,
  LDIR = nrm([-0.62, 0.52, -0.46]),
  SHV = [-LDIR[0] / LDIR[1], -LDIR[2] / LDIR[1]],
  SHADOW = 'rgba(40,52,96,.3)';
/* where the garage stands on the test area: drive into it to leave */
let GARAGE_XZ = null,
  GAR_K = 48;
let HOLE = new Uint8Array(1),
  isAsphaltAt = new Uint8Array(ROAD_POINTS),
  isTunnelAt = new Uint8Array(ROAD_POINTS),
  tunnels = [],
  HIDECAR = null,
  FOGOV = null,
  LAMPI = 0;
function startLights() {
  if (typeof session == 'undefined' || !session || session.test) return [0, 0];
  if (session.phase == 'count') return [Math.min(3, Math.floor(session.t / 60) + 1), 0];
  return session.time < 1.2 ? [0, 1] : [0, 0];
}
let currentTrack,
  currentTrackIndex = 0,
  hm,
  qs,
  qBase,
  qDay,
  trees,
  tgrid,
  poles,
  roadX,
  roadZ,
  roadDirX,
  roadDirZ,
  roadTurn,
  pathLen,
  archParts,
  roadSegmentLengths,
  roadCurvature;
const smoothedCurvature = new Float32Array(ROAD_POINTS);
let roadHazards = [];
let minimap = null,
  paceNoteList = [],
  roadDistances = null,
  fx = [],
  isOpenRoad = 0,
  startIndex = 0,
  finishIndex = ROAD_POINTS;
const FXFREE = [],
  segs = [];
let segHead = 0;
for (let i = 0; i < 900; i++)
  segs.push({
    p: [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0]
    ],
    a: 0,
    on: false
  });
function addFx(o) {
  if (DET < 0.9 && Math.random() > DET + 0.1) return;
  const q = FXFREE.pop() || { c: [0, 0, 0] };
  q.x = o.x;
  q.y = o.y;
  q.z = o.z;
  q.vx = o.vx;
  q.vy = o.vy;
  q.vz = o.vz;
  q.l = o.l;
  q.s = o.s;
  q.c[0] = o.c[0];
  q.c[1] = o.c[1];
  q.c[2] = o.c[2];
  q.smoke = o.smoke || 0;
  q.grow = o.grow || 0;
  q.hot = o.hot || 0;
  fx.push(q);
  if (fx.length > 1500) killFx(0);
}
function killFx(k) {
  const q = fx[k];
  fx[k] = fx[fx.length - 1];
  fx.pop();
  FXFREE.push(q);
}
function addSeg(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) {
  const s = segs[segHead];
  segHead = (segHead + 1) % segs.length;
  const P = s.p;
  P[0][0] = ax;
  P[0][1] = ay;
  P[0][2] = az;
  P[1][0] = bx;
  P[1][1] = by;
  P[1][2] = bz;
  P[2][0] = cx;
  P[2][1] = cy;
  P[2][2] = cz;
  P[3][0] = dx;
  P[3][1] = dy;
  P[3][2] = dz;
  s.a = 0;
  s.on = true;
}
const roadIndex = k =>
  isOpenRoad
    ? k < 0
      ? 0
      : k > ROAD_POINTS - 1
        ? ROAD_POINTS - 1
        : k
    : ((k % ROAD_POINTS) + ROAD_POINTS) % ROAD_POINTS;

function hAt(x, z) {
  x = clamp(x, 0, N - 0.001);
  z = clamp(z, 0, N - 0.001);
  const i = x | 0,
    j = z | 0,
    fx_ = x - i,
    fz = z - j,
    a = i * M + j;
  return (
    hm[a] * (1 - fx_) * (1 - fz) + hm[a + M] * fx_ * (1 - fz) + hm[a + 1] * (1 - fx_) * fz + hm[a + M + 1] * fx_ * fz
  );
}
const lakeD = (x, z) =>
  currentTrack.lake ? Math.hypot((x - N / 2) / currentTrack.lake[0], (z - N / 2) / currentTrack.lake[1]) : 9;

/* the middle of the road from the stage's path: places, directions and how much it turns */
function traceRoad() {
  roadX = new Float32Array(ROAD_POINTS);
  roadZ = new Float32Array(ROAD_POINTS);
  roadDirX = new Float32Array(ROAD_POINTS);
  roadDirZ = new Float32Array(ROAD_POINTS);
  roadTurn = new Float32Array(ROAD_POINTS);
  for (let k = 0; k < ROAD_POINTS; k++) {
    const p = isOpenRoad ? currentTrack.path(k / (ROAD_POINTS - 1)) : currentTrack.path((k / ROAD_POINTS) * TAU);
    roadX[k] = p[0];
    roadZ[k] = p[1];
  }
  pathLen = 0;
  for (let k = 0; k < ROAD_POINTS; k++) {
    const n = roadIndex(k + 1),
      pv = roadIndex(k - 1),
      dx = roadX[n] - roadX[pv],
      dz = roadZ[n] - roadZ[pv],
      l = Math.hypot(dx, dz) || 1;
    roadDirX[k] = dx / l;
    roadDirZ[k] = dz / l;
    pathLen += Math.hypot(roadX[n] - roadX[k], roadZ[n] - roadZ[k]);
  }
  for (let k = 0; k < ROAD_POINTS; k++) {
    const n = roadIndex(k + 6);
    roadTurn[k] = wrapA(Math.atan2(roadDirZ[n], roadDirX[n]) - Math.atan2(roadDirZ[k], roadDirX[k]));
  }
}
/* how sharply the road bends at each point */
function measureCurvature() {
  roadSegmentLengths = new Float32Array(ROAD_POINTS);
  roadCurvature = new Float32Array(ROAD_POINTS);
  for (let k = 0; k < ROAD_POINTS; k++) {
    const n = roadIndex(k + 1);
    roadSegmentLengths[k] = Math.hypot(roadX[n] - roadX[k], roadZ[n] - roadZ[k]) * 2.3;
  }
  for (let k = 0; k < ROAD_POINTS; k++) {
    let s = 0;
    for (let j = 0; j < 6; j++) s += roadSegmentLengths[roadIndex(k + j)];
    roadCurvature[k] = s > 0.01 ? Math.abs(roadTurn[k]) / s : 0;
  }
  for (let k = 0; k < ROAD_POINTS; k++) {
    let m = 0;
    for (let j = -2; j <= 2; j++) m = Math.max(m, roadCurvature[roadIndex(k + j)]);
    smoothedCurvature[k] = m;
  }
  roadCurvature.set(smoothedCurvature.subarray(0, ROAD_POINTS));
}
/* tarmac stretches on a loose-surface stage */
function layAsphalt() {
  /* tarmac stretches on a loose-surface stage: path fractions [from,to] */
  isAsphaltAt = new Uint8Array(ROAD_POINTS);
  if (currentTrack.asph)
    for (const [a0, a1] of currentTrack.asph)
      for (let k = Math.floor(a0 * ROAD_POINTS); k < Math.min(ROAD_POINTS, Math.ceil(a1 * ROAD_POINTS)); k++)
        isAsphaltAt[k] = 1;
}
/* the tunnels of the stage */
function placeTunnels() {
  /* tunnels: gentle, level stretches well away from the start, the finish and every other bit of road */
  isTunnelAt = new Uint8Array(ROAD_POINTS);
  tunnels = [];
  if (currentTrack.tunnel) {
    const RT = rng(currentTrack.seed * 7 + 11),
      len = currentTrack.tunLen || 26,
      lo = startIndex + 60,
      span = finishIndex - startIndex - len - 120;
    for (let n = 0; n < 400 && span > 0 && tunnels.length < currentTrack.tunnel; n++) {
      const k0 = lo + ((RT() * span) | 0);
      let ok = !tunnels.some(t => Math.abs(t.s - k0) < len + 90);
      for (let j = -6; j < len + 6 && ok; j++) if (roadCurvature[roadIndex(k0 + j)] > 1 / 32) ok = false;
      if (ok) {
        let h0 = 1e9,
          h1 = -1e9;
        for (let j = 0; j < len; j++) {
          const k = roadIndex(k0 + j),
            h = currentTrack.h(roadX[k], roadZ[k]);
          h0 = Math.min(h0, h);
          h1 = Math.max(h1, h);
        }
        if (h1 - h0 > 1.4) ok = false;
      }
      for (let j = 0; j <= len && ok; j += 2) {
        const k = roadIndex(k0 + j);
        for (let q = 0; q < ROAD_POINTS; q += 2) {
          let dq = Math.abs(q - k);
          if (!isOpenRoad) dq = Math.min(dq, ROAD_POINTS - dq);
          if (dq < 40) continue;
          if (Math.hypot(roadX[q] - roadX[k], roadZ[q] - roadZ[k]) < 9) {
            ok = false;
            break;
          }
        }
      }
      if (currentTrack.lake && ok)
        for (let j = 0; j <= len; j += 3) {
          const k = roadIndex(k0 + j);
          if (lakeD(roadX[k], roadZ[k]) < 1.15) {
            ok = false;
            break;
          }
        }
      if (ok) {
        tunnels.push({ s: k0, e: k0 + len });
        for (let j = 0; j < len; j++) isTunnelAt[roadIndex(k0 + j)] = 1;
      }
    }
  }
}
/* the jumps: how much each point of the road is raised */
function buildJumps(site) {
  /* jumps: a ramp up to a crest with a sharp lip, built only where the road runs straight well before and long after */
  const JH = new Float32Array(ROAD_POINTS);
  const want = currentTrack.jumps != null ? currentTrack.jumps : 1,
    cum = new Float32Array(ROAD_POINTS);
  for (let k = 1; k < ROAD_POINTS; k++)
    cum[k] = cum[k - 1] + Math.hypot(roadX[k] - roadX[k - 1], roadZ[k] - roadZ[k - 1]);
  const RJ = rng(currentTrack.seed * 5 + 9),
    used = [];
  /* a ramp up to the crest k0 over 'up' metres of road, then a sharp lip */ const ramp = (k0, H, up) => {
    let ka = k0;
    while (ka > 1 && cum[k0] - cum[ka] < up) ka--;
    for (let k = ka; k <= k0; k++) {
      const s = (cum[k] - cum[ka]) / (cum[k0] - cum[ka] || 1);
      JH[k] = Math.max(JH[k], H * Math.pow(s, 1.5));
    }
    for (let k = k0 + 1; k < ROAD_POINTS; k++) {
      const u = (cum[k] - cum[k0]) / 2.5;
      if (u >= 1) break;
      JH[k] = Math.max(JH[k], H * (1 - u));
    }
    used.push(k0);
  };
  /* the test area: a big jump into the crossing of the figure of eight, so the car flies over the other road */
  if (currentTrack.test) {
    let bd = 1e9,
      ca = -1;
    for (let a = 0; a < ROAD_POINTS; a += 1)
      for (let b = (a + ROAD_POINTS / 4) | 0; b < a + (ROAD_POINTS * 3) / 4; b += 2) {
        const q = roadIndex(b),
          d = Math.hypot(roadX[a] - roadX[q], roadZ[a] - roadZ[q]);
        if (d < bd) {
          bd = d;
          ca = a;
        }
      }
    if (ca > 0) {
      let k0 = ca;
      while (k0 > 1 && cum[ca] - cum[k0] < 4.5) k0--;
      ramp(k0, 1.75, 16);
    }
  }
  for (let n = 0; n < 400 && used.length < want + (currentTrack.test ? 1 : 0); n++) {
    const k0 =
      Math.max(startIndex, 40) +
      50 +
      ((RJ() * (Math.min(finishIndex, ROAD_POINTS - 60) - Math.max(startIndex, 40) - 200)) | 0);
    if (k0 < 60 || k0 > ROAD_POINTS - 160) continue;
    let ka = k0,
      kb = k0;
    while (ka > 1 && cum[k0] - cum[ka] < 10) ka--;
    while (kb < ROAD_POINTS - 2 && cum[kb] - cum[k0] < 44) kb++;
    let ok = used.every(u => Math.abs(u - k0) > 120);
    for (let k = ka - 6; k <= kb && ok; k++) {
      const q = roadIndex(k);
      if (roadCurvature[q] > 1 / 80 || isTunnelAt[q] || (currentTrack.lake && lakeD(roadX[q], roadZ[q]) < 1.2))
        ok = false;
    }
    if (!ok) continue;
    ramp(k0, 1.05, 10);
  }
  jumpIndexes = used;
  Object.assign(site, { JH });
}
/* the sharpest bend just ahead of each point */
function findRunIns(site) {
  /* how sharp the road gets just ahead: the run-in to a corner is kept smooth so a ripple cannot throw the car off line */
  const CA = new Float32Array(ROAD_POINTS);
  for (let k = 0; k < ROAD_POINTS; k++) {
    let m = 0;
    for (let j = -4; j <= 30; j += 2) m = Math.max(m, roadCurvature[roadIndex(k + j)]);
    CA[k] = m;
  }
  Object.assign(site, { CA });
}
/* the road point nearest to (x,z), looking at every second one; raiseTerrain asks this for every corner of the ground,
   so it is a small function of its own that the browser can make fast */
function nearestRoadPoint(x, z) {
  const xs = roadX,
    zs = roadZ;
  let nearest = 0,
    best = 1e9;
  for (let k = 0; k < ROAD_POINTS; k += 2) {
    const dx = xs[k] - x,
      dz = zs[k] - z,
      dd = dx * dx + dz * dz;
    if (dd < best) {
      best = dd;
      nearest = k;
    }
  }
  return nearest;
}
/* the heights of the ground, with the road levelled into it */
function raiseTerrain(site) {
  const { JH, CA } = site;
  const td = new Float32Array(M * M);
  hm = new Float32Array(M * M);
  HOLE = new Uint8Array(M * M);
  const KBV = new Uint16Array(M * M),
    RH = rng(currentTrack.seed * 17 + 3);
  for (let i = 0; i < M; i++)
    for (let j = 0; j < M; j++) {
      let kb = nearestRoadPoint(i, j),
        d = Math.sqrt((roadX[kb] - i) * (roadX[kb] - i) + (roadZ[kb] - j) * (roadZ[kb] - j));
      td[i * M + j] = d;
      let h = currentTrack.h(i, j);
      {
        for (let k = kb - 2; k <= kb + 2; k++) {
          const q = roadIndex(k),
            dx = roadX[q] - i,
            dz = roadZ[q] - j,
            dd = dx * dx + dz * dz;
          if (dd <= d * d) {
            d = Math.sqrt(dd);
            kb = q;
          }
        }
        let rx = roadX[kb],
          rz = roadZ[kb];
        for (const q of [roadIndex(kb + 1), roadIndex(kb - 1)]) {
          const ex = roadX[q] - roadX[kb],
            ez = roadZ[q] - roadZ[kb],
            l2 = ex * ex + ez * ez;
          if (l2 < 1e-6) continue;
          const u = ((i - roadX[kb]) * ex + (j - roadZ[kb]) * ez) / l2;
          if (u > 0 && u < 1) {
            rx = roadX[kb] + ex * u;
            rz = roadZ[kb] + ez * u;
            break;
          }
        }
        const hr = currentTrack.h(rx, rz),
          w = clamp((d - 2.6) / 5, 0, 1);
        h = hr + (h - hr) * w * w * (3 - 2 * w);
      }
      if (d >= 1.7 && d < 2.6) h += 0.2;
      if (d < 1.9 && !currentTrack.flat && !isAsphaltAt[kb] && !isTunnelAt[kb]) {
        const cf = CA[kb] > 1 / 40 ? 0.15 : CA[kb] > 1 / 70 ? 0.5 : 1,
          rh = RH();
        h += 0.07 * cf * Math.sin(i * 1.9 + j * 0.7) * Math.cos(j * 1.6 - i * 0.4);
        if (rh < 0.035 && cf == 1) {
          h -= 0.22;
          HOLE[i * M + j] = 1;
        }
      }
      if (JH[kb]) h += JH[kb] * clamp((7 - d) / 4, 0, 1);
      KBV[i * M + j] = kb;
      hm[i * M + j] = h;
    }
  Object.assign(site, { td, KBV });
}
/* the kind and the colour of every square of ground, and the trees, stumps and flowers on it */
function paintGround(site) {
  const { R, td, KBV } = site;
  qs = new Uint8Array(N * N);
  qBase = new Float32Array(N * N * 3);
  qDay = new Float32Array(N * N * 3);
  trees = [];
  tgrid = new Array(N * N).fill(null);
  const tg = k => tgrid[k] || (tgrid[k] = []);
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const a = i * M + j,
        b = a + M,
        cc = a + M + 1,
        d = a + 1;
      const tq = (td[a] + td[b] + td[cc] + td[d]) / 4,
        hq = (hm[a] + hm[b] + hm[cc] + hm[d]) / 4;
      const dh1 = hm[cc] - hm[a],
        dh2 = hm[b] - hm[d],
        n = nrm([-dh1 - dh2, 2, dh2 - dh1]);
      const s = 0.5 + 0.62 * Math.max(0, dot(n, LDIR));
      const inLake = currentTrack.lake ? lakeD(i + 0.5, j + 0.5) < 1 : false;
      let st = 0,
        col;
      if (tq < 1.7) {
        st = 1;
        col =
          isAsphaltAt[KBV[a]] && currentTrack.surf != 'tarmac'
            ? ASPH_C[(i + j) & 1]
            : (i + j) & 1
              ? currentTrack.road
              : currentTrack.road2;
        if (currentTrack.lake && currentTrack.surf == 'ice' && (i * 3 + j * 7) % 5 == 0) col = [158, 184, 214];
        if (HOLE[a] || HOLE[b] || HOLE[cc] || HOLE[d]) col = col.map(v => v * 0.78);
      } else if (tq < 2.6) {
        st = 2;
        col = currentTrack.edge;
      } else {
        if (currentTrack.lake && currentTrack.iceCol && inLake)
          col = (i * 5 + j * 3) % 7 ? currentTrack.iceCol[0] : currentTrack.iceCol[1];
        else if (currentTrack.lake && !currentTrack.iceCol && !inLake) col = currentTrack.shore;
        else if (currentTrack.rock && ((hq > 2.4 && (i * 7 + j * 3) % 4 == 0) || (hq > 6 && (i + j) % 3 == 0)))
          col = currentTrack.rock;
        else col = (i * 3 + j) % 4 ? currentTrack.off : currentTrack.off2;
      }
      if (tq < 3.1 && isTunnelAt[KBV[a]]) col = col.map(v => v * 0.48);
      qs[i * N + j] = st;
      const q = (i * N + j) * 3;
      for (let k = 0; k < 3; k++) {
        qDay[q + k] = col[k] * s;
        qBase[q + k] = col[k] * s * currentTrack.amb * currentTrack.tint[k];
      }
      if (
        st == 0 &&
        tq > 2.9 &&
        !inLake &&
        !currentTrack.city &&
        R() < (currentTrack.desert ? 0.03 : currentTrack.summer ? 0.09 : 0.05)
      ) {
        const t = { x: i + R(), z: j + R(), s: 0.7 + R() * 0.6, k: 21, v: R(), nc: 1 };
        t.y = hAt(t.x, t.z);
        tg(i * N + j).push(t);
      }
      if (st == 0 && tq > 3.8) {
        const okL =
          !currentTrack.lake ||
          lakeD(i + 0.5, j + 0.5) >
            (currentTrack.iceCol ? 1.2 : 1.05); /* an open snowy shore round a forest lake, so it shows from the road */
        if (okL && (!currentTrack.treeMaxH || hq < currentTrack.treeMaxH) && R() < currentTrack.trees) {
          const r = R(),
            t = {
              x: i + 0.2 + R() * 0.6,
              z: j + 0.2 + R() * 0.6,
              s: 0.7 + R() * 0.7,
              k: currentTrack.summer ? (r < 0.24 ? 5 : r < 0.5 ? 20 : 0) : r < 0.1 ? 5 : r < 0.36 ? 20 : 0,
              v: R(),
              bare: !currentTrack.summer
            };
          if (R() < 0.12) t.s *= 0.55;
          t.y = hAt(t.x, t.z);
          trees.push(t);
          tg(i * N + j).push(t);
        } else if (okL && !currentTrack.city && !currentTrack.desert && R() < 0.045) {
          const t = { x: i + 0.2 + R() * 0.6, z: j + 0.2 + R() * 0.6, s: 0.85 + R() * 0.4, k: 22, r: 0.3 };
          t.y = hAt(t.x, t.z);
          tg(i * N + j).push(t);
        } else if (currentTrack.rocks && R() < currentTrack.rocks) {
          const t = { x: i + 0.5, z: j + 0.5, s: 0.5 + R() * 0.7, k: 1 };
          t.y = hAt(t.x, t.z);
          trees.push(t);
          tg(i * N + j).push(t);
        }
      }
    }
  Object.assign(site, { tg });
}
/* the co-driver's notes: the bends and the jumps */
function writePaceNotes() {
  roadDistances = new Float32Array(ROAD_POINTS);
  for (let k = 1; k < ROAD_POINTS; k++) roadDistances[k] = roadDistances[k - 1] + roadSegmentLengths[k - 1];
  paceNoteList = [];
  if (isOpenRoad) {
    let k = startIndex;
    while (k < finishIndex) {
      if (roadCurvature[k] > 1 / 90) {
        const s = k;
        let minR = 1e9,
          sum = 0;
        while (k < finishIndex && roadCurvature[k] > 1 / 115) {
          minR = Math.min(minR, 1 / roadCurvature[k]);
          sum += roadTurn[k];
          k++;
        }
        if (k - s >= 3) {
          const sev = minR < 14 ? 'HAIRPIN' : minR < 26 ? 'SHARP' : minR < 42 ? 'MEDIUM' : 'EASY',
            last = paceNoteList[paceNoteList.length - 1];
          if (last && Math.sign(sum) == last.dir && s - last.e < 10) {
            last.e = k;
            if (minR < last.minR) {
              last.minR = minR;
              last.sev = sev;
            }
          } else paceNoteList.push({ type: 'turn', s, e: k, minR, sev, dir: Math.sign(sum) || 1 });
        }
      } else k++;
    }
    const hp = new Float32Array(ROAD_POINTS);
    for (let k = 0; k < ROAD_POINTS; k++) hp[k] = hAt(roadX[k], roadZ[k]);
    for (let k = startIndex + 3; k < finishIndex - 10; k++) {
      if (hp[k] >= hp[k - 2] && hp[k] >= hp[k + 2] && hp[k] - hp[k + 8] > 0.45) {
        paceNoteList.push({ type: 'jump', s: k - 2, e: k + 3, sev: 'JUMP', dir: 0 });
        k += 14;
      }
    }
    paceNoteList.sort((a, b) => a.s - b.s);
  }
}
/* the shape of the stage for the small map */
function drawMinimap() {
  minimap = { pts: [], x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
  for (let k = 0; k < ROAD_POINTS; k += 6) {
    minimap.pts.push([roadX[k], roadZ[k]]);
    minimap.x0 = Math.min(minimap.x0, roadX[k]);
    minimap.x1 = Math.max(minimap.x1, roadX[k]);
    minimap.z0 = Math.min(minimap.z0, roadZ[k]);
    minimap.z1 = Math.max(minimap.z1, roadZ[k]);
  }
}
/* the marker poles along the road */
function placePoles() {
  poles = [];
  if (!currentTrack.city)
    for (let k = 4; k < ROAD_POINTS; k += 24)
      if (!isTunnelAt[k])
        for (const sd of [-1, 1]) {
          const x = roadX[k] - roadDirZ[k] * sd * 2.9,
            z = roadZ[k] + roadDirX[k] * sd * 2.9;
          poles.push({ x, z, y: hAt(x, z) });
        }
}
/* the start and finish arch with its lamps */
function buildArch() {
  const dark = [40, 44, 52];
  archParts = [
    [-0.08, 0.08, 3.05, 3.2, -0.5, 2.6, dark],
    [-0.08, 0.08, -3.2, -3.05, -0.5, 2.6, dark],
    [-0.1, 0.1, 3.04, 3.21, 2.6, 2.75, [255, 214, 150], 0, 1],
    [-0.1, 0.1, -3.21, -3.04, 2.6, 2.75, [255, 214, 150], 0, 1]
  ];
  for (let s = 0; s < 10; s++) {
    const b0 = -3.05 + s * 0.61;
    archParts.push([-0.04, 0.04, b0, b0 + 0.61, 2.05, 2.5, s % 2 ? [214, 220, 230] : [28, 32, 40]]);
  }
  archParts.push([-0.1, 0.1, -0.48, 0.48, 2.5, 2.9, [20, 20, 24]]);
  LAMPI = archParts.length;
  for (const cb of [-0.3, 0, 0.3]) archParts.push([-0.13, 0.13, cb - 0.09, cb + 0.09, 2.6, 2.8, [50, 50, 54], 0, 0]);
}
function build(ti) {
  currentTrackIndex = ti;
  currentTrack = TRACKS[ti];
  GARAGE_XZ = null;
  const R = rng(currentTrack.seed);
  isOpenRoad = currentTrack.open ? 1 : 0;
  startIndex = isOpenRoad ? 24 : 0;
  finishIndex = isOpenRoad ? ROAD_POINTS - 90 : ROAD_POINTS;
  const site = { R };
  traceRoad();
  measureCurvature();
  layAsphalt();
  placeTunnels();
  buildJumps(site);
  findRunIns(site);
  raiseTerrain(site);
  paintGround(site);
  writePaceNotes();
  preparePlacing(site);
  placeCabins(site);
  placeCornerThings(site);
  placeLogsAndRocks(site);
  placeBushes(site);
  placeAnimals(site);
  placeFences(site);
  placePowerLines(site);
  placeTestGarage(site);
  buildCity(site);
  placeExtras(site.addP, site.clearT, site.far);
  placeHazards(site);
  drawMinimap();
  placePoles();
  buildArch();
  while (fx.length) FXFREE.push(fx.pop());
  for (const s of segs) s.on = false;
}
