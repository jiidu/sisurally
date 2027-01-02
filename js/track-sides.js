/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* What stands beside the road: cabins, people, logs, animals, fences, the city and the hazards. */
/* what the placing of things beside the road needs: where there is room, and how a thing is added */
function preparePlacing(site) {
  const { tg } = site;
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
  const far = (x, z, m) => {
    for (let q = 0; q < ROAD_POINTS; q += 2) {
      const a = roadX[q] - x,
        b = roadZ[q] - z;
      if (a * a + b * b < m * m) return false;
    }
    return true;
  };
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
  Object.assign(site, { noForest, RP, clearT, addP, far, offRoad });
}
/* cabins with a wood pile */
function placeCabins(site) {
  const { td, noForest, RP, clearT, addP } = site;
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
}
/* bales, spectators and snowmen at the bends */
function placeCornerThings(site) {
  const { RP, clearT, addP } = site;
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
}
/* log piles and rocks beside the road */
function placeLogsAndRocks(site) {
  const { noForest, RP, clearT, addP, far } = site;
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
}
/* bushes */
function placeBushes(site) {
  const { noForest, RP, addP, offRoad } = site;
  for (let n = 0, nb = noForest ? 75 : 0; n < 400 && nb < 75; n++) {
    const q = offRoad(3.4, 8.5, 3.3);
    if (!q) continue;
    const bl = [],
      cnt = 3 + ((RP() * 3) | 0);
    for (let i = 0; i < cnt; i++) bl.push([(RP() - 0.5) * 1.1, 0.3 + RP() * 0.22, (RP() - 0.5) * 0.12]);
    addP({ x: q.x, z: q.z, k: 12, s: 0.7 + RP() * 0.5, bl, nc: 1 });
    nb++;
  }
}
/* forest animals, some of them in groups */
function placeAnimals(site) {
  const { noForest, RP, clearT, addP, offRoad } = site;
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
}
/* wooden fences along straight stretches */
function placeFences(site) {
  const { noForest, RP, clearT, addP, far } = site;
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
/* power lines */
function placePowerLines(site) {
  const { noForest, RP, clearT, addP, far } = site;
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
/* the garage of the test area and its driveway */
function placeTestGarage(site) {
  const { clearT, addP } = site;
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
          /* an asphalt driveway, dark grey against the snow */ const col = (i + j) & 1 ? [64, 66, 70] : [72, 74, 78],
            q = (i * N + j) * 3;
          qs[i * N + j] = 1;
          for (let k = 0; k < 3; k++) {
            qDay[q + k] = col[k];
            qBase[q + k] = col[k] * currentTrack.amb * currentTrack.tint[k];
          }
        }
    }
  }
}
/* street stage: armco on both sides, a row of houses behind, street lamps */
function buildCity(site) {
  const { RP, clearT, addP, far } = site;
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
}
/* a rock or a log on the road on some stages */
function placeHazards(site) {
  const { addP } = site;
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
