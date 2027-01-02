/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Replay: the whole stage again, from TV cameras by the road */
/* ---------- replay: the whole stage again, from TV cameras by the road ---------- */
let REPLAY = null;
function startReplay(ret) {
  const Rp = REPLAY;
  Rp.ret = ret;
  Rp.f = 0;
  Rp.lf = null;
  Rp.spd = 1;
  Rp.cam = 0;
  Rp.camP = null;
  Rp.tv = null;
  fx.length = 0;
  fadeTo(() => {
    scr = 'replay';
    sel = 0;
  });
}
function replayApply(Rp, fi) {
  const F = Rp.rec.frames[fi];
  Rp.cars.forEach((c, i) => {
    const a = F.c[i];
    c.x = a[0];
    c.z = a[1];
    c.h = a[2];
    c.air = a[3] > -998;
    c.yc = c.air ? a[3] : null;
    c.bounce = a[4];
    c.vlat = a[5];
    c.r = a[6];
    c.u = a[7];
    c.delta = a[8];
    c.ax = a[9];
    c.spd = a[10];
    c.slipAmt = a[11];
    c.off = !!a[12];
    c.spin = !!a[13];
    c.brkOn = !!a[14];
    c.revOn = !!a[15];
    c.idx = a[17] | 0;
    c.thrOn = !!a[18];
    c.lim = !!a[19];
    c.cel = false;
    const pl = Rp.rec.parts[i];
    let pp = pl[0][1];
    for (const q of pl) if (q[0] <= fi) pp = q[1];
    c.parts = pp;
  });
}
function stepReplay() {
  const Rp = REPLAY;
  if (!Rp) return;
  const n = Rp.rec.frames.length;
  Rp.f += Rp.spd;
  if (Rp.f >= n - 1) {
    Rp.f = 0;
    Rp.camP = null;
    Rp.tv = null;
    fx.length = 0;
  }
  const fi = Math.floor(Rp.f);
  replayApply(Rp, fi);
  /* the bumps and crashes heard in the race, at the frames they happened on */ if (Rp.lf == null || fi < Rp.lf)
    Rp.lf = -1;
  if (Rp.rec.ev && Rp.camP) {
    const v = replayVol();
    for (const e of Rp.rec.ev)
      if (e[0] > Rp.lf && e[0] <= fi) {
        if (e[1]) sfxCrash(e[2] * v, e[3]);
        else sfxThump((e[2] || 0.08) * v);
      }
  }
  Rp.lf = fi;
  if (Rp.spd <= 1 || fr & 1)
    for (const c of Rp.cars) {
      spawnSnow(c);
      exFx(c, { phase: 'go', player: Rp.player });
    }
  for (let k = fx.length - 1; k >= 0; k--) {
    const q = fx[k];
    q.x += q.vx;
    q.y += q.vy;
    q.z += q.vz;
    q.vy -= q.smoke == 2 ? -0.00008 : q.smoke ? -0.0004 : 0.005;
    if (q.grow) q.s += q.grow;
    q.vx *= 0.97;
    q.vz *= 0.97;
    const gh = hAt(q.x, q.z);
    if (q.y < gh) {
      q.y = gh + 0.01;
      q.vx = q.vy = q.vz = 0;
      q.l -= 2;
    }
    if (--q.l <= 0) killFx(k);
  }
  const p = Rp.player,
    py = carY(p);
  let want,
    wantT = [p.x, py + 0.5, p.z],
    lp = 0.12;
  if (Rp.cam == 0) {
    let tv = Rp.tv;
    const ahead = k => {
      const a = roadIndex(k);
      return (p.x - roadX[a]) * roadDirX[a] + (p.z - roadZ[a]) * roadDirZ[a];
    };
    if (!tv || ahead(tv.k) > 9 || Math.hypot(p.x - tv.x, p.z - tv.z) > 60) {
      const k = roadIndex(p.idx + 38),
        sd = Math.floor(k / 38) & 1 ? 1 : -1,
        L = currentTrack.city ? 4.4 : 3.3,
        x = roadX[k] - roadDirZ[k] * sd * L,
        z = roadZ[k] + roadDirX[k] * sd * L;
      tv = Rp.tv = { k, x, z, y: hAt(x, z) + 2.2 + Math.random() * 1.5 };
      Rp.camP = null;
    }
    want = [tv.x, tv.y, tv.z];
    lp = 1;
  } else if (Rp.cam == 1) {
    const a = p.h + Math.PI;
    want = [p.x + Math.cos(a) * 5.5, py + 2.6, p.z + Math.sin(a) * 5.5];
    lp = 0.15;
  } else {
    const a = p.h + Math.PI + 0.6 + Math.sin(fr * 0.004) * 0.5;
    want = [p.x + Math.cos(a) * 10, py + 8.5, p.z + Math.sin(a) * 10];
    lp = 0.06;
  }
  if (!Rp.camP) {
    Rp.camP = want.slice();
    Rp.camT = wantT.slice();
  }
  for (let k = 0; k < 3; k++) {
    Rp.camP[k] += (want[k] - Rp.camP[k]) * lp;
    Rp.camT[k] += (wantT[k] - Rp.camT[k]) * 0.3;
  }
  Rp.camP[1] = Math.max(Rp.camP[1], hAt(Rp.camP[0], Rp.camP[2]) + 0.8);
}
/* how loud the car sounds in the replay: full from the chase camera, quieter from a TV camera far down the road */
function replayVol() {
  const Rp = REPLAY,
    p = Rp.player,
    c = Rp.camP;
  return clamp(1.25 - Math.hypot(c[0] - p.x, c[1] - carY(p), c[2] - p.z) / 45, 0.3, 1);
}
function drawReplay() {
  const Rp = REPLAY;
  if (!Rp || !Rp.camP) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, LW, LH);
    return;
  }
  HIDECAR = null;
  FOGOV = null;
  renderWorld(Rp.camP, Rp.camT, Rp.cars, Rp.player, 0, FLAKES);
  if (currentWeather.th) wxFlash(true);
  uiT();
  g.fillStyle = 'rgba(4,7,14,.6)';
  g.fillRect(0, 0, LW, 11);
  g.fillRect(0, LH - 11, LW, 11);
  if ((fr >> 5) & 1) {
    g.fillStyle = '#ff3020';
    g.beginPath();
    g.arc(7, 5.5, 2.6, 0, TAU);
    g.fill();
  }
  txt('REPLAY', 13, 8, PAL.txt, 7);
  const F = Rp.rec.frames[Math.floor(Rp.f)];
  if (F) txt(fmt(F.t), LW / 2, 8, '#eef2f8', 8, 'center');
  txt(
    ['TV CAMERAS', 'CHASE', 'HELICOPTER'][Rp.cam] + (Rp.spd != 1 ? '  x' + Rp.spd : ''),
    LW - 4,
    8,
    PAL.warm,
    6.5,
    'right'
  );
  txt('ENTER EXIT · C CAMERA · ← → SPEED · ↑ RESTART', LW / 2, LH - 3.5, PAL.lab, 5.5, 'center');
  hot(0, 0, LW, LH, { click: () => SCREENS.replay.key('esc') });
}
function pauseMenu() {
  g.fillStyle = 'rgba(2,4,8,.6)';
  g.fillRect(0, 0, LW, LH);
  panel(110, 64, 100, 82, 'PAUSED');
  pauseOpts().forEach((s, i) => {
    const y = 90 + i * 13;
    selRow(116, y - 9, 88, 12, sel == i);
    hot(116, y - 9, 88, 12, { i, act: 1 });
    txt(s, LW / 2, y, sel == i ? PAL.txt : PAL.dim, 7, 'center');
  });
}
function drawWS() {
  if (WS.cr && WS.cr.length) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const c of WS.cr) {
      g.strokeStyle = 'rgba(10,14,24,.35)';
      g.lineWidth = 0.9;
      for (const pl of c.L) {
        g.beginPath();
        pl.forEach((q, i) => (i ? g.lineTo(q[0] + 0.4, q[1] + 0.4) : g.moveTo(q[0] + 0.4, q[1] + 0.4)));
        g.stroke();
      }
      g.strokeStyle = 'rgba(236,242,252,.62)';
      g.lineWidth = 0.45;
      for (const pl of c.L) {
        g.beginPath();
        pl.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
        g.stroke();
      }
      if (c.long) continue;
      g.fillStyle = 'rgba(236,242,252,.35)';
      g.beginPath();
      g.arc(c.x, c.y, 2.4, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.fillRect(c.x - 0.7, c.y - 0.7, 1.4, 1.4);
    }
    g.restore();
  }
  for (const q of WS.d) {
    if (q.k == 0) {
      g.fillStyle = 'rgba(190,206,228,.32)';
      g.beginPath();
      g.arc(q.x, q.y, q.s, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.fillRect(q.x - q.s * 0.45, q.y - q.s * 0.55, 0.8, 0.8);
    } else if (q.k == 1) {
      g.fillStyle = 'rgba(246,249,255,' + (0.85 * q.a).toFixed(2) + ')';
      g.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s);
    } else {
      g.fillStyle = 'rgba(' + q.c[0] + ',' + q.c[1] + ',' + q.c[2] + ',' + q.a.toFixed(2) + ')';
      g.beginPath();
      g.arc(q.x, q.y, q.s, 0, TAU);
      g.fill();
    }
  }
  const a = WS.wa;
  g.strokeStyle = '#0b0b0d';
  g.lineCap = 'round';
  for (const [px, py] of WP) {
    const ex = px + Math.cos(a) * WL,
      ey = py - Math.sin(a) * WL;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(px + Math.cos(a) * WL * 0.18, py - Math.sin(a) * WL * 0.18);
    g.lineTo(ex, ey);
    g.stroke();
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + Math.cos(a) * WL * 0.6, py - Math.sin(a) * WL * 0.6 + 2.5);
    g.stroke();
  }
  g.lineCap = 'butt';
}
function drawMirror(x, y, w, h, sx, sy, sw, sh, side) {
  g.fillStyle = '#0c0d10';
  g.beginPath();
  if (g.roundRect) g.roundRect(x - 1.8, y - 1.8, w + 3.6, h + 3.6, side ? 4 : 2.5);
  else g.rect(x - 1.8, y - 1.8, w + 3.6, h + 3.6);
  g.fill();
  if (side) {
    g.fillStyle = '#0c0d10';
    g.fillRect(side == 1 ? x + w - 1 : x - 5, y + h * 0.45, 6, 4);
  }
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  if (MIR.ok) {
    g.translate(x + w, y);
    g.scale(-1, 1);
    g.drawImage(MC, sx * pxScale, sy * pxScale, sw * pxScale, sh * pxScale, 0, 0, w, h);
    uiT();
  } else {
    g.fillStyle = rgbs(...currentTrack.fog);
    g.fillRect(x, y, w, h);
  }
  if (side) {
    g.fillStyle = '#24262c';
    g.fillRect(side == 1 ? x + w - 3.2 : x, y, 3.2, h);
  }
  g.fillStyle = 'rgba(210,225,255,.10)';
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w * 0.55, y);
  g.lineTo(x + w * 0.3, y + h);
  g.lineTo(x, y + h);
  g.closePath();
  g.fill();
  g.restore();
  g.strokeStyle = '#2a2c34';
  g.lineWidth = 0.8;
  g.strokeRect(x - 0.4, y - 0.4, w + 0.8, h + 0.8);
}
/* cockpit dashboards, each loosely modelled on the real car's instruments */
const DASH_DEF = {
  t: 'twin',
  panel: '#202127',
  hood: '#18191e',
  face: '#14161b',
  tick: '#d8dce4',
  ndl: '#ff8a30',
  lab: '#8a90a0',
  spd: 200,
  wheel: { n: 3, rim: '#101114', sp: '#16171b', hub: '#22232a', mark: '#d8b030' }
};
const DASH = {
  ladja: {
    t: 'twin',
    panel: '#5a4630',
    hood: '#3e3022',
    trim: '#8a7656',
    face: '#0e0e0d',
    tick: '#ece6d4',
    ndl: '#f4f0e6',
    lab: '#9a9484',
    spd: 180,
    wheel: { n: 2, rim: '#151413', sp: '#1b1a18', hub: '#262422', w: 5 }
  },
  skodja: {
    t: 'rect',
    panel: '#24201c',
    trim: 'wood',
    hood: '#1a1714',
    face: '#12100e',
    tick: '#eadcb4',
    ndl: '#ff9020',
    lab: '#9a8c70',
    spd: 160,
    wheel: { n: 2, rim: '#181614', sp: '#1e1b18', hub: '#2a2622', w: 5 }
  },
  moskvits: {
    t: 'ribbon',
    panel: '#5a2620',
    hood: '#3a1814',
    trim: '#b8b0a0',
    face: '#0f0e0c',
    tick: '#e8e2cc',
    ndl: '#ff6a20',
    lab: '#9a9070',
    spd: 160,
    wheel: { n: 2, rim: '#1a1816', sp: '#221f1b', hub: '#3a352e', w: 5 }
  },
  sappo: {
    t: 'twin',
    panel: '#2a3a30',
    hood: '#1c2820',
    trim: '#5a6a58',
    face: '#0b0f0c',
    tick: '#9ee09a',
    ndl: '#ff8a30',
    lab: '#5e8a5c',
    spd: 180,
    wheel: { n: 2, rim: '#0f0f10', sp: '#161617', hub: '#202022', w: 4 }
  },
  nivva: {
    t: 'rect',
    panel: '#1e1f21',
    hood: '#151618',
    face: '#0d0e10',
    tick: '#e4e8ee',
    ndl: '#ff7a28',
    lab: '#8a90a0',
    spd: 160,
    aux: 2,
    wheel: { n: 2, rim: '#141516', sp: '#1a1b1d', hub: '#27282c', w: 6 }
  },
  minni: {
    t: 'center',
    panel: '#2c3038',
    trim: 'wood',
    hood: '#22252c',
    face: '#0c0c0c',
    tick: '#f0f0f0',
    ndl: '#f0f0f0',
    lab: '#9aa0aa',
    spd: 200,
    wheel: { n: 3, rim: '#6a3e1e', sp: '#c8ccd4', hub: '#1a1a1a', w: 4 }
  },
  opal: {
    t: 'twin',
    panel: '#1a1a1c',
    hood: '#121214',
    face: '#0c0c0e',
    tick: '#f2f2f2',
    ndl: '#ff8a30',
    lab: '#8a8f9a',
    spd: 220,
    aux: 3,
    wheel: { n: 4, rim: '#111', sp: '#1a1a1c', hub: '#2a2a2e' }
  },
  fjord: {
    t: 'twin',
    panel: '#19191b',
    hood: '#111113',
    face: '#0c0c0d',
    tick: '#eef0f4',
    ndl: '#ff6a20',
    lab: '#8a8f9a',
    spd: 200,
    aux: 2,
    wheel: { n: 3, rim: '#121214', sp: '#1a1a1c', hub: '#26262a' }
  },
  volva: {
    t: 'rect',
    panel: '#3a2c22',
    hood: '#2a2018',
    trim: 'wood',
    face: '#101114',
    tick: '#f0f2f6',
    ndl: '#ff8a30',
    lab: '#8a90a0',
    spd: 200,
    aux: 1,
    boost: 1,
    wheel: { n: 4, rim: '#16171a', sp: '#1e1f22', hub: '#2c2d31' }
  },
  bmv: {
    t: 'twin',
    panel: '#1a1a1c',
    hood: '#121214',
    face: '#0c0c0e',
    tick: '#f2f2f2',
    ndl: '#ff5a20',
    lab: '#c04030',
    spd: 220,
    aux: 1,
    boost: 1,
    wheel: { n: 3, rim: '#141416', sp: '#1c1c1f', hub: '#2a2a2e', mark: '#c04030' }
  },
  alfa: {
    t: 'tachC',
    panel: '#1a1918',
    trim: 'wood',
    hood: '#121110',
    face: '#0c0c0c',
    tick: '#f2f0ea',
    ndl: '#ff7a20',
    lab: '#8a8a86',
    spd: 240,
    aux: 3,
    wheel: { n: 3, rim: '#3a2a1e', sp: '#9aa0aa', hub: '#1a1a1a' }
  },
  subaroo: {
    t: 'digital',
    panel: '#1c1d22',
    hood: '#141519',
    led: '#ffa030',
    lab: '#9a7a50',
    spd: 200,
    wheel: { n: 4, rim: '#141519', sp: '#1c1d22', hub: '#2a2b31' }
  },
  saap: {
    t: 'twin',
    panel: '#141516',
    trim: '#2a3a5a',
    hood: '#0d0e0f',
    face: '#080b09',
    tick: '#8ee08a',
    ndl: '#ff8a30',
    lab: '#4e7a4c',
    spd: 220,
    aux: 1,
    boost: 1,
    wheel: { n: 4, rim: '#0e0e0f', sp: '#151516', hub: '#1f1f21' }
  },
  toyoda: {
    t: 'twin',
    panel: '#1d1e22',
    trim: '#8a1a1a',
    hood: '#15161a',
    face: '#e6e4dc',
    tick: '#16171a',
    ndl: '#e03020',
    lab: '#55565c',
    spd: 240,
    aux: 2,
    wheel: { n: 3, rim: '#121316', sp: '#1c1d21', hub: '#2a2b30' }
  },
  mitsu: {
    t: 'tachC',
    panel: '#1b1c20',
    hood: '#131418',
    face: '#eeeeea',
    tick: '#141416',
    ndl: '#d82020',
    lab: '#55565c',
    spd: 260,
    aux: 2,
    wheel: { n: 3, rim: '#0f0f11', sp: '#18181b', hub: '#24242a', mark: '#d82020' }
  },
  nissen: {
    t: 'tachC',
    panel: '#1c1c1e',
    hood: '#141416',
    face: '#0d0d0f',
    tick: '#f2f2f2',
    ndl: '#ff8a30',
    lab: '#8a8f9a',
    spd: 220,
    aux: 2,
    wheel: { n: 3, rim: '#111113', sp: '#1a1a1c', hub: '#28282c' }
  },
  audit: {
    t: 'digital',
    panel: '#1a1b1e',
    hood: '#121316',
    led: '#4af06a',
    lab: '#4a8a5a',
    spd: 260,
    wheel: { n: 4, rim: '#111215', sp: '#1a1b1e', hub: '#2a2b30' }
  },
  peugoat: {
    t: 'race',
    panel: '#2e3036',
    hood: '#24262b',
    face: '#f2f2ee',
    tick: '#141416',
    ndl: '#e02020',
    lab: '#55565c',
    wheel: { n: 3, rim: '#101012', sp: '#1c1c20', hub: '#2a2a30', mark: '#f0c020' }
  },
  lancha: {
    t: 'race',
    panel: '#1a1b1f',
    hood: '#111216',
    face: '#0c0c0e',
    tick: '#f0c020',
    ndl: '#ff4020',
    lab: '#9a8a50',
    wheel: { n: 3, rim: '#0f0f11', sp: '#1a1a1d', hub: '#25252a', mark: '#f0c020' }
  },
  fort: {
    t: 'race',
    panel: '#202226',
    hood: '#17181c',
    face: '#f4f4f0',
    tick: '#141416',
    ndl: '#1a4ad8',
    lab: '#55565c',
    wheel: { n: 4, rim: '#101012', sp: '#1a1a1e', hub: '#2a2a30', mark: '#e8e8e8' }
  }
};
function dialG(cx, cy, r, v, max, lab, D, o) {
  o = o || {};
  g.fillStyle = '#08090b';
  g.beginPath();
  g.arc(cx, cy, r + 1.4, 0, TAU);
  g.fill();
  g.fillStyle = D.face;
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
  const A = f => Math.PI * 0.75 + f * Math.PI * 1.5;
  if (o.band) {
    g.strokeStyle = 'rgba(70,210,90,.85)';
    g.lineWidth = r * 0.16;
    g.beginPath();
    g.arc(cx, cy, r * 0.84, A(o.band[0]), A(o.band[1]));
    g.stroke();
  }
  if (o.red) {
    g.strokeStyle = '#c83224';
    g.lineWidth = r * 0.1;
    g.beginPath();
    g.arc(cx, cy, r * 0.88, A(o.red), A(1));
    g.stroke();
  }
  const nt = o.nt || 10;
  for (let i = 0; i <= nt; i++) {
    const a = A(i / nt);
    g.strokeStyle = D.tick;
    g.lineWidth = i % 2 ? 0.45 : 0.9;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74);
    g.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    g.stroke();
  }
  if (r >= 15 && o.nums)
    for (let i = 0; i <= o.nums.length - 1; i++) {
      const a = A(i / (o.nums.length - 1));
      txt(o.nums[i], cx + Math.cos(a) * r * 0.56, cy + Math.sin(a) * r * 0.56 + 1.3, D.tick, 3.6, 'center', 0);
    }
  const a = A(clamp(v / max, 0, 1));
  g.strokeStyle = D.ndl;
  g.lineWidth = r > 12 ? 1.2 : 0.8;
  g.beginPath();
  g.moveTo(cx - Math.cos(a) * r * 0.15, cy - Math.sin(a) * r * 0.15);
  g.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
  g.stroke();
  g.fillStyle = '#2a2a2e';
  g.beginPath();
  g.arc(cx, cy, Math.max(1.2, r * 0.1), 0, TAU);
  g.fill();
  if (lab) txt(lab, cx, cy + r * 0.5, D.lab, r > 12 ? 4.2 : 3.2, 'center', 0);
}
function auxRow(x, y, n, D, p, boost) {
  const vals = [0.55 + 0.05 * Math.sin(fr * 0.01), 0.62, 0.48];
  for (let i = 0; i < n; i++) {
    const isB = boost && i == 0,
      v = isB ? clamp(p.thrOn ? (p.u / p.vmax) * 1.2 : 0.1, 0, 1) : vals[i % 3];
    dialG(x + i * 15, y, 6, v, 1, isB ? 'BAR' : ['OIL', 'TEMP', 'FUEL'][i % 3], D, { nt: 4 });
  }
}
function cockpit(p) {
  drawWS();
  if (!WS.on) txt('WIPERS OFF', LW - 34, LH - 6, '#c86a50', 5, 'center', 0);
  const D = Object.assign({}, DASH_DEF, DASH[p.def.id] || {});
  /* in mph the dials end at the same top speed, in round tens */ if (OPT.mph)
    D.spd = Math.round((D.spd * 0.6214) / 10) * 10;
  const W = D.wheel,
    cnt = session && session.phase == 'count',
    ratio = clamp(p.u / p.vmax, 0, 1),
    gear = Math.min(5, 1 + Math.floor(ratio * 5)),
    rpm = cnt ? 1 + (p.lrpm || 0) * 7 : ratio >= 0.999 ? 7.2 : ((ratio * 5) % 1) * 5 + 2,
    kmh = p.spd * SPK(),
    bo = p.bounce * 40,
    st = p.delta / 0.55,
    band = cnt ? [(1 + 0.5 * 7) / 8, (1 + 0.82 * 7) / 8] : null,
    red = 0.9,
    shift = rpm > 7 || p.lim;
  g.fillStyle = '#16171c';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(LW, 0);
  g.lineTo(LW, 14);
  g.quadraticCurveTo(LW / 2, 6, 0, 14);
  g.closePath();
  g.fill();
  drawMirror(128, 15, 64, 13, 110, 146, 260, 53, 0);
  g.fillStyle = '#1b1c22';
  g.beginPath();
  g.moveTo(0, 8);
  g.lineTo(26, 8);
  g.lineTo(6, 150);
  g.lineTo(0, 150);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(LW, 8);
  g.lineTo(LW - 26, 8);
  g.lineTo(LW - 6, 150);
  g.lineTo(LW, 150);
  g.closePath();
  g.fill();
  /* side mirrors look back along the car's flank: about 2-24 degrees off straight behind, centred on the horizon so the road and the cars behind are in view */
  drawMirror(3, 98, 25, 15, 248, 118, 112, 67, 1);
  drawMirror(292, 98, 25, 15, 120, 118, 112, 67, 2);
  g.save();
  g.translate(0, bo);
  g.fillStyle = D.panel;
  g.beginPath();
  g.moveTo(0, 148);
  g.quadraticCurveTo(LW / 2, 128, LW, 148);
  g.lineTo(LW, LH + 10);
  g.lineTo(0, LH + 10);
  g.closePath();
  g.fill();
  if (D.trim) {
    /* fascia strip across the dash: wood veneer or a coloured trim */ const fas = () => {
      g.beginPath();
      g.moveTo(0, 148);
      g.quadraticCurveTo(LW / 2, 128, LW, 148);
      g.lineTo(LW, 159);
      g.quadraticCurveTo(LW / 2, 139, 0, 159);
      g.closePath();
    };
    if (D.trim == 'wood') {
      const wg = g.createLinearGradient(0, 130, 0, 159);
      wg.addColorStop(0, '#8a5630');
      wg.addColorStop(0.5, '#6e4022');
      wg.addColorStop(1, '#4e2c16');
      g.fillStyle = wg;
      fas();
      g.fill();
      g.save();
      fas();
      g.clip();
      g.lineWidth = 0.5;
      for (let i = 0; i < 9; i++) {
        g.strokeStyle = i % 3 ? 'rgba(40,20,8,.35)' : 'rgba(190,130,80,.25)';
        const o = i * 1.3,
          wv = Math.sin(i * 2.1) * 3;
        g.beginPath();
        g.moveTo(0, 147 + o);
        g.bezierCurveTo(90, 133 + o + wv, 230, 133 + o - wv, LW, 147 + o);
        g.stroke();
      }
      g.strokeStyle = 'rgba(40,20,8,.4)';
      for (const kx of [70, 236]) {
        g.beginPath();
        g.ellipse(kx, 145 - Math.abs(kx - 160) * 0.05, 6, 1.4, 0, 0, TAU);
        g.stroke();
      }
      g.restore();
    } else {
      g.fillStyle = D.trim;
      fas();
      g.fill();
    }
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(0, 159);
    g.quadraticCurveTo(LW / 2, 139, LW, 159);
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,.08)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(0, 148);
  g.quadraticCurveTo(LW / 2, 128, LW, 148);
  g.stroke();
  const hood = (x0, x1, y0) => {
    g.fillStyle = D.hood;
    g.beginPath();
    g.moveTo(x0 - 4, y0 + 30);
    g.lineTo(x0, y0 + 2);
    g.quadraticCurveTo((x0 + x1) / 2, y0 - 6, x1, y0 + 2);
    g.lineTo(x1 + 4, y0 + 30);
    g.closePath();
    g.fill();
  };
  const tachO = { band, red, nums: ['0', '1', '2', '3', '4', '5', '6', '7', '8'], nt: 16 },
    spdO = { nums: null, nt: 10 };
  if (D.t == 'twin') {
    hood(112, 208, 138);
    dialG(134, 160, 17, kmh, D.spd, SPL(), D, spdO);
    dialG(186, 160, 17, rpm, 8, 'RPM', D, tachO);
    g.fillStyle = '#0b0c0f';
    g.fillRect(153, 166, 14, 10);
    txt(String(gear), 160, 174, '#ffb050', 8, 'center', 0);
    txt(String(Math.round(kmh)), 160, 152, '#ffb050', 6, 'center', 0);
    if (D.aux) auxRow(222, 160, D.aux, D, p, D.boost);
  } else if (D.t == 'tachC') {
    hood(116, 204, 136);
    dialG(160, 156, 21, rpm, 8, 'RPM', D, tachO);
    dialG(128, 166, 12, kmh, D.spd, SPL(), D, spdO);
    g.fillStyle = '#0b0c0f';
    g.fillRect(184, 160, 14, 10);
    txt(String(gear), 191, 168, '#ffb050', 7, 'center', 0);
    if (D.aux) auxRow(222, 160, D.aux, D, p, D.boost);
  } else if (D.t == 'race') {
    hood(124, 196, 136);
    g.fillStyle = shift && (fr >> 1) & 1 ? '#ff3020' : '#3a1210';
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(148 + i * 6, 134, 1.6, 0, TAU);
      g.fill();
    }
    dialG(160, 156, 21, rpm, 8, 'RPM', D, tachO);
    g.fillStyle = '#0a0b0d';
    g.fillRect(126, 160, 18, 10);
    txt(String(Math.round(kmh)), 135, 168, '#ff5030', 6, 'center', 0);
    g.fillStyle = '#0a0b0d';
    g.fillRect(176, 160, 12, 10);
    txt(String(gear), 182, 168, '#ff5030', 7, 'center', 0);
    g.fillStyle = '#3a3d44';
    g.fillRect(212, 150, 54, 24);
    g.strokeStyle = '#55585f';
    g.lineWidth = 0.6;
    g.strokeRect(212.5, 150.5, 53, 23);
    for (let i = 0; i < 6; i++) {
      const x = 218 + (i % 3) * 16,
        y = 156 + ((i / 3) | 0) * 10;
      g.fillStyle = '#16171a';
      g.fillRect(x, y, 8, 5);
      g.fillStyle = i == 0 ? '#d02020' : '#c8ccd4';
      g.fillRect(x + 2 + (i % 2 ? 3 : 0), y + 1, 2, 3);
    }
  } else if (D.t == 'center') {
    g.fillStyle = D.hood;
    g.beginPath();
    g.ellipse(214, 158, 24, 22, 0, 0, TAU);
    g.fill();
    dialG(214, 158, 19, kmh, D.spd, SPL(), D, { nt: 10 });
    dialG(244, 164, 8, rpm, 8, 'RPM', D, { band, red, nt: 8 });
    dialG(184, 166, 8, rpm, 8, '', D, { nt: 4 });
    g.fillStyle = '#0b0c0f';
    g.fillRect(207, 166, 14, 8);
    txt(String(gear), 214, 173, '#ffb050', 6.5, 'center', 0);
  } else if (D.t == 'rect') {
    hood(110, 210, 140);
    g.fillStyle = '#0a0b0d';
    g.fillRect(114, 145, 92, 30);
    g.fillStyle = D.face;
    g.fillRect(116, 147, 88, 26);
    dialG(136, 160, 12, kmh, D.spd, SPL(), D, spdO);
    dialG(184, 160, 12, rpm, 8, 'RPM', D, { band, red, nt: 8 });
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#2a6a2a', '#6a5a1a', '#6a2a1a', '#1a3a6a'][i];
      g.fillRect(152 + i * 4.5, 149, 3, 2);
    }
    g.fillStyle = '#0b0c0f';
    g.fillRect(153, 160, 14, 10);
    txt(String(gear), 160, 168, '#ffb050', 7, 'center', 0);
    if (D.aux) auxRow(224, 160, D.aux, D, p, D.boost);
  } else if (D.t == 'ribbon') {
    hood(108, 212, 140);
    g.fillStyle = '#0a0b0d';
    g.fillRect(112, 146, 96, 26);
    g.fillStyle = D.face;
    g.fillRect(114, 148, 92, 10);
    for (let i = 0; i <= 8; i++) {
      const x = 116 + i * 11;
      g.fillStyle = D.tick;
      g.fillRect(x, 148, 0.6, i % 2 ? 2 : 3);
      if (i % 2 == 0) txt(String(Math.round(i * (OPT.mph ? 12.5 : 20))), x, 157, D.lab, 3.4, 'center', 0);
    }
    g.fillStyle = D.ndl;
    g.fillRect(116, 151, clamp(kmh / (OPT.mph ? 100 : 160), 0, 1) * 88, 3);
    dialG(186, 166, 9, rpm, 8, 'RPM', D, { band, red, nt: 8 });
    g.fillStyle = '#0b0c0f';
    g.fillRect(128, 160, 14, 10);
    txt(String(gear), 135, 168, '#ffb050', 7, 'center', 0);
  } else if (D.t == 'digital') {
    hood(110, 210, 138);
    g.fillStyle = '#050607';
    g.fillRect(114, 143, 92, 32);
    g.strokeStyle = '#2a2c32';
    g.lineWidth = 0.6;
    g.strokeRect(114.5, 143.5, 91, 31);
    const n = 28;
    for (let i = 0; i < n; i++) {
      const f = i / n,
        on = f < rpm / 8,
        isB = band && f >= band[0] && f < band[1],
        isR = f >= red;
      g.fillStyle = on
        ? isR
          ? '#ff3a2a'
          : isB
            ? '#7aff8a'
            : D.led
        : isB
          ? 'rgba(90,220,110,.18)'
          : 'rgba(255,255,255,.05)';
      g.fillRect(117 + i * 3.1, 146 + (1 - f) * 3, 2.2, 5 + f * 3);
    }
    txt(String(Math.round(kmh)).padStart(3, ' '), 150, 170, D.led, 10, 'right', 0);
    txt(SPL(), 152, 170, D.lab, 4, 'left', 0);
    txt(String(gear), 196, 170, D.led, 10, 'center', 0);
    txt('RPM', 118, 163, D.lab, 3.6, 'left', 0);
  }
  if (p.lim && (fr >> 2) & 1) {
    g.fillStyle = '#ff4030';
    g.beginPath();
    g.arc(160, 140, 2, 0, TAU);
    g.fill();
  }
  const cx = 160,
    cy = 200,
    ns = W.n || 3;
  g.save();
  g.translate(cx, cy);
  g.rotate(st * 1.9);
  g.strokeStyle = W.rim;
  g.lineWidth = W.w || 7;
  g.beginPath();
  g.arc(0, 0, 44, 0, TAU);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.08)';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(0, 0, 46.5, 0, TAU);
  g.stroke();
  if (W.mark) {
    g.strokeStyle = W.mark;
    g.lineWidth = (W.w || 7) + 0.2;
    g.beginPath();
    g.arc(0, 0, 44, -Math.PI / 2 - 0.06, -Math.PI / 2 + 0.06);
    g.stroke();
  }
  g.fillStyle = W.sp;
  const spoke = a => {
    g.save();
    g.rotate(a);
    g.fillRect(-2.6, 0, 5.2, 44);
    g.restore();
  };
  const SA =
    ns == 2
      ? [Math.PI / 2 - 0.3, -Math.PI / 2 + 0.3]
      : ns == 3
        ? [Math.PI / 2, -Math.PI / 2, 0]
        : [Math.PI / 2 - 0.45, Math.PI / 2 + 0.45, -Math.PI / 2 + 0.45, -Math.PI / 2 - 0.45];
  for (const a of SA) spoke(a);
  g.fillStyle = W.hub;
  g.beginPath();
  g.arc(0, 0, 11, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.12)';
  g.beginPath();
  g.arc(0, 0, 4, 0, TAU);
  g.fill();
  g.restore();
  g.restore();
}
/* PS1-style 'now playing' tag, slides in for a few seconds when a song starts */
function nowPlaying(x, y) {
  if (!psNow || !musicOn || (mGenre != 'ps1' && mGenre != 'theme')) return;
  const a = fr - psNow.f;
  if (a > 330) return;
  const k = Math.min(1, a / 20, (330 - a) / 30),
    w = 50 + psNow.n.length * 3.7;
  g.save();
  g.globalAlpha = k;
  g.translate(-(1 - Math.min(1, a / 20)) * 40, 0);
  g.fillStyle = 'rgba(8,10,24,.75)';
  g.beginPath();
  g.moveTo(x, y - 8);
  g.lineTo(x + w, y - 8);
  g.lineTo(x + w - 5, y + 2);
  g.lineTo(x, y + 2);
  g.closePath();
  g.fill();
  g.fillStyle = '#e8402a';
  g.fillRect(x, y - 8, 2, 10);
  g.fillStyle = '#f0c840';
  g.fillRect(x + 2.5, y - 8, 1, 10);
  txt('NOW PLAYING', x + 6, y - 1.5, PAL.lab, 4.4);
  txt(psNow.n, x + 40, y - 1.2, '#fff0dc', 5.6);
  g.restore();
}
function hud() {
  const R = session,
    p = R.player,
    cp = camMode == 2 && R.phase != 'done';
  if (cp) cockpit(p);
  g.fillStyle = 'rgba(4,7,14,.6)';
  g.fillRect(0, 0, LW, 11);
  if (!cp) g.fillRect(0, LH - 16, LW, 16);
  const lapN = Math.min(R.laps, Math.max(1, p.laps + 1));
  if (isOpenRoad) {
    const pc = clamp(p.prog / R.finP, 0, 1);
    txt((R.mode == 'practice' ? 'PRACTICE  ' : '') + 'STAGE ' + Math.round(pc * 100) + '%', 4, 8, PAL.txt, 7);
    g.fillStyle = '#1c2640';
    g.fillRect(4, 12.5, 84, 2.5);
    g.fillStyle = PAL.warm;
    g.fillRect(4, 12.5, 84 * pc, 2.5);
  } else
    txt(
      R.test
        ? 'TEST AREA · LAP ' + (p.laps + 1)
        : R.mode == 'practice'
          ? 'PRACTICE · LAP ' + lapN
          : 'LAP ' + lapN + '/' + R.laps,
      4,
      8,
      PAL.txt,
      7
    );
  nowPlaying(4, 36);
  txt(
    fmt(p.fin != null ? p.fin : R.test ? (R.runup ? 0 : R.time - (p.lapStart || 0)) : R.time),
    LW / 2,
    8,
    p.fin != null && (fr >> 4) & 1 ? PAL.warm : '#eef2f8',
    8,
    'center'
  );
  /* top right: the place in a race, the world record on every stage and the test area, then your laps */
  {
    let ry = 8;
    const tp = R.test || R.ti >= 0 ? lbTop1(R.test ? LB_TEST : R.ti) : null;
    if (R.mode == 'race') {
      const ord = raceOrd(R.cars);
      txt('POS ' + (ord.indexOf(p) + 1) + '/' + R.cars.length, LW - 4, ry, PAL.txt, 7, 'right');
      ry += 11;
    }
    if (tp) {
      txt('WORLD #1 ' + fmt(tp.t), LW - 4, ry, PAL.warm, 7, 'right');
      ry += 11;
    }
    if (R.test && p.lapT.length) {
      txt('LAST ' + fmt(p.lapT[p.lapT.length - 1]), LW - 4, ry, PAL.txt, 6.5, 'right');
      ry += 9;
    }
    if (p.lapT.length) {
      const b = Math.min(...p.lapT);
      txt('BEST ' + fmt(b), LW - 4, ry, tp && b < tp.t ? PAL.grn : PAL.dim, 6.5, 'right');
      ry += 9;
    }
    R.hudY = ry;
  }
  const kmh = Math.round(p.spd * SPK()),
    ratio = clamp(p.u / p.vmax, 0, 1),
    gear = Math.min(5, 1 + Math.floor(ratio * 5)),
    cnt = R.phase == 'count',
    rev = cnt ? 0.15 + (p.lrpm || 0) * 0.85 : ratio >= 0.999 ? 1 : ((ratio * 5) % 1) * 0.85 + 0.15;
  if (!cp) {
    txt(String(kmh), 36, LH - 4, '#eef2f8', 11, 'right');
    txt(SPL(), 39, LH - 4, PAL.lab, 6);
    txt(String(gear), 72, LH - 4, PAL.warm, 10);
    for (let i = 0; i < 16; i++) {
      const on = i / 16 < rev,
        f = i / 16,
        band = cnt && f >= 0.56 && f < 0.84,
        red = cnt ? f >= 0.9 : i >= 13;
      g.fillStyle = on
        ? red
          ? p.lim && (fr >> 2) & 1
            ? '#ff6050'
            : PAL.red
          : band
            ? '#5ae06a'
            : '#c8d2e4'
        : band
          ? '#1d4a2a'
          : '#1c2640';
      g.fillRect(84 + i * 5, LH - 11, 4, 7);
    }
    if (p.lim) txt('LIMITER', 170, LH - 4, PAL.red, 6);
    txt(['CAM: HELICOPTER', 'CAM: CHASE', 'CAM: COCKPIT'][camMode], LW - 4, LH - 4, PAL.lab, 6, 'right');
  }
  if (p.stuckT > 150 && (fr >> 4) & 1)
    txt('STUCK? PRESS R TO GET BACK ON THE ROAD', LW / 2, 84, '#fff0d0', 8, 'center');
  {
    const [nr, gr] = R.test ? [0, 0] : startLights();
    if (nr || gr) {
      const x0 = LW / 2 - 34,
        y0 = 58;
      g.fillStyle = '#101114';
      g.fillRect(x0, y0, 68, 24);
      g.strokeStyle = '#3a3c44';
      g.lineWidth = 1;
      g.strokeRect(x0 + 0.5, y0 + 0.5, 67, 23);
      for (let i = 0; i < 3; i++) {
        const on = gr || i < nr,
          cx = x0 + 12 + i * 22,
          cy = y0 + 12;
        if (on) {
          g.fillStyle = gr ? 'rgba(90,255,110,.25)' : 'rgba(255,60,40,.25)';
          g.beginPath();
          g.arc(cx, cy, 10, 0, TAU);
          g.fill();
        }
        g.fillStyle = on ? (gr ? '#6aff80' : '#ff4030') : '#2a2b30';
        g.beginPath();
        g.arc(cx, cy, 7, 0, TAU);
        g.fill();
      }
    }
  }
  if (R.phase == 'go' && R.time < 1.2 && !R.test) txt('GO!', LW / 2, 72, '#eef2f8', 22, 'center');
  if (minimap) {
    const x0 = LW - 54,
      y0 = touchUI ? 30 : 136,
      w = 50,
      h = 42,
      M_ = minimap,
      sp = Math.max(M_.x1 - M_.x0, M_.z1 - M_.z0) || 1,
      sc = (Math.min(w, h) / sp) * 0.86,
      mx = x0 + w / 2 - ((M_.x0 + M_.x1) / 2) * sc,
      mz = y0 + h / 2 - ((M_.z0 + M_.z1) / 2) * sc,
      P_ = (x, z) => [mx + x * sc, mz + z * sc];
    g.fillStyle = 'rgba(6,10,20,.72)';
    g.fillRect(x0, y0, w, h);
    g.strokeStyle = '#3a4a6a';
    g.lineWidth = 0.8;
    g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
    g.lineJoin = 'round';
    g.strokeStyle = '#0c1020';
    g.lineWidth = 2.4;
    g.beginPath();
    M_.pts.forEach((q, i) => {
      const v = P_(q[0], q[1]);
      i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]);
    });
    g.stroke();
    g.strokeStyle = '#d8dce8';
    g.lineWidth = 1;
    g.stroke();
    g.lineJoin = 'miter';
    if (isOpenRoad) {
      const s0 = P_(roadX[startIndex], roadZ[startIndex]),
        f0 = P_(roadX[finishIndex], roadZ[finishIndex]);
      g.fillStyle = '#30c050';
      g.fillRect(s0[0] - 1.5, s0[1] - 1.5, 3, 3);
      for (let k = 0; k < 4; k++) {
        g.fillStyle = k % 3 ? '#fff' : '#111';
        g.fillRect(f0[0] - 2 + (k & 1) * 2, f0[1] - 2 + (k >> 1) * 2, 2, 2);
      }
    }
    for (const c_ of R.cars) {
      if (c_ === p) continue;
      const v = P_(c_.x, c_.z),
        cc = PAINTS[c_.look.pi][1];
      g.fillStyle = c_.dnf ? '#555' : rgbs(cc[0], cc[1], cc[2]);
      g.fillRect(v[0] - 1.4, v[1] - 1.4, 2.8, 2.8);
      g.strokeStyle = '#000';
      g.lineWidth = 0.4;
      g.strokeRect(v[0] - 1.4, v[1] - 1.4, 2.8, 2.8);
    }
    {
      const v = P_(p.x, p.z),
        ch = Math.cos(p.h),
        sh = Math.sin(p.h);
      g.fillStyle = (fr >> 3) & 1 ? '#ffe060' : '#ffffff';
      g.beginPath();
      g.moveTo(v[0] + ch * 3.6, v[1] + sh * 3.6);
      g.lineTo(v[0] - ch * 2.4 - sh * 2.2, v[1] - sh * 2.4 + ch * 2.2);
      g.lineTo(v[0] - ch * 2.4 + sh * 2.2, v[1] - sh * 2.4 - ch * 2.2);
      g.closePath();
      g.fill();
      g.strokeStyle = '#000';
      g.lineWidth = 0.5;
      g.stroke();
    }
  }
  noteSign(R, p);
  if (R.splitShow && R.splitShow.T > 0 && R.phase != 'done') {
    const S_ = R.splitShow;
    S_.T--;
    const x0 = LW - 96,
      y0 = Math.max(26, (R.hudY || 0) + 2);
    g.fillStyle = 'rgba(4,7,14,.72)';
    g.fillRect(x0, y0, 92, 12 + (S_.db != null ? 9 : 0) + (S_.dm != null ? 9 : 0));
    g.fillStyle = PAL.warm;
    g.fillRect(x0, y0, 92, 1);
    txt('SPLIT ' + (S_.i + 1) + '   ' + fmt(S_.t), x0 + 4, y0 + 8, PAL.txt, 6);
    const sg = d => (d < 0 ? '-' : '+') + Math.abs(d).toFixed(2);
    let yy = y0 + 17;
    if (S_.db != null) {
      txt('YOUR BEST', x0 + 4, yy, PAL.lab, 5.5);
      txt(sg(S_.db), x0 + 88, yy, S_.db < 0 ? PAL.grn : PAL.red, 6.5, 'right');
      yy += 9;
    }
    if (S_.dm != null) {
      txt('WORLD #1', x0 + 4, yy, PAL.lab, 5.5);
      txt(sg(S_.dm), x0 + 88, yy, S_.dm < 0 ? PAL.grn : PAL.red, 6.5, 'right');
    }
  }
  if (R.msgT > 0 && R.phase != 'done') {
    txt(R.msg, LW / 2, 36, '#eef2f8', 9, 'center');
    if (R.msg2) txt(R.msg2, LW / 2, 48, PAL.warm, 8, 'center');
  }
  /* a world record lap on the test area */ if (R.wrT > 0) {
    R.wrT--;
    drawWRBanner(LW / 2, 64, 300 - R.wrT);
  }
  if (R.phase != 'done' && p.fin == null && p.wrong > 60 && (fr >> 4) & 1)
    txt('WRONG WAY', LW / 2, 70, PAL.red, 10, 'center');
  if (R.phase == 'done') {
    finishPanel(R, p);
    hot(0, 0, LW, LH, { click: skipFinish });
  }
}
/* the finish line show can be cut short */
function skipFinish() {
  const R = session;
  if (!R || R.phase != 'done' || R.doneT < 30 || fade) return;
  R.doneT = -1e9;
  fadeTo(() => finishSession(false));
}
/* big stopped clock at the finish, compared with your previous best and the stage record */
function finishPanel(R, p) {
  const t = R.doneT,
    tm = p.fin;
  if (tm == null) {
    txt('FINISHED', LW / 2, 46, '#eef2f8', 16, 'center');
    return;
  }
  /* the world record as it stood at the finish: a validated new record must not compare the run with itself */ if (
    R.tp0 === undefined
  )
    R.tp0 = lbTop1(R.ti);
  const tp = R.tp0,
    pb = save.best[R.ti],
    k = Math.min(1, t / 14),
    w = 190,
    h = 86,
    x0 = LW / 2 - w / 2,
    y0 = 24;
  g.save();
  g.globalAlpha = k;
  g.fillStyle = 'rgba(4,7,14,.78)';
  g.fillRect(x0, y0, w, h);
  g.fillStyle = PAL.warm;
  g.fillRect(x0, y0, w, 1.5);
  g.fillRect(x0, y0 + h - 1.5, w, 1.5);
  txt('FINISH', LW / 2, y0 + 11, PAL.lab, 7, 'center');
  const sc = 1 + Math.max(0, 1 - t / 10) * 0.6;
  g.save();
  g.translate(LW / 2, y0 + 38);
  g.scale(sc, sc);
  txt(fmt(tm), 0, 0, t < 40 && (t >> 3) & 1 ? '#ffffff' : PAL.warm, 24, 'center');
  g.restore();
  const row = (i, lab, ref, y) => {
    if (t < 26 + i * 16) return;
    const d = ref == null ? null : tm - ref,
      c = d == null ? PAL.dim : d < 0 ? PAL.grn : d == 0 ? PAL.txt : PAL.red;
    txt(lab, x0 + 10, y, PAL.lab, 6.5);
    txt(ref == null ? '-:--.--' : fmt(ref), x0 + 128, y, PAL.txt, 6.5, 'right');
    txt(d == null ? 'FIRST RUN' : (d < 0 ? '-' : '+') + Math.abs(d).toFixed(2), x0 + w - 10, y, c, 7, 'right');
  };
  row(0, 'YOUR BEST', pb || null, y0 + 58);
  if (tp) row(1, 'WORLD RECORD', tp.t, y0 + 70);
  if (t > 64) {
    const J = lbJudge(R.ti, tm),
      nb = !pb || tm < pb,
      V = typeof LBV != 'undefined' && LBV[R.ti],
      mv = V && V.t === tm && !!save.lbName;
    /* a time sent under a name is a world record only once the server has replayed it; until then the validation shows */
    if (mv && V.st != 'ok') {
      drawLbv(V, LW / 2, y0 + h + 10, J.wr);
      g.restore();
      return;
    }
    if (mv ? V.wr : J.wr) {
      if (!R.wrFan) {
        R.wrFan = 1;
        if (typeof sfxFanfare == 'function') sfxFanfare();
      }
      g.restore();
      drawWRBanner(LW / 2, y0 + h + 18, t);
      return;
    }
    const m = nb ? 'NEW PERSONAL BEST!' : '';
    if (m && (t < 80 || (t >> 4) & 1)) txt(m, LW / 2, y0 + h + 10, PAL.warm, 8, 'center');
  }
  g.restore();
}
