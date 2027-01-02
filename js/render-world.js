/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Draws the whole world from the camera. */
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
