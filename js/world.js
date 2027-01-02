/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* World: terrain build, car models, software polygon renderer. */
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

function build(ti) {
  currentTrackIndex = ti;
  currentTrack = TRACKS[ti];
  GARAGE_XZ = null;
  const R = rng(currentTrack.seed);
  isOpenRoad = currentTrack.open ? 1 : 0;
  startIndex = isOpenRoad ? 24 : 0;
  finishIndex = isOpenRoad ? ROAD_POINTS - 90 : ROAD_POINTS;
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
  /* tarmac stretches on a loose-surface stage: path fractions [from,to] */
  isAsphaltAt = new Uint8Array(ROAD_POINTS);
  if (currentTrack.asph)
    for (const [a0, a1] of currentTrack.asph)
      for (let k = Math.floor(a0 * ROAD_POINTS); k < Math.min(ROAD_POINTS, Math.ceil(a1 * ROAD_POINTS)); k++)
        isAsphaltAt[k] = 1;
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
  /* how sharp the road gets just ahead: the run-in to a corner is kept smooth so a ripple cannot throw the car off line */
  /* jumps: a ramp up to a crest with a sharp lip, built only where the road runs straight well before and long after */
  const JH = new Float32Array(ROAD_POINTS);
  {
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
  }
  const CA = new Float32Array(ROAD_POINTS);
  for (let k = 0; k < ROAD_POINTS; k++) {
    let m = 0;
    for (let j = -4; j <= 30; j += 2) m = Math.max(m, roadCurvature[roadIndex(k + j)]);
    CA[k] = m;
  }
  const td = new Float32Array(M * M);
  hm = new Float32Array(M * M);
  HOLE = new Uint8Array(M * M);
  const KBV = new Uint16Array(M * M),
    RH = rng(currentTrack.seed * 17 + 3);
  for (let i = 0; i < M; i++)
    for (let j = 0; j < M; j++) {
      let d = 1e9,
        kb = 0;
      for (let k = 0; k < ROAD_POINTS; k += 2) {
        const dx = roadX[k] - i,
          dz = roadZ[k] - j,
          dd = dx * dx + dz * dz;
        if (dd < d) {
          d = dd;
          kb = k;
        }
      }
      d = Math.sqrt(d);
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
  {
    /* no cabins, log piles, bushes, forest animals, fences or power lines in the city or the desert */
    const noForest = currentTrack.city || currentTrack.desert;
    const RP = rng(currentTrack.seed * 31 + 7),
      clearT = (x, z, r) => {
        for (let a = -r; a <= r; a++)
          for (let b = -r; b <= r; b++) {
            const ii = (x | 0) + a,
              jj = (z | 0) + b;
            if (ii >= 0 && jj >= 0 && ii < N && jj < N) {
              const L = tgrid[ii * N + jj];
              if (L) tgrid[ii * N + jj] = L.filter(o => o.k >= 2 && o.k != 5 && (o.k < 20 || o.k > 22));
            }
          }
      },
      addP = o => {
        if (o.x < 2 || o.z < 2 || o.x > N - 2 || o.z > N - 2) return;
        o.y = hAt(o.x, o.z);
        tg((o.x | 0) * N + (o.z | 0)).push(o);
      };
    let cab = noForest ? 10 : 0;
    for (let n = 0; n < 900 && cab < 10; n++) {
      const i = (12 + RP() * (N - 24)) | 0,
        j = (12 + RP() * (N - 24)) | 0,
        dd = td[i * M + j];
      if (dd < 8 || dd > 17) continue;
      if (currentTrack.lake && lakeD(i, j) < 1.08) continue;
      clearT(i, j, 3);
      const rot = RP() * TAU;
      addP({ x: i + 0.5, z: j + 0.5, k: 2, rot, s: 1, r: 2.2 });
      {
        const sd = RP() < 0.5 ? -1 : 1,
          co = Math.cos(rot),
          si = Math.sin(rot);
        addP({
          x: i + 0.5 + co * sd * 2.3 - si * 0.9,
          z: j + 0.5 + si * sd * 2.3 + co * 0.9,
          k: 23,
          rot: rot + Math.PI / 2,
          s: 1,
          r: 0.7
        });
      }
      cab++;
    }
    for (const n of paceNoteList) {
      if (n.type != 'turn') continue;
      const k = (n.s + n.e) >> 1,
        side = -n.dir,
        nx = -roadDirZ[k],
        nz = roadDirX[k];
      if (n.sev == 'HAIRPIN' || n.sev == 'SHARP') {
        if (currentTrack.summer && !currentTrack.desert)
          for (const off of [-8, 8]) {
            const kk = roadIndex(k + off);
            addP({
              x: roadX[kk] - roadDirZ[kk] * side * 3.7,
              z: roadZ[kk] + roadDirX[kk] * side * 3.7,
              k: 4,
              s: 1,
              r: 0.7
            });
          }
      }
      if (n.sev != 'EASY' && RP() < 0.65) {
        const x = roadX[k] + nx * side * 6.2,
          z = roadZ[k] + nz * side * 6.2;
        clearT(x, z, 2);
        addP({ x, z, k: 3, s: 1, n: 3 + ((RP() * 4) | 0), seed: (RP() * 1000) | 0, nc: 1 });
        if (!currentTrack.summer && RP() < 0.45)
          addP({
            x: x + nx * side * 1.6 + roadDirX[k] * 2,
            z: z + nz * side * 1.6 + roadDirZ[k] * 2,
            k: 6,
            s: 1,
            nc: 1
          });
      }
    }
    {
      const far = (x, z, m) => {
        for (let q = 0; q < ROAD_POINTS; q += 2) {
          const a = roadX[q] - x,
            b = roadZ[q] - z;
          if (a * a + b * b < m * m) return false;
        }
        return true;
      };
      let nl = noForest ? 10 : 0,
        nr = currentTrack.city ? 16 : 0;
      for (let n = 0; n < 800 && (nl < 10 || nr < 16); n++) {
        const k = startIndex + 30 + ((RP() * (finishIndex - startIndex - 60)) | 0),
          side = RP() < 0.5 ? -1 : 1,
          nx = -roadDirZ[k] * side,
          nz = roadDirX[k] * side;
        if (nl < 10 && RP() < 0.42) {
          const L = 5.6 + RP() * 1.2,
            x = roadX[k] + nx * L,
            z = roadZ[k] + nz * L;
          if (currentTrack.lake && lakeD(x, z) < 1.12) continue;
          if (!far(x, z, 4.4)) continue;
          const rot = Math.atan2(roadDirZ[k], roadDirX[k]) + (RP() - 0.5) * 0.5,
            co = Math.cos(rot),
            si = Math.sin(rot);
          clearT(x, z, 2);
          addP({ x, z, k: 8, rot, s: 0.85 + RP() * 0.3, r: 0.6, snow: !currentTrack.summer });
          for (const e of [-1.3, 1.2]) addP({ x: x + co * e, z: z + si * e, k: 9, s: 1, r: 0.5 });
          nl++;
        } else if (nr < 16) {
          const L = 4.7 + RP() * 2.6,
            x = roadX[k] + nx * L,
            z = roadZ[k] + nz * L;
          if (currentTrack.lake && lakeD(x, z) < 1.12) continue;
          if (!far(x, z, 4.2)) continue;
          clearT(x, z, 1);
          const s = 0.9 + RP() * 0.7;
          addP({ x, z, k: 1, s, r: 0.4 + 0.35 * s });
          nr++;
          if (RP() < 0.5) {
            const x2 = x + (RP() - 0.5) * 1.8,
              z2 = z + (RP() - 0.5) * 1.8;
            if (far(x2, z2, 4)) addP({ x: x2, z: z2, k: 1, s: 0.45 + RP() * 0.3 });
          }
        }
      }
      const offRoad = (L0, L1, m) => {
        const k = startIndex + 10 + ((RP() * (finishIndex - startIndex - 20)) | 0),
          side = RP() < 0.5 ? -1 : 1,
          L = L0 + RP() * (L1 - L0),
          x = roadX[k] - roadDirZ[k] * side * L,
          z = roadZ[k] + roadDirX[k] * side * L;
        if (currentTrack.lake && lakeD(x, z) < 1.12) return null;
        if (!far(x, z, m)) return null;
        return { x, z, k, side };
      };
      for (let n = 0, nb = noForest ? 75 : 0; n < 400 && nb < 75; n++) {
        const q = offRoad(3.4, 8.5, 3.3);
        if (!q) continue;
        const bl = [],
          cnt = 3 + ((RP() * 3) | 0);
        for (let i = 0; i < cnt; i++) bl.push([(RP() - 0.5) * 1.1, 0.3 + RP() * 0.22, (RP() - 0.5) * 0.12]);
        addP({ x: q.x, z: q.z, k: 12, s: 0.7 + RP() * 0.5, bl, nc: 1 });
        nb++;
      }
      for (let n = 0, na = noForest ? 14 : 0; n < 300 && na < 14; n++) {
        const q = offRoad(4, 7.5, 3.8);
        if (!q) continue;
        clearT(q.x, q.z, 1);
        const r = RP(),
          a = r < 0.25 ? 0 : r < 0.6 ? 1 : r < 0.8 ? 2 : 3,
          grp = a == 1 ? 1 + ((RP() * 3) | 0) : 1;
        for (let i = 0; i < grp; i++)
          addP({
            x: q.x + i * 0.9 * (RP() < 0.5 ? -1 : 1),
            z: q.z + (RP() - 0.5) * 1.2,
            k: 11,
            a,
            s: 1.25,
            dir: RP() < 0.5 ? -1 : 1,
            seed: RP() * 50,
            nc: 1
          });
        na++;
      }
      {
        let nf = noForest ? 4 : 0;
        for (let n = 0; n < 200 && nf < 4; n++) {
          const k0 = startIndex + 40 + ((RP() * (finishIndex - startIndex - 120)) | 0);
          let ok = true;
          for (let j = 0; j < 44; j++)
            if (roadCurvature[roadIndex(k0 + j)] > 1 / 70) {
              ok = false;
              break;
            }
          if (!ok) continue;
          const side = RP() < 0.5 ? -1 : 1;
          let px = null,
            pz = 0;
          for (let j = 0; j <= 44; j += 3) {
            const k = roadIndex(k0 + j),
              x = roadX[k] - roadDirZ[k] * side * 4.3,
              z = roadZ[k] + roadDirX[k] * side * 4.3;
            if ((currentTrack.lake && lakeD(x, z) < 1.12) || !far(x, z, 3.6) || isTunnelAt[k]) {
              px = null;
              continue;
            }
            if (px != null) {
              clearT((px + x) / 2, (pz + z) / 2, 0);
              addP({ x: px, z: pz, k: 24, x2: x, z2: z, y2: hAt(x, z), s: 1, r: 0.25 });
            }
            px = x;
            pz = z;
          }
          nf++;
        }
      }
      {
        let np = noForest ? 2 : 0;
        for (let n = 0; n < 60 && np < 2; n++) {
          const k0 = startIndex + 20 + ((RP() * (finishIndex - startIndex - 200)) | 0),
            side = RP() < 0.5 ? -1 : 1;
          let px = null,
            pz = 0;
          for (let j = 0; j <= 150; j += 10) {
            const k = roadIndex(k0 + j),
              x = roadX[k] - roadDirZ[k] * side * 7.5,
              z = roadZ[k] + roadDirX[k] * side * 7.5;
            if ((currentTrack.lake && lakeD(x, z) < 1.12) || !far(x, z, 6.5)) {
              px = null;
              continue;
            }
            clearT(x, z, 1);
            addP({ x, z, k: 25, x2: px, z2: pz, y2: px == null ? 0 : hAt(px, pz), s: 1, r: 0.3 });
            px = x;
            pz = z;
          }
          np++;
        }
      }
      /* street stage: armco both sides, a row of houses behind, street lamps */
      if (currentTrack.garageAt) {
        /* well past the finish line, ahead of the car at the start, so a fast lap has room to stop */ const k0 = GAR_K,
          dx = roadX[k0] - C0,
          dz = roadZ[k0] - C0,
          l = Math.hypot(dx, dz) || 1,
          x = roadX[k0] + (dx / l) * 6.5,
          z = roadZ[k0] + (dz / l) * 6.5;
        GARAGE_XZ = { x, z };
        clearT(x, z, 2.4);
        /* a low wooden garage with its door to the road, and a driveway from the road up to the door */
        const rot = Math.atan2(roadDirZ[k0], roadDirX[k0]),
          co = Math.cos(rot),
          si = Math.sin(rot),
          fs = (dx / l) * si - (dz / l) * co > 0 ? 1 : -1,
          GD = 1.3,
          fx = x - si * fs * GD,
          fz = z + co * fs * GD;
        addP({ x, z, k: 29, rot, fs, s: 1, r: 1.9, seed: 7 });
        {
          const ax = roadX[k0],
            az = roadZ[k0],
            vx = fx - ax,
            vz = fz - az,
            L2 = vx * vx + vz * vz || 1;
          for (let i = Math.floor(Math.min(ax, fx)) - 2; i <= Math.ceil(Math.max(ax, fx)) + 2; i++)
            for (let j = Math.floor(Math.min(az, fz)) - 2; j <= Math.ceil(Math.max(az, fz)) + 2; j++) {
              if (i < 0 || j < 0 || i >= N || j >= N) continue;
              const px = i + 0.5,
                pz = j + 0.5,
                u = clamp(((px - ax) * vx + (pz - az) * vz) / L2, 0, 1),
                dd = Math.hypot(px - ax - u * vx, pz - az - u * vz);
              if (dd > 1.5 || qs[i * N + j] == 1) continue;
              /* an asphalt driveway, dark grey against the snow */ const col =
                  (i + j) & 1 ? [64, 66, 70] : [72, 74, 78],
                q = (i * N + j) * 3;
              qs[i * N + j] = 1;
              for (let k = 0; k < 3; k++) {
                qDay[q + k] = col[k];
                qBase[q + k] = col[k] * currentTrack.amb * currentTrack.tint[k];
              }
            }
        }
      }
      if (currentTrack.city) {
        const BC = [
          [226, 196, 150],
          [232, 214, 178],
          [214, 160, 130],
          [236, 226, 206],
          [204, 180, 152],
          [222, 186, 170],
          [240, 232, 214],
          [206, 206, 196]
        ];
        for (const side of [-1, 1]) {
          let px = null,
            pz = 0;
          for (let k = startIndex - 12; k <= finishIndex + 30; k += 3) {
            const kk = roadIndex(k),
              x = roadX[kk] - roadDirZ[kk] * side * 3.3,
              z = roadZ[kk] + roadDirX[kk] * side * 3.3;
            if (!far(x, z, 3.05) || isTunnelAt[kk]) {
              px = null;
              continue;
            }
            clearT(x, z, 0);
            if (px != null)
              addP({
                x: px,
                z: pz,
                k: 24,
                x2: x,
                z2: z,
                y2: hAt(x, z),
                s: 1,
                r: 0.45,
                ca: [150, 154, 160],
                cb: [226, 228, 232]
              });
            px = x;
            pz = z;
          }
        }
        for (let k = startIndex - 16; k < finishIndex + 40; k += 7)
          for (const side of [-1, 1]) {
            const kk = roadIndex(k),
              nx = -roadDirZ[kk] * side,
              nz = roadDirX[kk] * side,
              L = 7.6 + RP() * 1.4,
              x = roadX[kk] + nx * L,
              z = roadZ[kk] + nz * L;
            if (currentTrack.lake && (lakeD(x, z) < 1.2 || lakeD(x, z) < lakeD(roadX[kk], roadZ[kk]))) continue;
            if (!far(x, z, 6.6)) continue;
            const w = 0.9 + RP() * 0.35,
              dp = 0.9 + RP() * 0.35,
              hg = 2.2 + RP() * 3;
            clearT(x, z, 1);
            addP({
              x,
              z,
              k: 26,
              rot: Math.atan2(roadDirZ[kk], roadDirX[kk]),
              s: 1,
              r: Math.min(w, dp) * 1.1,
              w,
              dp,
              hg,
              col: BC[(RP() * BC.length) | 0],
              rc: RP() < 0.55 ? [178, 94, 66] : [132, 128, 124],
              seed: (RP() * 1000) | 0
            });
          }
        for (let k = startIndex; k < finishIndex; k += 26) {
          const kk = roadIndex(k),
            side = ((k / 26) | 0) % 2 ? 1 : -1,
            x = roadX[kk] - roadDirZ[kk] * side * 3.8,
            z = roadZ[kk] + roadDirX[kk] * side * 3.8;
          if (far(x, z, 3.5) && !isTunnelAt[kk]) addP({ x, z, k: 27, s: 1, r: 0.2 });
        }
      }
      placeExtras(addP, clearT, far);
      roadHazards = [];
      const HR = rng(currentTrack.seed * 31 + 17),
        nh = currentTrack.city || currentTrack.flat ? 0 : HR() < 0.35 ? 0 : HR() < 0.75 ? 1 : 2;
      for (let n = 0; n < 200 && roadHazards.length < nh; n++) {
        const k = startIndex + 70 + ((HR() * (finishIndex - startIndex - 120)) | 0);
        let ok = true;
        for (let j = -18; j <= 4; j++)
          if (roadCurvature[roadIndex(k + j)] > 1 / 40) {
            ok = false;
            break;
          }
        if (
          !ok ||
          isTunnelAt[roadIndex(k - 12)] ||
          isTunnelAt[k] ||
          isTunnelAt[roadIndex(k + 12)] ||
          roadHazards.some(h => Math.abs(h.k - k) < 60) ||
          paceNoteList.some(nn => nn.type == 'jump' && Math.abs(nn.s - k) < 20)
        )
          continue;
        const side = HR() < 0.5 ? -1 : 1,
          nx = -roadDirZ[k] * side,
          nz = roadDirX[k] * side;
        if (currentTrack.lake && lakeD(roadX[k], roadZ[k]) < 1.12) continue;
        if (HR() < 0.5 || currentTrack.desert) {
          const L = 1.1,
            x = roadX[k] + nx * L,
            z = roadZ[k] + nz * L;
          addP({ x, z, k: 1, s: 1, r: 0.5 });
          roadHazards.push({ k, side, t: 'rock' });
        } else {
          const L = 2.2,
            x = roadX[k] + nx * L,
            z = roadZ[k] + nz * L,
            rot = Math.atan2(roadDirZ[k], roadDirX[k]) - side * (1.15 + HR() * 0.25),
            co = Math.cos(rot),
            si = Math.sin(rot);
          addP({ x, z, k: 8, rot, s: 0.95, r: 0.4, snow: !currentTrack.summer });
          for (const e of [-1.2, -0.6, 0, 0.6, 1.2]) addP({ x: x + co * e, z: z + si * e, k: 9, s: 1, r: 0.38 });
          roadHazards.push({ k, side, t: 'log' });
        }
      }
    }
  }
  minimap = { pts: [], x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
  for (let k = 0; k < ROAD_POINTS; k += 6) {
    minimap.pts.push([roadX[k], roadZ[k]]);
    minimap.x0 = Math.min(minimap.x0, roadX[k]);
    minimap.x1 = Math.max(minimap.x1, roadX[k]);
    minimap.z0 = Math.min(minimap.z0, roadZ[k]);
    minimap.z1 = Math.max(minimap.z1, roadZ[k]);
  }
  poles = [];
  if (!currentTrack.city)
    for (let k = 4; k < ROAD_POINTS; k += 24)
      if (!isTunnelAt[k])
        for (const sd of [-1, 1]) {
          const x = roadX[k] - roadDirZ[k] * sd * 2.9,
            z = roadZ[k] + roadDirX[k] * sd * 2.9;
          poles.push({ x, z, y: hAt(x, z) });
        }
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
  while (fx.length) FXFREE.push(fx.pop());
  for (const s of segs) s.on = false;
}

/* ---------- roadside extras: corner chevrons, advertising boards, landmarks ---------- */
const ASPH_C = [
  [88, 90, 96],
  [94, 96, 102]
];
/* an advertising board facing the road: frame on legs, coloured face, sponsor logo and name in pixel letters */
function adParts(sp, L, h0, h1, leg) {
  const p = [],
    hw = L / 2,
    dk = [44, 46, 52],
    lg = LOGOS[sp.logo],
    cw = (lg ? 6 : 0) + sp.s.length * 4 - 1,
    px = Math.min(((h1 - h0) * 0.62) / 5, (L * 0.88) / cw),
    bs = (cw * px) / 2,
    yt = (h0 + h1) / 2 + 2.5 * px;
  for (const b of [-hw * 0.72, hw * 0.72]) p.push([-leg, leg, b - leg, b + leg, -0.3, h0, [72, 74, 80]]);
  p.push(
    [-0.06, 0.06, -hw - 0.05, hw + 0.05, h0 - 0.05, h1 + 0.05, dk],
    [0.06, 0.07, -hw, hw, h0, h1, sp.col, 0, 0, 1, 10]
  );
  const put = (c0, c1, r) =>
    p.push([0.07, 0.08, bs - c1 * px, bs - c0 * px, yt - (r + 1) * px, yt - r * px, sp.tc, 0, 0, 1, 60]);
  if (lg) for (const [c0, c1, r] of bmRuns(lg)) put(c0, c1, r);
  for (const [c0, c1, r] of txtRuns(sp.s)) put(c0 + (lg ? 6 : 0), c1 + (lg ? 6 : 0), r);
  return p;
}
const MILL_P = (() => {
  const rd = [150, 66, 46],
    wd = [96, 62, 40],
    rf = [64, 56, 52],
    dk = [52, 40, 30];
  return [
    [-1, 1, -1, 1, 0, 2.6, rd, 0, 0, null, 0, 0, [0.25, 0.25, 0.25]],
    [-0.98, 0.98, -0.98, 0.98, 0, 0.12, [110, 104, 96]],
    [-0.82, 0.82, -0.82, 0.82, 2.6, 3.5, rf, 0, 0, null, 0, 0, [0.45, 0.45, 0.45]],
    [-0.86, 0.86, -0.86, 0.86, 2.55, 2.65, wd],
    [0.9, 1.02, -0.26, 0.26, 0, 0.85, dk],
    [0.74, 0.82, -0.18, 0.18, 1.6, 1.95, [230, 226, 214]],
    [0.7, 1.28, -0.07, 0.07, 3.02, 3.16, dk]
  ];
})();
/* four sails turning slowly in the wind, rebuilt every frame */
function millSails(t) {
  const th = fr * 0.018 + t.ph,
    out = [],
    hh = 3.09,
    a = 1.3;
  for (let i = 0; i < 4; i++) {
    const an = th + (i * Math.PI) / 2,
      cb = Math.cos(an),
      ch = Math.sin(an),
      pb = -ch,
      ph = cb,
      Q = (r, w) => [a, cb * r + pb * w, hh + ch * r + ph * w];
    const sail = [Q(0.5, 0), Q(2.5, 0), Q(2.5, 0.42), Q(0.5, 0.42)],
      spar = [Q(0.05, -0.04), Q(2.55, -0.04), Q(2.55, 0.04), Q(0.05, 0.04)];
    out.push(
      { q: sail, n: [1, 0, 0], c: [226, 220, 200], L: 1 },
      { q: sail.slice().reverse(), n: [-1, 0, 0], c: [200, 194, 176], L: 1 },
      { q: spar, n: [1, 0, 0], c: [84, 62, 44], L: 2 },
      { q: spar.slice().reverse(), n: [-1, 0, 0], c: [84, 62, 44], L: 2 }
    );
  }
  return out;
}
const LIGHTHOUSE_P = (() => {
  const wh = [238, 236, 230],
    rd = [196, 44, 36],
    dk = [46, 48, 54],
    p = [],
    hw = h => 0.78 - (0.26 * h) / 5.4;
  [
    [0, 1.8, wh],
    [1.8, 3.6, rd],
    [3.6, 5.4, wh]
  ].forEach(([h0, h1, c]) => {
    const a = hw(h0),
      b = hw(h1),
      d = a - b;
    p.push([-a, a, -a, a, h0, h1, c, 0, 0, null, 0, 0, [d, d, d]]);
  });
  p.push(
    [-0.72, 0.72, -0.72, 0.72, 5.4, 5.5, dk],
    [-0.34, 0.34, -0.34, 0.34, 5.5, 6.1, [255, 238, 176], 0, 1],
    [-0.5, 0.5, -0.5, 0.5, 6.1, 6.55, rd, 0, 0, null, 0, 0, [0.44, 0.44, 0.44]],
    [-0.86, 0.86, 0.9, 2.3, 0, 1.05, wh],
    [-0.92, 0.92, 0.84, 2.36, 1.05, 1.15, rd],
    [-0.6, 0.6, 1.1, 2.1, 1.15, 1.5, rd, 0, 0, null, 0, 0, [0.5, 0.5, 0.1]],
    [0.86, 0.88, 1.35, 1.75, 0, 0.7, [80, 60, 44]]
  );
  return p;
})();
/* generic box-built prop (k:28): boards, windmill, lighthouse */
function propItems(t, items) {
  const co = Math.cos(t.rot),
    si = Math.sin(t.rot),
    P = (a, b, h) => [t.x + co * a - si * b, t.y + h, t.z + si * a + co * b],
    parts = t.anim ? t.parts.concat(t.anim(t)) : t.parts;
  const fs = [];
  boxesTo(parts, P, [co, 0, si], [-si, 0, co], cam, v => pr3(v[0], v[1], v[2]), shadeBox, fs);
  if (!fs.length) return;
  fs.sort((a, b) => b[0] - a[0]);
  items.push({
    d: fs[fs.length - 1][0] + 0.5,
    k: 4,
    f: fs,
    al: t.fadeNear ? clamp((Math.hypot(cam[0] - t.x, cam[2] - t.z) - 3) / 6, 0.22, 1) : null
  });
  if (t.glow && currentTrack.amb < 0.7) {
    const p = pr3(t.x, t.y + t.glow, t.z);
    if (p) items.push({ d: p[2] - 1, k: 22, x: p[0], y: p[1], r: Math.max(5, (2.4 * FOC) / p[2]), c: '255,232,170' });
  }
}
/* one stretch of tunnel between two path points: walls, ceiling seen only from below (so the chase and helicopter cameras look in), a lamp */
function tunnelSeg(len, lamp) {
  const C = [116, 114, 108],
    p = [
      [0, len, 2.6, 2.95, -0.4, 2.4, C],
      [0, len, -2.95, -2.6, -0.4, 2.4, C],
      [0, len, 2.5, 3.15, 2.4, 2.6, [92, 90, 86]],
      [0, len, -3.15, -2.5, 2.4, 2.6, [92, 90, 86]],
      {
        q: [
          [0, -2.95, 2.4],
          [len, -2.95, 2.4],
          [len, 2.95, 2.4],
          [0, 2.95, 2.4]
        ],
        n: [0, 0, -1],
        c: [64, 64, 68],
        L: 0
      }
    ];
  if (lamp)
    p.push({
      q: [
        [len * 0.25, -0.14, 2.37],
        [len * 0.75, -0.14, 2.37],
        [len * 0.75, 0.14, 2.37],
        [len * 0.25, 0.14, 2.37]
      ],
      n: [0, 0, -1],
      c: [255, 224, 150],
      e: 1,
      L: 1
    });
  return p;
}
function portalParts(dir) {
  const S = [150, 144, 134],
    D = [96, 92, 86],
    a0 = dir < 0 ? -0.4 : 0,
    a1 = dir < 0 ? 0 : 0.4;
  return [
    [a0, a1, 2.6, 3.5, -0.4, 2.4, S],
    [a0, a1, -3.5, -2.6, -0.4, 2.4, S],
    [a0, a1, -3.5, 3.5, 2.4, 3.25, S],
    [a0 - 0.05 * dir, a1 + 0.05 * (dir < 0 ? 0 : 1), -3.6, 3.6, 3.25, 3.4, D]
  ];
}
/* an ice fisher on an upturned box over a hole, rod in hand; sometimes an ice auger, a sled or a little shelter */
function fisherParts(R) {
  const coats = [
      [206, 96, 30],
      [44, 96, 62],
      [44, 74, 146],
      [156, 34, 34],
      [96, 96, 104],
      [214, 170, 40]
    ],
    coat = coats[(R() * coats.length) | 0],
    hat = R() < 0.5 ? [70, 50, 34] : [196, 44, 44],
    skin = [226, 186, 156],
    boot = [38, 38, 48];
  const p = [
    [-0.17, 0.17, -0.17, 0.17, 0, 0.32, [64, 110, 170]],
    [-0.15, 0.15, -0.2, 0.2, 0.32, 0.78, coat],
    [-0.1, 0.1, -0.1, 0.1, 0.78, 0.96, skin],
    [-0.11, 0.11, -0.11, 0.11, 0.94, 1.06, hat],
    [0.1, 0.42, -0.16, -0.04, 0.1, 0.3, boot],
    [0.1, 0.42, 0.04, 0.16, 0.1, 0.3, boot],
    [0.08, 0.3, -0.22, -0.12, 0.5, 0.6, coat],
    [0.08, 0.3, 0.12, 0.22, 0.5, 0.6, coat],
    [0.15, 0.66, -0.02, 0.02, 0.52, 0.56, [24, 24, 24]],
    [0.64, 0.66, -0.01, 0.01, 0.06, 0.54, [210, 210, 210]],
    [0.5, 0.8, -0.13, 0.13, -0.02, 0.012, [30, 42, 66]]
  ];
  if (R() < 0.55)
    p.push([-0.42, -0.37, 0.32, 0.37, 0, 1.05, [176, 42, 30]], [-0.46, -0.33, 0.28, 0.41, 0.96, 1, [60, 60, 60]]);
  if (R() < 0.5)
    p.push([-1.05, -0.45, -0.24, 0.24, 0, 0.13, [204, 60, 40]], [-1, -0.55, -0.19, 0.19, 0.13, 0.32, [96, 74, 52]]);
  if (R() < 0.25)
    p.push(
      [-0.6, 0.4, 0.55, 1.45, 0, 1.15, R() < 0.5 ? [64, 112, 72] : [176, 64, 48]],
      [-0.62, 0.42, 0.53, 1.47, 1.15, 1.22, [60, 60, 64]]
    );
  /* a seated person: scaled down to stand beside the other people in the world */
  return p.map(b => [b[0] * 0.7, b[1] * 0.7, b[2] * 0.7, b[3] * 0.7, b[4] * 0.7, b[5] * 0.7, b[6]]);
}
/* a person standing on a footbridge, out for a walk, with the dog */
function walkerParts(b, h) {
  const coat = [60, 90, 150];
  return [
    [-0.08, 0.08, b - 0.12, b + 0.12, h, h + 0.45, [44, 44, 60]],
    [-0.12, 0.12, b - 0.18, b + 0.18, h + 0.45, h + 0.95, coat],
    [-0.09, 0.09, b - 0.09, b + 0.09, h + 0.95, h + 1.13, [226, 186, 156]],
    [-0.1, 0.1, b - 0.1, b + 0.1, h + 1.1, h + 1.2, [200, 60, 50]],
    [-0.1, 0.1, b + 0.45, b + 0.95, h + 0.12, h + 0.32, [150, 110, 70]],
    [-0.08, 0.08, b + 0.85, b + 1.05, h + 0.25, h + 0.42, [150, 110, 70]],
    [-0.08, -0.04, b + 0.5, b + 0.54, h, h + 0.14, [150, 110, 70]],
    [0.04, 0.08, b + 0.5, b + 0.54, h, h + 0.14, [150, 110, 70]],
    [-0.08, -0.04, b + 0.86, b + 0.9, h, h + 0.14, [150, 110, 70]],
    [0.04, 0.08, b + 0.86, b + 0.9, h, h + 0.14, [150, 110, 70]]
  ];
}
/* something crosses over every tunnel just behind the portal: a country road or a footpath, on a deck with ramps down to the ground either side */
function overpassParts(foot) {
  const H = 2.6,
    T_ = 3.62,
    w = foot ? 0.85 : 1.5,
    top = foot ? [130, 98, 64] : [76, 78, 84],
    S = [150, 144, 134],
    E = 12.5,
    rail = foot ? [92, 66, 42] : [184, 188, 194],
    p = [];
  p.push([-w, w, -3.6, 3.6, H, T_, top]);
  for (const s of [-1, 1]) {
    const b0 = 3.6 * s,
      b1 = E * s;
    p.push({
      q: [
        [-w, b0, T_],
        [w, b0, T_],
        [w, b1, 0],
        [-w, b1, 0]
      ],
      n: [0, 0.28 * s, 0.96],
      c: top,
      L: 0
    });
    for (const a of [-w, w])
      p.push({
        q: [
          [a, b0, T_],
          [a, b1, 0],
          [a, b1, -1],
          [a, b0, -1]
        ],
        n: [Math.sign(a), 0, 0],
        c: S,
        L: 0
      });
    p.push([-w, w, Math.min(3.15 * s, 3.6 * s), Math.max(3.15 * s, 3.6 * s), -0.4, H, S]);
  }
  for (const a of [-w, w]) {
    p.push([a - 0.04, a + 0.04, -3.6, 3.6, T_ + 0.42, T_ + 0.48, rail]);
    for (let b = -3.4; b <= 3.4; b += 1.7) p.push([a - 0.04, a + 0.04, b - 0.04, b + 0.04, T_, T_ + 0.48, rail]);
  }
  if (foot) p.push(...walkerParts(-1.4, T_));
  else for (let b = -3.3; b < 3.3; b += 1.3) p.push([-0.04, 0.04, b, b + 0.65, T_, T_ + 0.015, [232, 216, 110]]);
  return p;
}
function placeExtras(addP, clearT, far) {
  const RA = rng(currentTrack.seed * 13 + 5),
    face = (k, side) => Math.atan2(-side * roadDirX[k], side * roadDirZ[k]),
    wet = (x, z) => currentTrack.lake && lakeD(x, z) < 1.12,
    nearTun = k => tunnels.some(t => k > t.s - 14 && k < t.e + 14);
  for (const tu of tunnels) {
    for (let k0 = tu.s; k0 < tu.e; k0++) {
      const k = roadIndex(k0),
        n_ = roadIndex(k0 + 1),
        len = Math.hypot(roadX[n_] - roadX[k], roadZ[n_] - roadZ[k]) + 0.06;
      addP({
        x: roadX[k],
        z: roadZ[k],
        k: 28,
        rot: Math.atan2(roadDirZ[k], roadDirX[k]),
        s: 1,
        nc: 1,
        parts: tunnelSeg(len, (k0 - tu.s) % 4 == 2)
      });
      for (const sd of [-1, 1]) {
        const x = roadX[k] - roadDirZ[k] * sd * 3,
          z = roadZ[k] + roadDirX[k] * sd * 3;
        clearT(x, z, 1);
        addP({ x, z, k: 9, s: 1, r: 0.38 });
      }
    }
    for (const [k0, dir] of [
      [tu.s, -1],
      [tu.e, 1]
    ]) {
      const k = roadIndex(k0);
      addP({
        x: roadX[k],
        z: roadZ[k],
        k: 28,
        rot: Math.atan2(roadDirZ[k], roadDirX[k]),
        s: 1,
        nc: 1,
        parts: portalParts(dir),
        fadeNear: 1
      });
      for (const sd of [-1, 1]) {
        const x = roadX[k] - roadDirZ[k] * sd * 3.1,
          z = roadZ[k] + roadDirX[k] * sd * 3.1;
        clearT(x, z, 1);
        addP({ x, z, k: 9, s: 1, r: 0.45 });
      }
    }
    {
      const k = roadIndex(tu.s + 2),
        foot = RA() < 0.5;
      for (const sd of [-1, 1])
        for (let L = 3; L <= 14; L += 1.5) clearT(roadX[k] - roadDirZ[k] * sd * L, roadZ[k] + roadDirX[k] * sd * L, 1);
      addP({
        x: roadX[k],
        z: roadZ[k],
        k: 28,
        rot: Math.atan2(roadDirZ[k], roadDirX[k]),
        s: 1,
        nc: 1,
        parts: overpassParts(foot)
      });
    }
  }
  /* ice fishers out on the frozen lake, some in pairs */
  if (currentTrack.fishers && currentTrack.lake) {
    for (let n = 0, c = 0; n < 800 && c < currentTrack.fishers; n++) {
      const a = RA() * TAU,
        r = currentTrack.fishR[0] + RA() * (currentTrack.fishR[1] - currentTrack.fishR[0]),
        x = C0 + Math.cos(a) * currentTrack.lake[0] * r,
        z = C0 + Math.sin(a) * currentTrack.lake[1] * r;
      if (!far(x, z, 6)) continue;
      const rot = RA() * TAU;
      clearT(x, z, 1);
      addP({ x, z, k: 28, rot, s: 1, r: 0.32, parts: fisherParts(RA) });
      if (RA() < 0.5) {
        const x2 = x + Math.cos(rot + 1.6) * 1.4,
          z2 = z + Math.sin(rot + 1.6) * 1.4;
        if (far(x2, z2, 6))
          addP({ x: x2, z: z2, k: 28, rot: rot + (RA() - 0.5), s: 1, r: 0.32, parts: fisherParts(RA) });
      }
      c++;
    }
  }
  /* black-and-yellow chevrons round the outside of every sharp corner and hairpin */
  for (const n of paceNoteList) {
    if (n.type != 'turn' || (n.sev != 'HAIRPIN' && n.sev != 'SHARP')) continue;
    const side = -n.dir,
      L = currentTrack.city ? 3.7 : 3.3,
      m = (n.s + n.e) >> 1,
      ks = n.e - n.s > 10 ? [n.s + 3, m, n.e - 3] : [m - 3, m + 3];
    for (const k0 of ks) {
      const k = roadIndex(k0),
        x = roadX[k] - roadDirZ[k] * side * L,
        z = roadZ[k] + roadDirX[k] * side * L;
      if (wet(x, z) || !far(x, z, L - 0.3)) continue;
      clearT(x, z, 0);
      addP({ x, z, k: 7, s: 1.4, r: 0.25, dir: n.dir });
    }
  }
  if (currentTrack.ads) {
    let si = (RA() * SPONSORS.length) | 0;
    const sp = () => SPONSORS[si++ % SPONSORS.length],
      used = [],
      step = Math.max(1, Math.round((2.5 * ROAD_POINTS) / pathLen)),
      ok = k => used.every(u => Math.abs(u - k) > 14) && !nearTun(k);
    /* low trackside boards in short rows, the first pair by the start */
    for (let n = 0, rows = 0, want = Math.ceil(currentTrack.ads * 0.75); n < 300 && rows < want; n++) {
      const k0 = rows < 2 ? startIndex + 6 : startIndex + 30 + ((RA() * (finishIndex - startIndex - 70)) | 0),
        side = rows < 2 ? (rows ? 1 : -1) : RA() < 0.5 ? -1 : 1,
        cnt = rows < 2 ? 2 : 1 + ((RA() * 3) | 0),
        L = currentTrack.city ? 3.75 : 3.4;
      if (rows >= 2 && !ok(k0)) continue;
      let bad = false;
      const pos = [];
      for (let j = 0; j < cnt; j++) {
        const k = roadIndex(k0 + j * step);
        if (roadCurvature[k] > 1 / 24 || nearTun(k)) {
          bad = true;
          break;
        }
        const x = roadX[k] - roadDirZ[k] * side * L,
          z = roadZ[k] + roadDirX[k] * side * L;
        if (wet(x, z) || !far(x, z, L - 0.3)) {
          bad = true;
          break;
        }
        pos.push([k, x, z]);
      }
      if (bad) {
        if (rows < 2) rows++;
        continue;
      }
      for (const [k, x, z] of pos) {
        const rot = face(k, side),
          co = Math.cos(rot),
          s_ = Math.sin(rot);
        clearT(x, z, 1);
        addP({ x, z, k: 28, rot, s: 1, r: 0.45, parts: adParts(sp(), 2.3, 0.12, 0.55, 0.04) });
        for (const b of [-0.8, 0.8]) addP({ x: x - s_ * b, z: z + co * b, k: 9, s: 1, r: 0.42 });
      }
      used.push(k0);
      rows++;
    }
    /* tall billboards set back from the road */
    for (let n = 0, nb = 0, want = Math.ceil(currentTrack.ads / 3); n < 300 && nb < want; n++) {
      const k = startIndex + 20 + ((RA() * (finishIndex - startIndex - 50)) | 0),
        side = RA() < 0.5 ? -1 : 1,
        L = currentTrack.city ? 5.4 : 6.2 + RA() * 1.5,
        x = roadX[k] - roadDirZ[k] * side * L,
        z = roadZ[k] + roadDirX[k] * side * L;
      if (!ok(k) || roadCurvature[k] > 1 / 30 || wet(x, z) || !far(x, z, L - 0.4)) continue;
      const rot = face(k, side),
        co = Math.cos(rot),
        s_ = Math.sin(rot);
      clearT(x, z, 2);
      addP({ x, z, k: 28, rot, s: 1, r: 0.3, parts: adParts(sp(), 3.4, 1.5, 2.75, 0.07) });
      for (const b of [-1.22, 1.22]) addP({ x: x - s_ * b, z: z + co * b, k: 9, s: 1, r: 0.3 });
      used.push(k);
      nb++;
    }
  }
  /* landmarks: a windmill in the fields, a lighthouse on the harbour wall */
  const spot = (L0, L1, m) => {
    for (let n = 0; n < 400; n++) {
      const k = startIndex + 40 + ((RA() * (finishIndex - startIndex - 80)) | 0),
        side = RA() < 0.5 ? -1 : 1,
        L = L0 + RA() * (L1 - L0),
        x = roadX[k] - roadDirZ[k] * side * L,
        z = roadZ[k] + roadDirX[k] * side * L;
      if (!wet(x, z) && far(x, z, m)) return { x, z, rot: face(k, side) };
    }
    return null;
  };
  if (currentTrack.mill) {
    const q = spot(8, 11, 7);
    if (q) {
      clearT(q.x, q.z, 3);
      addP({ x: q.x, z: q.z, k: 28, rot: q.rot, s: 1, r: 1.15, parts: MILL_P, anim: millSails, ph: RA() * 6 });
    }
  }
  if (currentTrack.lighthouse) {
    let q = null;
    if (currentTrack.lake)
      for (let n = 0; n < 200 && !q; n++) {
        const a = RA() * TAU,
          x = C0 + Math.cos(a) * currentTrack.lake[0] * 1.04,
          z = C0 + Math.sin(a) * currentTrack.lake[1] * 1.04;
        if (far(x, z, 5.5)) q = { x, z, rot: Math.atan2(C0 - z, C0 - x) };
      }
    q = q || spot(8, 11, 7);
    if (q) {
      clearT(q.x, q.z, 3);
      addP({ x: q.x, z: q.z, k: 28, rot: q.rot, s: 1, r: 1, parts: LIGHTHOUSE_P, glow: 5.8 });
    }
  }
  if (currentTrack.riviera) rivieraProps(addP, clearT, far, RA, face, wet);
  if (currentTrack.desert) desertProps(addP, clearT, far, RA, face, wet);
}
/* ---------- the Riviera: palms along the streets and the harbour front, boats in the harbour ---------- */
/* both sides of a flat piece, the back a little darker; the normal comes from the corners */
function quad2(out, q, c) {
  const u = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]],
    v = [q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]],
    n = nrm(crs(u, v));
  out.push({ q, n, c, L: 1 }, { q: q.slice().reverse(), n: [-n[0], -n[1], -n[2]], c: c.map(x => x * 0.8), L: 1 });
}
/* a palm: a ringed trunk leaning over a little more at each step, a crown of drooping fronds, coconuts underneath */
function palmParts(R) {
  const p = [],
    H = 3.2 + R() * 1.4,
    lean = 0.35 + R() * 0.5,
    seg = 5,
    bark = [
      [132, 104, 74],
      [112, 88, 62]
    ];
  let a = 0;
  for (let i = 0; i < seg; i++) {
    const t0 = i / seg,
      t1 = (i + 1) / seg,
      w = 0.15 - 0.03 * t0,
      a1 = lean * t1 * t1;
    p.push([a - w, a + w, -w, w, H * t0, H * t1 + 0.02, bark[i & 1]]);
    a = a1;
  }
  const top = H,
    green = [
      [64, 132, 52],
      [78, 148, 58],
      [56, 118, 46]
    ],
    nf = 7,
    r0 = R() * TAU;
  for (let f = 0; f < nf; f++) {
    const th = r0 + (f * TAU) / nf + (R() - 0.5) * 0.3,
      ca = Math.cos(th),
      sa = Math.sin(th),
      L1 = 0.75 + R() * 0.2,
      L2 = 1.55 + R() * 0.35,
      up = 0.25 + R() * 0.15,
      dn = -0.45 - R() * 0.35,
      c = green[f % 3];
    const pt = (d, s, h) => [a + ca * d - sa * s, sa * d + ca * s, top + h];
    quad2(p, [pt(0, -0.05, 0), pt(L1, -0.22, up), pt(L1, 0.22, up), pt(0, 0.05, 0)], c);
    quad2(
      p,
      [pt(L1, -0.22, up), pt(L2, -0.04, dn), pt(L2, 0.04, dn), pt(L1, 0.22, up)],
      c.map(x => x * 0.92)
    );
  }
  p.push([a - 0.2, a + 0.2, -0.2, 0.2, top - 0.12, top + 0.1, [96, 120, 48]]);
  for (let i = 0; i < 3; i++) {
    const th = R() * TAU,
      x = a + Math.cos(th) * 0.16,
      y = Math.sin(th) * 0.16;
    p.push([x - 0.07, x + 0.07, y - 0.07, y + 0.07, top - 0.28, top - 0.14, [110, 78, 40]]);
  }
  return p;
}
/* boats: kind 0 a motor launch, 1 a sailing yacht, 2 a big white yacht with decks of dark windows */
function boatParts(kind, R) {
  const p = [],
    wh = [240, 240, 236],
    dk = [34, 40, 52],
    trims = [
      [30, 60, 130],
      [180, 40, 40],
      [30, 110, 120],
      [40, 40, 48],
      [200, 150, 40]
    ],
    trim = trims[(R() * trims.length) | 0];
  const S = kind == 2 ? 2.6 : kind == 1 ? 1.4 : 1,
    L = 1.3 * S,
    Bw = 0.45 * S * (kind == 2 ? 0.85 : 1),
    Hh = 0.42 * S * (kind == 2 ? 0.8 : 1),
    bow = 0.75 * S,
    hb = -0.18;
  /* the hull: a box behind, a pointed bow in front */
  p.push([-L, L * 0.45, -Bw, Bw, hb, Hh, wh], [-L - 0.02, L * 0.45, -Bw - 0.02, Bw + 0.02, hb, hb + 0.12 * S, trim]);
  const fx = L * 0.45,
    tip = fx + bow;
  quad2(
    p,
    [
      [fx, -Bw, hb],
      [tip, 0, hb + 0.25 * S],
      [tip + 0.08 * S, 0, Hh + 0.06],
      [fx, -Bw, Hh]
    ],
    wh
  );
  quad2(
    p,
    [
      [fx, Bw, Hh],
      [tip + 0.08 * S, 0, Hh + 0.06],
      [tip, 0, hb + 0.25 * S],
      [fx, Bw, hb]
    ],
    wh
  );
  p.push({
    q: [
      [fx, -Bw, Hh],
      [fx, Bw, Hh],
      [tip + 0.08 * S, 0, Hh + 0.06],
      [tip + 0.08 * S, 0, Hh + 0.06]
    ],
    n: [0, 0, 1],
    c: [226, 214, 190],
    L: 1
  });
  p.push([-L + 0.05, fx, -Bw + 0.05, Bw - 0.05, Hh, Hh + 0.03, [200, 170, 120]]);
  if (kind == 0) {
    p.push(
      [-0.3, 0.35, -0.32, 0.32, Hh, Hh + 0.32, wh],
      [0.25, 0.38, -0.3, 0.3, Hh + 0.04, Hh + 0.3, dk],
      [-0.3, 0.25, -0.33, 0.33, Hh + 0.14, Hh + 0.26, dk],
      [-1.25, -1.05, -0.12, 0.12, hb + 0.1, Hh + 0.12, [50, 50, 56]]
    );
  } else if (kind == 1) {
    const m = 4.2,
      sx = 0.5;
    p.push(
      [-0.5, 0.25, -0.28, 0.28, Hh, Hh + 0.25, wh],
      [-0.06, 0.06, -0.06, 0.06, Hh, Hh + m, [200, 200, 206]],
      [-1.6, 0, -0.05, 0.05, Hh + 0.5, Hh + 0.6, [200, 200, 206]]
    );
    /* the mainsail furled on the boom under a blue cover, the jib set */ p.push([
      -1.5,
      -0.05,
      -0.1,
      0.1,
      Hh + 0.6,
      Hh + 0.78,
      [40, 70, 140]
    ]);
    quad2(
      p,
      [
        [0.08, 0, Hh + 0.4],
        [0.08, 0, Hh + m - 0.2],
        [tip - 0.1, 0, Hh + 0.15],
        [tip - 0.1, 0, Hh + 0.15]
      ],
      [244, 242, 232]
    );
    if (R() < 0.6)
      p.push(
        [-0.04, 0.04, -0.02, 0.02, Hh + m, Hh + m + 0.5, [200, 200, 206]],
        [-0.02, 0.3, 0, 0.02, Hh + m + 0.28, Hh + m + 0.5, trim]
      );
  } else {
    /* decks stepping in, each with a band of dark glass */ const D = [
      [-2.9, 1.4, 0.95, 0.62],
      [-2.3, 0.8, 0.82, 0.5],
      [-1.6, 0.2, 0.62, 0.45]
    ];
    let h = Hh;
    for (const [a0, a1, bw, dh] of D) {
      p.push(
        [a0, a1, -bw, bw, h, h + dh, wh],
        [a0 + 0.1, a1 + 0.03, -bw - 0.03, bw + 0.03, h + dh * 0.35, h + dh * 0.75, dk, 0, 0, null, 0, 0.12]
      );
      h += dh;
    }
    p.push(
      [-1.2, -0.4, -0.06, 0.06, h, h + 0.7, [220, 220, 224]],
      [-1.0, -0.6, -0.4, 0.4, h + 0.55, h + 0.62, [220, 220, 224]],
      [-3.2, -2.9, -0.05, 0.05, Hh, Hh + 1.2, [200, 200, 206]],
      [-3.2, -2.9, 0, 0.4, Hh + 0.85, Hh + 1.15, [206, 17, 38]],
      [-3.2, -2.9, 0, 0.4, Hh + 1.15, Hh + 1.2, [240, 240, 240]]
    );
  }
  return p;
}
/* boats ride the swell: a slow bob and roll, each on its own beat */
function boatBob(t) {
  const b = Math.sin(fr * 0.035 + t.ph) * 0.05,
    rl = Math.sin(fr * 0.027 + t.ph * 1.7) * 0.025,
    out = new Array(t.base.length);
  for (let i = 0; i < t.base.length; i++) {
    const q = t.base[i];
    if (q.q) out[i] = { q: q.q.map(v => [v[0], v[1], v[2] + b + v[1] * rl]), n: q.n, c: q.c, L: q.L };
    else {
      const o = q.slice();
      const r = ((q[2] + q[3]) / 2) * rl;
      o[4] = q[4] + b + r;
      o[5] = q[5] + b + r;
      out[i] = o;
    }
  }
  return out;
}
function rivieraProps(addP, clearT, far, RA, face, wet) {
  /* palms down both sides of the streets, between the barriers and the houses */
  for (let n = 0, c = 0; n < 900 && c < 46; n++) {
    const k = startIndex + 8 + ((RA() * (finishIndex - startIndex - 16)) | 0),
      side = RA() < 0.5 ? -1 : 1,
      L = 4.6 + RA() * 0.8,
      x = roadX[k] - roadDirZ[k] * side * L,
      z = roadZ[k] + roadDirX[k] * side * L;
    if (wet(x, z) || !far(x, z, 4.3) || isTunnelAt[k]) continue;
    clearT(x, z, 1);
    addP({ x, z, k: 28, rot: RA() * TAU, s: 1, r: 0.26, parts: palmParts(RA) });
    c++;
  }
  if (!currentTrack.lake) return;
  /* a row of palms along the harbour front */
  for (let n = 0, c = 0; n < 600 && c < 26; n++) {
    const a = RA() * TAU,
      r = 1.05 + RA() * 0.05,
      x = C0 + Math.cos(a) * currentTrack.lake[0] * r,
      z = C0 + Math.sin(a) * currentTrack.lake[1] * r;
    if (!far(x, z, 4.2)) continue;
    clearT(x, z, 1);
    addP({ x, z, k: 28, rot: RA() * TAU, s: 1, r: 0.26, parts: palmParts(RA) });
    c++;
  }
  const boat = (x, z, rot, kind) => {
    const base = boatParts(kind, RA);
    addP({ x, z, k: 28, rot, s: 1, nc: 1, parts: [], base, anim: boatBob, ph: RA() * TAU });
  };
  /* moored stern to the quay, bows out to the water, side by side */
  for (let n = 0, c = 0; n < 120 && c < 9; n++) {
    const a0 = RA() * TAU,
      cnt = 2 + ((RA() * 3) | 0);
    for (let j = 0; j < cnt; j++) {
      const a = a0 + j * 0.045,
        r = 0.9,
        x = C0 + Math.cos(a) * currentTrack.lake[0] * r,
        z = C0 + Math.sin(a) * currentTrack.lake[1] * r;
      if (!far(x, z, 5)) break;
      boat(x, z, Math.atan2(C0 - z, C0 - x), RA() < 0.45 ? 1 : 0);
    }
    c++;
  }
  /* out on the water, and a couple of big yachts at anchor */
  for (let n = 0, c = 0; n < 200 && c < 9; n++) {
    const a = RA() * TAU,
      r = 0.3 + RA() * 0.45,
      x = C0 + Math.cos(a) * currentTrack.lake[0] * r,
      z = C0 + Math.sin(a) * currentTrack.lake[1] * r;
    boat(x, z, RA() * TAU, c < 3 ? 2 : RA() < 0.5 ? 1 : 0);
    c++;
  }
}

/* ---------- the desert: oases of palms, camel caravans, the rally's tents ---------- */
/* a dromedary, its head towards +a; about the height of a cabin door, with a saddle blanket on some */
function camelParts(R) {
  const fur = [
      [190, 142, 88],
      [206, 162, 106],
      [168, 122, 74]
    ][(R() * 3) | 0],
    dark = fur.map(v => v * 0.8),
    p = [];
  for (const a of [-0.42, 0.34]) for (const b of [-0.17, 0.1]) p.push([a, a + 0.1, b, b + 0.08, 0, 0.75, dark]);
  p.push(
    [-0.55, 0.5, -0.2, 0.2, 0.72, 1.12, fur],
    [-0.28, 0.2, -0.15, 0.15, 1.1, 1.36, fur],
    [-0.14, 0.08, -0.1, 0.1, 1.34, 1.48, dark],
    [0.46, 0.66, -0.09, 0.09, 0.86, 1.1, fur],
    [0.6, 0.74, -0.08, 0.08, 0.98, 1.66, fur],
    [0.62, 1, -0.09, 0.09, 1.6, 1.78, fur],
    [0.94, 1.02, -0.07, 0.07, 1.58, 1.68, dark],
    [-0.6, -0.55, -0.03, 0.03, 0.6, 1.04, dark]
  );
  if (R() < 0.6) {
    const cloth = [
      [178, 44, 52],
      [38, 92, 150],
      [212, 148, 40]
    ][(R() * 3) | 0];
    p.push([-0.3, 0.22, -0.22, 0.22, 0.86, 1.14, cloth]);
  }
  return p;
}
/* a ridge tent with the door to the road (+a) */
function tentParts(R) {
  const canvas = [
      [240, 232, 212],
      [214, 184, 132],
      [196, 84, 60]
    ][(R() * 3) | 0],
    L = 0.95,
    B = 0.9,
    H = 1.25,
    p = [];
  for (const sd of [-1, 1])
    quad2(
      p,
      [
        [-L, sd * B, 0],
        [L, sd * B, 0],
        [L, 0, H],
        [-L, 0, H]
      ],
      sd < 0 ? canvas : canvas.map(v => v * 0.9)
    );
  for (const a of [-L, L])
    quad2(
      p,
      [
        [a, -B, 0],
        [a, B, 0],
        [a, 0.02, H],
        [a, -0.02, H]
      ],
      canvas.map(v => v * (a > 0 ? 0.82 : 0.7))
    );
  quad2(
    p,
    [
      [L + 0.02, -0.28, 0],
      [L + 0.02, 0.28, 0],
      [L + 0.02, 0.02, 0.85],
      [L + 0.02, -0.02, 0.85]
    ],
    [70, 52, 40]
  );
  return p;
}
const OASES = 7,
  PALMS_BY_LAKE = 16,
  CARAVANS = 5,
  CAMPS = 4;
function desertProps(addP, clearT, far, RA, face, wet) {
  /* a place beside the road, clear of it by 'room' */
  const beside = (near, away, room) => {
    for (let n = 0; n < 200; n++) {
      const k = startIndex + 12 + ((RA() * (finishIndex - startIndex - 24)) | 0),
        side = RA() < 0.5 ? -1 : 1,
        L = near + RA() * (away - near),
        x = roadX[k] - roadDirZ[k] * side * L,
        z = roadZ[k] + roadDirX[k] * side * L;
      if (!wet(x, z) && far(x, z, room)) return { x, z, k, side };
    }
    return null;
  };
  const put = (x, z, rot, r, parts) => {
    if (wet(x, z) || !far(x, z, 4.3)) return;
    clearT(x, z, 1);
    addP({ x, z, k: 28, rot, s: 1, r, parts });
  };
  const palm = (x, z) => put(x, z, RA() * TAU, 0.26, palmParts(RA));
  for (let n = 0; n < OASES; n++) {
    const q = beside(6, 9, 5);
    if (!q) continue;
    for (let i = 3 + ((RA() * 4) | 0); i--;) palm(q.x + (RA() - 0.5) * 5, q.z + (RA() - 0.5) * 5);
  }
  for (let n = 0; n < PALMS_BY_LAKE; n++) {
    const a = RA() * TAU;
    palm(C0 + Math.cos(a) * currentTrack.lake[0] * 1.17, C0 + Math.sin(a) * currentTrack.lake[1] * 1.17);
  }
  /* camels walking in line along the road */
  for (let n = 0; n < CARAVANS; n++) {
    const q = beside(5.5, 10, 5);
    if (!q) continue;
    const rot = Math.atan2(roadDirZ[q.k], roadDirX[q.k]) + (RA() < 0.5 ? 0 : Math.PI) + (RA() - 0.5) * 0.4;
    for (let i = 0, cnt = 2 + ((RA() * 4) | 0); i < cnt; i++)
      put(q.x - Math.cos(rot) * i * 1.9, q.z - Math.sin(rot) * i * 1.9, rot + (RA() - 0.5) * 0.2, 0.5, camelParts(RA));
  }
  for (let n = 0; n < CAMPS; n++) {
    const q = beside(6, 8, 5.5);
    if (!q) continue;
    for (let i = 0; i < 3; i++)
      put(
        q.x + roadDirX[q.k] * (i - 1) * 2.6,
        q.z + roadDirZ[q.k] * (i - 1) * 2.6,
        face(q.k, q.side),
        1,
        tentParts(RA)
      );
  }
}

/* ---------- car models ---------- */
const FONT = {
  A: '010101111101101',
  B: '110101110101110',
  C: '011100100100011',
  D: '110101101101110',
  E: '111100110100111',
  F: '111100110100100',
  G: '011100101101011',
  H: '101101111101101',
  I: '111010010010111',
  J: '001001001101010',
  K: '101101110101101',
  L: '100100100100111',
  M: '101111111101101',
  N: '110101101101101',
  O: '010101101101010',
  P: '110101110100100',
  Q: '010101101110011',
  R: '110101110101101',
  S: '011100010001110',
  T: '111010010010010',
  U: '101101101101111',
  V: '101101101101010',
  W: '101101111111101',
  X: '101101010101101',
  Y: '101101010010010',
  Z: '111001010100111',
  '0': '111101101101111',
  '1': '010110010010111',
  '2': '110001010100111',
  '3': '110001010001110',
  '4': '101101111001001',
  '5': '111100110001110',
  '6': '011100111101111',
  '7': '111001010010010',
  '8': '111101111101111',
  '9': '111101111001110',
  '-': '000000111000000',
  '!': '010010010000010',
  '.': '000000000000010',
  '#': '101111101111101',
  ' ': '000000000000000'
};
function bmRuns(f) {
  const out = [];
  for (let r = 0; r < 5; r++) {
    let c = 0;
    while (c < 5) {
      if (f[r * 5 + c] == '1') {
        let e = c;
        while (e < 5 && f[r * 5 + e] == '1') e++;
        out.push([c, e, r]);
        c = e;
      } else c++;
    }
  }
  return out;
}
function txtRuns(s) {
  const out = [];
  for (let ci = 0; ci < s.length; ci++) {
    const f = FONT[s[ci]] || FONT[' '];
    for (let r = 0; r < 5; r++) {
      let c = 0;
      while (c < 3) {
        if (f[r * 3 + c] == '1') {
          let e = c;
          while (e < 3 && f[r * 3 + e] == '1') e++;
          out.push([ci * 4 + c, ci * 4 + e, r]);
          c = e;
        } else c++;
      }
    }
  }
  return out;
}
/* hood: 0 shut, 1 open (parked in the garage), 2 gone (torn off in a crash) */
function carParts(def, look, pr, dmg, dirt, crack, hood) {
  pr = pr || {};
  look = look || defLook(def);
  const R = rng((look.seed || 1) * 7 + 3),
    sh = def.sh;
  const A = sh.len,
    Wd = sh.wid,
    bl = 0.4,
    hd = sh.hood,
    rf = sh.roof,
    cF = sh.cabF,
    cR = sh.hatch ? -A + 0.03 : sh.cabR,
    dk = sh.hatch ? rf : sh.deck;
  let col = PAINTS[look.pi][1].slice(),
    c2 = PAINTS[look.pi2][1].slice(),
    c3 = PAINTS[look.pi3 != null ? look.pi3 : look.pi2][1].slice();
  if (look.rust) col = col.map(v => v * 0.7 + 40);
  let p = [];
  const B = (a0, a1, b0, b1, h0, h1, cl, fc, e, f, L, bz, tp) =>
      p.push([a0, a1, b0, b1, h0, h1, cl, fc, e, f, L || 0, bz || 0, tp]),
    Q = (q, n, cl, e, L) => p.push({ q, n, c: cl, e: e || 0, L: L || 0 }),
    SD = (a0, a1, sd, h0, h1, cl, e, L) =>
      sd > 0 ? B(a0, a1, Wd, Wd + e, h0, h1, cl, 0, 0, 3, L) : B(a0, a1, -Wd - e, -Wd, h0, h1, cl, 0, 0, 2, L);
  const blk = [16, 16, 18],
    TN = [
      [
        [34, 46, 70],
        [70, 100, 140]
      ],
      [
        [14, 16, 20],
        [30, 34, 44]
      ],
      [
        [28, 48, 110],
        [60, 100, 190]
      ],
      [
        [120, 96, 40],
        [204, 172, 84]
      ]
    ][look.tint || 0],
    gl = TN[0],
    gf = TN[1],
    chrome = [150, 152, 158],
    lamp = [255, 236, 180];
  /* cells of one colour next to each other become one box; colours are compared by value, so a pattern that makes a new array per cell still merges */
  const sameCol = (a, b) => a === b || (!!a && !!b && a[0] == b[0] && a[1] == b[1] && a[2] == b[2]),
    runs = (cols, rows, fn, put) => {
      for (let r = 0; r < rows; r++) {
        let c = 0;
        while (c < cols) {
          const cl = fn(c, r);
          if (!cl) {
            c++;
            continue;
          }
          let e = c + 1;
          while (e < cols && sameCol(fn(e, r), cl)) e++;
          put(c, e, r, cl);
          c = e;
        }
      }
    };
  const wc = look.rust
      ? [110, 90, 70]
      : [
          [150, 152, 158],
          [228, 228, 224],
          [200, 170, 70],
          [30, 30, 32],
          [214, 218, 226],
          [196, 36, 32],
          [34, 70, 170],
          [150, 100, 50],
          [70, 74, 82],
          [40, 120, 60],
          [232, 200, 40],
          col,
          c2
        ][look.wheels || 0] || [150, 152, 158],
    WR = sh.wr || 0.32,
    WK = WR / 0.32,
    ax = sh.mini ? [A - 0.19, -A + 0.19] : [A - 0.26, -A + 0.26];
  /* wheel face: a pixel grid on the tyre's outer face; style = rim pattern, sidewall = tyre ring */
  const WHEELS = [];
  {
    const ws = look.rust ? 0 : look.rim || 0,
      tw = look.rust ? 0 : look.tyrewall || 0,
      N = 10,
      wd = wc.map(v => v * 0.45),
      wl = wc.map(v => Math.min(255, v * 1.25 + 30)),
      hub = [46, 46, 50],
      TWC = [0, [236, 236, 230], [240, 240, 236], [200, 30, 30], [40, 90, 210], [240, 200, 30]][tw];
    let PH = 0;
    const face = (c, r) => {
      const x0 = ((c + 0.5) / N) * 2 - 1,
        y0 = ((r + 0.5) / N) * 2 - 1,
        cp = Math.cos(PH),
        sp_ = Math.sin(PH),
        x = x0 * cp - y0 * sp_,
        y = x0 * sp_ + y0 * cp,
        rr = Math.hypot(x, y),
        an = Math.atan2(y, x);
      if (rr > 1) return null;
      if (rr > 0.74) {
        if (!tw) return null;
        if (tw == 1) return rr > 0.8 && rr < 0.94 && ((an * 4 + 8) | 0) % 3 == 0 ? TWC : null;
        if (tw == 2) return rr < 0.92 ? TWC : null;
        return rr > 0.78 && rr < 0.86 ? TWC : null;
      }
      if (rr < 0.2) return ws == 1 || ws == 7 ? wl : hub;
      for (let q = 0; q < 4; q++) {
        const qa = (q * Math.PI) / 2 + 0.4,
          dx = x - Math.cos(qa) * 0.36,
          dy = y - Math.sin(qa) * 0.36;
        if (dx * dx + dy * dy < 0.022) return ws == 3 || ws == 4 || ws == 8 ? hub : [40, 40, 44];
      }
      switch (ws) {
        case 0:
          return rr < 0.62 ? wc : wd;
        case 1:
          return rr > 0.5 && rr < 0.62 ? wd : wl;
        case 2:
          return rr > 0.62 || Math.abs(x) < 0.2 || Math.abs(y) < 0.2 ? wc : wd;
        case 3:
          return rr > 0.62 || Math.cos((an + Math.PI / 2) * 5) > 0.55 ? wc : wd;
        case 4:
          return rr > 0.62 || Math.cos(an * 8) > 0.4 ? wc : wd;
        case 5:
          return rr > 0.62 || Math.sin(an * 7 + rr * 5) > 0 ? wc : wd;
        case 6:
          return rr > 0.62 || (Math.floor(x * 5) + Math.floor(y * 5)) & 1 ? wc : wd;
        case 7:
          return rr > 0.52 ? wl : wc;
        case 8:
          return rr > 0.62 || Math.cos(an * 6) > 0.7 || (rr > 0.35 && rr < 0.45) ? wc : wd;
        default:
          return rr > 0.38 && rr < 0.56 && Math.cos(an * 6) > 0.3 ? wd : wc;
      }
    };
    const p0 = p;
    for (const a of ax)
      for (const sd of [-1, 1]) {
        const b0 = sd > 0 ? Wd - 0.07 : -Wd - 0.1,
          b1 = sd > 0 ? Wd + 0.1 : -Wd + 0.07,
          W_ = { a, b: (b0 + b1) / 2, front: a > 0, ph: [] };
        for (let ph = 0; ph < 8; ph++) {
          PH = (-ph * Math.PI) / 16;
          p = [];
          B(a - 0.18 * WK, a + 0.18 * WK, b0, b1, 0, WR, [22, 22, 24]);
          const du = WR / N,
            a0w = a - WR / 2;
          runs(N, N, face, (c0, c1, r, cl) => {
            const h1 = WR - r * du,
              h0 = h1 - du;
            sd > 0
              ? B(a0w + c0 * du, a0w + c1 * du, b1, b1 + 0.012, h0, h1, cl, 0, 0, 3, 1.2)
              : B(a0w + c0 * du, a0w + c1 * du, b0 - 0.012, b0, h0, h1, cl, 0, 0, 2, 1.2);
          });
          W_.ph.push(p);
        }
        WHEELS.push(W_);
      }
    p = p0;
    for (const W_ of WHEELS)
      for (const q of W_.ph[0]) {
        q.wh = 1;
        p.push(q);
      }
  }
  if (sh.mini) {
    const lc = look.stripes == 3 ? c2 : col.map(v => v * 0.7);
    B(-A + 0.04, A - 0.04, -Wd + 0.03, Wd - 0.03, 0.09, 0.15, lc);
    B(-A, A, -Wd, Wd, 0.15, 0.24, lc);
    B(-A, A, -Wd, Wd, 0.24, bl, col, 0, 0, null, 0, 0, [0.03, 0.05, 0.02]);
  } else {
    B(-A, A, -Wd, Wd, 0.12, 0.24, look.stripes == 3 ? c2 : col.map(v => v * 0.7));
    B(-A, A, -Wd, Wd, 0.24, bl, col);
  }
  if (sh.flare) {
    const fw = sh.flare == 2 ? 0.08 : 0.05,
      fh = sh.flare == 2 ? 0.4 : 0.36;
    for (const a of ax) {
      B(a - 0.24, a + 0.24, Wd, Wd + fw, 0.2, fh, col);
      B(a - 0.24, a + 0.24, -Wd - fw, -Wd, 0.2, fh, col);
    }
  }
  /* wings over the wheels: an arch in body colour whose outer lip comes down over the top of the tyre (the Mini has its own black arches) */
  if (!sh.mini) {
    const ext = 0.125 + (sh.flare == 2 ? 0.03 : sh.flare ? 0.012 : 0),
      fl = 0.22 * WK;
    for (const a of ax)
      for (const sd of [-1, 1]) {
        const o0 = sd > 0 ? Wd - 0.02 : -Wd - ext,
          o1 = sd > 0 ? Wd + ext : -Wd + 0.02,
          l0 = sd > 0 ? Wd + ext - 0.012 : -Wd - ext,
          l1 = sd > 0 ? Wd + ext : -Wd - ext + 0.012;
        B(a - fl, a + fl, o0, o1, WR + 0.005, WR + 0.045, col);
        B(a - fl + 0.03, a + fl - 0.03, l0, l1, WR - 0.075, WR + 0.005, col);
        B(a - fl, a - fl + 0.035, o0, o1, WR - 0.11, WR + 0.005, col);
        B(a + fl - 0.035, a + fl, o0, o1, WR - 0.11, WR + 0.005, col);
      }
  }
  let hc = look.rust && R() < 0.5 ? [132, 132, 124] : col;
  const bo = look.bonnet || 0;
  if (bo == 1) hc = [30, 30, 34];
  else if (bo == 2) hc = c3;
  else if (bo == 3) hc = [50, 52, 60];
  const hb0 = p.length;
  if (sh.wedge) {
    B(cF, A - 0.26, -Wd + 0.03, Wd - 0.03, bl, hd, hc);
    B(A - 0.26, A, -Wd + 0.03, Wd - 0.03, bl, hd - 0.05, hc);
  } else
    B(
      cF,
      A - (sh.mini ? 0.05 : 0),
      -Wd + (sh.mini ? 0.05 : 0.03),
      Wd - (sh.mini ? 0.05 : 0.03),
      bl,
      hd,
      hc,
      0,
      0,
      null,
      0,
      0,
      sh.mini ? [0, 0.06, 0.03] : undefined
    );
  const HOODB = p.slice(hb0);
  let cM = cR;
  if (sh.fastback) {
    const s0 = sh.hatch ? -A + 0.03 : cR - 0.26,
      lo = sh.hatch ? bl + 0.06 : dk;
    cM = sh.hatch ? -A + 0.4 : cR + 0.12;
    for (let k = 1; k <= 3; k++) {
      const a1 = cM - ((cM - s0) * (k - 1)) / 3,
        a0 = cM - ((cM - s0) * k) / 3;
      B(a0, a1, -Wd + 0.07, Wd - 0.07, bl, rf - ((rf - lo) * k) / 3.4, col, { back: gl, top: gl });
    }
  }
  const cB = Wd - 0.06,
    tpF = sh.mini ? 0.07 : Math.min(0.17, (cF - cM) * 0.3),
    tpR = sh.mini ? 0.035 : sh.fastback ? 0.02 : Math.min(0.09, (cF - cM) * 0.16),
    tpB = 0.05,
    rA0 = cM + tpR + 0.02,
    rA1 = cF - tpF - 0.02,
    rB = cB - tpB - 0.02,
    cH = rf - bl;
  B(cM, cF, -cB, cB, bl, rf, col, 0, 0, null, 0, 0, [tpR, tpF, tpB]);
  B(rA0, rA1, -rB, rB, rf, rf + 0.03, look.stripes == 3 || sh.roofC2 ? c2 : col);
  if (sh.mini) {
    const rc = look.stripes == 3 || sh.roofC2 ? c2 : col;
    B(
      cM + tpR - 0.025,
      cF - tpF + 0.025,
      -(cB - tpB) - 0.025,
      cB - tpB + 0.025,
      rf - 0.012,
      rf + 0.012,
      rc,
      0,
      0,
      null,
      0,
      0.1
    );
  }
  /* glass: panes inset on the tapered cabin faces leave pillars in body colour */
  const lerp3 = (P0, P1, t) => [P0[0] + (P1[0] - P0[0]) * t, P0[1] + (P1[1] - P0[1]) * t, P0[2] + (P1[2] - P0[2]) * t],
    FQ = (BL, BR, TL, TR, o) => (u, v) => {
      const q = lerp3(lerp3(BL, BR, u), lerp3(TL, TR, u), v);
      return [q[0] + o[0], q[1] + o[1], q[2] + o[2]];
    };
  const pane = (F, u0, u1, v0, v1, n, cl, L) => Q([F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)], n, cl, 0, L);
  const gH = gl.map(v => Math.min(255, v * 1.5 + 40)),
    gHf = gf.map(v => Math.min(255, v * 1.4 + 40));
  for (const sd of [-1, 1]) {
    const F = FQ(
        [cM, sd * cB, bl],
        [cF, sd * cB, bl],
        [cM + tpR, sd * (cB - tpB), rf],
        [cF - tpF, sd * (cB - tpB), rf],
        [0, sd * 0.006, 0]
      ),
      n = [0, sd, (tpB / cH) * 1.2];
    pane(F, 0.05, 0.47, 0.2, 0.88, n, gl, 1);
    pane(F, 0.53, 0.95, 0.2, 0.88, n, gl, 1);
    Q([F(0.66, 0.28), F(0.74, 0.28), F(0.86, 0.82), F(0.78, 0.82)], n, gH, 0, 1.6);
  }
  const WSF = FQ([cF, -cB, bl], [cF, cB, bl], [cF - tpF, -(cB - tpB), rf], [cF - tpF, cB - tpB, rf], [0.006, 0, 0.003]),
    wsn = [cH, 0, tpF];
  pane(WSF, 0.06, 0.94, 0.1, 0.86, wsn, gf, 1);
  /* cracked windscreen: thin light rays from the impact points */
  if (crack) {
    const CR = rng(crack * 29 + 7),
      cc = [214, 224, 238];
    for (let c = 0; c < Math.min(3, crack); c++) {
      if (CR() < 0.4) {
        /* long crack across the glass */ let u = 0.07,
          v = 0.2 + CR() * 0.6;
        const w = 0.007;
        while (u < 0.93) {
          const u2 = Math.min(0.93, u + 0.08 + CR() * 0.06),
            v2 = clamp(v + (CR() - 0.5) * 0.14, 0.12, 0.84);
          Q([WSF(u, v - w), WSF(u2, v2 - w), WSF(u2, v2 + w), WSF(u, v + w)], wsn, cc, 0, 1.8);
          u = u2;
          v = v2;
        }
        continue;
      }
      const u0 = 0.2 + CR() * 0.6,
        v0 = 0.25 + CR() * 0.5,
        n = 6 + ((CR() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const an = (i / n) * TAU + CR() * 0.4,
          l = 0.12 + CR() * 0.14,
          u1 = u0 + Math.cos(an) * l,
          v1 = v0 + Math.sin(an) * l * 1.4,
          w = 0.008,
          cu = clamp(u1, 0.07, 0.93),
          cv = clamp(v1, 0.11, 0.85);
        Q([WSF(u0 - w, v0), WSF(u0 + w, v0), WSF(cu + w, cv), WSF(cu - w, cv)], wsn, cc, 0, 1.8);
      }
    }
  }
  Q([WSF(0.22, 0.2), WSF(0.3, 0.2), WSF(0.4, 0.74), WSF(0.32, 0.74)], wsn, gHf, 0, 1.6);
  const bnr = look.banner || 0;
  if (bnr) pane(WSF, 0.06, 0.94, 0.7, 0.86, wsn, [0, [20, 20, 22], [236, 236, 232], c3][bnr], 2);
  if (!sh.fastback) {
    const RWF = FQ(
      [cM, cB, bl],
      [cM, -cB, bl],
      [cM + tpR, cB - tpB, rf],
      [cM + tpR, -(cB - tpB), rf],
      [-0.006, 0, 0.003]
    );
    pane(RWF, 0.08, 0.92, 0.16, 0.84, [-cH, 0, tpR], gl, 1);
  }
  /* mirrors and an aerial */
  for (const sd of [-1, 1])
    B(
      cF - 0.05,
      cF + 0.01,
      sd > 0 ? cB - 0.01 : -cB - 0.07,
      sd > 0 ? cB + 0.07 : -cB + 0.01,
      bl + 0.04,
      bl + 0.1,
      col,
      0,
      0,
      null,
      0,
      0.2
    );
  B(rA0 + 0.02, rA0 + 0.03, rB - 0.06, rB - 0.05, rf + 0.03, rf + 0.22, [24, 24, 26], 0, 0, null, 0, 0.15);
  if (!sh.hatch) B(-A, cR, -Wd + 0.03, Wd - 0.03, bl, dk, col);
  if (look.stripes == 1) {
    B(-A + 0.08, A - 0.08, Wd, Wd + 0.012, 0.29, 0.33, c2);
    B(-A + 0.08, A - 0.08, -Wd - 0.012, -Wd, 0.29, 0.33, c2);
  }
  if (look.stripes == 2)
    for (const o of [-0.1, 0.04]) {
      B(cF, A, o, o + 0.06, hd, hd + 0.006, c2);
      B(rA0, rA1, o, o + 0.06, rf + 0.03, rf + 0.036, c2);
      if (!sh.hatch) B(-A, cR, o, o + 0.06, dk, dk + 0.006, c2);
    }
  if (look.stripes == 4) {
    const ra = rA0 + 0.01,
      rb = rA1 - 0.01,
      nb = 4,
      na = 4;
    for (let i = 0; i < na; i++)
      for (let j = 0; j < nb; j++)
        if ((i + j) % 2 == 0)
          B(
            ra + ((rb - ra) * i) / na,
            ra + ((rb - ra) * (i + 1)) / na,
            -rB + (2 * rB * j) / nb,
            -rB + (2 * rB * (j + 1)) / nb,
            rf + 0.03,
            rf + 0.036,
            c2,
            0,
            0,
            4
          );
    const n = 12,
      L = 2 * A - 0.12;
    for (const sd of [-1, 1])
      for (let i = 0; i < n; i++)
        for (let r = 0; r < 2; r++)
          if ((i + r) % 2 == 0)
            SD(
              -A + 0.06 + (L * i) / n,
              -A + 0.06 + (L * (i + 1)) / n,
              sd,
              0.27 + r * 0.045,
              0.315 + r * 0.045,
              c2,
              0.012
            );
  }
  if (look.stripes == 5) {
    const hf = sh.wedge ? A - 0.26 : A,
      hl2 = c3.map(v => Math.min(255, v * 0.45 + 140)),
      LN = [0.62, 0.85, 0.5, 0.95, 0.55, 0.8, 0.66];
    for (let i = 0; i < 7; i++) {
      const bc = -Wd + 0.09 + (i * (2 * Wd - 0.18)) / 6,
        Lf = LN[i] * (hf - cF) * 0.8;
      B(hf - Lf, hf - 0.01, bc - 0.03, bc + 0.03, hd, hd + 0.006, c3, 0, 0, 4);
      B(hf - Lf * 0.55, hf - 0.01, bc - 0.014, bc + 0.014, hd + 0.006, hd + 0.01, hl2, 0, 0, 4, 1);
    }
    if (sh.wedge) B(hf, A - 0.02, -Wd + 0.06, Wd - 0.06, hd - 0.05, hd - 0.044, c3, 0, 0, 4);
    for (const sd of [-1, 1])
      [
        [0.27, 0.42],
        [0.31, 0.58],
        [0.35, 0.36]
      ].forEach(([h, l]) => {
        SD(A - 0.04 - l, A - 0.04, sd, h, h + 0.032, c3, 0.012);
        SD(A - 0.04 - l * 0.5, A - 0.04, sd, h + 0.008, h + 0.024, hl2, 0.016, 1);
      });
  }
  if (look.stripes == 6)
    for (const sd of [-1, 1]) {
      SD(-A + 0.04, A - 0.04, sd, 0.27, 0.36, c3, 0.012);
      SD(-A + 0.04, A - 0.04, sd, 0.255, 0.265, c2, 0.012);
      SD(-A + 0.04, A - 0.04, sd, 0.365, 0.375, c2, 0.012);
    }
  if (look.rust) {
    for (let i = 0; i < 5; i++) {
      const sd = R() < 0.5 ? -1 : 1,
        a = -0.7 + R() * 1.2;
      B(
        a,
        a + 0.12 + R() * 0.18,
        sd > 0 ? Wd : -Wd - 0.015,
        sd > 0 ? Wd + 0.015 : -Wd,
        0.13 + R() * 0.08,
        0.24 + R() * 0.12,
        [104 + R() * 30, 58 + R() * 12, 30]
      );
    }
    B(0.45 + R() * 0.2, 0.6 + R() * 0.2, -0.25 + R() * 0.2, -0.02 + R() * 0.2, hd, hd + 0.006, [120, 66, 36]);
    const sd = R() < 0.5 ? -1 : 1;
    B(-0.36, 0.22, sd > 0 ? Wd : -Wd - 0.018, sd > 0 ? Wd + 0.018 : -Wd, 0.13, 0.39, [146, 146, 138]);
  }
  const hl = sh.wedge ? hd - 0.12 : hd - 0.12;
  if (!sh.mini) {
    B(A, A + 0.02, -Wd + 0.06, -Wd + 0.18, hl - 0.06, hl + 0.02, [255, 246, 214], 0, 1, 1);
    B(A, A + 0.02, Wd - 0.18, Wd - 0.06, hl - 0.06, hl + 0.02, [255, 246, 214], 0, 1, 1);
  }
  /* classic Mini details: black arch extensions, chrome-ringed lamps, moustache grille, external seams */
  if (sh.mini) {
    const dk2 = col.map(v => v * 0.55),
      HL = [255, 246, 214],
      hc_ = hd - 0.13;
    /* slim black arch extensions over each wheel */
    for (const a of ax)
      for (const sd of [-1, 1]) {
        const o0 = sd > 0 ? Wd - 0.01 : -Wd - 0.08,
          o1 = sd > 0 ? Wd + 0.08 : -Wd + 0.01;
        B(a - 0.15, a + 0.15, o0, o1, WR + 0.005, WR + 0.04, blk, 0, 0, null, 0, 0.1);
        for (const e of [-1, 1])
          B(a + e * 0.13 - 0.02, a + e * 0.13 + 0.02, o0, o1, WR - 0.05, WR + 0.01, blk, 0, 0, null, 0, 0.1);
      }
    /* round headlights in chrome rings out at the wing corners (a plus of two boxes reads as round at this size) */
    for (const sd of [-1, 1]) {
      const bc = sd * (Wd - 0.11);
      B(A - 0.03, A + 0.012, bc - 0.065, bc + 0.065, hc_ - 0.045, hc_ + 0.045, chrome, 0, 0, null, 0, 0.15);
      B(A - 0.03, A + 0.012, bc - 0.045, bc + 0.045, hc_ - 0.065, hc_ + 0.065, chrome, 0, 0, null, 0, 0.15);
      B(A + 0.012, A + 0.02, bc - 0.05, bc + 0.05, hc_ - 0.03, hc_ + 0.03, HL, 0, 1, 1, 1);
      B(A + 0.012, A + 0.02, bc - 0.03, bc + 0.03, hc_ - 0.05, hc_ + 0.05, HL, 0, 1, 1, 1);
      SD(cF - 0.004, cF + 0.004, sd, 0.12, bl, dk2, 0.004, 0.6);
      SD(cM - 0.004, cM + 0.004, sd, 0.12, bl, dk2, 0.004, 0.6);
      SD(-A + 0.06, A - 0.06, sd, 0.135, 0.142, dk2, 0.004, 0.6);
    }
    /* moustache grille */
    B(A - 0.02, A + 0.008, -0.12, 0.12, hd - 0.2, hd - 0.11, chrome, 0, 0, null, 0, 0.15);
    B(A - 0.02, A + 0.008, -0.08, 0.08, hd - 0.23, hd - 0.2, chrome, 0, 0, null, 0, 0.15);
    for (let i = 0; i < 2; i++)
      B(A + 0.008, A + 0.012, -0.1, 0.1, hd - 0.19 + i * 0.035, hd - 0.175 + i * 0.035, blk, 0, 0, null, 0, 0.2);
    B(-A - 0.012, -A, -0.09, 0.09, 0.27, 0.33, [236, 236, 230], 0, 0, null, 0, 0.15);
  }
  const TLC = [150, 26, 20],
    RVC = [70, 70, 74];
  p.tail = TLC;
  p.rev = RVC;
  B(-A - 0.02, -A, -Wd + 0.04, -Wd + 0.16, 0.3, 0.36, TLC, 0, 1, 0);
  B(-A - 0.02, -A, Wd - 0.16, Wd - 0.04, 0.3, 0.36, TLC, 0, 1, 0);
  B(-A - 0.02, -A, -Wd + 0.17, -Wd + 0.23, 0.31, 0.35, RVC, 0, 1, 0);
  const bu = look.bumper || 0;
  if (bu == 1) {
    B(A, A + 0.08, -Wd - 0.02, Wd + 0.02, 0.1, 0.24, blk);
    B(A - 0.12, A + 0.1, -Wd + 0.1, Wd - 0.1, 0.03, 0.09, [96, 98, 104]);
    B(-A - 0.08, -A, -Wd - 0.02, Wd + 0.02, 0.1, 0.24, blk);
  } else {
    B(A, A + 0.04, -Wd, Wd, 0.14, 0.2, [40, 40, 44]);
    B(-A - 0.04, -A, -Wd, Wd, 0.14, 0.2, [40, 40, 44]);
  }
  /* the exhaust pipe, where exhaustEnd says the smoke comes out */
  B(-A - 0.09, -A + 0.05, Wd * 0.42, Wd * 0.42 + 0.07, 0.07, 0.13, [84, 84, 90]);
  if (bu == 2) {
    const Z = 0.22;
    for (const b of [-0.3, 0.26]) B(A + 0.06, A + 0.1, b, b + 0.04, 0.12, 0.46, chrome, 0, 0, null, 0, Z);
    B(A + 0.06, A + 0.1, -0.34, 0.34, 0.4, 0.44, chrome, 0, 0, null, 0, Z);
    B(A + 0.06, A + 0.1, -0.34, 0.34, 0.17, 0.21, chrome, 0, 0, null, 0, Z);
    B(A + 0.02, A + 0.06, -0.3, 0.3, 0.3, 0.32, chrome, 0, 0, null, 0, Z);
  }
  const sp = look.spoiler || 0;
  if (sp == 1) B(-A, -A + 0.1, -Wd + 0.04, Wd - 0.04, dk, dk + 0.04, c2, 0, 0, null, 0, 0.15);
  if (sp >= 2) {
    const big = sp == 3,
      top = dk + (big ? 0.3 : 0.16),
      a0 = -A - (big ? 0.08 : 0.04);
    const Z = 0.22;
    for (const b of [-0.3, 0.26]) B(-A + 0.02, -A + 0.06, b, b + 0.04, dk, top, blk, 0, 0, null, 0, Z);
    B(
      a0,
      -A + 0.1,
      -Wd - (big ? 0.05 : 0),
      Wd + (big ? 0.05 : 0),
      top,
      top + (big ? 0.06 : 0.04),
      c2,
      0,
      0,
      null,
      0,
      Z
    );
    if (big) {
      B(a0, -A + 0.1, -Wd - 0.06, -Wd - 0.03, top - 0.1, top + 0.06, c2, 0, 0, null, 0, Z);
      B(a0, -A + 0.1, Wd + 0.03, Wd + 0.06, top - 0.1, top + 0.06, c2, 0, 0, null, 0, Z);
    }
  }
  const li = look.lights || 0;
  if (li == 1 || li == 2) {
    const bs = li == 1 ? [-0.26, 0.14] : [-0.3, -0.14, 0.04, 0.2];
    for (const b of bs) {
      B(A - 0.04, A + 0.02, b, b + 0.1, hd + 0.01, hd + 0.08, blk, 0, 0, null, 0, 0.3);
      B(A + 0.02, A + 0.03, b + 0.01, b + 0.09, hd + 0.02, hd + 0.07, lamp, 0, 1, 1, 1);
    }
  }
  if (li == 3) {
    B(rA1 - 0.14, rA1 - 0.02, -0.32, 0.32, rf + 0.03, rf + 0.1, blk, 0, 0, null, 0, 0.3);
    for (const b of [-0.28, -0.12, 0.04, 0.2]) B(rA1 - 0.02, rA1, b, b + 0.08, rf + 0.04, rf + 0.09, lamp, 0, 1, 1, 1);
  }
  const ro = look.roof || 0;
  if (ro == 1) B(-0.06, 0.12, -0.1, 0.1, rf + 0.03, rf + 0.08, blk, 0, 0, null, 0, 0.15);
  if (ro == 2) {
    for (const b of [-0.3, 0.26])
      B(rA0 + 0.03, rA1 - 0.03, b, b + 0.04, rf + 0.03, rf + 0.06, [60, 60, 64], 0, 0, null, 0, 0.15);
    B(-0.16, 0.14, -0.17, 0.17, rf + 0.06, rf + 0.14, [22, 22, 24], 0, 0, null, 0, 0.18);
  }
  if (look.flaps) {
    const fc = [
      0,
      [20, 20, 22],
      [190, 40, 36],
      [220, 220, 216],
      [30, 70, 170],
      [240, 200, 30],
      [40, 140, 60],
      [235, 120, 30],
      [230, 90, 160],
      [168, 172, 180],
      col,
      c2
    ][look.flaps] || [20, 20, 22];
    for (const sd of [-1, 1]) {
      B(
        -A + 0.06,
        -A + 0.09,
        sd > 0 ? Wd - 0.08 : -Wd - 0.1,
        sd > 0 ? Wd + 0.1 : -Wd + 0.08,
        0.03,
        0.3,
        fc,
        0,
        0,
        null,
        0,
        0.15
      );
      /* and a pair behind the front wheels */ const fa = ax[0] - 0.25 * WK;
      B(
        fa - 0.03,
        fa,
        sd > 0 ? Wd - 0.06 : -Wd - 0.11,
        sd > 0 ? Wd + 0.11 : -Wd + 0.06,
        0.03,
        WR * 0.85,
        fc,
        0,
        0,
        null,
        0,
        0.15
      );
    }
  }
  if (pr.eng2) B(cF + 0.08, cF + 0.3, -0.12, 0.12, hd, hd + 0.05, blk, 0, 0, null, 0, 0.15);
  else if (sh.scoop)
    B(
      cF + 0.1,
      cF + 0.28,
      -0.09,
      0.09,
      hd,
      hd + 0.04,
      hc.map(v => v * 0.8),
      0,
      0,
      null,
      0,
      0.15
    );
  if (sh.popups)
    for (const sd of [-1, 1])
      B(
        A - 0.22,
        A - 0.08,
        sd > 0 ? Wd - 0.2 : -Wd + 0.06,
        sd > 0 ? Wd - 0.06 : -Wd + 0.2,
        hd - 0.05,
        hd - 0.042,
        [24, 24, 26],
        0,
        0,
        4
      );
  if (sh.intake)
    for (const sd of [-1, 1])
      B(-A + 0.3, -A + 0.5, sd > 0 ? Wd : -Wd - 0.03, sd > 0 ? Wd + 0.03 : -Wd, 0.26, 0.38, blk);
  /* pixel grids painted on the body: fn(c,r) returns a colour (return the same array for equal colours) or null */

  const SC_ = 32,
    SR_ = 8,
    su0 = -A + 0.05,
    su1 = A - 0.05,
    sv0 = 0.13,
    sv1 = 0.39,
    sdu = (su1 - su0) / SC_,
    sdv = (sv1 - sv0) / SR_,
    whl = (c, r) => {
      const a = su1 - (c + 0.5) * sdu,
        h = sv0 + (r + 0.5) * sdv;
      return h < 0.34 && (Math.abs(a - ax[0]) < 0.24 || Math.abs(a - ax[1]) < 0.24);
    };
  const sideGrid = (fn, L) =>
    runs(
      SC_,
      SR_,
      (c, r) => (whl(c, r) ? null : fn(c, r)),
      (c0, c1, r, cl) => {
        const a1 = su1 - c0 * sdu,
          a0 = su1 - c1 * sdu,
          h0 = sv0 + r * sdv;
        for (const sd of [-1, 1]) SD(a0, a1, sd, h0, h0 + sdv, cl, 0.012 + L * 0.002, L);
      }
    );
  const topGrid = (x0, x1, y0, y1, h, cols, rows, fn, L) => {
    const du = (x1 - x0) / cols,
      dv = (y1 - y0) / rows;
    runs(cols, rows, fn, (c0, c1, r, cl) =>
      B(x1 - c1 * du, x1 - c0 * du, y0 + r * dv, y0 + (r + 1) * dv, h, h + 0.006, cl, 0, 0, 4, L)
    );
  };
  const hfr = sh.wedge ? A - 0.26 : A,
    FY = [255, 214, 60],
    FO = [240, 120, 30],
    FR = [200, 36, 24],
    WH = [240, 240, 236];
  const lv = look.livery || 0;
  if (lv) {
    const S1 = [250, 206, 60],
      S2 = [240, 140, 40],
      S3 = [214, 60, 40],
      S4 = [120, 40, 110],
      BY = [
        [1, S4],
        [2, S3],
        [3, S2],
        [4, S1]
      ];
    if (lv == 1) {
      sideGrid((c, r) => {
        const q = BY.find(x => x[0] == r - (c > 22 ? Math.min(2, (c - 22) >> 2) : 0));
        return q ? q[1] : null;
      }, 0.2);
      const bands = [
        [S1, -0.15, -0.09],
        [S2, -0.09, -0.03],
        [S3, -0.03, 0.03],
        [S4, 0.03, 0.09]
      ];
      for (const [cl, b0, b1] of bands) {
        B(cF, hfr, b0, b1, hd + 0.004, hd + 0.008, cl, 0, 0, 4, 0.2);
        B(rA0, rA1, b0, b1, rf + 0.034, rf + 0.038, cl, 0, 0, 4, 0.2);
        if (!sh.hatch) B(-A, cR, b0, b1, dk + 0.004, dk + 0.008, cl, 0, 0, 4, 0.2);
      }
    } else if (lv == 2) {
      sideGrid((c, r) => {
        const k = 4 + (c > 20 ? (c - 20) * 0.25 : 0);
        return Math.abs(r - k) < 1 ? c2 : Math.abs(r - (k - 1.8)) < 0.5 ? c3 : null;
      }, 0.2);
      for (const [cl, b0, b1] of [
        [c2, -0.16, -0.06],
        [c3, -0.03, 0],
        [c2, 0.03, 0.13]
      ]) {
        B(cF, hfr, b0, b1, hd + 0.004, hd + 0.008, cl, 0, 0, 4, 0.2);
        B(rA0, rA1, b0, b1, rf + 0.034, rf + 0.038, cl, 0, 0, 4, 0.2);
      }
    } else if (lv == 3) sideGrid((c, r) => (c > 11 + r * 1.6 ? c2 : c > 10 + r * 1.6 ? c3 : null), 0.2);
    else if (lv == 4) {
      const BM = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      sideGrid((c, r) => (BM[(r & 3) * 4 + (c & 3)] / 16 < (1 - r / 7.5) * 0.95 ? c2 : null), 0.2);
    } else if (lv == 5) {
      sideGrid((c, r) => (c < 15 ? c2 : c < 16 ? c3 : null), 0.2);
      B(cF, hfr, -Wd + 0.04, Wd - 0.04, hd + 0.004, hd + 0.008, c2, 0, 0, 4, 0.2);
    }
  }
  const dc = look.decal || 0;
  if (dc) {
    const hl3 = c3.map(v => Math.min(255, v * 0.45 + 140));
    if (dc == 1 || dc == 2) {
      const LN = [22, 28, 18, 25, 14, 20, 9, 13];
      sideGrid((c, r) => {
        const L = LN[r];
        if (c >= L) return null;
        const f = c / L;
        return dc == 1 ? (f < 0.35 ? FY : f < 0.7 ? FO : FR) : f < 0.4 ? hl3 : c3;
      }, 0.5);
      const LH = [0.55, 0.85, 0.62, 0.95, 0.7, 0.8, 0.5];
      topGrid(
        cF,
        hfr,
        -Wd + 0.08,
        Wd - 0.08,
        hd + 0.008,
        16,
        7,
        (c, r) => {
          const L = LH[r] * 16;
          if (c >= L) return null;
          const f = c / L;
          return dc == 1 ? (f < 0.35 ? FY : f < 0.7 ? FO : FR) : f < 0.4 ? hl3 : c3;
        },
        0.5
      );
    } else if (dc == 3)
      sideGrid((c, r) => {
        const ph = c % 10,
          y = ph < 5 ? 2.5 + ph * 0.7 : 6 - (ph - 5) * 0.7,
          th = 1.3 * (1 - c / 40);
        return Math.abs(r + 0.5 - y) < th * 0.45 ? WH : Math.abs(r + 0.5 - y) < th ? c3 : null;
      }, 0.5);
    else if (dc == 4)
      sideGrid((c, r) => {
        const w = r < 2 ? 2.4 : r < 5 ? 1.6 : 0.9;
        return (c + (7 - r) * 0.7) % 6.5 < w ? c3 : null;
      }, 0.5);
    else if (dc == 5) {
      const ST = [
        [4, 4],
        [11, 2],
        [17, 5],
        [24, 3],
        [29, 5]
      ];
      sideGrid((c, r) => {
        for (const [x, y] of ST) {
          if (c == x && r == y) return hl3;
          if (Math.abs(c - x) + Math.abs(r - y) == 1) return c3;
        }
        return null;
      }, 0.5);
      topGrid(
        rA0,
        rA1,
        -rB,
        rB,
        rf + 0.04,
        7,
        7,
        (c, r) =>
          c == 3 && r == 3
            ? hl3
            : Math.abs(c - 3) + Math.abs(r - 3) <= 1 || (Math.abs(c - 3) == Math.abs(r - 3) && Math.abs(c - 3) == 2)
              ? c3
              : null,
        0.5
      );
    } else if (dc == 6) {
      const hs = (x, y) => ((x * 73 + y * 151) % 97) / 97;
      sideGrid((c, r) => {
        const cx = c >> 1,
          ry = r >> 1;
        return (cx + ry) % 2 == 0 && hs(cx, ry) < (c - 6) / 22 ? blk : null;
      }, 0.5);
    }
  }
  const fg = look.flag || 0,
    fp = look.flagpos || 0;
  let flagHood = false;
  if (fg) {
    const FW = [255, 255, 255],
      FB = [0, 53, 128],
      FBS = [0, 106, 167],
      FYS = [254, 204, 0],
      FRN = [186, 12, 47],
      FNB = [0, 32, 91],
      FRD = [200, 16, 46],
      FIB = [2, 82, 156],
      FIR = [220, 30, 53],
      FEB = [0, 114, 206],
      FK = [0, 0, 0],
      FJR = [188, 0, 45],
      FUR = [200, 16, 46],
      FUB = [1, 33, 105];
    const nord = (bg, cr, out, x, y) => {
      const cx = Math.abs(x * 18 - 6.5),
        cy = Math.abs(y * 11 - 5.5);
      if (out) {
        if (cx < 1 || cy < 1) return cr;
        if (cx < 2 || cy < 2) return out;
        return bg;
      }
      return cx < 1.5 || cy < 1.5 ? cr : bg;
    };
    const FL = [
      null,
      (x, y) => nord(FW, FB, 0, x, y),
      (x, y) => nord(FBS, FYS, 0, x, y),
      (x, y) => nord(FRN, FNB, FW, x, y),
      (x, y) => nord(FRD, FW, 0, x, y),
      (x, y) => nord(FIB, FIR, FW, x, y),
      (x, y) => (y < 1 / 3 ? FEB : y < 2 / 3 ? FK : FW),
      (x, y) => (Math.hypot((x - 0.5) * 1.6, y - 0.5) < 0.3 ? FJR : FW),
      (x, y) => {
        const X = (x - 0.5) * 2,
          Y = (y - 0.5) * 2,
          ax_ = Math.abs(X),
          ay = Math.abs(Y);
        if (ax_ < 0.11 || ay < 0.18) return FUR;
        if (ax_ < 0.19 || ay < 0.32) return FW;
        const d1 = Math.abs(X - Y) * 0.5,
          d2 = Math.abs(X + Y) * 0.5;
        if (Math.min(d1, d2) < 0.07) return FUR;
        if (Math.min(d1, d2) < 0.15) return FW;
        return FUB;
      },
      (x, y) => ((Math.floor(x * 8) + Math.floor(y * 5)) % 2 ? FK : FW),
      (x, y) => (y < 0.25 || y >= 0.75 ? [170, 21, 27] : [241, 191, 0]),
      (x, y) => (x < 1 / 3 ? [0, 35, 149] : x < 2 / 3 ? FW : [237, 41, 57]),
      (x, y) => (y < 1 / 3 ? FK : y < 2 / 3 ? [221, 0, 0] : [255, 206, 0]),
      /* more of the world */
      (x, y) => (x < 1 / 3 ? [0, 146, 70] : x < 2 / 3 ? FW : [206, 43, 55]) /* italy */,
      (x, y) => (y < 1 / 3 ? [174, 28, 40] : y < 2 / 3 ? FW : [33, 70, 139]) /* netherlands */,
      (x, y) => (x < 1 / 3 ? FK : x < 2 / 3 ? [253, 218, 36] : [239, 51, 64]) /* belgium */,
      (x, y) => (y < 1 / 3 || y >= 2 / 3 ? [200, 16, 46] : FW) /* austria */,
      (x, y) => (y < 0.5 ? FW : [220, 20, 60]) /* poland */,
      (x, y) => (x < 0.5 * (1 - Math.abs(y - 0.5) * 2) ? [17, 69, 126] : y < 0.5 ? FW : [215, 20, 26]) /* czechia */,
      (x, y) => (y < 1 / 3 ? [205, 42, 62] : y < 2 / 3 ? FW : [67, 111, 77]) /* hungary */,
      (x, y) => (x < 1 / 3 ? [22, 155, 98] : x < 2 / 3 ? FW : [255, 136, 62]) /* ireland */,
      (x, y) => {
        const cx = Math.abs(x - 0.5) * 1.6,
          cy = Math.abs(y - 0.5);
        return (cx < 0.09 && cy < 0.32) || (cy < 0.09 && cx < 0.32) ? FW : [218, 41, 28];
      } /* switzerland */,
      (x, y) =>
        x < 0.42 && y < 0.54
          ? (Math.floor(x * 20) + Math.floor(y * 12)) % 2
            ? [60, 59, 110]
            : FW
          : Math.floor(y * 13) % 2
            ? FW
            : [178, 34, 52] /* usa */,
      (x, y) =>
        x < 0.25 || x >= 0.75
          ? [216, 6, 33]
          : Math.hypot((x - 0.5) * 1.6, y - 0.5) < 0.2
            ? [216, 6, 33]
            : FW /* canada */,
      (x, y) =>
        x < 0.4 && y < 5 / 9
          ? Math.abs(x - 0.2) < 0.05 || Math.abs(y - 5 / 18) < 0.08
            ? FW
            : [13, 94, 175]
          : Math.floor(y * 9) % 2
            ? FW
            : [13, 94, 175] /* greece */,
      (x, y) => (x < 0.4 ? [0, 102, 0] : [255, 0, 0]) /* portugal */,
      (x, y) => (Math.abs(y - 0.5) < 0.1 ? FW : [158, 48, 57]) /* latvia */,
      (x, y) => (y < 1 / 3 ? [253, 185, 19] : y < 2 / 3 ? [0, 106, 68] : [193, 39, 45]) /* lithuania */,
      (x, y) => (y < 0.5 ? [0, 87, 183] : [255, 215, 0]) /* ukraine */,
      (x, y) => (y < 0.5 ? [206, 17, 38] : FW) /* monaco */,
      (x, y) =>
        Math.abs(x - 0.5) * 1.25 + Math.abs(y - 0.5) < 0.42
          ? Math.hypot((x - 0.5) * 1.6, y - 0.5) < 0.2
            ? [0, 39, 118]
            : [254, 221, 0]
          : [0, 155, 58] /* brazil */
    ][fg];
    /* a flag (aspect 1.6) fitted into a rectangle on a top surface, hoist towards the front */
    const topFlag = (x0, x1, y0, y1, h, L) => {
      let fl = x1 - x0,
        fw = y1 - y0;
      if (fl / fw > 1.6) fl = fw * 1.6;
      else fw = fl / 1.6;
      if (fl < 0.08) return;
      const xm = (x0 + x1) / 2,
        ym = (y0 + y1) / 2,
        cols = 24,
        rows = 15;
      topGrid(
        xm - fl / 2,
        xm + fl / 2,
        ym - fw / 2,
        ym + fw / 2,
        h,
        cols,
        rows,
        (c, r) => FL((c + 0.5) / cols, (r + 0.5) / rows),
        L
      );
    };
    if (fp == 0) {
      const fl = 0.26,
        fw = fl / 1.6,
        cols = 16,
        rows = 10,
        h0 = 0.25,
        du = fl / cols,
        dv = fw / rows;
      runs(
        cols,
        rows,
        (c, r) => FL((c + 0.5) / cols, 1 - (r + 0.5) / rows),
        (c0, c1, r, cl) => {
          for (const sd of [-1, 1])
            SD(0.13 - c1 * du, 0.13 - c0 * du, sd, h0 + r * dv, h0 + (r + 1) * dv, cl, 0.016, 1.5);
        }
      );
    }
    if (fp == 1 || fp == 4) topFlag(rA0 + 0.01, rA1 - 0.01, -rB + 0.01, rB - 0.01, rf + 0.04, 1.5);
    if (fp == 2 || fp == 4) {
      topFlag(cF + 0.03, hfr - 0.03, -Wd + 0.05, Wd - 0.05, hd + 0.01, 1.5);
      flagHood = true;
    }
    if (fp == 3) {
      const de = sh.fastback ? cR - 0.28 : cR - 0.02;
      if (!sh.hatch && de - (-A + 0.04) > 0.12) topFlag(-A + 0.04, de, -Wd + 0.05, Wd - 0.05, dk + 0.01, 1.5);
      else {
        const fw = 0.16,
          fl = fw * 1.6,
          cols = 24,
          rows = 15,
          du = fl / cols,
          dv = fw / rows;
        runs(
          cols,
          rows,
          (c, r) => FL((c + 0.5) / cols, (r + 0.5) / rows),
          (c0, c1, r, cl) =>
            B(
              -A - 0.016,
              -A,
              -fl / 2 + c0 * du,
              -fl / 2 + c1 * du,
              bl - 0.02 - (r + 1) * dv,
              bl - 0.02 - r * dv,
              cl,
              0,
              0,
              0,
              1.5
            )
        );
      }
    }
  }
  const tx = (look.txt || '').slice(0, 10);
  if (tx) {
    const tc = PAINTS[look.pt || 0][1],
      ru = txtRuns(tx),
      n = tx.length * 4 - 1,
      hasN = !!look.number,
      px = Math.min(look.stripes == 6 ? 0.018 : 0.024, hasN ? (A - 0.3) / n : Math.min(0.62, 2 * A - 0.4) / n),
      a0 = (-n * px) / 2,
      band = look.stripes == 6,
      h0 = band ? 0.315 + 2.5 * Math.min(px, 0.018) : 0.395,
      /* with a door number the name moves behind it, so the two do not overlap */ off = hasN ? 0.14 + (n * px) / 2 : 0;
    for (const [c0, c1, r] of ru) {
      const h1 = h0 - r * px,
        hh = h1 - px;
      /* drawn later than the long band beneath it */ const tL = band ? 4.5 : 1;
      SD(off + a0 + c0 * px, off + a0 + c1 * px, 1, hh, h1, tc, 0.02, tL);
      SD(off - a0 - c1 * px, off - a0 - c0 * px, -1, hh, h1, tc, 0.02, tL);
    }
    const pr2 = Math.min(0.03, (2 * Wd - 0.24) / n, (rA1 - rA0 - 0.06) / 5),
      ac = (rA0 + rA1) / 2 + 2.5 * pr2,
      b0 = (-n * pr2) / 2;
    for (const [c0, c1, r] of ru)
      B(ac - (r + 1) * pr2, ac - r * pr2, b0 + c0 * pr2, b0 + c1 * pr2, rf + 0.03, rf + 0.042, tc, 0, 0, 4, 1);
  }
  const spn = (look.spon || [])
    .map(id => SPONSORS.find(q => q.id == id))
    .filter(Boolean)
    .sort((x, y) => y.per - x.per);
  if (spn.length) {
    const BX = (S, u0, u1, v0, v1, e0, e1, cl, Ly) => {
      if (S.k == 'R') B(u0, u1, Wd + e0, Wd + e1, v0, v1, cl, 0, 0, 3, Ly);
      else if (S.k == 'L') B(-u1, -u0, -Wd - e1, -Wd - e0, v0, v1, cl, 0, 0, 2, Ly);
      else if (S.k == 'T') B(v0, v1, u0, u1, S.h + e0, S.h + e1, cl, 0, 0, 4, Ly);
      else if (S.k == 'W')
        Q(
          [
            WSF(0.5 - u1 / (2 * cB), (v0 - bl) / cH),
            WSF(0.5 - u0 / (2 * cB), (v0 - bl) / cH),
            WSF(0.5 - u0 / (2 * cB), (v1 - bl) / cH),
            WSF(0.5 - u1 / (2 * cB), (v1 - bl) / cH)
          ].map(q => [q[0] + e1 * 0.5, q[1], q[2] + e1 * 0.3]),
          wsn,
          cl,
          0,
          Ly + 1.5
        );
      else if (S.k == 'F') B(S.a + e0, S.a + e1, -u1, -u0, v0, v1, cl, 0, 0, 1, Ly);
      else B(S.a - e1, S.a - e0, u0, u1, v0, v1, cl, 0, 0, 0, Ly);
    };
    const PLT = (S, uc, vc, w, h, sp) => {
      if (!sp || w < 0.08 || h < 0.03) return;
      BX(S, uc - w / 2, uc + w / 2, vc - h / 2, vc + h / 2, 0, 0.012, sp.col, 1);
      const s = sp.s,
        lg = LOGOS[sp.logo],
        cw = (lg ? 6 : 0) + s.length * 4 - 1,
        px = Math.min((h * 0.72) / 5, (w * 0.9) / cw),
        u0 = uc - (cw * px) / 2,
        vt = vc + 2.5 * px;
      const put = (c0, c1, r, cl) =>
        BX(S, u0 + c0 * px, u0 + c1 * px, vt - (r + 1) * px, vt - r * px, 0.012, 0.02, cl, 2);
      if (lg) for (const [c0, c1, r] of bmRuns(lg)) put(c0, c1, r, sp.tc);
      for (const [c0, c1, r] of txtRuns(s)) put(c0 + (lg ? 6 : 0), c1 + (lg ? 6 : 0), r, sp.tc);
    };
    const hf = sh.wedge ? A - 0.26 : A,
      qa = -A + 0.06,
      qb = -0.33,
      fa = 0.33,
      fb = A - 0.06;
    PLT({ k: 'W' }, 0, rf - 0.04, 2 * cB - 2 * tpB - 0.06, 0.065, spn[0]);
    if (!flagHood)
      PLT({ k: 'T', h: hd }, 0, (cF + hf) / 2, Math.min(2 * Wd - 0.16, 0.62), Math.min(hf - cF - 0.1, 0.2), spn[1]);
    if (qb - qa > 0.14) {
      const ac = (qa + qb) / 2,
        w = Math.min(0.34, qb - qa - 0.03);
      PLT({ k: 'R' }, ac, 0.357, w, 0.07, spn[2]);
      PLT({ k: 'L' }, -ac, 0.357, w, 0.07, spn[2]);
    }
    if (fb - fa > 0.14) {
      const ac = (fa + fb) / 2,
        w = Math.min(0.3, fb - fa - 0.03);
      PLT({ k: 'R' }, ac, 0.357, w, 0.07, spn[3]);
      PLT({ k: 'L' }, -ac, 0.357, w, 0.07, spn[3]);
    }
    PLT({ k: 'K', a: -A }, 0, 0.27, 2 * Wd - 0.42, 0.06, spn[spn.length > 4 ? 4 : 2]);
    PLT({ k: 'F', a: A + ((look.bumper || 0) == 1 ? 0.08 : 0.04) }, 0, 0.17, 0.5, 0.05, spn[spn.length > 5 ? 5 : 1]);
  }
  if (dmg) {
    const D = rng(dmg * 13 + 5),
      dk2 = col.map(v => v * 0.5);
    for (let i = 0; i < Math.min(dmg, 10); i++) {
      const t = (i * 7 + 3) % 6,
        sd = D() < 0.5 ? -1 : 1;
      if (t == 0)
        B(
          -0.5 + D() * 0.9,
          -0.3 + D() * 0.9,
          sd > 0 ? Wd - 0.01 : -Wd - 0.012,
          sd > 0 ? Wd + 0.012 : -Wd + 0.01,
          0.16 + D() * 0.1,
          0.26 + D() * 0.12,
          dk2
        );
      else if (t == 1)
        B(cF + 0.05 + D() * 0.3, cF + 0.2 + D() * 0.3, -0.25 + D() * 0.3, -0.1 + D() * 0.3, hd, hd + 0.008, dk2);
      else if (t == 2)
        B(
          A + 0.02,
          A + 0.035,
          sd > 0 ? Wd - 0.19 : -Wd + 0.05,
          sd > 0 ? Wd - 0.05 : -Wd + 0.19,
          hl - 0.07,
          hl + 0.03,
          [48, 48, 52]
        );
      else if (t == 3) {
        B(A - 0.02, A + 0.05, sd > 0 ? 0.05 : -Wd, sd > 0 ? Wd : -0.05, 0.04, 0.1, [40, 40, 44]);
      } else if (t == 4) {
        for (let k = 0; k < 3; k++)
          B(
            cF + 0.003,
            cF + 0.008,
            -0.25 + D() * 0.4,
            -0.2 + D() * 0.4,
            bl + 0.05 + D() * 0.15,
            bl + 0.07 + D() * 0.15,
            [210, 220, 230]
          );
      } else
        for (let k = 0; k < 3; k++)
          B(
            -A + 0.1 + D() * 1.2,
            -A + 0.2 + D() * 1.2,
            sd > 0 ? Wd : -Wd - 0.013,
            sd > 0 ? Wd + 0.013 : -Wd,
            0.25 + D() * 0.1,
            0.262 + D() * 0.1,
            [180, 182, 186]
          );
    }
  }
  /* rally number roundel on both doors */
  const nm = look.number ? KIT.number.o[look.number] : '';
  if (nm) {
    const NR = 14,
      ru = txtRuns(nm),
      nw = nm.length * 4 - 1,
      c0 = ((NR - nw) / 2) | 0,
      WHT = [240, 240, 236],
      BLK = [18, 18, 20],
      ra = look.flag && !(look.flagpos || 0) ? -0.25 : 0,
      rh = 0.265,
      rs = 0.22,
      du = rs / NR;
    const fn = (c, r) => {
      const x = ((c + 0.5) / NR) * 2 - 1,
        y = ((r + 0.5) / NR) * 2 - 1;
      if (x * x + y * y > 1) return null;
      const cc = c - c0,
        rr_ = r - 4;
      if (rr_ >= 0 && rr_ < 5 && ru.some(q => q[2] == rr_ && cc >= q[0] && cc < q[1])) return BLK;
      return WHT;
    };
    runs(NR, NR, fn, (k0, k1, r, cl) => {
      const h1 = rh + rs / 2 - r * du,
        h0 = h1 - du;
      SD(ra - rs / 2 + k0 * du, ra - rs / 2 + k1 * du, 1, h0, h1, cl, 0.02, 1.4);
      SD(-(ra - rs / 2 + k1 * du), -(ra - rs / 2 + k0 * du), -1, h0, h1, cl, 0.02, 1.4);
    });
  }
  /* road dirt creeping up the sides */
  if (dirt && dirt.v > 0.05) {
    const DC = {
      gravel: [
        [118, 92, 62],
        [92, 72, 50]
      ],
      mud: [
        [84, 64, 42],
        [64, 50, 34]
      ],
      snow: [
        [230, 234, 242],
        [206, 214, 228]
      ],
      packed: [
        [226, 230, 238],
        [200, 208, 222]
      ],
      ice: [
        [200, 214, 232],
        [176, 196, 222]
      ],
      tarmac: [
        [120, 118, 114],
        [96, 96, 94]
      ]
    }[dirt.s] || [
      [118, 92, 62],
      [92, 72, 50]
    ];
    const hs = (x, y) => ((((x * 73 + y * 151 + x * y * 7) % 97) + 97) % 97) / 97,
      lv = dirt.v;
    sideGrid((c, r) => {
      const n = hs(c, r),
        th = lv * (1.35 - r / 5.5);
      return n < th ? (n < th * 0.45 ? DC[1] : DC[0]) : null;
    }, 0.8);
    for (const a of [-A - 0.006, A + 0.006]) {
      const fa = a > 0 ? 1 : 0;
      for (let i = 0; i < 10; i++) {
        const b0 = -Wd + 0.04 + (i * (2 * Wd - 0.08)) / 10,
          b1 = b0 + (2 * Wd - 0.08) / 10,
          hh = 0.12 + lv * 0.16 * hs(i, 7);
        if (hs(i, 3) < lv + 0.2) B(a > 0 ? A : a, a > 0 ? a : -A, b0, b1, 0.12, hh, DC[i & 1], 0, 0, fa, 0.8);
      }
    }
  }
  {
    const eb = Wd * 0.42;
    B(-A - 0.09, -A + 0.06, eb, eb + 0.07, 0.09, 0.15, [84, 84, 90], 0, 0, null, 0, 0.1);
    B(-A - 0.094, -A - 0.09, eb + 0.012, eb + 0.058, 0.1, 0.14, [10, 10, 12], 0, 0, 0);
  }
  /* the bonnet open in the garage or torn off: everything on top of it goes, and the engine bay shows */
  if (hood) {
    const onTop = q =>
      !q.q &&
      !q.wh &&
      q[0] >= cF - 0.02 &&
      q[1] <= A + 0.001 &&
      q[2] > -Wd &&
      q[3] < Wd &&
      q[4] >= hd - 0.06 &&
      q[4] <= hd + 0.08;
    const tl_ = p.tail,
      rv_ = p.rev;
    p = p.filter(q => !HOODB.includes(q) && !onTop(q));
    p.tail = tl_;
    p.rev = rv_;
    const Lb = A - cF,
      e0 = cF + 0.06,
      e1 = cF + 0.06 + Lb * 0.46,
      dkb = [24, 24, 28],
      ec = [88, 90, 96],
      cc = pr.eng2 || def.cls >= 2 ? [176, 40, 34] : look.rust ? [96, 70, 52] : [56, 58, 66],
      ws = Wd - 0.03;
    B(cF, A, -ws, ws, bl, bl + 0.008, dkb);
    for (const sd of [-1, 1]) B(cF, A, sd > 0 ? ws - 0.035 : -ws, sd > 0 ? ws : -ws + 0.035, bl, hd, hc);
    B(A - 0.04, A, -ws, ws, bl, hd - 0.012, hc);
    B(cF, cF + 0.03, -ws, ws, bl, hd, [38, 38, 42]);
    B(e0, e1, -0.15, 0.11, bl + 0.008, hd + 0.01, ec);
    B(e0 + 0.02, e1 - 0.02, -0.13, 0.09, hd + 0.01, hd + 0.035, cc);
    for (let i = 0; i < 4; i++) {
      const a = e0 + 0.04 + (i * (e1 - e0 - 0.08)) / 3;
      B(a - 0.012, a + 0.012, 0.09, 0.13, hd - 0.01, hd + 0.02, [40, 40, 44]);
    }
    B(e0 + (e1 - e0) * 0.25, e0 + (e1 - e0) * 0.75, -0.08, 0.04, hd + 0.035, hd + 0.07, [30, 30, 34]);
    B(e0 + (e1 - e0) * 0.3, e0 + (e1 - e0) * 0.7, -0.07, 0.03, hd + 0.07, hd + 0.075, [150, 152, 158]);
    B(A - 0.1, A - 0.065, -ws + 0.05, ws - 0.05, bl + 0.008, hd - 0.015, [46, 48, 52]);
    B(A - 0.25, A - 0.14, -ws + 0.045, -ws + 0.15, bl + 0.008, hd, [20, 20, 22]);
    B(A - 0.23, A - 0.21, -ws + 0.06, -ws + 0.08, hd, hd + 0.015, [200, 40, 30]);
    B(A - 0.18, A - 0.16, -ws + 0.06, -ws + 0.08, hd, hd + 0.015, [40, 40, 44]);
    B(A - 0.24, A - 0.14, ws - 0.15, ws - 0.06, bl + 0.008, hd - 0.01, [226, 226, 220]);
    if (hasTurbo(def, pr)) {
      const tb = pr.tb2 ? 0.09 : pr.tb1 ? 0.075 : 0.06;
      B(e1 + 0.01, e1 + 0.01 + tb, 0.12, 0.12 + tb, bl + 0.03, bl + 0.03 + tb, [196, 132, 70]);
      B(e1 + 0.01 + tb, e1 + 0.08 + tb, 0.14, 0.14 + tb * 0.5, bl + 0.04, bl + 0.04 + tb * 0.5, [150, 152, 160]);
    }
    if (hood == 1) {
      const th = 1.05,
        w = ws,
        fa = cF + Lb * Math.cos(th),
        fh = hd + Lb * Math.sin(th),
        tn = [-Math.sin(th), 0, Math.cos(th)];
      Q(
        [
          [cF, -w, hd],
          [fa, -w, fh],
          [fa, w, fh],
          [cF, w, hd]
        ],
        tn,
        hc,
        0,
        0
      );
      Q(
        [
          [cF, w, hd],
          [fa, w, fh],
          [fa, -w, fh],
          [cF, -w, hd]
        ],
        tn.map(v => -v),
        hc.map(v => v * 0.55),
        0,
        0
      );
      const ra = cF + Lb * 0.62 * Math.cos(th);
      B(ra - 0.008, ra + 0.008, w - 0.07, w - 0.055, bl, hd + Lb * 0.62 * Math.sin(th), [150, 150, 156]);
    }
  }
  {
    const fin = 1 + (look.rust ? 1 : look.finish || 0),
      hcBody = hc === col;
    for (const q of p) {
      if (q.q) continue;
      const c_ = q[6];
      if (c_ === col || c_ === c2 || c_ === c3 || (hcBody && c_ === hc)) q[13] = fin;
    }
  }
  const sc = def.sc || 1;
  if (sc != 1) {
    const scq = q => {
      if (q.q) {
        for (const v of q.q) for (let i = 0; i < 3; i++) v[i] *= sc;
      } else {
        for (let i = 0; i < 6; i++) q[i] *= sc;
        if (q[12]) q[12] = q[12].map(v => v * sc);
      }
    };
    for (const q of p) if (!q.wh) scq(q);
    for (const W_ of WHEELS) {
      W_.a *= sc;
      W_.b *= sc;
      for (const ph of W_.ph) for (const q of ph) scq(q);
    }
  }
  p.lo = p.filter(q => !(q[10] >= 2) && !(q.L >= 2));
  p.body = p.filter(q => !q.wh);
  p.bodyLo = p.lo.filter(q => !q.wh);
  /* very far away the painted flags and number roundels (hundreds of tiny boxes) are left out */ p.bodyLo2 =
    p.bodyLo.filter(q => !(q[10] >= 1.4) && !(q.L >= 1.4));
  p.lo2 = p.lo.filter(q => !(q[10] >= 1.4) && !(q.L >= 1.4));
  p.wheels = WHEELS;
  return p;
}

const FI = [
    [0, 2, 6, 4],
    [1, 3, 7, 5],
    [0, 1, 5, 4],
    [2, 3, 7, 6],
    [4, 5, 7, 6]
  ],
  FNM = ['back', 'front', 'side', 'side', 'top'];
/* specular term for paint finishes: light half-vector against the face normal */
function specOf(n, c, eye) {
  const V = nrm(sub(eye, c)),
    Hh = nrm([LDIR[0] + V[0], LDIR[1] + V[1], LDIR[2] + V[2]]);
  return [Math.max(0, dot(n, Hh)), 1 - Math.abs(dot(n, V))];
}
/* fin: 1 gloss, 2 matte, 3 metallic, 4 pearl. c = lit colour, returns adjusted colour */
function finAdj(r, g_, b, fin, sp) {
  if (!fin) return [r, g_, b];
  const s = sp[0],
    fr_ = sp[1];
  if (fin == 1) {
    const h = Math.pow(s, 12) * 0.4;
    return [r + (255 - r) * h, g_ + (255 - g_) * h, b + (255 - b) * h];
  }
  if (fin == 2) return [r * 0.9, g_ * 0.9, b * 0.9];
  if (fin == 3) {
    const k = 0.8 + 0.45 * s * s,
      h = Math.pow(s, 6) * 0.55;
    return [r * k + (255 - r * k) * h, g_ * k + (255 - g_ * k) * h, b * k + (255 - b * k) * h];
  }
  const m = fr_ * 0.45,
    h = Math.pow(s, 8) * 0.35;
  let R2 = r + (g_ * 0.9 + 40 - r) * m,
    G2 = g_ + (b * 0.9 + 40 - g_) * m,
    B2 = b + (r * 0.9 + 40 - b) * m;
  return [R2 + (255 - R2) * h, G2 + (255 - G2) * h, B2 + (255 - B2) * h];
}
function boxesTo(parts, P, fd, rd, eye, pj, shade, out) {
  const nF = [
      [-fd[0], 0, -fd[2]],
      [fd[0], 0, fd[2]],
      [-rd[0], 0, -rd[2]],
      [rd[0], 0, rd[2]],
      [0, 1, 0]
    ],
    v = new Array(8);
  for (const pt of parts) {
    if (pt.q) {
      const W_ = pt.q.map(q => P(q[0], q[1], q[2])),
        ln = pt.n,
        n = nrm([fd[0] * ln[0] + rd[0] * ln[1], ln[2], fd[2] * ln[0] + rd[2] * ln[1]]),
        A = W_[0],
        C = W_[2],
        cx = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2, (A[2] + C[2]) / 2];
      if (n[0] * (cx[0] - eye[0]) + n[1] * (cx[1] - eye[1]) + n[2] * (cx[2] - eye[2]) >= 0) continue;
      const pp = W_.map(pj);
      if (!pp[0] || !pp[1] || !pp[2] || !pp[3]) continue;
      const d = (pp[0][2] + pp[1][2] + pp[2][2] + pp[3][2]) / 4 - (0.35 + pt.L * 0.04);
      out.push([d, pp, shade(pt.c, n, pt.e, d, pt.e ? 0 : 1, specOf(n, cx, eye)), cx]);
      continue;
    }
    const a0 = pt[0],
      a1 = pt[1],
      b0 = pt[2],
      b1 = pt[3],
      h0 = pt[4],
      h1 = pt[5],
      tp = pt[12],
      fin = pt[13];
    for (let k = 0; k < 8; k++)
      v[k] =
        tp && k & 4
          ? P(k & 1 ? a1 - tp[1] : a0 + tp[0], k & 2 ? b1 - tp[2] : b0 + tp[2], h1)
          : P(k & 1 ? a1 : a0, k & 2 ? b1 : b0, k & 4 ? h1 : h0);
    const only = pt[9];
    for (let fi = 0; fi < 5; fi++) {
      if (only != null && fi != only) continue;
      const ids = FI[fi],
        A = v[ids[0]],
        C = v[ids[2]];
      let n = nF[fi];
      if (tp && fi < 4) {
        const m = nrm(crs(sub(v[ids[1]], A), sub(v[ids[3]], A)));
        n = dot(m, n) < 0 ? [-m[0], -m[1], -m[2]] : m;
      }
      const cx = (A[0] + C[0]) / 2,
        cy = (A[1] + C[1]) / 2,
        cz = (A[2] + C[2]) / 2;
      if (n[0] * (cx - eye[0]) + n[1] * (cy - eye[1]) + n[2] * (cz - eye[2]) >= 0) continue;
      const p0 = pj(v[ids[0]]),
        p1 = pj(v[ids[1]]),
        p2 = pj(v[ids[2]]),
        p3 = pj(v[ids[3]]);
      if (!p0 || !p1 || !p2 || !p3) continue;
      const d = (p0[2] + p1[2] + p2[2] + p3[2]) / 4 - (only != null ? 0.35 + pt[10] * 0.04 : pt[11] || 0);
      out.push([
        d,
        [p0, p1, p2, p3],
        shade((pt[7] && pt[7][FNM[fi]]) || pt[6], n, pt[8], d, fin, fin ? specOf(n, [cx, cy, cz], eye) : null),
        [cx, cy, cz]
      ]);
    }
  }
}

/* showroom renderer (UI coords) */
const ME = [0, 2.3, -5.2],
  MF = nrm(sub([0, 0.3, 0], ME)),
  MR = nrm(crs(MF, [0, 1, 0])),
  MU = crs(MR, MF);
const LIFTP = (() => {
  const y = [214, 170, 44],
    gr = [96, 100, 108],
    p = [],
    B = (a0, a1, b0, b1, h0, h1, c) => p.push([a0, a1, b0, b1, h0, h1, c]);
  for (const sd of [-1, 1]) {
    B(-1.4, 1.4, sd > 0 ? 0.2 : -0.58, sd > 0 ? 0.58 : -0.2, -0.09, 0, gr);
    B(-1.4, -1.2, sd > 0 ? 0.2 : -0.58, sd > 0 ? 0.58 : -0.2, -0.11, 0.02, y);
  }
  for (const a of [-1.5, 1.5]) {
    for (const b of [-0.82, 0.82]) B(a - 0.06, a + 0.06, b - 0.06, b + 0.06, -9, 0.32, y);
    B(a - 0.06, a + 0.06, -0.86, 0.86, -0.16, -0.07, y);
    B(a - 0.06, a + 0.06, -0.86, 0.86, 0.26, 0.32, y);
  }
  for (const a of [-1.5, 1.5])
    for (const b of [-0.82, 0.82]) B(a - 0.16, a + 0.16, b - 0.16, b + 0.16, -9.6, -9.55, gr);
  return p;
})();
function showPj(cx, cy, sc) {
  return v => {
    const d = sub(v, ME),
      z = dot(d, MF);
    return [cx + (dot(d, MR) / z) * sc, cy - (dot(d, MU) / z) * sc, z];
  };
}
function drawShowCar(cx, cy, sc, th, pp, dark, lift, ox, oz, split, shA) {
  lift = lift || 0;
  ox = ox || 0;
  oz = oz || 0;
  const co = Math.cos(th),
    si = Math.sin(th),
    P = (a, b, h) => [a * co - b * si + ox, h + lift, a * si + b * co + oz];
  const pj = v => {
    const d = sub(v, ME),
      z = dot(d, MF);
    return [cx + (dot(d, MR) / z) * sc, cy - (dot(d, MU) / z) * sc, z];
  };
  /* contact shadow: an ellipse on the floor under the car, in perspective and turning with it (soft edge from two layers) */
  if (shA !== 0) {
    if (split) {
      g.save();
      split.clip();
    }
    const sa = shA == null ? 0.35 : shA;
    for (const [k, al] of [
      [1.18, 0.45],
      [1, 1]
    ]) {
      g.fillStyle = 'rgba(0,0,0,' + (sa * al * 0.6).toFixed(3) + ')';
      g.beginPath();
      for (let i = 0; i < 24; i++) {
        const an = (i / 24) * TAU,
          a = Math.cos(an) * 1.02 * k,
          b = Math.sin(an) * 0.6 * k,
          q = pj([a * co - b * si + ox, 0, a * si + b * co + oz]);
        i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
      }
      g.closePath();
      g.fill();
    }
    if (split) g.restore();
  }
  const k = dark || 1,
    fs = [];
  const sh = (cl, n, em) => {
    if (em) return rgbs(cl[0], cl[1], cl[2]);
    const s = (0.5 + 0.55 * Math.max(0, dot(n, LDIR))) * 0.9 * k;
    return rgbs(cl[0] * s * 0.9, cl[1] * s * 0.94, cl[2] * s * 1.04);
  };
  if (lift) {
    const PL = (a, b, h) => [a * co - b * si, Math.max(h, -lift) + lift, a * si + b * co];
    boxesTo(LIFTP, PL, [co, 0, si], [-si, 0, co], ME, pj, sh, fs);
  }
  boxesTo(
    pp,
    P,
    [co, 0, si],
    [-si, 0, co],
    ME,
    pj,
    (cl, n, em, d, fin, sp) => {
      if (em) return rgbs(cl[0], cl[1], cl[2]);
      const s = (0.5 + 0.55 * Math.max(0, dot(n, LDIR))) * 0.9 * k;
      let r = cl[0] * s * 0.9,
        g_ = cl[1] * s * 0.94,
        b = cl[2] * s * 1.04;
      if (fin && sp) [r, g_, b] = finAdj(r, g_, b, fin, sp);
      return rgbs(r, g_, b);
    },
    fs
  );
  g.lineWidth = 0.4;
  fs.sort((a, b) => b[0] - a[0]).forEach(f => {
    if (split && split.out(f[3])) {
      g.save();
      split.clip();
      poly(f[1], f[2]);
      g.restore();
    } else poly(f[1], f[2]);
  });
}

/* ---------- 3D world renderer ---------- */
let cam = [0, 0, 0],
  cF,
  cR,
  cU;
function setCam(pos, tgt) {
  cam = pos;
  cF = nrm(sub(tgt, pos));
  cR = nrm(crs(cF, [0, 1, 0]));
  cU = crs(cR, cF);
}
function pr3(x, y, z) {
  const vx = x - cam[0],
    vy = y - cam[1],
    vz = z - cam[2],
    zz = vx * cF[0] + vy * cF[1] + vz * cF[2];
  if (zz < 0.3) return null;
  return [
    W / 2 + ((vx * cR[0] + vy * cR[1] + vz * cR[2]) / zz) * FOC,
    H / 2 - ((vx * cU[0] + vy * cU[1] + vz * cU[2]) / zz) * FOC,
    zz
  ];
}
const VX = new Float32Array(M * M),
  VY = new Float32Array(M * M),
  VZ = new Float32Array(M * M);
let LIGHTCARS = [];
const QPOOL = [],
  ITEMS = [];
/* ?perf in the address: time spent in renderWorld (mirror included), ground quads and items of the last render */
const PERF = { on: /[?&]perf\b/.test(location.search), w: 0, d: 0, dr: 0, q: 0, n: 0, sw: 0, sd: 0 };
/* headlight cars for this render: position and heading worked out once, plus a box around all of them
   (a light reaches 16 units at most), so the thousands of ground cells outside it skip the loop */
const LITE = [];
let LHX0 = 0,
  LHX1 = -1,
  LHZ0 = 0,
  LHZ1 = -1;
function lightPrep() {
  LITE.length = 0;
  LHX0 = LHZ0 = 1e9;
  LHX1 = LHZ1 = -1e9;
  for (const cr of LIGHTCARS) {
    LITE.push(cr.x, cr.z, Math.cos(cr.h), Math.sin(cr.h));
    if (cr.x < LHX0) LHX0 = cr.x;
    if (cr.x > LHX1) LHX1 = cr.x;
    if (cr.z < LHZ0) LHZ0 = cr.z;
    if (cr.z > LHZ1) LHZ1 = cr.z;
  }
  LHX0 -= 16;
  LHX1 += 16;
  LHZ0 -= 16;
  LHZ1 += 16;
}
function headB(x, z) {
  if (x < LHX0 || x > LHX1 || z < LHZ0 || z > LHZ1) return 0;
  let b = 0;
  for (let i = 0; i < LITE.length; i += 4) {
    const dx = x - LITE[i],
      dz = z - LITE[i + 1];
    if (dx * dx + dz * dz > 256) continue;
    const ch = LITE[i + 2],
      sh = LITE[i + 3],
      al = dx * ch + dz * sh;
    if (al < 0.4 || al > 15) continue;
    const lat = Math.abs(-dx * sh + dz * ch),
      w = al * 0.42 + 0.6;
    if (lat > w * 1.2) continue;
    b = Math.max(b, (1 - al / 15) * clamp(1.2 - lat / w, 0, 1));
  }
  return b;
}
/* the fog for this view, with the player's draw distance: FAR lifts the fog only in clear weather, so snowstorms, fog and night stay as thick as they are */
const FDS = [0, 0];
function fogDD() {
  const fd = FOGOV || currentTrack.fogD,
    m = DDM();
  if (VIEW || m == 1 || (m > 1 && currentTrack.fogD[1] < 40)) return fd;
  FDS[0] = fd[0] * m;
  FDS[1] = fd[1] * m;
  return FDS;
}
function fogF(d) {
  const fd = fogDD();
  return clamp((d - fd[0]) / (fd[1] - fd[0]), 0, 1);
}
function shadeCol(col, d, x, z, lit) {
  let r = col[0] * currentTrack.amb * currentTrack.tint[0],
    gg = col[1] * currentTrack.amb * currentTrack.tint[1],
    b = col[2] * currentTrack.amb * currentTrack.tint[2];
  let hb = 0;
  if (currentTrack.head && lit) {
    hb = headB(x, z) * currentTrack.head * 0.9;
    if (hb > 0) {
      r += (col[0] - r) * hb;
      gg += (col[1] - gg) * hb;
      b += (col[2] - b) * hb;
    }
  }
  const f = fogF(d) * (1 - hb * 0.8);
  return rgbs(
    r + (currentTrack.fog[0] - r) * f,
    gg + (currentTrack.fog[1] - gg) * f,
    b + (currentTrack.fog[2] - b) * f
  );
}
function shadeBox(col, n, em, d, fin, sp) {
  if (em) {
    const f = fogF(d) * 0.4;
    return rgbs(
      col[0] + (currentTrack.fog[0] - col[0]) * f,
      col[1] + (currentTrack.fog[1] - col[1]) * f,
      col[2] + (currentTrack.fog[2] - col[2]) * f
    );
  }
  const s = (0.5 + 0.55 * Math.max(0, dot(n, LDIR))) * Math.max(currentTrack.amb, 0.6);
  let r = col[0] * s * currentTrack.tint[0],
    gg = col[1] * s * currentTrack.tint[1],
    b = col[2] * s * currentTrack.tint[2];
  if (fin && sp && currentTrack.amb > 0.5) [r, gg, b] = finAdj(r, gg, b, fin, sp);
  const f = fogF(d);
  return rgbs(
    r + (currentTrack.fog[0] - r) * f,
    gg + (currentTrack.fog[1] - gg) * f,
    b + (currentTrack.fog[2] - b) * f
  );
}
function carItems(cr, items) {
  const ch = Math.cos(cr.h),
    sh = Math.sin(cr.h),
    px = -sh,
    pz = ch,
    x = cr.x,
    z = cr.z;
  const hF = hAt(x + ch * 0.8, z + sh * 0.8),
    hB = hAt(x - ch * 0.8, z - sh * 0.8),
    hR = hAt(x + px * 0.45, z + pz * 0.45),
    hL = hAt(x - px * 0.45, z - pz * 0.45);
  let y0 = (hF + hB) / 2 + 0.02,
    sa = (hF - hB) / 1.6,
    sb = (hR - hL) / 0.9;
  if (cr.air) {
    y0 = cr.yc + 0.02;
    sa = cr.lastSa || 0;
    sb = cr.lastSb || 0;
  } else {
    cr.lastSa = sa;
    cr.lastSb = sb;
  }
  cr.y = y0;
  const roll = clamp(-cr.vlat * 0.004 - (cr.r || 0) * (cr.u || 0) * 0.0025, -0.08, 0.08),
    pitch = clamp((cr.ax || 0) * 0.0035, -0.045, 0.035),
    yb = y0 + cr.bounce;
  const P = (a, b, h) => [
    x + ch * a + px * b,
    yb + h + sa * a + (sb + (h > 0.2 ? roll : 0)) * b + (h > 0.2 ? pitch * a : 0),
    z + sh * a + pz * b
  ];
  const sc_ = cr.def.sc || 1,
    L0 = (cr.def.sh.len + 0.06) * sc_,
    W0 = (cr.def.sh.wid + 0.1) * sc_,
    pts = [];
  for (const [a, b] of [
    [L0, W0],
    [L0, -W0],
    [-L0, -W0],
    [-L0, W0]
  ])
    for (const hh of [0, 0.7]) {
      pts.push([x + ch * a + px * b + SHV[0] * hh, z + sh * a + pz * b + SHV[1] * hh]);
    }
  const hull = hull2(pts).map(([qx, qz]) => pr3(qx, hAt(qx, qz) + 0.02, qz));
  if (hull.every(Boolean) && !(HIDECAR === cr))
    items.push({ d: Math.min(...hull.map(q => q[2])) - 0.1, k: 9, p: hull, c: SHADOW });
  if (cr.hoodF) hoodItems(cr.hoodF, items);
  if (HIDECAR === cr) return;
  const pp = cr.parts,
    dc_ = Math.hypot(x - cam[0], z - cam[2]),
    far_ = dc_ > 9,
    far2_ = dc_ > 16;
  if (pp.tail) {
    const bk = cr.brkOn,
      rv = cr.revOn;
    pp.tail[0] = bk ? 255 : 150;
    pp.tail[1] = bk ? 60 : 26;
    pp.tail[2] = bk ? 40 : 20;
    pp.rev[0] = pp.rev[1] = rv ? 250 : 70;
    pp.rev[2] = rv ? 236 : 74;
  }
  const body = pp.body
    ? far2_
      ? pp.bodyLo2
      : far_
        ? pp.bodyLo
        : pp.body
    : far2_ && pp.lo2
      ? pp.lo2
      : far_ && pp.lo
        ? pp.lo
        : pp;
  const faces = [],
    pj_ = v => pr3(v[0], v[1], v[2]),
    FD = [ch, 0, sh],
    RD = [px, 0, pz],
    SH = shadeBox;
  boxesTo(cr.cel ? body.concat(celebParts(cr)) : body, P, FD, RD, cam, pj_, SH, faces);
  if (pp.wheels) {
    cr.wrot = ((cr.wrot || 0) + clamp((cr.u || 0) / S / 60 / 0.16, -0.15, 0.15)) % (Math.PI * 2);
    const phI = ((Math.floor(cr.wrot / (Math.PI / 16)) % 8) + 8) % 8,
      st = cr.delta || 0,
      cs_ = Math.cos(st),
      sn_ = Math.sin(st);
    for (const W_ of pp.wheels) {
      const ph = W_.ph[phI];
      if (W_.front && Math.abs(st) > 0.01) {
        const wa = W_.a,
          wb = W_.b,
          PW = (a, b, h) => {
            const da = a - wa,
              db = b - wb;
            return P(wa + da * cs_ - db * sn_, wb + da * sn_ + db * cs_, h);
          };
        boxesTo(
          ph,
          PW,
          [ch * cs_ + px * sn_, 0, sh * cs_ + pz * sn_],
          [px * cs_ - ch * sn_, 0, pz * cs_ - sh * sn_],
          cam,
          pj_,
          SH,
          faces
        );
      } else boxesTo(ph, P, FD, RD, cam, pj_, SH, faces);
    }
  }
  if (!faces.length) return;
  faces.sort((a, b) => b[0] - a[0]);
  const pc = pr3(x, y0, z);
  items.push({ d: (pc ? pc[2] : faces[0][0]) - 0.6, k: 4, f: faces });
  /* lamp glows: headlights after dark, tail lamps when braking or after dark */
  {
    const night = currentTrack.amb < 0.6,
      sc_ = cr.def.sc || 1,
      A_ = cr.def.sh.len * sc_,
      W_ = cr.def.sh.wid * sc_,
      front = (cam[0] - x) * ch + (cam[2] - z) * sh > 0;
    const glow = (a, b, h, col, r) => {
      const q = P(a, b, h),
        pq = pr3(q[0], q[1], q[2]);
      if (pq && pq[2] > 0.3) items.push({ d: pq[2] - 0.7, k: 22, x: pq[0], y: pq[1], r: (r * FOC) / pq[2], c: col });
    };
    if (night && front) {
      const hl = (cr.def.sh.hood - 0.14) * sc_;
      for (const sd of [-1, 1]) glow(A_ + 0.03, sd * (W_ - 0.12 * sc_), hl, '255,240,200', 0.55);
    }
    if (!front && (night || cr.brkOn)) {
      for (const sd of [-1, 1])
        glow(
          -A_ - 0.03,
          sd * (W_ - 0.1 * sc_),
          0.33 * sc_,
          cr.brkOn ? '255,60,40' : '200,30,24',
          cr.brkOn ? 0.34 : 0.2
        );
    }
    if (!front && cr.revOn) glow(-A_ - 0.03, -(W_ - 0.2 * sc_), 0.33 * sc_, '250,250,236', 0.25);
  }
}
/* a bonnet torn off in a crash: it tumbles through the air, bounces and stays where it lands */
function hoodItems(f, items) {
  if (!f.rest) {
    f.t++;
    f.x += f.vx;
    f.y += f.vy;
    f.z += f.vz;
    f.vy -= 0.0055;
    f.rot += f.vr;
    const gy = hAt(f.x, f.z) + 0.02;
    if (f.y <= gy) {
      f.y = gy;
      if (f.vy < -0.03) {
        f.vy *= -0.32;
        f.vx *= 0.5;
        f.vz *= 0.5;
        f.vr *= 0.45;
      } else {
        f.vy = 0;
        f.vx *= 0.8;
        f.vz *= 0.8;
        f.vr *= 0.6;
        const k = Math.round(f.rot / Math.PI) * Math.PI;
        f.rot += (k - f.rot) * 0.25;
        if (Math.abs(f.vx) + Math.abs(f.vz) < 0.002 && Math.abs(k - f.rot) < 0.02) {
          f.rot = k;
          f.rest = 1;
        }
      }
    }
  }
  const ch = Math.cos(f.h),
    sh = Math.sin(f.h),
    px = -sh,
    pz = ch,
    co = Math.cos(f.rot),
    si = Math.sin(f.rot),
    hl = f.len / 2,
    V = [];
  for (const [a, b] of [
    [-hl, -f.wid],
    [hl, -f.wid],
    [hl, f.wid],
    [-hl, f.wid]
  ]) {
    const aa = a * co,
      hh = Math.abs(a * si) < 0.001 ? 0 : a * si;
    V.push([f.x + ch * aa + px * b, f.y + hh + 0.03, f.z + sh * aa + pz * b]);
  }
  const pp = V.map(v => pr3(v[0], v[1], v[2]));
  if (!pp.every(Boolean)) return;
  let n = nrm(crs(sub(V[1], V[0]), sub(V[3], V[0])));
  if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
  const d = (pp[0][2] + pp[1][2] + pp[2][2] + pp[3][2]) / 4,
    up = dot(n, sub(cam, V[0])) > 0;
  items.push({ d: d - 0.3, k: 4, f: [[d, pp, shadeBox(up ? f.col : f.col.map(v => v * 0.45), n, 0, d), V[0]]] });
}
function hull2(P) {
  P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
    lo = [],
    up = [];
  for (const p of P) {
    while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
    lo.push(p);
  }
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i];
    while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop();
    up.push(p);
  }
  lo.pop();
  up.pop();
  return lo.concat(up);
}
function drawTree(it) {
  const x = it.x,
    y = it.y,
    hg = 2.5 * it.sc,
    wd = 0.85 * it.sc;
  g.fillStyle = it.c3;
  g.fillRect(x - wd * 0.07, y - hg * 0.14, wd * 0.14 + 0.5, hg * 0.14);
  /* far away: one dark spruce shape and one snowy side */ if (hg < 11) {
    g.fillStyle = it.c1;
    tri(x, y - hg * 0.9, x - wd, y - hg * 0.1, x + wd, y - hg * 0.1);
    g.fillStyle = it.c2;
    tri(x, y - hg * 0.9, x - wd * 0.8, y - hg * 0.15, x, y - hg * 0.3);
    return;
  }
  for (let k = 0; k < 3; k++) {
    const by = y - hg * (0.1 + k * 0.25),
      ty = by - hg * 0.4,
      ww = wd * (1 - k * 0.27);
    g.fillStyle = it.c1;
    tri(x, ty, x - ww, by, x + ww, by);
    g.fillStyle = it.c2;
    g.beginPath();
    g.moveTo(x, ty);
    g.lineTo(x - ww * 0.78, by - hg * 0.05);
    g.lineTo(x - ww * 0.1, by - hg * 0.1);
    g.lineTo(x + ww * 0.25, by - hg * 0.16);
    g.closePath();
    g.fill();
  }
}
function drawBirch(it) {
  const x = it.x,
    y = it.y,
    hg = 2.4 * it.sc,
    wd = 0.7 * it.sc;
  g.fillStyle = it.c2;
  g.fillRect(x - wd * 0.06, y - hg * 0.75, wd * 0.12 + 0.4, hg * 0.75);
  if (hg < 11 && !it.bare) {
    g.fillStyle = it.c1;
    g.beginPath();
    g.ellipse(x, y - hg * 0.66, wd * 0.48, hg * 0.3, 0, 0, TAU);
    g.fill();
    return;
  }
  g.fillStyle = it.c3;
  for (let i = 0; i < 5; i++) g.fillRect(x - wd * 0.06, y - hg * (0.12 + i * 0.13), wd * 0.08, hg * 0.02);
  if (it.bare) {
    g.strokeStyle = it.c1;
    g.lineWidth = Math.max(0.4, wd * 0.05);
    g.beginPath();
    for (const [oy, dx, dy] of [
      [0.7, -0.4, 0.22],
      [0.62, 0.38, 0.2],
      [0.5, -0.32, 0.16],
      [0.42, 0.3, 0.14],
      [0.78, 0.1, 0.2]
    ]) {
      g.moveTo(x, y - hg * oy);
      g.lineTo(x + dx * wd, y - hg * (oy + dy));
    }
    g.stroke();
    g.lineWidth = seamWidth();
    return;
  }
  g.fillStyle = it.c1;
  for (const [ox, oy, r] of [
    [0, 0.78, 0.42],
    [-0.28, 0.62, 0.34],
    [0.3, 0.6, 0.32],
    [0, 0.5, 0.3]
  ]) {
    g.beginPath();
    g.ellipse(x + ox * wd, y - hg * oy, wd * r, hg * r * 0.42, 0, 0, TAU);
    g.fill();
  }
}
function drawPine(it) {
  const x = it.x,
    y = it.y,
    hg = 2.9 * it.sc,
    wd = 0.62 * it.sc;
  g.fillStyle = it.c4;
  g.fillRect(x - wd * 0.07, y - hg * 0.72, wd * 0.14 + 0.4, hg * 0.72);
  if (hg < 12) {
    g.fillStyle = it.c1;
    g.beginPath();
    g.ellipse(x, y - hg * 0.76, wd * 0.55, hg * 0.2, 0, 0, TAU);
    g.fill();
    g.fillStyle = it.c2;
    g.beginPath();
    g.ellipse(x - wd * 0.06, y - hg * 0.82, wd * 0.4, hg * 0.06, 0, 0, TAU);
    g.fill();
    return;
  }
  g.fillStyle = it.c3;
  g.fillRect(x - wd * 0.07, y - hg * 0.72, wd * 0.06 + 0.2, hg * 0.5);
  for (const [ox, oy, r] of [
    [0.05, 0.62, 0.36],
    [-0.32, 0.7, 0.36],
    [0.3, 0.74, 0.38],
    [-0.08, 0.84, 0.42],
    [0.12, 0.94, 0.3]
  ]) {
    g.fillStyle = it.c1;
    g.beginPath();
    g.ellipse(x + ox * wd, y - hg * oy, wd * r * 1.15, hg * r * 0.3, 0, 0, TAU);
    g.fill();
    g.fillStyle = it.c2;
    g.beginPath();
    g.ellipse(
      x + (ox - 0.06) * wd,
      y - hg * (oy + r * 0.14),
      wd * r * (it.snow ? 0.9 : 0.6),
      hg * r * (it.snow ? 0.13 : 0.1),
      0,
      0,
      TAU
    );
    g.fill();
  }
}
function drawFlora(it) {
  const x = it.x,
    y = it.y,
    s = it.sc;
  if (s < 0.6) return;
  if (it.summer) {
    g.strokeStyle = it.c1;
    g.lineWidth = Math.max(0.5, s * 0.03);
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.22 + it.v * 0.2;
      g.moveTo(x + (i - 2) * s * 0.05, y);
      g.lineTo(x + Math.sin(a) * s * 0.5, y - s * (0.32 + ((i * 7 + it.v * 10) % 3) * 0.08));
    }
    g.stroke();
    if (it.v < 0.8) {
      g.fillStyle = it.c2;
      for (let i = 0; i < 4; i++) {
        const a = (i - 1.5) * 0.24 + it.v * 0.2;
        g.fillRect(
          x + Math.sin(a) * s * 0.5 - s * 0.03,
          y - s * (0.36 + ((i * 7 + it.v * 10) % 3) * 0.08) - s * 0.05,
          s * 0.07,
          s * 0.1
        );
      }
    }
  } else {
    g.fillStyle = it.c1;
    tri(x, y - s * 0.55, x - s * 0.2, y, x + s * 0.2, y);
    g.fillStyle = it.c2;
    g.beginPath();
    g.ellipse(x, y - s * 0.08, s * 0.32, s * 0.12, 0, 0, TAU);
    g.fill();
    tri(x, y - s * 0.55, x - s * 0.1, y - s * 0.3, x + s * 0.1, y - s * 0.3);
  }
}
function drawStump(it) {
  const x = it.x,
    y = it.y,
    s = it.sc;
  g.fillStyle = it.c1;
  g.fillRect(x - s * 0.13, y - s * 0.22, s * 0.26, s * 0.22);
  g.fillStyle = it.c2;
  g.beginPath();
  g.ellipse(x, y - s * 0.22, s * 0.13, s * 0.05, 0, 0, TAU);
  g.fill();
}
function drawFence(it) {
  const a = it.a,
    b = it.b,
    ha = 1.05 * it.sa,
    hb = 1.05 * it.sb;
  g.fillStyle = it.c1;
  g.fillRect(a[0] - it.sa * 0.05, a[1] - ha, Math.max(0.6, it.sa * 0.1), ha);
  g.strokeStyle = it.c2;
  g.lineWidth = Math.max(0.5, it.sa * 0.06);
  g.beginPath();
  for (const f of [0.45, 0.85]) {
    g.moveTo(a[0], a[1] - ha * f);
    g.lineTo(b[0], b[1] - hb * f);
  }
  g.stroke();
  g.lineWidth = seamWidth();
}
function drawPole(it) {
  const a = it.a,
    h = 6.2 * it.sa;
  g.fillStyle = it.c1;
  g.fillRect(a[0] - it.sa * 0.07, a[1] - h, Math.max(0.6, it.sa * 0.14), h);
  g.fillRect(a[0] - it.sa * 0.5, a[1] - h * 0.94, it.sa, Math.max(0.5, it.sa * 0.07));
  if (it.b) {
    const hb = 6.2 * it.sb;
    g.strokeStyle = it.c2;
    g.lineWidth = 0.5;
    g.beginPath();
    for (const o of [-0.42, 0.42]) {
      const x0 = a[0] + o * it.sa,
        y0 = a[1] - h * 0.94,
        x1 = it.b[0] + o * it.sb,
        y1 = it.b[1] - hb * 0.94;
      g.moveTo(x0, y0);
      g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + Math.abs(x1 - x0) * 0.06 + 1, x1, y1);
    }
    g.stroke();
    g.lineWidth = seamWidth();
  }
}
function woodItems(t, items) {
  const co = Math.cos(t.rot),
    si = Math.sin(t.rot),
    P = (a, b, h) => [t.x + co * a - si * b, t.y + h, t.z + si * a + co * b],
    parts = [[-0.9, 0.9, -0.3, 0.3, 0, 0.75, [150, 110, 70]]];
  if (!currentTrack.summer) parts.push([-0.95, 0.95, -0.35, 0.35, 0.75, 0.85, [238, 242, 248]]);
  parts.push([-0.92, 0.92, 0.29, 0.31, 0.05, 0.7, [196, 158, 108]]);
  const fs = [];
  boxesTo(parts, P, [co, 0, si], [-si, 0, co], cam, v => pr3(v[0], v[1], v[2]), shadeBox, fs);
  for (const f of fs) items.push({ d: f[0], k: 1, p: f[1], c: f[2] });
}
function drawBush(it) {
  const s = it.sc;
  for (const [ox, r, oy] of it.bl) {
    g.fillStyle = it.c1;
    g.beginPath();
    g.ellipse(it.x + ox * s, it.y - (r * 0.75 + oy) * s, r * s, r * 0.8 * s, 0, 0, TAU);
    g.fill();
  }
  g.fillStyle = it.c2;
  for (const [ox, r, oy] of it.bl) {
    g.beginPath();
    g.ellipse(it.x + (ox - r * 0.15) * s, it.y - (r * 1.15 + oy) * s, r * 0.62 * s, r * 0.36 * s, 0, 0, TAU);
    g.fill();
  }
}
function drawAnimal(it) {
  const s = it.sc,
    x = it.x,
    y = it.y,
    d = it.dir,
    f = it.ff,
    M = c =>
      rgbs(
        c[0] + (currentTrack.fog[0] - c[0]) * f,
        c[1] + (currentTrack.fog[1] - c[1]) * f,
        c[2] + (currentTrack.fog[2] - c[2]) * f
      ),
    R = (a, b, w, h, c) => {
      g.fillStyle = M(c);
      g.fillRect(x + (d > 0 ? a : -a - w) * s, y - (b + h) * s, Math.max(0.6, w * s), Math.max(0.6, h * s));
    },
    E = (a, b, rx, ry, c) => {
      g.fillStyle = M(c);
      g.beginPath();
      g.ellipse(x + d * a * s, y - b * s, rx * s, ry * s, 0, 0, TAU);
      g.fill();
    },
    L = (pts, c, lw) => {
      g.strokeStyle = M(c);
      g.lineWidth = Math.max(0.5, lw * s);
      g.beginPath();
      pts.forEach(([a, b], i) => (i ? g.lineTo(x + d * a * s, y - b * s) : g.moveTo(x + d * a * s, y - b * s)));
      g.stroke();
    };
  const t = fr * 0.025 + it.seed,
    graze = Math.sin(t * 0.37) > 0.3,
    bob = graze ? -0.16 + Math.sin(t * 2) * 0.02 : Math.sin(t) * 0.02,
    win = !currentTrack.summer;
  if (it.a == 0) {
    const B = [58, 42, 32],
      Lg = [150, 128, 100],
      A = [200, 180, 140];
    for (const a of [-0.52, -0.4, 0.16, 0.28]) R(a, 0, 0.07, 0.6, Lg);
    E(-0.12, 0.82, 0.52, 0.24, B);
    E(0.18, 0.96, 0.24, 0.15, B);
    R(0.28, 0.72 + bob * 0.6, 0.15, 0.28, B);
    R(0.38, 0.62 + bob, 0.3, 0.15, B);
    E(0.68, 0.67 + bob, 0.07, 0.07, [34, 26, 20]);
    R(0.42, 0.52 + bob, 0.05, 0.11, B);
    R(0.36, 0.8 + bob, 0.05, 0.09, B);
    R(0.26, 0.88 + bob, 0.26, 0.05, A);
    R(0.24, 0.92 + bob, 0.05, 0.1, A);
    R(0.34, 0.92 + bob, 0.04, 0.08, A);
    R(0.44, 0.92 + bob, 0.05, 0.1, A);
    E(-0.6, 0.8, 0.05, 0.07, B);
  } else if (it.a == 1) {
    const B = win ? [124, 110, 96] : [104, 86, 70],
      Wt = [228, 224, 214],
      A = [176, 156, 124];
    for (const a of [-0.34, -0.25, 0.12, 0.21]) R(a, 0, 0.05, 0.42, [90, 78, 66]);
    E(-0.06, 0.55, 0.34, 0.15, B);
    E(-0.06, 0.48, 0.28, 0.07, Wt);
    R(0.18, 0.52 + bob * 0.6, 0.11, 0.2, Wt);
    R(0.24, 0.6 + bob, 0.2, 0.1, B);
    E(0.44, 0.63 + bob, 0.04, 0.04, [40, 36, 32]);
    E(-0.38, 0.6, 0.05, 0.05, Wt);
    const hx = 0.3,
      hy = 0.7 + bob;
    L(
      [
        [hx, hy],
        [hx - 0.06, hy + 0.18],
        [hx - 0.2, hy + 0.3]
      ],
      A,
      0.025
    );
    L(
      [
        [hx - 0.05, hy + 0.15],
        [hx + 0.08, hy + 0.26]
      ],
      A,
      0.02
    );
    L(
      [
        [hx + 0.04, hy],
        [hx + 0.06, hy + 0.16],
        [hx - 0.04, hy + 0.26]
      ],
      A,
      0.02
    );
  } else if (it.a == 2) {
    const O = [198, 98, 36],
      Wt = [236, 232, 222],
      sw = Math.sin(t * 3) * 0.03;
    for (const a of [-0.14, -0.08, 0.1, 0.16]) R(a, 0, 0.03, 0.13, [40, 28, 20]);
    E(0, 0.18, 0.2, 0.075, O);
    E(0.1, 0.15, 0.08, 0.045, Wt);
    E(0.23, 0.24, 0.07, 0.055, O);
    E(0.3, 0.22, 0.035, 0.025, Wt);
    g.fillStyle = M(O);
    const hx = x + d * 0.22 * s,
      hy = y - 0.29 * s;
    tri(hx, hy - 0.07 * s, hx - d * 0.04 * s, hy, hx + d * 0.03 * s, hy);
    E(-0.3, 0.17 + sw, 0.14, 0.05, O);
    E(-0.42, 0.16 + sw, 0.05, 0.04, Wt);
  } else {
    const C = win ? [236, 238, 242] : [132, 108, 80],
      hop = Math.max(0, Math.sin(t * 1.7)) > 0.97 ? 0.06 : 0;
    E(0, 0.1 + hop, 0.11, 0.08, C);
    E(0.09, 0.18 + hop, 0.055, 0.045, C);
    R(0.05, 0.2 + hop, 0.024, 0.13, C);
    R(0.1, 0.2 + hop, 0.024, 0.12, C);
    if (win) {
      R(0.05, 0.31 + hop, 0.024, 0.03, [30, 30, 30]);
      R(0.1, 0.3 + hop, 0.024, 0.03, [30, 30, 30]);
    }
    E(-0.1, 0.13 + hop, 0.035, 0.035, [246, 246, 246]);
    E(0.13, 0.19 + hop, 0.012, 0.012, [20, 20, 20]);
  }
}
const JACK = [
  [200, 40, 40],
  [40, 90, 180],
  [230, 190, 40],
  [40, 140, 70],
  [230, 120, 30],
  [140, 60, 160],
  [230, 230, 230]
];
function drawCrowd(it) {
  const s = it.sc,
    R = rng(it.seed),
    f = it.ff,
    mix = c =>
      rgbs(
        c[0] + (currentTrack.fog[0] - c[0]) * f,
        c[1] + (currentTrack.fog[1] - c[1]) * f,
        c[2] + (currentTrack.fog[2] - c[2]) * f
      );
  for (let i = 0; i < it.n; i++) {
    const px = it.x + (i - (it.n - 1) / 2) * s * 0.32 + (R() - 0.5) * s * 0.1,
      py = it.y + (i % 2 ? s * 0.06 : 0),
      h = s * 0.78 * (0.9 + R() * 0.2),
      jc = mix(JACK[(R() * JACK.length) | 0]),
      hat = mix(JACK[(R() * JACK.length) | 0]);
    g.fillStyle = mix([40, 40, 50]);
    g.fillRect(px - h * 0.09, py - h * 0.45, h * 0.07, h * 0.45);
    g.fillRect(px + h * 0.02, py - h * 0.45, h * 0.07, h * 0.45);
    g.fillStyle = jc;
    g.fillRect(px - h * 0.13, py - h * 0.82, h * 0.26, h * 0.4);
    const wv = it.near ? Math.sin(fr * 0.3 + i * 1.7) : -1;
    g.fillRect(px - h * 0.2, py - h * (0.8 + (wv > 0 ? 0.25 * wv : 0)), h * 0.06, h * (wv > 0 ? 0.3 : 0.32));
    g.fillRect(px + h * 0.14, py - h * (0.8 + (wv > 0 ? 0.25 * (1 - wv) : 0)), h * 0.06, h * 0.32);
    g.fillStyle = mix([232, 190, 160]);
    g.beginPath();
    g.arc(px, py - h * 0.9, h * 0.09, 0, TAU);
    g.fill();
    g.fillStyle = hat;
    g.fillRect(px - h * 0.1, py - h * 1.02, h * 0.2, h * 0.08);
  }
}
const CABIN = (() => {
  const p = [],
    B = (a0, a1, b0, b1, h0, h1, c, fc, e) => p.push([a0, a1, b0, b1, h0, h1, c, fc, e]),
    wl = [150, 42, 34],
    wt = [230, 226, 214];
  B(-1.4, 1.4, -1, 1, -0.4, 1.4, wl);
  for (const a of [-1.38, 1.38])
    for (const b of [-0.98, 0.98]) B(a - 0.05, a + 0.05, b - 0.05, b + 0.05, -0.4, 1.4, wt);
  B(1.4, 1.43, -0.25, 0.25, 0, 0.95, [90, 60, 40]);
  B(1.4, 1.43, 0.45, 0.8, 0.5, 0.95, [255, 214, 140], 0, 1);
  B(-0.6, -0.1, 1, 1.03, 0.55, 0.95, [255, 214, 140], 0, 1);
  B(0.2, 0.7, -1.03, -1, 0.55, 0.95, [255, 214, 140], 0, 1);
  B(0.5, 0.75, -0.5, -0.25, 1.8, 2.4, [110, 60, 50]);
  return p;
})();
/* cabin boxes with the roof, one list for summer and one for winter, made once instead of every frame */
const CABINP = [];
function cabinItems(t, items) {
  const roof = currentTrack.summer ? [70, 60, 56] : [236, 240, 246],
    co = Math.cos(t.rot),
    si = Math.sin(t.rot),
    P = (a, b, h) => [t.x + co * a - si * b, t.y + h, t.z + si * a + co * b];
  const ck = currentTrack.summer ? 1 : 0,
    parts =
      CABINP[ck] ||
      (CABINP[ck] = CABIN.concat([
        [-1.6, 1.6, -1.15, 1.15, 1.4, 1.6, roof],
        [-1.6, 1.6, -0.82, 0.82, 1.6, 1.8, roof],
        [-1.6, 1.6, -0.48, 0.48, 1.8, 2, roof],
        [-1.6, 1.6, -0.16, 0.16, 2, 2.15, roof]
      ]));
  const fs = [];
  boxesTo(parts, P, [co, 0, si], [-si, 0, co], cam, v => pr3(v[0], v[1], v[2]), shadeBox, fs);
  if (!fs.length) return;
  fs.sort((a, b) => b[0] - a[0]);
  items.push({ d: fs[fs.length - 1][0] + 0.5, k: 4, f: fs });
}
/* town house for street stages: plaster walls, window strips (lit after dark), tiled or flat roof */
/* the garage on the test area: red boards, white corner trim, a gable roof with snow on it and a big white door with panels */
function garageItems(t, items) {
  if (!t.parts) {
    const w = 1.5,
      d = 1.3,
      H1 = 1.15,
      H2 = 1.85,
      o = 0.16,
      RED = [150, 46, 36],
      TRIM = [232, 228, 218],
      ROOF = [58, 56, 60],
      SNOW = [236, 240, 246],
      DOOR = [214, 210, 200],
      SEAM = [150, 148, 142],
      p = [];
    const F = (b0, b1) => (t.fs > 0 ? [b0, b1] : [-b1, -b0]),
      B = (a0, a1, b0, b1, h0, h1, c, e) => {
        const [q0, q1] = F(b0, b1);
        p.push(e ? [a0, a1, q0, q1, h0, h1, c, 0, 1] : [a0, a1, q0, q1, h0, h1, c]);
      },
      Q = (pts, n, c) => p.push({ q: pts.map(([a, b, h]) => [a, b * t.fs, h]), n: [n[0], n[1] * t.fs, n[2]], c, L: 1 });
    B(-w, w, -d, d, -0.6, H1, RED);
    /* white corner boards and the fascia under the eaves */
    for (const a of [-w, w - 0.1]) for (const b of [-d, d - 0.1]) B(a, a + 0.1, b, b + 0.1, -0.1, H1, TRIM);
    B(-w - 0.02, w + 0.02, d, d + 0.03, H1 - 0.1, H1, TRIM);
    /* the gable over the door and at the back */
    for (const sb of [1, -1]) {
      const b = sb * (d + 0.01);
      Q(
        [
          [-w, b, H1],
          [0, b, H2],
          [0, b, H2],
          [w, b, H1]
        ],
        [0, sb, 0],
        RED
      );
    }
    /* the roof: two slopes, the top half white with snow */
    for (const sa of [-1, 1]) {
      const ea = sa * (w + o),
        ma = sa * (w + o) * 0.45,
        mh = H2 - (H2 - H1) * 0.45,
        n = [sa * (H2 - H1), 0, w + o];
      Q(
        [
          [ea, -d - o, H1 - 0.05],
          [ma, -d - o, mh],
          [ma, d + o, mh],
          [ea, d + o, H1 - 0.05]
        ],
        n,
        ROOF
      );
      Q(
        [
          [ma, -d - o, mh + 0.01],
          [0, -d - o, H2 + 0.04],
          [0, d + o, H2 + 0.04],
          [ma, d + o, mh + 0.01]
        ],
        n,
        SNOW
      );
    }
    /* the door stands open: up and over, tucked under the ceiling; inside, a warm lamp, the work bench and the shelves */
    B(-1.08, 1.08, d, d + 0.02, -0.05, 1.0, TRIM);
    B(-0.98, 0.98, d + 0.02, d + 0.03, 0, 0.94, [30, 26, 24]);
    B(-0.98, 0.98, d + 0.03, d + 0.035, 0, 0.05, [84, 84, 90]);
    B(-0.98, 0.98, d + 0.03, d + 0.07, 0.84, 0.94, DOOR);
    B(-0.98, 0.98, d + 0.07, d + 0.075, 0.88, 0.9, SEAM);
    B(-0.32, 0.32, d + 0.03, d + 0.034, 0.74, 0.77, [255, 222, 150], 1);
    B(-0.9, -0.45, d + 0.03, d + 0.034, 0.05, 0.34, [120, 44, 40]);
    B(0.55, 0.9, d + 0.03, d + 0.034, 0.1, 0.62, [66, 50, 38]);
    for (const h of [0.26, 0.44]) B(0.55, 0.9, d + 0.034, d + 0.037, h, h + 0.025, [150, 120, 80]);
    /* a lamp over the door and a small side window */
    B(-0.09, 0.09, d + 0.02, d + 0.16, 1.04, 1.12, [255, 226, 160], 1);
    for (const a of [-w - 0.02, w]) B(a, a + 0.02, -0.35, 0.35, 0.55, 0.85, [52, 62, 80]);
    t.parts = p;
  }
  const co = Math.cos(t.rot),
    si = Math.sin(t.rot),
    P = (a, b, h) => [t.x + co * a - si * b, t.y + h, t.z + si * a + co * b];
  const fs = [];
  boxesTo(t.parts, P, [co, 0, si], [-si, 0, co], cam, v => pr3(v[0], v[1], v[2]), shadeBox, fs);
  if (!fs.length) return;
  fs.sort((a, b) => b[0] - a[0]);
  items.push({ d: fs[fs.length - 1][0] + 0.5, k: 4, f: fs });
}
function houseItems(t, items) {
  if (!t.parts) {
    const w = t.w,
      d = t.dp,
      h = t.hg,
      R_ = rng(t.seed),
      p = [],
      glass = [52, 62, 80],
      lit = [255, 214, 140],
      night = currentTrack.amb < 0.5;
    p.push([-w, w, -d, d, -0.6, h, t.col], [-w - 0.06, w + 0.06, -d - 0.06, d + 0.06, h, h + 0.14, t.rc]);
    if (t.rc[0] > 150) p.push([-w, w, -d * 0.6, d * 0.6, h + 0.14, h + 0.5, t.rc]);
    for (let f = 0.7; f < h - 0.4; f += 0.85)
      for (const sd of [-1, 1]) {
        const on = night && R_() < 0.5;
        p.push(
          sd > 0
            ? [-w + 0.15, w - 0.15, d, d + 0.02, f, f + 0.42, on ? lit : glass, 0, on ? 1 : 0, 3, 0]
            : [-w + 0.15, w - 0.15, -d - 0.02, -d, f, f + 0.42, on ? lit : glass, 0, on ? 1 : 0, 2, 0]
        );
        if (f > 1 && R_() < 0.3)
          p.push(
            sd > 0
              ? [-w * 0.5, w * 0.5, d, d + 0.25, f - 0.08, f, [90, 90, 96]]
              : [-w * 0.5, w * 0.5, -d - 0.25, -d, f - 0.08, f, [90, 90, 96]]
          );
      }
    p.push(
      [-0.25, 0.25, d, d + 0.02, -0.1, 0.6, [70, 52, 40], 0, 0, 3, 0],
      [-0.25, 0.25, -d - 0.02, -d, -0.1, 0.6, [70, 52, 40], 0, 0, 2, 0]
    );
    t.parts = p;
  }
  const co = Math.cos(t.rot),
    si = Math.sin(t.rot),
    P = (a, b, h) => [t.x + co * a - si * b, t.y + h, t.z + si * a + co * b];
  const fs = [];
  boxesTo(t.parts, P, [co, 0, si], [-si, 0, co], cam, v => pr3(v[0], v[1], v[2]), shadeBox, fs);
  if (!fs.length) return;
  fs.sort((a, b) => b[0] - a[0]);
  items.push({ d: fs[fs.length - 1][0] + 0.5, k: 4, f: fs });
}
const LAMP_P = [
  [-0.05, 0.05, -0.05, 0.05, 0, 2.4, [40, 44, 50]],
  [-0.05, 0.05, -0.05, 0.6, 2.35, 2.45, [40, 44, 50]],
  [-0.1, 0.1, 0.4, 0.66, 2.22, 2.35, [255, 230, 170], 0, 1]
];
function lampItems(t, items) {
  const P = (a, b, h) => [t.x + a, t.y + h, t.z + b],
    fs = [];
  boxesTo(LAMP_P, P, [1, 0, 0], [0, 0, 1], cam, v => pr3(v[0], v[1], v[2]), shadeBox, fs);
  if (!fs.length) return;
  fs.sort((a, b) => b[0] - a[0]);
  items.push({ d: fs[fs.length - 1][0] + 0.3, k: 4, f: fs });
}
function logItems(t, items) {
  const co = Math.cos(t.rot),
    si = Math.sin(t.rot),
    s = t.s,
    P = (a, b, h) => {
      const x = t.x + co * a - si * b,
        z = t.z + si * a + co * b;
      return [x, hAt(x, z) + h, z];
    },
    bk = [132, 104, 76],
    dk = [104, 82, 60],
    wd = [214, 180, 128];
  const parts = [
    [-1.9 * s, 1.6 * s, -0.21, 0.21, -0.06, 0.38, bk],
    [1.6 * s, 1.65 * s, -0.18, 0.18, -0.02, 0.34, wd],
    [-2.05 * s, -1.9 * s, -0.6, 0.6, -0.25, 0.8, dk],
    [-0.5, -0.4, 0.2, 0.75, 0.12, 0.24, dk],
    [0.5, 0.6, -0.7, -0.2, 0.14, 0.26, dk],
    [-1.2, -1.1, -0.18, 0.18, 0.38, 0.9, dk]
  ];
  if (t.snow)
    parts.push(
      [-1.9 * s, 1.6 * s, -0.17, 0.17, 0.38, 0.46, [234, 238, 246]],
      [-2.05 * s, -1.9 * s, -0.6, 0.6, 0.8, 0.9, [234, 238, 246]]
    );
  const fs = [];
  boxesTo(parts, P, [co, 0, si], [-si, 0, co], cam, v => pr3(v[0], v[1], v[2]), shadeBox, fs);
  if (!fs.length) return;
  fs.sort((a, b) => b[0] - a[0]);
  items.push({ d: fs[fs.length - 1][0] + 0.3, k: 4, f: fs });
}
function celebParts(cr) {
  const rf = cr.def.sh.roof + 0.03 + Math.abs(Math.sin(fr * 0.18 + cr.ph)) * 0.05,
    w = Math.sin(fr * 0.35 + cr.ph),
    suit = [220, 60, 40],
    p = [],
    B = (a0, a1, b0, b1, h0, h1, c) => p.push([a0, a1, b0, b1, h0, h1, c]);
  B(-0.08, 0.02, -0.12, -0.03, rf, rf + 0.3, [40, 46, 80]);
  B(-0.08, 0.02, 0.03, 0.12, rf, rf + 0.3, [40, 46, 80]);
  B(-0.1, 0.04, -0.15, 0.15, rf + 0.3, rf + 0.58, suit);
  B(-0.09, 0.05, -0.09, 0.09, rf + 0.6, rf + 0.78, [240, 240, 236]);
  B(0.05, 0.065, -0.07, 0.07, rf + 0.64, rf + 0.72, [40, 50, 70]);
  B(-0.06, 0.02, -0.25 + w * 0.04, -0.15 + w * 0.04, rf + 0.5, rf + 0.82 + w * 0.06, suit);
  B(-0.06, 0.02, 0.15 - w * 0.04, 0.25 - w * 0.04, rf + 0.5, rf + 0.82 - w * 0.06, suit);
  B(-0.07, 0.03, -0.27 + w * 0.04, -0.13 + w * 0.04, rf + 0.82 + w * 0.06, rf + 0.9 + w * 0.06, [30, 30, 30]);
  B(-0.07, 0.03, 0.13 - w * 0.04, 0.27 - w * 0.04, rf + 0.82 - w * 0.06, rf + 0.9 - w * 0.06, [30, 30, 30]);
  return p;
}
function drawRock(it) {
  const x = it.x,
    y = it.y,
    w = 0.7 * it.sc,
    h = 0.6 * it.sc;
  g.fillStyle = it.c1;
  g.beginPath();
  g.moveTo(x - w, y);
  g.lineTo(x - w * 0.7, y - h * 0.7);
  g.lineTo(x - w * 0.1, y - h);
  g.lineTo(x + w * 0.6, y - h * 0.8);
  g.lineTo(x + w, y);
  g.closePath();
  g.fill();
  g.fillStyle = it.c2;
  g.beginPath();
  g.moveTo(x - w * 0.7, y - h * 0.7);
  g.lineTo(x - w * 0.1, y - h);
  g.lineTo(x + w * 0.6, y - h * 0.8);
  g.lineTo(x + w * 0.2, y - h * 0.6);
  g.lineTo(x - w * 0.3, y - h * 0.55);
  g.closePath();
  g.fill();
}

function drawSky() {
  const f = nrm([cF[0], 0, cF[2]]),
    hp = pr3(cam[0] + f[0] * 400, cam[1], cam[2] + f[2] * 400),
    hy = hp ? clamp(hp[1], -40, H + 40) : -40;
  const fg = rgbs(currentTrack.fog[0], currentTrack.fog[1], currentTrack.fog[2]);
  g.fillStyle = fg;
  g.fillRect(0, 0, W, H);
  if (hy > 0) {
    const gr = g.createLinearGradient(0, Math.min(0, hy - 200), 0, hy);
    gr.addColorStop(0, currentTrack.sky[0]);
    gr.addColorStop(0.6, currentTrack.sky[1]);
    gr.addColorStop(1, currentTrack.sky[2]);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, hy);
    const gr2 = g.createLinearGradient(0, hy - 6, 0, hy + 20);
    gr2.addColorStop(0, currentTrack.sky[2]);
    gr2.addColorStop(1, fg);
    g.fillStyle = gr2;
    g.fillRect(0, hy - 6, W, 26);
    const sp = pr3(cam[0] + LDIR[0] * 400, cam[1] + LDIR[1] * 120, cam[2] + LDIR[2] * 400);
    if (sp && sp[1] < hy && !currentTrack.noSun) {
      const sc = currentTrack.sun;
      for (const [r, a] of [
        [46, 0.12],
        [26, 0.22],
        [14, 0.5]
      ]) {
        g.fillStyle = 'rgba(' + sc + ',' + a + ')';
        g.beginPath();
        g.arc(sp[0], sp[1], r, 0, TAU);
        g.fill();
      }
      g.fillStyle = 'rgb(255,248,230)';
      g.beginPath();
      g.arc(sp[0], sp[1], 8, 0, TAU);
      g.fill();
    }
  }
}
let currentWeather = { k: 'clear', n: 'CLEAR', grip: 1 };
function applyWeather() {
  const b =
    currentTrack._b ||
    (currentTrack._b = {
      fogD: currentTrack.fogD.slice(),
      fog: currentTrack.fog.slice(),
      sky: currentTrack.sky.slice(),
      snow: currentTrack.snow,
      amb: currentTrack.amb,
      tint: currentTrack.tint.slice(),
      head: currentTrack.head,
      sun: currentTrack.sun.slice(),
      snowCol: currentTrack.snowCol.slice()
    });
  Object.assign(currentTrack, {
    fogD: b.fogD.slice(),
    fog: b.fog.slice(),
    sky: b.sky.slice(),
    snow: b.snow,
    amb: b.amb,
    tint: b.tint.slice(),
    head: b.head,
    sun: b.sun.slice(),
    snowCol: b.snowCol.slice(),
    noSun: false
  });
  const mix = (c, t, k) => c.map((v, i) => Math.round(v + (t[i] - v) * k)),
    hx = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  if (currentWeather.k == 'snow') {
    currentTrack.fogD = [b.fogD[0] * 0.45, b.fogD[1] * 0.55];
    currentTrack.fog = mix(b.fog, [214, 220, 230], 0.6);
    currentTrack.sky = ['#8c96aa', '#b4bccc', hx(currentTrack.fog)];
    currentTrack.snow = 220;
    currentTrack.noSun = true;
    currentTrack.amb = b.amb * 0.95;
    if (currentWeather.hv) {
      currentTrack.fogD = [b.fogD[0] * 0.26, b.fogD[1] * 0.34];
      currentTrack.fog = mix(b.fog, [188, 194, 206], 0.8);
      currentTrack.sky = ['#8a92a2', '#a8b0be', hx(currentTrack.fog)];
      currentTrack.snow = 520;
      currentTrack.amb = b.amb * 0.86;
    }
  } else if (currentWeather.k == 'rain') {
    currentTrack.fogD = [b.fogD[0] * 0.55, b.fogD[1] * 0.62];
    currentTrack.fog = mix(b.fog, [140, 148, 160], 0.65);
    currentTrack.sky = ['#4c5462', '#6e7684', hx(currentTrack.fog)];
    currentTrack.snow = 0;
    currentTrack.noSun = true;
    currentTrack.amb = b.amb * 0.82;
    if (currentWeather.hv) {
      currentTrack.fogD = [b.fogD[0] * 0.36, b.fogD[1] * 0.44];
      currentTrack.fog = mix(b.fog, [110, 118, 128], 0.8);
      currentTrack.sky = ['#353b46', '#535a66', hx(currentTrack.fog)];
      currentTrack.amb = b.amb * 0.66;
    }
  } else if (currentWeather.k == 'fog') {
    currentTrack.fogD = [b.fogD[0] * 0.25, b.fogD[1] * 0.4];
    currentTrack.fog = mix(b.fog, [226, 228, 232], 0.5);
    const f = hx(currentTrack.fog);
    currentTrack.sky = [f, f, f];
    currentTrack.noSun = true;
    currentTrack.amb = b.amb * 0.92;
    /* a sandstorm: the same short view, in the colour of sand, with sand in the air */
    if (currentWeather.sand) {
      currentTrack.fog = mix(b.fog, [204, 158, 100], 0.75);
      const dust = hx(currentTrack.fog);
      currentTrack.sky = [dust, dust, dust];
      currentTrack.snow = 380;
    }
  }
  /* even the thickest fog and the worst blizzard leave the road visible a little way ahead */
  currentTrack.fogD = [Math.max(currentTrack.fogD[0], 6.5), Math.max(currentTrack.fogD[1], 25)];
  /* a clear morning at sunrise: pink and gold sky, low warm sun */
  if (DAWN && currentWeather.k == 'clear' && !NIGHT && b.amb > 0.5) {
    const L = DAWN == 'sunset' ? L_SUNSET : L_SUNRISE;
    currentTrack.sky = L.sky.slice();
    currentTrack.sun = L.sun.slice();
    currentTrack.fog = mix(currentTrack.fog, L.fog, 0.6);
    currentTrack.tint = currentTrack.tint.map((v, i) => v + (L.tint[i] - v) * 0.6);
    currentTrack.amb = b.amb * (DAWN == 'sunset' ? 0.92 : 1);
  }
  /* night version of a day stage: dark, headlights do the work */
  if (NIGHT && b.amb > 0.5) {
    currentTrack.amb = 0.2;
    currentTrack.tint = [0.8, 0.88, 1.15];
    currentTrack.head = 1;
    currentTrack.fog = mix(currentTrack.fog, [8, 10, 22], 0.88);
    currentTrack.fogD = [Math.min(currentTrack.fogD[0], 8), Math.min(currentTrack.fogD[1], 30)];
    currentTrack.sky = ['#010208', '#060a1c', hx(mix(currentTrack.fog, [18, 26, 54], 0.5))];
    currentTrack.sun = [190, 200, 230];
    currentTrack.snowCol = [150, 160, 190];
    if (currentWeather.k != 'clear') currentTrack.noSun = true;
  }
  if (qDay && qBase)
    for (let i = 0; i < qDay.length; i += 3)
      for (let k = 0; k < 3; k++) qBase[i + k] = qDay[i + k] * currentTrack.amb * currentTrack.tint[k];
}
let NIGHT = false,
  DAWN = false,
  jumpIndexes = [];
/* lightning: a flash with a flicker, the thunder follows after a delay that depends on how far away it struck */
let LTN = { f: 0, next: 900, x: 0.5, seed: 1, d: 0.5 };
function ltnTick() {
  if (--LTN.next <= 0) {
    LTN.f = 1;
    LTN.next = 900 + Math.random() * 1800;
    LTN.x = 0.15 + Math.random() * 0.7;
    LTN.seed = (Math.random() * 1e6) | 0;
    LTN.d = Math.random();
    if (typeof thunderSfx == 'function') thunderSfx(0.3 + LTN.d * 2.4, 1 - LTN.d * 0.6);
  } else {
    LTN.f *= 0.84;
    if (LTN.f > 0.25 && LTN.f < 0.4 && Math.random() < 0.3) LTN.f = 0.85;
  }
  return LTN.f;
}
function drawBolt(x, y0, y1, w, a) {
  const R = rng(LTN.seed),
    L = y1 - y0;
  g.strokeStyle = 'rgba(240,244,255,' + a.toFixed(2) + ')';
  g.lineWidth = w;
  g.lineJoin = 'round';
  g.beginPath();
  let px = x,
    py = y0;
  g.moveTo(px, py);
  while (py < y1) {
    py += L * (0.06 + R() * 0.08);
    px += (R() - 0.5) * L * 0.2;
    g.lineTo(px, py);
    if (R() < 0.2) {
      g.lineTo(px + (R() - 0.5) * L * 0.35, py + L * 0.16);
      g.moveTo(px, py);
    }
  }
  g.stroke();
}
/* after the world is drawn in thundery weather: the bolt in the sky and the whole view lighting up */
function wxFlash(run) {
  const f = run ? ltnTick() : LTN.f;
  if (f < 0.02) return;
  if (f > 0.55) drawBolt(LTN.x * W, 0, H * (0.18 + LTN.d * 0.1), (W / 320) * (1.4 - LTN.d * 0.8), Math.min(1, f));
  g.fillStyle = 'rgba(225,232,255,' + (f * (0.45 - LTN.d * 0.3)).toFixed(3) + ')';
  g.fillRect(0, 0, W, H);
}
/* VIEW: {rad, cull:[x0,y0,x1,y1]} limits how far and which part of the screen a render covers (used by the mirrors) */
let VIEW = null;
/* FLAT2[block]: 1 when the 2x2 block at even (i,j) is one kind of ground of nearly one colour, so drawing it as one quad changes nothing visible */
let FLAT2 = null,
  FLAT2K = null;
function flat2(bi, bj) {
  if (FLAT2K !== qs) {
    FLAT2K = qs;
    FLAT2 = new Uint8Array(N * N);
    for (let i = 0; i + 1 < N; i += 2)
      for (let j = 0; j + 1 < N; j += 2) {
        const c = [i * N + j, i * N + j + 1, (i + 1) * N + j, (i + 1) * N + j + 1];
        let ok = qs[c[0]] != 1 && qs[c[0]] != 2 && c.every(k => qs[k] == qs[c[0]]);
        if (ok)
          for (let t = 0; t < 3 && ok; t++) {
            let lo = 1e9,
              hi = -1e9;
            for (const k of c) {
              const v = qDay[k * 3 + t];
              if (v < lo) lo = v;
              if (v > hi) hi = v;
            }
            if (hi - lo > 14) ok = false;
          }
        FLAT2[i * N + j] = ok ? 1 : 0;
      }
  }
  return FLAT2[bi * N + bj] == 1;
}
function renderWorld(camP, camT, cars, focus, shake, flakes) {
  const pt0 = PERF.on ? performance.now() : 0;
  rawT();
  LIGHTCARS = cars;
  lightPrep();
  const CU = (VIEW && VIEW.cull) || [0, 0, W, H],
    CX0 = CU[0],
    CY0 = CU[1],
    CX1 = CU[2],
    CY1 = CU[3];
  if (!OPT.shake) shake = 0;
  const sx = shake * 0.03 * (Math.random() - 0.5),
    sy = shake * 0.03 * (Math.random() - 0.5);
  setCam([camP[0] + sx, camP[1] + sy, camP[2]], camT);
  drawSky();
  let nq = 0;
  const items = ITEMS;
  items.length = 0;
  const RAD = (VIEW && VIEW.rad) || Math.round((HIDECAR ? 36 : 30) * (0.55 + 0.45 * DET) * DDM()),
    ci = clamp(camT[0] | 0, 0, N),
    cj = clamp(camT[2] | 0, 0, N),
    i0 = Math.max(0, ci - RAD),
    i1 = Math.min(N, ci + RAD),
    j0 = Math.max(0, cj - RAD),
    j1 = Math.min(N, cj + RAD);
  /* the same sums as pr3, written straight into VX/VY/VZ: no new array for each of the thousands of vertices */
  {
    const c0 = cam[0],
      c1 = cam[1],
      c2 = cam[2],
      f0 = cF[0],
      f1_ = cF[1],
      f2 = cF[2],
      r0 = cR[0],
      r1 = cR[1],
      r2 = cR[2],
      u0 = cU[0],
      u1 = cU[1],
      u2 = cU[2];
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const a = i * M + j,
          vx = i - c0,
          vy = hm[a] - c1,
          vz = j - c2,
          zz = vx * f0 + vy * f1_ + vz * f2;
        if (zz < 0.3) {
          VZ[a] = -1;
          continue;
        }
        VX[a] = W / 2 + ((vx * r0 + vy * r1 + vz * r2) / zz) * FOC;
        VY[a] = H / 2 - ((vx * u0 + vy * u1 + vz * u2) / zz) * FOC;
        VZ[a] = zz;
      }
  }
  const f1 = fogDD()[1] + 3,
    fg = currentTrack.fog;
  /* level of detail: past LODD the ground is drawn in 2x2 blocks, a quarter of the quads where they are small on screen */
  const LODD = Math.max(9, f1 * (0.3 + 0.15 * DET)),
    far2 = (bi, bj) => {
      if (bi < i0 || bj < j0 || bi + 2 > i1 || bj + 2 > j1 || !flat2(bi, bj)) return false;
      const a = bi * M + bj;
      return VZ[a] > LODD && VZ[a + 2 * M] > LODD && VZ[a + 2] > LODD && VZ[a + 2 * M + 2] > LODD;
    };
  for (let i = i0; i < i1; i++)
    for (let j = j0; j < j1; j++) {
      let s = 1;
      {
        const bi = i & ~1,
          bj = j & ~1;
        if (far2(bi, bj)) {
          if (i != bi || j != bj) continue;
          s = 2;
        }
      }
      const a = i * M + j,
        b = a + M * s,
        cc = b + s,
        d = a + s;
      if (VZ[a] < 0.3 || VZ[b] < 0.3 || VZ[cc] < 0.3 || VZ[d] < 0.3) continue;
      const dep = (VZ[a] + VZ[cc]) / 2;
      if (dep > f1) continue;
      const xa = VX[a],
        xb = VX[b],
        xc = VX[cc],
        xd = VX[d];
      if (
        (xa < CX0 - 4 && xb < CX0 - 4 && xc < CX0 - 4 && xd < CX0 - 4) ||
        (xa > CX1 + 4 && xb > CX1 + 4 && xc > CX1 + 4 && xd > CX1 + 4)
      )
        continue;
      const ya = VY[a],
        yb = VY[b],
        yc = VY[cc],
        yd = VY[d];
      if (
        (ya < CY0 - 4 && yb < CY0 - 4 && yc < CY0 - 4 && yd < CY0 - 4) ||
        (ya > CY1 + 4 && yb > CY1 + 4 && yc > CY1 + 4 && yd > CY1 + 4)
      )
        continue;
      const q = (i * N + j) * 3;
      let r = qBase[q],
        gg = qBase[q + 1],
        bb = qBase[q + 2],
        hb = 0;
      if (s == 2) {
        const q2 = q + 3,
          q3 = q + N * 3,
          q4 = q3 + 3;
        r = (r + qBase[q2] + qBase[q3] + qBase[q4]) / 4;
        gg = (gg + qBase[q2 + 1] + qBase[q3 + 1] + qBase[q4 + 1]) / 4;
        bb = (bb + qBase[q2 + 2] + qBase[q3 + 2] + qBase[q4 + 2]) / 4;
      }
      if (currentTrack.head) {
        hb = headB(i + 0.5 * s, j + 0.5 * s) * currentTrack.head * 0.9;
        if (hb > 0) {
          r += (qDay[q] * 0.92 - r) * hb;
          gg += (qDay[q + 1] * 0.9 - gg) * hb;
          bb += (qDay[q + 2] * 0.82 - bb) * hb;
        }
      }
      const ff = fogF(dep) * (1 - hb * 0.8),
        qi = QPOOL[nq] || (QPOOL[nq] = { k: 0 });
      nq++;
      qi.d = s == 2 ? Math.max(VZ[a], VZ[b], VZ[cc], VZ[d]) + 0.3 : dep;
      qi.a = a;
      qi.s = s;
      qi.c = rgbs(r + (fg[0] - r) * ff, gg + (fg[1] - gg) * ff, bb + (fg[2] - bb) * ff);
      items.push(qi);
    }
  const R2 = RAD * RAD,
    ps = focus && !HIDECAR ? pr3(focus.x, focus.y + 0.3, focus.z) : null;
  for (let ti_ = i0; ti_ < i1; ti_++)
    for (let tj_ = j0; tj_ < j1; tj_++) {
      const TL = tgrid[ti_ * N + tj_];
      if (TL)
        for (const t of TL) {
          const dx = t.x - camT[0],
            dz = t.z - camT[2];
          if (dx * dx + dz * dz > R2) continue;
          const p = pr3(t.x, t.y, t.z);
          if (!p || p[2] > f1 || p[0] < CX0 - 60 || p[0] > CX1 + 60) continue;
          const sc = (t.s * FOC) / p[2];
          if (p[1] < CY0 - 4 || p[1] - sc * 3.2 > CY1) continue;
          const see =
            ps &&
            p[2] < ps[2] - 0.3 &&
            Math.abs(p[0] - ps[0]) < sc * 0.9 + 20 &&
            p[1] > ps[1] - 6 &&
            p[1] - sc * 2.5 < ps[1] + 9;
          if (t.k == 28) {
            propItems(t, items);
            continue;
          }
          if (t.k == 2) {
            cabinItems(t, items);
            continue;
          }
          if (t.k == 26) {
            houseItems(t, items);
            continue;
          }
          if (t.k == 29) {
            garageItems(t, items);
            continue;
          }
          if (t.k == 27) {
            lampItems(t, items);
            continue;
          }
          if (t.k == 8) {
            logItems(t, items);
            continue;
          }
          if (t.k == 9) continue;
          if (t.k == 0 || t.k == 5 || t.k == 20) {
            const hh = 2.4 * t.s,
              bx = t.x,
              bz = t.z,
              ox = -SHV[1],
              oz = SHV[0],
              ol = Math.hypot(ox, oz) || 1,
              w = 0.5 * t.s;
            const s1 = pr3(bx + (ox / ol) * w, hAt(bx + (ox / ol) * w, bz + (oz / ol) * w) + 0.03, bz + (oz / ol) * w),
              s2 = pr3(bx - (ox / ol) * w, hAt(bx - (ox / ol) * w, bz - (oz / ol) * w) + 0.03, bz - (oz / ol) * w),
              tx_ = bx + SHV[0] * hh,
              tz_ = bz + SHV[1] * hh,
              s3 = pr3(tx_, hAt(tx_, tz_) + 0.03, tz_);
            if (s1 && s2 && s3)
              items.push({ d: Math.min(s1[2], s2[2], s3[2]) - 0.15, k: 9, p: [s1, s3, s2], c: SHADOW });
          }
          if (t.k == 0)
            items.push({
              d: p[2] - 0.1,
              k: 2,
              al: see ? 0.3 : 1,
              x: p[0],
              y: p[1],
              sc,
              c1: shadeCol([30, 54, 42], p[2], t.x, t.z, 1),
              c2: shadeCol(currentTrack.summer ? [58, 98, 60] : [222, 228, 240], p[2], t.x, t.z, 1),
              c3: shadeCol([52, 40, 32], p[2], t.x, t.z, 1)
            });
          else if (t.k == 1)
            items.push({
              d: p[2] - 0.1,
              k: 5,
              x: p[0],
              y: p[1],
              sc,
              c1: shadeCol(currentTrack.desert ? [150, 112, 78] : [110, 116, 128], p[2], t.x, t.z, 1),
              c2: shadeCol(
                currentTrack.desert ? [214, 176, 122] : currentTrack.summer ? [140, 138, 128] : [228, 232, 240],
                p[2],
                t.x,
                t.z,
                1
              )
            });
          else if (t.k == 5)
            items.push({
              d: p[2] - 0.1,
              k: 10,
              al: see ? 0.3 : 1,
              bare: t.bare,
              x: p[0],
              y: p[1],
              sc,
              c1: shadeCol(
                currentTrack.summer ? [96 + t.v * 40, 150 - t.v * 20, 70] : [120, 100, 92],
                p[2],
                t.x,
                t.z,
                1
              ),
              c2: shadeCol([236, 234, 226], p[2], t.x, t.z, 1),
              c3: shadeCol([40, 40, 40], p[2], t.x, t.z, 1)
            });
          else if (t.k == 20)
            items.push({
              d: p[2] - 0.1,
              k: 17,
              al: see ? 0.3 : 1,
              x: p[0],
              y: p[1],
              sc,
              c1: shadeCol([36 + t.v * 14, 66 + t.v * 16, 40], p[2], t.x, t.z, 1),
              c2: shadeCol(currentTrack.summer ? [70, 112, 58] : [226, 232, 242], p[2], t.x, t.z, 1),
              c3: shadeCol([150, 86, 52], p[2], t.x, t.z, 1),
              c4: shadeCol([96, 60, 40], p[2], t.x, t.z, 1),
              snow: !currentTrack.summer
            });
          else if (t.k == 21) {
            if (DET > 0.75 && p[2] < 60 * DET)
              items.push({
                d: p[2] - 0.1,
                k: 18,
                x: p[0],
                y: p[1],
                sc,
                v: t.v,
                summer: currentTrack.summer,
                c1: shadeCol(
                  currentTrack.desert ? [142, 126, 70] : currentTrack.summer ? [64, 110, 50] : [50, 78, 60],
                  p[2],
                  t.x,
                  t.z,
                  1
                ),
                c2: shadeCol(
                  currentTrack.desert
                    ? [178, 156, 96]
                    : currentTrack.summer
                      ? t.v < 0.4
                        ? [196, 84, 160]
                        : t.v < 0.7
                          ? [226, 206, 90]
                          : [236, 236, 226]
                      : [236, 240, 248],
                  p[2],
                  t.x,
                  t.z,
                  1
                )
              });
          } else if (t.k == 22) {
            if (DET > 0.55)
              items.push({
                d: p[2] - 0.1,
                k: 19,
                x: p[0],
                y: p[1],
                sc,
                c1: shadeCol([112, 86, 60], p[2], t.x, t.z, 1),
                c2: shadeCol(currentTrack.summer ? [200, 170, 120] : [236, 240, 248], p[2], t.x, t.z, 1)
              });
          } else if (t.k == 23) {
            woodItems(t, items);
          } else if (t.k == 24) {
            const b = pr3(t.x2, t.y2, t.z2);
            if (b)
              items.push({
                d: Math.max(p[2], b[2]) - 0.1,
                k: 20,
                a: p,
                b,
                sa: FOC / p[2],
                sb: FOC / b[2],
                c1: shadeCol(t.ca || [110, 84, 58], p[2], t.x, t.z, 1),
                c2: shadeCol(t.cb || [140, 108, 76], p[2], t.x, t.z, 1)
              });
          } else if (t.k == 25) {
            const b = t.x2 == null ? null : pr3(t.x2, t.y2, t.z2);
            items.push({
              d: p[2] - 0.1,
              k: 21,
              a: p,
              b,
              sa: FOC / p[2],
              sb: b ? FOC / b[2] : 0,
              c1: shadeCol([74, 58, 44], p[2], t.x, t.z, 1),
              c2: shadeCol([40, 40, 44], p[2], t.x, t.z, 1)
            });
          } else if (t.k == 3) {
            const pl = LIGHTCARS[0],
              near = pl && Math.hypot(pl.x - t.x, pl.z - t.z) < 18;
            items.push({ d: p[2] - 0.1, k: 11, x: p[0], y: p[1], sc, n: t.n, seed: t.seed, near, ff: fogF(p[2]) });
          } else if (t.k == 4)
            items.push({
              d: p[2] - 0.1,
              k: 12,
              x: p[0],
              y: p[1],
              sc,
              c1: shadeCol([214, 184, 96], p[2], t.x, t.z, 1),
              c2: shadeCol([168, 138, 64], p[2], t.x, t.z, 1)
            });
          else if (t.k == 6)
            items.push({
              d: p[2] - 0.1,
              k: 13,
              x: p[0],
              y: p[1],
              sc,
              c1: shadeCol([240, 242, 248], p[2], t.x, t.z, 1)
            });
          else if (t.k == 7) items.push({ d: p[2] - 0.1, k: 14, x: p[0], y: p[1], sc, dir: t.dir });
          else if (t.k == 11)
            items.push({
              d: p[2] - 0.1,
              k: 15,
              x: p[0],
              y: p[1],
              sc,
              a: t.a,
              dir: t.dir,
              seed: t.seed,
              ff: fogF(p[2])
            });
          else if (t.k == 12)
            items.push({
              d: p[2] - 0.1,
              k: 16,
              x: p[0],
              y: p[1],
              sc,
              bl: t.bl,
              c1: shadeCol(currentTrack.summer ? [46, 86, 42] : [38, 58, 48], p[2], t.x, t.z, 1),
              c2: shadeCol(currentTrack.summer ? [76, 124, 60] : [232, 236, 244], p[2], t.x, t.z, 1)
            });
        }
    }
  for (const o of poles) {
    const dx = o.x - camT[0],
      dz = o.z - camT[2];
    if (dx * dx + dz * dz > R2) continue;
    const p = pr3(o.x, o.y, o.z),
      q = pr3(o.x, o.y + 1.4, o.z);
    if (!p || !q || p[2] > f1) continue;
    const lit = currentTrack.head ? headB(o.x, o.z) : 0;
    items.push({
      d: p[2] - 0.12,
      k: 6,
      p,
      q,
      w: Math.max(1, (0.07 * FOC) / p[2]),
      c1: shadeCol([188, 92, 44], p[2], o.x, o.z, 1),
      c2: lit > 0.1 ? '#fff0c8' : shadeCol([230, 232, 236], p[2], o.x, o.z, 1)
    });
  }
  {
    const [nr, gr] = startLights();
    for (let i = 0; i < 3; i++) {
      const L = archParts[LAMPI + i],
        on = gr || i < nr;
      L[6] = gr ? [90, 255, 110] : on ? [255, 50, 36] : [50, 50, 54];
      L[8] = on ? 1 : 0;
    }
    for (const [ak, ap] of isOpenRoad
      ? [
          [startIndex, archParts],
          [finishIndex, archParts.slice(0, LAMPI - 1)]
        ]
      : [[0, archParts]]) {
      const dx_ = roadX[ak] - camT[0],
        dz_ = roadZ[ak] - camT[2];
      if (dx_ * dx_ + dz_ * dz_ > 1600) continue;
      const O = [roadX[ak], hAt(roadX[ak], roadZ[ak]), roadZ[ak]],
        fd = [roadDirX[ak], 0, roadDirZ[ak]],
        rd = [-roadDirZ[ak], 0, roadDirX[ak]];
      const P = (a, b, h) => [O[0] + fd[0] * a + rd[0] * b, O[1] + h, O[2] + fd[2] * a + rd[2] * b];
      const fs = [];
      boxesTo(ap, P, fd, rd, cam, v => pr3(v[0], v[1], v[2]), shadeBox, fs);
      for (const f of fs) items.push({ d: f[0], k: 1, p: f[1], c: f[2] });
    }
  }
  for (const s of segs) {
    if (!s.on) continue;
    const p0 = pr3(s.p[0][0], s.p[0][1], s.p[0][2]);
    if (!p0 || p0[2] > f1) continue;
    const p1 = pr3(s.p[1][0], s.p[1][1], s.p[1][2]),
      p2 = pr3(s.p[2][0], s.p[2][1], s.p[2][2]),
      p3 = pr3(s.p[3][0], s.p[3][1], s.p[3][2]);
    if (!p1 || !p2 || !p3) continue;
    const al = 0.5 * (1 - s.a / 1600);
    if (al <= 0) continue;
    items.push({
      d: p0[2] - 0.2,
      k: 7,
      p: [p0, p1, p2, p3],
      c: shadeCol(currentTrack.trackCol, p0[2], s.p[0][0], s.p[0][2], 1),
      al
    });
  }
  for (const cr of cars) carItems(cr, items);
  for (const q of fx) {
    const p = pr3(q.x, q.y, q.z);
    if (!p || p[2] > f1) continue;
    const sz = Math.max(1, ((q.s * FOC) / p[2]) * Math.min(1, q.l / 20));
    items.push({
      d: p[2] - 0.05,
      k: 3,
      x: p[0],
      y: p[1],
      s: sz,
      al: q.smoke == 2 ? Math.min(0.4, q.l / 40) : 0,
      c: q.hot ? rgbs(q.c[0], q.c[1], q.c[2]) : shadeCol(q.c, p[2], q.x, q.z, 1)
    });
  }
  items.sort((a, b) => b.d - a.d);
  g.lineWidth = seamWidth();
  g.lineJoin = 'miter';
  /* lc: the colour the last ground quad set; neighbouring quads often share it (fog, flat snow), so it is not set again */
  let lc = null;
  for (const it of items) {
    if (it.k !== 0) lc = null;
    switch (it.k) {
      case 0: {
        const a = it.a,
          s = it.s,
          b = a + M * s;
        if (it.c !== lc) {
          g.fillStyle = it.c;
          g.strokeStyle = it.c;
          lc = it.c;
        }
        g.beginPath();
        g.moveTo(VX[a], VY[a]);
        g.lineTo(VX[b], VY[b]);
        g.lineTo(VX[b + s], VY[b + s]);
        g.lineTo(VX[a + s], VY[a + s]);
        g.closePath();
        g.fill();
        g.stroke();
        break;
      }
      case 1:
        poly(it.p, it.c);
        break;
      case 2:
        g.globalAlpha = it.al;
        drawTree(it);
        g.globalAlpha = 1;
        break;
      case 3:
        g.fillStyle = it.c;
        if (it.al) {
          g.globalAlpha = it.al;
          g.fillRect(it.x - it.s / 2, it.y - it.s / 2, it.s, it.s);
          g.globalAlpha = 1;
        } else g.fillRect(it.x - it.s / 2, it.y - it.s / 2, it.s, it.s);
        break;
      case 4:
        if (it.al != null) g.globalAlpha = it.al;
        g.lineWidth = seamWidth(0.5);
        for (const f of it.f) poly(f[1], f[2]);
        g.lineWidth = seamWidth();
        g.globalAlpha = 1;
        break;
      case 22: {
        const gr = g.createRadialGradient(it.x, it.y, 0, it.x, it.y, it.r);
        gr.addColorStop(0, 'rgba(' + it.c + ',.85)');
        gr.addColorStop(0.35, 'rgba(' + it.c + ',.3)');
        gr.addColorStop(1, 'rgba(' + it.c + ',0)');
        const op = g.globalCompositeOperation;
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = gr;
        g.fillRect(it.x - it.r, it.y - it.r, it.r * 2, it.r * 2);
        g.globalCompositeOperation = op;
        break;
      }
      case 5:
        drawRock(it);
        break;
      case 10:
        g.globalAlpha = it.al;
        drawBirch(it);
        g.globalAlpha = 1;
        break;
      case 11:
        drawCrowd(it);
        break;
      case 15:
        drawAnimal(it);
        break;
      case 16:
        drawBush(it);
        break;
      case 17:
        g.globalAlpha = it.al;
        drawPine(it);
        g.globalAlpha = 1;
        break;
      case 18:
        drawFlora(it);
        break;
      case 19:
        drawStump(it);
        break;
      case 20:
        drawFence(it);
        break;
      case 21:
        drawPole(it);
        break;
      case 12: {
        const s = it.sc;
        g.fillStyle = it.c1;
        g.fillRect(it.x - s * 0.45, it.y - s * 0.5, s * 0.9, s * 0.5);
        g.fillStyle = it.c2;
        for (let i = 1; i < 4; i++) g.fillRect(it.x - s * 0.45, it.y - s * 0.5 + i * s * 0.12, s * 0.9, s * 0.03);
        break;
      }
      case 13: {
        const s = it.sc;
        g.fillStyle = it.c1;
        for (const [r, yy] of [
          [0.26, 0.24],
          [0.19, 0.62],
          [0.13, 0.92]
        ]) {
          g.beginPath();
          g.arc(it.x, it.y - s * yy, s * r, 0, TAU);
          g.fill();
        }
        g.fillStyle = '#e07020';
        tri(it.x, it.y - s * 0.92, it.x + s * 0.2, it.y - s * 0.9, it.x, it.y - s * 0.88);
        g.fillStyle = '#1a1a1a';
        g.fillRect(it.x - s * 0.13, it.y - s * 1.12, s * 0.26, s * 0.08);
        g.fillRect(it.x - s * 0.08, it.y - s * 1.3, s * 0.16, s * 0.2);
        break;
      }
      case 14: {
        const s = it.sc;
        g.fillStyle = '#202022';
        g.fillRect(it.x - s * 0.03, it.y - s * 0.55, s * 0.06, s * 0.55);
        g.fillStyle = '#111';
        g.fillRect(it.x - s * 0.32, it.y - s * 0.85, s * 0.64, s * 0.34);
        g.fillStyle = '#f0c020';
        const d_ = it.dir > 0 ? 1 : -1;
        g.beginPath();
        g.moveTo(it.x - d_ * s * 0.18, it.y - s * 0.8);
        g.lineTo(it.x + d_ * s * 0.16, it.y - s * 0.68);
        g.lineTo(it.x - d_ * s * 0.18, it.y - s * 0.56);
        g.lineTo(it.x - d_ * s * 0.08, it.y - s * 0.68);
        g.closePath();
        g.fill();
        break;
      }
      case 6: {
        const mx = it.q[0] + (it.p[0] - it.q[0]) * 0.2,
          my = it.q[1] + (it.p[1] - it.q[1]) * 0.2;
        g.lineWidth = it.w;
        g.strokeStyle = it.c1;
        g.beginPath();
        g.moveTo(it.p[0], it.p[1]);
        g.lineTo(mx, my);
        g.stroke();
        g.strokeStyle = it.c2;
        g.beginPath();
        g.moveTo(mx, my);
        g.lineTo(it.q[0], it.q[1]);
        g.stroke();
        g.lineWidth = seamWidth();
        break;
      }
      case 9:
        g.fillStyle = it.c;
        g.beginPath();
        g.moveTo(it.p[0][0], it.p[0][1]);
        for (let k = 1; k < it.p.length; k++) g.lineTo(it.p[k][0], it.p[k][1]);
        g.closePath();
        g.fill();
        break;
      case 7:
        g.globalAlpha = it.al;
        g.fillStyle = it.c;
        g.beginPath();
        g.moveTo(it.p[0][0], it.p[0][1]);
        for (let k = 1; k < 4; k++) g.lineTo(it.p[k][0], it.p[k][1]);
        g.closePath();
        g.fill();
        g.globalAlpha = 1;
        break;
    }
  }
  const sc = currentTrack.snowCol,
    nSnow = currentTrack.snow * (0.4 + 0.6 * DET) * (OPT.wx ? 1 : 0.35);
  let lf = null;
  for (let i = 0; i < nSnow && i < flakes.length; i++) {
    const f = flakes[i];
    if (f._s !== sc) {
      f._s = sc;
      f._c = 'rgba(' + sc[0] + ',' + sc[1] + ',' + sc[2] + ',' + (0.35 + f.z * 0.55).toFixed(2) + ')';
    }
    if (f._c !== lf) {
      g.fillStyle = f._c;
      lf = f._c;
    }
    const s = f.z > 0.75 ? 2 : 1;
    if (currentWeather.hv) {
      const x = (((f.x * 1.5 - fr * (2 + f.z * 4)) % W) + W) % W,
        y = (f.y * 1.5 + fr * (1.5 + f.z * 2.5)) % H;
      g.fillRect(snapPx(x), snapPx(y), f.z > 0.8 ? 4 : f.z > 0.45 ? 3 : 2, f.z > 0.8 ? 3 : 2);
    } else g.fillRect(snapPx(f.x * 1.5), snapPx(f.y * 1.5), s, s);
  }
  if (currentWeather.k == 'rain') {
    g.strokeStyle = currentWeather.hv ? 'rgba(200,210,226,.5)' : 'rgba(196,206,222,.42)';
    g.lineWidth = 1;
    g.beginPath();
    for (
      let i = 0;
      i < (currentWeather.hv ? 480 : 170) * (0.4 + 0.6 * DET) * (OPT.wx ? 1 : 0.35) && i < flakes.length;
      i++
    ) {
      const f = flakes[i],
        l = (7 + f.z * 10) * (currentWeather.hv ? 1.5 : 1),
        x = (f.x * 1.5 + fr * 1.1 * (1 + f.z)) % W,
        y = ((f.y * 1.5 + fr * (9 + f.z * 9)) % (H + l)) - l;
      g.moveTo(x, y);
      g.lineTo(x - l * 0.2, y + l);
    }
    g.stroke();
  }
  if (PERF.on) {
    PERF.w += performance.now() - pt0;
    PERF.q = nq;
    PERF.n = items.length;
  }
}
