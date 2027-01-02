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
/* a stretch of tyre track */
function drawTyreTrack(it) {
  g.globalAlpha = it.al;
  g.fillStyle = it.c;
  g.beginPath();
  g.moveTo(it.p[0][0], it.p[0][1]);
  for (let k = 1; k < 4; k++) g.lineTo(it.p[k][0], it.p[k][1]);
  g.closePath();
  g.fill();
  g.globalAlpha = 1;
}
/* a shadow on the ground */
function drawFlatShadow(it) {
  g.fillStyle = it.c;
  g.beginPath();
  g.moveTo(it.p[0][0], it.p[0][1]);
  for (let k = 1; k < it.p.length; k++) g.lineTo(it.p[k][0], it.p[k][1]);
  g.closePath();
  g.fill();
}
/* a marker pole beside the road */
function drawMarkerPole(it) {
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
}
/* an arrow sign */
function drawArrowSign(it) {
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
}
/* a snowman */
function drawSnowman(it) {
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
}
/* a hay bale */
function drawBale(it) {
  const s = it.sc;
  g.fillStyle = it.c1;
  g.fillRect(it.x - s * 0.45, it.y - s * 0.5, s * 0.9, s * 0.5);
  g.fillStyle = it.c2;
  for (let i = 1; i < 4; i++) g.fillRect(it.x - s * 0.45, it.y - s * 0.5 + i * s * 0.12, s * 0.9, s * 0.03);
}
/* the glow of a lamp */
function drawGlow(it) {
  const gr = g.createRadialGradient(it.x, it.y, 0, it.x, it.y, it.r);
  gr.addColorStop(0, 'rgba(' + it.c + ',.85)');
  gr.addColorStop(0.35, 'rgba(' + it.c + ',.3)');
  gr.addColorStop(1, 'rgba(' + it.c + ',0)');
  const op = g.globalCompositeOperation;
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = gr;
  g.fillRect(it.x - it.r, it.y - it.r, it.r * 2, it.r * 2);
  g.globalCompositeOperation = op;
}
/* snow, dust, smoke or a spark */
function drawParticle(it) {
  g.fillStyle = it.c;
  if (it.al) {
    g.globalAlpha = it.al;
    g.fillRect(it.x - it.s / 2, it.y - it.s / 2, it.s, it.s);
    g.globalAlpha = 1;
  } else g.fillRect(it.x - it.s / 2, it.y - it.s / 2, it.s, it.s);
}
/* draws everything that was collected, the furthest first */
function drawItems(view) {
  const { items } = view;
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
        drawParticle(it);
        break;
      case 4:
        if (it.al != null) g.globalAlpha = it.al;
        g.lineWidth = seamWidth(0.5);
        for (const f of it.f) poly(f[1], f[2]);
        g.lineWidth = seamWidth();
        g.globalAlpha = 1;
        break;
      case 22:
        drawGlow(it);
        break;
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
      case 12:
        drawBale(it);
        break;
      case 13:
        drawSnowman(it);
        break;
      case 14:
        drawArrowSign(it);
        break;
      case 6:
        drawMarkerPole(it);
        break;
      case 9:
        drawFlatShadow(it);
        break;
      case 7:
        drawTyreTrack(it);
        break;
    }
  }
}
/* snow in the air */
function drawSnowfall(view) {
  const { flakes } = view;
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
}
/* rain */
function drawRain(view) {
  const { flakes } = view;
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
  const items = ITEMS;
  items.length = 0;
  const RAD = (VIEW && VIEW.rad) || Math.round((HIDECAR ? 36 : 30) * (0.55 + 0.45 * DET) * DDM()),
    ci = clamp(camT[0] | 0, 0, N),
    cj = clamp(camT[2] | 0, 0, N),
    i0 = Math.max(0, ci - RAD),
    i1 = Math.min(N, ci + RAD),
    j0 = Math.max(0, cj - RAD),
    j1 = Math.min(N, cj + RAD);
  const view = { camT, flakes, CX0, CY0, CX1, CY1, items, i0, i1, j0, j1 };
  projectGround(view);
  const f1 = fogDD()[1] + 3,
    fg = currentTrack.fog;
  Object.assign(view, { f1, fg });
  collectGround(view);
  const R2 = RAD * RAD,
    ps = focus && !HIDECAR ? pr3(focus.x, focus.y + 0.3, focus.z) : null;
  Object.assign(view, { R2, ps });
  collectScenery(view);
  collectPoles(view);
  collectArches(view);
  collectTyreTracks(view);
  for (const cr of cars) carItems(cr, items);
  collectParticles(view);
  items.sort((a, b) => b.d - a.d);
  g.lineWidth = seamWidth();
  g.lineJoin = 'miter';
  drawItems(view);
  drawSnowfall(view);
  drawRain(view);
  if (PERF.on) {
    PERF.w += performance.now() - pt0;
    PERF.q = view.nq;
    PERF.n = items.length;
  }
}
