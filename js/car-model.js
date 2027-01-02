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
/* the measures and colours of the car, and the ways to add a box (B), a flat face (Q) or a box on a side (SD) */
function measureCar(car) {
  const { def, look } = car;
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
  car.parts = [];
  const B = (a0, a1, b0, b1, h0, h1, cl, fc, e, f, L, bz, tp) =>
      car.parts.push([a0, a1, b0, b1, h0, h1, cl, fc, e, f, L || 0, bz || 0, tp]),
    Q = (q, n, cl, e, L) => car.parts.push({ q, n, c: cl, e: e || 0, L: L || 0 }),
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
  Object.assign(car, {
    R,
    sh,
    A,
    Wd,
    bl,
    hd,
    rf,
    cF,
    cR,
    dk,
    col,
    c2,
    c3,
    B,
    Q,
    SD,
    blk,
    gl,
    gf,
    chrome,
    lamp,
    runs,
    wc,
    WR,
    WK,
    ax
  });
}
/* the wheels in eight turns of a sixteenth each; the face is a pixel grid on the outside of the tyre */
function addWheels(car) {
  const { look, Wd, B, runs, wc, WR, WK, ax } = car;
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
    const p0 = car.parts;
    for (const a of ax)
      for (const sd of [-1, 1]) {
        const b0 = sd > 0 ? Wd - 0.07 : -Wd - 0.1,
          b1 = sd > 0 ? Wd + 0.1 : -Wd + 0.07,
          W_ = { a, b: (b0 + b1) / 2, front: a > 0, ph: [] };
        for (let ph = 0; ph < 8; ph++) {
          PH = (-ph * Math.PI) / 16;
          car.parts = [];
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
          W_.ph.push(car.parts);
        }
        WHEELS.push(W_);
      }
    car.parts = p0;
    for (const W_ of WHEELS)
      for (const q of W_.ph[0]) {
        q.wh = 1;
        car.parts.push(q);
      }
  }
  Object.assign(car, { WHEELS });
}
/* the sides of the body and the arches over the wheels */
function addHull(car) {
  const { look, sh, A, Wd, bl, col, c2, B, WR, WK, ax } = car;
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
}
/* the bonnet, a sloping back and the cabin */
function addBonnetAndCabin(car) {
  const { look, R, sh, A, Wd, bl, hd, rf, cF, cR, dk, col, c2, c3, B, gl } = car;
  let hc = look.rust && R() < 0.5 ? [132, 132, 124] : col;
  const bo = look.bonnet || 0;
  if (bo == 1) hc = [30, 30, 34];
  else if (bo == 2) hc = c3;
  else if (bo == 3) hc = [50, 52, 60];
  const hb0 = car.parts.length;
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
  const HOODB = car.parts.slice(hb0);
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
  Object.assign(car, { hc, HOODB, cM, cB, tpF, tpR, tpB, rA0, rA1, rB, cH });
}
/* the side windows and the windscreen */
function addWindows(car) {
  const { bl, rf, cF, Q, gl, gf, cM, cB, tpF, tpR, tpB, cH } = car;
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
  Object.assign(car, { FQ, pane, gHf, WSF, wsn });
}
/* a cracked windscreen */
function addCracks(car) {
  const { crack, Q, WSF, wsn } = car;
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
}
/* the shine and the banner of the windscreen, and the rear window */
function addRearWindow(car) {
  const { look, sh, bl, rf, c3, Q, gl, cM, cB, tpR, tpB, cH, FQ, pane, gHf, WSF, wsn } = car;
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
}
/* mirrors, an aerial and the boot */
function addMirrors(car) {
  const { sh, A, Wd, bl, rf, cF, cR, dk, col, B, cB, rA0, rB } = car;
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
}
/* the stripes, flames and chequers of the paint shop */
function addStripes(car) {
  const { look, sh, A, Wd, hd, rf, cF, cR, dk, c2, c3, B, SD, rA0, rA1, rB } = car;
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
}
/* rust and a door of another colour */
function addRust(car) {
  const { look, R, Wd, hd, B } = car;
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
}
/* the headlights, and what belongs to a classic Mini */
function addHeadlights(car) {
  const { sh, A, Wd, bl, hd, cF, col, B, SD, blk, chrome, WR, ax, cM } = car;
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
  Object.assign(car, { hl });
}
/* the rear lights, bumpers and the exhaust pipe */
function addBumpers(car) {
  const { look, A, Wd, B, blk, chrome } = car;
  const TLC = [150, 26, 20],
    RVC = [70, 70, 74];
  car.parts.tail = TLC;
  car.parts.rev = RVC;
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
}
/* the rear spoiler */
function addSpoiler(car) {
  const { look, A, Wd, dk, c2, B, blk } = car;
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
}
/* extra lamps, and the vent or the rack on the roof */
function addLampsAndRoof(car) {
  const { look, A, hd, rf, B, blk, lamp, rA0, rA1 } = car;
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
}
/* mud flaps behind the wheels */
function addMudFlaps(car) {
  const { look, A, Wd, col, c2, B, WR, WK, ax } = car;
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
}
/* the scoop of a big engine, pop-up lamps and side intakes */
function addScoops(car) {
  const { pr, sh, A, Wd, hd, cF, B, blk, hc } = car;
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
}
/* the end of the exhaust pipe */
function addExhaust(car) {
  const { A, Wd, B } = car;
  {
    const eb = Wd * 0.42;
    B(-A - 0.09, -A + 0.06, eb, eb + 0.07, 0.09, 0.15, [84, 84, 90], 0, 0, null, 0, 0.1);
    B(-A - 0.094, -A - 0.09, eb + 0.012, eb + 0.058, 0.1, 0.14, [10, 10, 12], 0, 0, 0);
  }
}
/* the bonnet open in the garage or torn off: everything on top of it goes, and the engine bay shows */
function openBonnet(car) {
  const { def, look, pr, hood, A, Wd, bl, hd, cF, B, Q, hc, HOODB } = car;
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
    const tl_ = car.parts.tail,
      rv_ = car.parts.rev;
    car.parts = car.parts.filter(q => !HOODB.includes(q) && !onTop(q));
    car.parts.tail = tl_;
    car.parts.rev = rv_;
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
}
/* the finish of the paint (matt, metallic...) on every painted box */
function markPaint(car) {
  const { look, col, c2, c3, hc } = car;
  {
    const fin = 1 + (look.rust ? 1 : look.finish || 0),
      hcBody = hc === col;
    for (const q of car.parts) {
      if (q.q) continue;
      const c_ = q[6];
      if (c_ === col || c_ === c2 || c_ === c3 || (hcBody && c_ === hc)) q[13] = fin;
    }
  }
}
/* cars that are bigger or smaller than their model */
function scaleCar(car) {
  const { def, WHEELS } = car;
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
    for (const q of car.parts) if (!q.wh) scq(q);
    for (const W_ of WHEELS) {
      W_.a *= sc;
      W_.b *= sc;
      for (const ph of W_.ph) for (const q of ph) scq(q);
    }
  }
}
/* the same car with fewer boxes, for seeing it from further away */
function addDetailLevels(car) {
  const { WHEELS } = car;
  car.parts.lo = car.parts.filter(q => !(q[10] >= 2) && !(q.L >= 2));
  car.parts.body = car.parts.filter(q => !q.wh);
  car.parts.bodyLo = car.parts.lo.filter(q => !q.wh);
  /* very far away the painted flags and number roundels (hundreds of tiny boxes) are left out */ car.parts.bodyLo2 =
    car.parts.bodyLo.filter(q => !(q[10] >= 1.4) && !(q.L >= 1.4));
  car.parts.lo2 = car.parts.lo.filter(q => !(q[10] >= 1.4) && !(q.L >= 1.4));
  car.parts.wheels = WHEELS;
}
function carParts(def, look, pr, dmg, dirt, crack, hood) {
  pr = pr || {};
  look = look || defLook(def);
  const car = { def, look, pr, dmg, dirt, crack, hood };
  measureCar(car);
  addWheels(car);
  addHull(car);
  addBonnetAndCabin(car);
  addWindows(car);
  addCracks(car);
  addRearWindow(car);
  addMirrors(car);
  addStripes(car);
  addRust(car);
  addHeadlights(car);
  addBumpers(car);
  addSpoiler(car);
  addLampsAndRoof(car);
  addMudFlaps(car);
  addScoops(car);
  preparePaintGrids(car);
  addLivery(car);
  addDecal(car);
  addFlag(car);
  addCarName(car);
  addSponsors(car);
  addDents(car);
  addDoorNumber(car);
  addDirt(car);
  addExhaust(car);
  openBonnet(car);
  markPaint(car);
  scaleCar(car);
  addDetailLevels(car);
  return car.parts;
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
