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
