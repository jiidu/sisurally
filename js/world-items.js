/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Collects what the camera sees: the ground, the scenery, the arches, tyre tracks and particles. */
/* a fir */
function addFir(t, p, sc, items, see) {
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
}
/* a rock */
function addRock(t, p, sc, items) {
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
}
/* a birch */
function addBirch(t, p, sc, items, see) {
  items.push({
    d: p[2] - 0.1,
    k: 10,
    al: see ? 0.3 : 1,
    bare: t.bare,
    x: p[0],
    y: p[1],
    sc,
    c1: shadeCol(currentTrack.summer ? [96 + t.v * 40, 150 - t.v * 20, 70] : [120, 100, 92], p[2], t.x, t.z, 1),
    c2: shadeCol([236, 234, 226], p[2], t.x, t.z, 1),
    c3: shadeCol([40, 40, 40], p[2], t.x, t.z, 1)
  });
}
/* a pine */
function addPine(t, p, sc, items, see) {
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
}
/* grass and flowers, left out when the detail is low */
function addFlora(t, p, sc, items) {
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
}
/* a stump, left out when the detail is low */
function addStump(t, p, sc, items) {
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
}
/* a length of fence or armco */
function addFence(t, p, sc, items) {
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
}
/* a pole and the wire to the next one */
function addPowerPole(t, p, sc, items) {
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
}
/* spectators, who cheer when the player is near */
function addCrowd(t, p, sc, items) {
  const pl = LIGHTCARS[0],
    near = pl && Math.hypot(pl.x - t.x, pl.z - t.z) < 18;
  items.push({ d: p[2] - 0.1, k: 11, x: p[0], y: p[1], sc, n: t.n, seed: t.seed, near, ff: fogF(p[2]) });
}
/* a hay bale */
function addBale(t, p, sc, items) {
  items.push({
    d: p[2] - 0.1,
    k: 12,
    x: p[0],
    y: p[1],
    sc,
    c1: shadeCol([214, 184, 96], p[2], t.x, t.z, 1),
    c2: shadeCol([168, 138, 64], p[2], t.x, t.z, 1)
  });
}
/* a snowman */
function addSnowman(t, p, sc, items) {
  items.push({
    d: p[2] - 0.1,
    k: 13,
    x: p[0],
    y: p[1],
    sc,
    c1: shadeCol([240, 242, 248], p[2], t.x, t.z, 1)
  });
}
/* an arrow sign at a bend */
function addArrowSign(t, p, sc, items) {
  items.push({ d: p[2] - 0.1, k: 14, x: p[0], y: p[1], sc, dir: t.dir });
}
/* a forest animal */
function addAnimal(t, p, sc, items) {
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
}
/* a bush */
function addBush(t, p, sc, items) {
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
/* the shadow of a tree on the ground */
function addTreeShadow(t, items) {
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
  if (s1 && s2 && s3) items.push({ d: Math.min(s1[2], s2[2], s3[2]) - 0.15, k: 9, p: [s1, s3, s2], c: SHADOW });
}
/* scenery made of boxes, by its kind (k) */
const BOX_SCENERY = {
  2: cabinItems,
  8: logItems,
  23: woodItems,
  26: houseItems,
  27: lampItems,
  28: propItems,
  29: garageItems
};
/* scenery drawn flat towards the camera, by its kind (k) */
const FLAT_SCENERY = {
  0: addFir,
  1: addRock,
  3: addCrowd,
  4: addBale,
  5: addBirch,
  6: addSnowman,
  7: addArrowSign,
  11: addAnimal,
  12: addBush,
  20: addPine,
  21: addFlora,
  22: addStump,
  24: addFence,
  25: addPowerPole
};
/* the kinds that cast a shadow: fir, birch and pine */
const CASTS_SHADOW = { 0: true, 5: true, 20: true };
/* the corners of the ground on the screen */
function projectGround(view) {
  const { i0, i1, j0, j1 } = view;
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
}
/* the squares of ground that are in the picture */
function collectGround(view) {
  const { CX0, CY0, CX1, CY1, items, i0, i1, j0, j1, f1, fg } = view;
  /* level of detail: past LODD the ground is drawn in 2x2 blocks, a quarter of the quads where they are small on screen */
  const LODD = Math.max(9, f1 * (0.3 + 0.15 * DET)),
    far2 = (bi, bj) => {
      if (bi < i0 || bj < j0 || bi + 2 > i1 || bj + 2 > j1 || !flat2(bi, bj)) return false;
      const a = bi * M + bj;
      return VZ[a] > LODD && VZ[a + 2 * M] > LODD && VZ[a + 2] > LODD && VZ[a + 2 * M + 2] > LODD;
    };
  let nq = 0;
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
  Object.assign(view, { nq });
}
/* trees, buildings, people and everything else that stands beside the road */
function collectScenery(view) {
  const { camT, CX0, CY0, CX1, CY1, items, i0, i1, j0, j1, f1, R2, ps } = view;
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
          const addBoxes = BOX_SCENERY[t.k];
          if (addBoxes) {
            addBoxes(t, items);
            continue;
          }
          if (CASTS_SHADOW[t.k]) addTreeShadow(t, items);
          const addFlat = FLAT_SCENERY[t.k];
          if (addFlat) addFlat(t, p, sc, items, see);
        }
    }
}
/* the marker poles */
function collectPoles(view) {
  const { camT, items, f1, R2 } = view;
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
}
/* the start and finish arches with their lamps */
function collectArches(view) {
  const { camT, items } = view;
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
}
/* the tyre tracks of the cars */
function collectTyreTracks(view) {
  const { items, f1 } = view;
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
}
/* snow dust, smoke and sparks */
function collectParticles(view) {
  const { items, f1 } = view;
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
}
