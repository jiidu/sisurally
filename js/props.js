/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Props beside the road: signs, mills, tunnels, boats, palms, tents and camels. */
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
    const m = 4.2;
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
