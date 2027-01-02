/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* The 3D renderer's camera, light, fog and shading, and the cars in the picture. */
let cam = [0, 0, 0],
  cF,
  cR,
  cU;
function setCam(pos, tgt) {
  cam = pos;
  cF = nrm(sub(tgt, pos));
  cR = nrm(crs(cF, [0, 1, 0]));
  cU = crs(cR, cF);
}
function pr3(x, y, z) {
  const vx = x - cam[0],
    vy = y - cam[1],
    vz = z - cam[2],
    zz = vx * cF[0] + vy * cF[1] + vz * cF[2];
  if (zz < 0.3) return null;
  return [
    W / 2 + ((vx * cR[0] + vy * cR[1] + vz * cR[2]) / zz) * FOC,
    H / 2 - ((vx * cU[0] + vy * cU[1] + vz * cU[2]) / zz) * FOC,
    zz
  ];
}
const VX = new Float32Array(M * M),
  VY = new Float32Array(M * M),
  VZ = new Float32Array(M * M);
let LIGHTCARS = [];
const QPOOL = [],
  ITEMS = [];
/* ?perf in the address: time spent in renderWorld (mirror included), ground quads and items of the last render */
const PERF = { on: /[?&]perf\b/.test(location.search), w: 0, d: 0, dr: 0, q: 0, n: 0, sw: 0, sd: 0 };
/* headlight cars for this render: position and heading worked out once, plus a box around all of them
   (a light reaches 16 units at most), so the thousands of ground cells outside it skip the loop */
const LITE = [];
let LHX0 = 0,
  LHX1 = -1,
  LHZ0 = 0,
  LHZ1 = -1;
function lightPrep() {
  LITE.length = 0;
  LHX0 = LHZ0 = 1e9;
  LHX1 = LHZ1 = -1e9;
  for (const cr of LIGHTCARS) {
    LITE.push(cr.x, cr.z, Math.cos(cr.h), Math.sin(cr.h));
    if (cr.x < LHX0) LHX0 = cr.x;
    if (cr.x > LHX1) LHX1 = cr.x;
    if (cr.z < LHZ0) LHZ0 = cr.z;
    if (cr.z > LHZ1) LHZ1 = cr.z;
  }
  LHX0 -= 16;
  LHX1 += 16;
  LHZ0 -= 16;
  LHZ1 += 16;
}
function headB(x, z) {
  if (x < LHX0 || x > LHX1 || z < LHZ0 || z > LHZ1) return 0;
  let b = 0;
  for (let i = 0; i < LITE.length; i += 4) {
    const dx = x - LITE[i],
      dz = z - LITE[i + 1];
    if (dx * dx + dz * dz > 256) continue;
    const ch = LITE[i + 2],
      sh = LITE[i + 3],
      al = dx * ch + dz * sh;
    if (al < 0.4 || al > 15) continue;
    const lat = Math.abs(-dx * sh + dz * ch),
      w = al * 0.42 + 0.6;
    if (lat > w * 1.2) continue;
    b = Math.max(b, (1 - al / 15) * clamp(1.2 - lat / w, 0, 1));
  }
  return b;
}
/* the fog for this view, with the player's draw distance: FAR lifts the fog only in clear weather, so snowstorms, fog and night stay as thick as they are */
const FDS = [0, 0];
function fogDD() {
  const fd = FOGOV || currentTrack.fogD,
    m = DDM();
  if (VIEW || m == 1 || (m > 1 && currentTrack.fogD[1] < 40)) return fd;
  FDS[0] = fd[0] * m;
  FDS[1] = fd[1] * m;
  return FDS;
}
function fogF(d) {
  const fd = fogDD();
  return clamp((d - fd[0]) / (fd[1] - fd[0]), 0, 1);
}
function shadeCol(col, d, x, z, lit) {
  let r = col[0] * currentTrack.amb * currentTrack.tint[0],
    gg = col[1] * currentTrack.amb * currentTrack.tint[1],
    b = col[2] * currentTrack.amb * currentTrack.tint[2];
  let hb = 0;
  if (currentTrack.head && lit) {
    hb = headB(x, z) * currentTrack.head * 0.9;
    if (hb > 0) {
      r += (col[0] - r) * hb;
      gg += (col[1] - gg) * hb;
      b += (col[2] - b) * hb;
    }
  }
  const f = fogF(d) * (1 - hb * 0.8);
  return rgbs(
    r + (currentTrack.fog[0] - r) * f,
    gg + (currentTrack.fog[1] - gg) * f,
    b + (currentTrack.fog[2] - b) * f
  );
}
function shadeBox(col, n, em, d, fin, sp) {
  if (em) {
    const f = fogF(d) * 0.4;
    return rgbs(
      col[0] + (currentTrack.fog[0] - col[0]) * f,
      col[1] + (currentTrack.fog[1] - col[1]) * f,
      col[2] + (currentTrack.fog[2] - col[2]) * f
    );
  }
  const s = (0.5 + 0.55 * Math.max(0, dot(n, LDIR))) * Math.max(currentTrack.amb, 0.6);
  let r = col[0] * s * currentTrack.tint[0],
    gg = col[1] * s * currentTrack.tint[1],
    b = col[2] * s * currentTrack.tint[2];
  if (fin && sp && currentTrack.amb > 0.5) [r, gg, b] = finAdj(r, gg, b, fin, sp);
  const f = fogF(d);
  return rgbs(
    r + (currentTrack.fog[0] - r) * f,
    gg + (currentTrack.fog[1] - gg) * f,
    b + (currentTrack.fog[2] - b) * f
  );
}
function carItems(cr, items) {
  const ch = Math.cos(cr.h),
    sh = Math.sin(cr.h),
    px = -sh,
    pz = ch,
    x = cr.x,
    z = cr.z;
  const hF = hAt(x + ch * 0.8, z + sh * 0.8),
    hB = hAt(x - ch * 0.8, z - sh * 0.8),
    hR = hAt(x + px * 0.45, z + pz * 0.45),
    hL = hAt(x - px * 0.45, z - pz * 0.45);
  let y0 = (hF + hB) / 2 + 0.02,
    sa = (hF - hB) / 1.6,
    sb = (hR - hL) / 0.9;
  if (cr.air) {
    y0 = cr.yc + 0.02;
    sa = cr.lastSa || 0;
    sb = cr.lastSb || 0;
  } else {
    cr.lastSa = sa;
    cr.lastSb = sb;
  }
  cr.y = y0;
  const roll = clamp(-cr.vlat * 0.004 - (cr.r || 0) * (cr.u || 0) * 0.0025, -0.08, 0.08),
    pitch = clamp((cr.ax || 0) * 0.0035, -0.045, 0.035),
    yb = y0 + cr.bounce;
  const P = (a, b, h) => [
    x + ch * a + px * b,
    yb + h + sa * a + (sb + (h > 0.2 ? roll : 0)) * b + (h > 0.2 ? pitch * a : 0),
    z + sh * a + pz * b
  ];
  const sc_ = cr.def.sc || 1,
    L0 = (cr.def.sh.len + 0.06) * sc_,
    W0 = (cr.def.sh.wid + 0.1) * sc_,
    pts = [];
  for (const [a, b] of [
    [L0, W0],
    [L0, -W0],
    [-L0, -W0],
    [-L0, W0]
  ])
    for (const hh of [0, 0.7]) {
      pts.push([x + ch * a + px * b + SHV[0] * hh, z + sh * a + pz * b + SHV[1] * hh]);
    }
  const hull = hull2(pts).map(([qx, qz]) => pr3(qx, hAt(qx, qz) + 0.02, qz));
  if (hull.every(Boolean) && !(HIDECAR === cr))
    items.push({ d: Math.min(...hull.map(q => q[2])) - 0.1, k: 9, p: hull, c: SHADOW });
  if (cr.hoodF) hoodItems(cr.hoodF, items);
  if (HIDECAR === cr) return;
  const pp = cr.parts,
    dc_ = Math.hypot(x - cam[0], z - cam[2]),
    far_ = dc_ > 9,
    far2_ = dc_ > 16;
  if (pp.tail) {
    const bk = cr.brkOn,
      rv = cr.revOn;
    pp.tail[0] = bk ? 255 : 150;
    pp.tail[1] = bk ? 60 : 26;
    pp.tail[2] = bk ? 40 : 20;
    pp.rev[0] = pp.rev[1] = rv ? 250 : 70;
    pp.rev[2] = rv ? 236 : 74;
  }
  const body = pp.body
    ? far2_
      ? pp.bodyLo2
      : far_
        ? pp.bodyLo
        : pp.body
    : far2_ && pp.lo2
      ? pp.lo2
      : far_ && pp.lo
        ? pp.lo
        : pp;
  const faces = [],
    pj_ = v => pr3(v[0], v[1], v[2]),
    FD = [ch, 0, sh],
    RD = [px, 0, pz],
    SH = shadeBox;
  boxesTo(cr.cel ? body.concat(celebParts(cr)) : body, P, FD, RD, cam, pj_, SH, faces);
  if (pp.wheels) {
    cr.wrot = ((cr.wrot || 0) + clamp((cr.u || 0) / S / 60 / 0.16, -0.15, 0.15)) % (Math.PI * 2);
    const phI = ((Math.floor(cr.wrot / (Math.PI / 16)) % 8) + 8) % 8,
      st = cr.delta || 0,
      cs_ = Math.cos(st),
      sn_ = Math.sin(st);
    for (const W_ of pp.wheels) {
      const ph = W_.ph[phI];
      if (W_.front && Math.abs(st) > 0.01) {
        const wa = W_.a,
          wb = W_.b,
          PW = (a, b, h) => {
            const da = a - wa,
              db = b - wb;
            return P(wa + da * cs_ - db * sn_, wb + da * sn_ + db * cs_, h);
          };
        boxesTo(
          ph,
          PW,
          [ch * cs_ + px * sn_, 0, sh * cs_ + pz * sn_],
          [px * cs_ - ch * sn_, 0, pz * cs_ - sh * sn_],
          cam,
          pj_,
          SH,
          faces
        );
      } else boxesTo(ph, P, FD, RD, cam, pj_, SH, faces);
    }
  }
  if (!faces.length) return;
  faces.sort((a, b) => b[0] - a[0]);
  const pc = pr3(x, y0, z);
  items.push({ d: (pc ? pc[2] : faces[0][0]) - 0.6, k: 4, f: faces });
  /* lamp glows: headlights after dark, tail lamps when braking or after dark */
  {
    const night = currentTrack.amb < 0.6,
      sc_ = cr.def.sc || 1,
      A_ = cr.def.sh.len * sc_,
      W_ = cr.def.sh.wid * sc_,
      front = (cam[0] - x) * ch + (cam[2] - z) * sh > 0;
    const glow = (a, b, h, col, r) => {
      const q = P(a, b, h),
        pq = pr3(q[0], q[1], q[2]);
      if (pq && pq[2] > 0.3) items.push({ d: pq[2] - 0.7, k: 22, x: pq[0], y: pq[1], r: (r * FOC) / pq[2], c: col });
    };
    if (night && front) {
      const hl = (cr.def.sh.hood - 0.14) * sc_;
      for (const sd of [-1, 1]) glow(A_ + 0.03, sd * (W_ - 0.12 * sc_), hl, '255,240,200', 0.55);
    }
    if (!front && (night || cr.brkOn)) {
      for (const sd of [-1, 1])
        glow(
          -A_ - 0.03,
          sd * (W_ - 0.1 * sc_),
          0.33 * sc_,
          cr.brkOn ? '255,60,40' : '200,30,24',
          cr.brkOn ? 0.34 : 0.2
        );
    }
    if (!front && cr.revOn) glow(-A_ - 0.03, -(W_ - 0.2 * sc_), 0.33 * sc_, '250,250,236', 0.25);
  }
}
/* a bonnet torn off in a crash: it tumbles through the air, bounces and stays where it lands */
function hoodItems(f, items) {
  if (!f.rest) {
    f.t++;
    f.x += f.vx;
    f.y += f.vy;
    f.z += f.vz;
    f.vy -= 0.0055;
    f.rot += f.vr;
    const gy = hAt(f.x, f.z) + 0.02;
    if (f.y <= gy) {
      f.y = gy;
      if (f.vy < -0.03) {
        f.vy *= -0.32;
        f.vx *= 0.5;
        f.vz *= 0.5;
        f.vr *= 0.45;
      } else {
        f.vy = 0;
        f.vx *= 0.8;
        f.vz *= 0.8;
        f.vr *= 0.6;
        const k = Math.round(f.rot / Math.PI) * Math.PI;
        f.rot += (k - f.rot) * 0.25;
        if (Math.abs(f.vx) + Math.abs(f.vz) < 0.002 && Math.abs(k - f.rot) < 0.02) {
          f.rot = k;
          f.rest = 1;
        }
      }
    }
  }
  const ch = Math.cos(f.h),
    sh = Math.sin(f.h),
    px = -sh,
    pz = ch,
    co = Math.cos(f.rot),
    si = Math.sin(f.rot),
    hl = f.len / 2,
    V = [];
  for (const [a, b] of [
    [-hl, -f.wid],
    [hl, -f.wid],
    [hl, f.wid],
    [-hl, f.wid]
  ]) {
    const aa = a * co,
      hh = Math.abs(a * si) < 0.001 ? 0 : a * si;
    V.push([f.x + ch * aa + px * b, f.y + hh + 0.03, f.z + sh * aa + pz * b]);
  }
  const pp = V.map(v => pr3(v[0], v[1], v[2]));
  if (!pp.every(Boolean)) return;
  let n = nrm(crs(sub(V[1], V[0]), sub(V[3], V[0])));
  if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
  const d = (pp[0][2] + pp[1][2] + pp[2][2] + pp[3][2]) / 4,
    up = dot(n, sub(cam, V[0])) > 0;
  items.push({ d: d - 0.3, k: 4, f: [[d, pp, shadeBox(up ? f.col : f.col.map(v => v * 0.45), n, 0, d), V[0]]] });
}
function hull2(P) {
  P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
    lo = [],
    up = [];
  for (const p of P) {
    while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
    lo.push(p);
  }
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i];
    while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop();
    up.push(p);
  }
  lo.pop();
  up.pop();
  return lo.concat(up);
}
