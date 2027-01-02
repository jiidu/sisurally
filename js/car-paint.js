/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* What is painted on a car: liveries, decals, flags, names, sponsors, numbers, and the dents and the dirt of driving. */
/* the pixel grids for painting the sides and the tops */
function preparePaintGrids(car) {
  const { sh, A, B, SD, runs, ax } = car;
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
  Object.assign(car, { sideGrid, topGrid, hfr, FY, FO, FR, WH });
}
/* a livery over the whole car */
function addLivery(car) {
  const { look, sh, A, Wd, hd, rf, cF, cR, dk, c2, c3, B, rA0, rA1, sideGrid, hfr } = car;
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
}
/* flames, arrows, stars and other decals */
function addDecal(car) {
  const { look, Wd, hd, rf, cF, c3, blk, rA0, rA1, rB, sideGrid, topGrid, hfr, FY, FO, FR, WH } = car;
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
}
/* a flag on the doors, the roof, the bonnet or the boot */
function addFlag(car) {
  const { look, sh, A, Wd, bl, hd, rf, cF, cR, dk, B, SD, runs, rA0, rA1, rB, topGrid, hfr } = car;
  const fg = look.flag || 0,
    fp = look.flagpos || 0;
  let flagHood = false;
  if (fg) {
    const FL = flagPainter(fg);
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
  Object.assign(car, { flagHood });
}
/* the player's own text on the sides and the roof */
function addCarName(car) {
  const { look, A, Wd, rf, B, SD, rA0, rA1 } = car;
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
}
/* the sponsors' plates; the best payer gets the windscreen */
function addSponsors(car) {
  const { look, sh, A, Wd, bl, hd, rf, cF, B, Q, cB, tpB, cH, WSF, wsn, flagHood } = car;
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
}
/* dents and scratches */
function addDents(car) {
  const { dmg, A, Wd, bl, hd, cF, col, B, hl } = car;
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
}
/* rally number roundel on both doors */
function addDoorNumber(car) {
  const { look, SD, runs } = car;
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
}
/* road dirt creeping up the sides */
function addDirt(car) {
  const { dirt, A, Wd, B, sideGrid } = car;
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
}
/* hood: 0 shut, 1 open (parked in the garage), 2 gone (torn off in a crash) */
/* the flags: flag number fg as a function that gives the colour at (x,y), both 0..1 */
function flagPainter(fg) {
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
  return [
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
}
