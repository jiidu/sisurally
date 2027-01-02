/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Scenery in the picture: trees, animals, the crowd, houses, lamps and rocks. */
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
