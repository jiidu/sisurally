/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Car models as boxes, the lettering on them, and the showroom view. */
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
