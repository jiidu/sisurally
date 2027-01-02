/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Garage: the room and everything in it, the car wash, the trophy cabinet and the exhaust */
/* ---------- garage scene ---------- */
const GRR = rng(99),
  KNOTS = [],
  OIL = [];
for (let i = 0; i < 34; i++) KNOTS.push([(GRR() * 320) | 0, (GRR() * 120) | 0]);
for (let i = 0; i < 9; i++) OIL.push([124 + GRR() * 180, 138 + GRR() * 52, 5 + GRR() * 14, 1.5 + GRR() * 3.5]);
function sign(x, y, w, h, bg, bd, lines, col, sz) {
  g.fillStyle = bd;
  g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = bg;
  g.fillRect(x, y, w, h);
  const lh = sz + 1.5,
    y0 = y + h / 2 - (lines.length * lh) / 2 + sz * 0.82;
  lines.forEach((l, i) => txt(l, x + w / 2, y0 + i * lh, col, sz, 'center', 0));
  g.fillStyle = '#8a8a86';
  g.fillRect(x + 1.5, y + 1.5, 1, 1);
  g.fillRect(x + w - 2.5, y + 1.5, 1, 1);
}
let garageParts = null,
  garageOpen = null,
  garageKey = '';
let garageWC = {},
  garageWRot = 0,
  garageTrav = 0;
/* the car drives in along a straight line from the left edge (world +x is screen left) and backs out the same way */
const GARAGE_IN = [8.5, 0.2],
  GARAGE_PARK = [1.05, 0.2];
/* ---- exhaust smoke and flames of the car in the garage, while its engine runs (GREV) ---- */
const garageFx = [];
function garagePipe() {
  const end = exhaustEnd(curDef()),
    th = Math.PI + carRot,
    co = Math.cos(th),
    si = Math.sin(th);
  return {
    co,
    si,
    x: GARAGE_PARK[0] - end.back * co - end.side * si,
    y: end.up,
    z: GARAGE_PARK[1] - end.back * si + end.side * co
  };
}
function stepGarageExhaust() {
  if (scr != 'garage') {
    garageFx.length = 0;
    return;
  }
  if (GREV.on) emitGarageExhaust();
  for (let k = garageFx.length - 1; k >= 0; k--) {
    const q = garageFx[k];
    q.x += q.vx;
    q.y += q.vy;
    q.z += q.vz;
    q.vx *= 0.96;
    q.vz *= 0.96;
    q.s += q.grow;
    if (--q.l <= 0) garageFx.splice(k, 1);
  }
}
function emitGarageExhaust() {
  const pipe = garagePipe(),
    revs = GREV.rpm,
    spread = () => (Math.random() - 0.5) * 0.006;
  if (Math.random() < 0.2 + 0.7 * revs) {
    const push = 0.008 + revs * 0.02;
    garageFx.push({
      x: pipe.x,
      y: pipe.y,
      z: pipe.z,
      vx: -pipe.co * push + spread(),
      vy: 0.002 + Math.random() * 0.003,
      vz: -pipe.si * push + spread(),
      l: 40 + Math.random() * 30 + revs * 20,
      s: 0.04 + Math.random() * 0.03 + revs * 0.04,
      grow: 0.002 + revs * 0.001,
      c: '168,170,178'
    });
  }
  if (GREV.bang) {
    for (let i = 0; i < 4 + GREV.bang * 6; i++) {
      const back = 0.03 + Math.random() * 0.25 * GREV.bang;
      garageFx.push({
        x: pipe.x - pipe.co * back,
        y: pipe.y + (Math.random() - 0.5) * 0.05,
        z: pipe.z - pipe.si * back,
        vx: -pipe.co * 0.02 * Math.random(),
        vy: 0.002,
        vz: -pipe.si * 0.02 * Math.random(),
        l: 4 + Math.random() * 6,
        s: 0.04 + Math.random() * 0.04 + GREV.bang * 0.05,
        grow: 0,
        c: FLAME_COLORS[i % FLAME_COLORS.length].join(),
        hot: true
      });
    }
    GREV.bang = 0;
  }
}
/* true when the tail of the car points away, so that the car hides the pipe */
function garageExhaustBehind(pj) {
  const pipe = garagePipe();
  return pj([pipe.x, pipe.y, pipe.z])[2] > pj([GARAGE_PARK[0], pipe.y, GARAGE_PARK[1]])[2];
}
function drawGarageExhaust(pj, scale) {
  for (const q of garageFx) {
    const [x, y, depth] = pj([q.x, q.y, q.z]),
      size = (q.s * scale) / depth;
    g.fillStyle = 'rgba(' + q.c + ',' + (q.hot ? 0.95 : Math.min(0.32, q.l / 90)).toFixed(2) + ')';
    g.fillRect(x - size / 2, y - size / 2, size, size);
  }
}
/* paint shop preview: the car floats in the air and slowly turns; drag to turn it by hand */
let paintRot = 2.6,
  paintHold = -999;
function drawPaintCar() {
  if (!mDrag && fr - paintHold > 120) paintRot += 0.012;
  const X = 240,
    Y = 104,
    sc = 240,
    bob = Math.sin(fr * 0.04) * 2.2,
    o = showPj(0, 0, sc)([0, 0, 0]);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gl = g.createRadialGradient(X, Y + 8, 2, X, Y + 8, 60);
  gl.addColorStop(0, 'rgba(255,220,160,.16)');
  gl.addColorStop(1, 'rgba(255,220,160,0)');
  g.fillStyle = gl;
  g.fillRect(X - 60, Y - 50, 120, 110);
  g.restore();
  drawShowCar(X - o[0], Y + bob - o[1], sc, paintRot, garageParts, 1, 0, 0, 0, null, 0);
} /* GARAGE_PARK: where the car stops, mid-garage */
function drawGarage(lookOv) {
  garLk = lookOv || null;
  const look = Object.assign({}, lookOv || curOwn().look, { spon: save.sponsors || [] });
  if (lookOv && look.rust && look.pi !== curOwn().look.pi) look.rust = 0;
  const od = curOwn().dirt,
    dl = od && od.v > 0.03 ? { v: Math.min(1, Math.ceil(od.v * 6) / 6), s: od.s } : null,
    key = save.car + JSON.stringify(curOwn().parts) + JSON.stringify(look) + JSON.stringify(dl);
  if (key != garageKey) {
    garageKey = key;
    garageWC = {};
    garageParts = carParts(curDef(), look, curOwn().parts, 0, dl);
    /* parked, the bonnet is up */ garageOpen = carParts(curDef(), look, curOwn().parts, 0, dl, 0, 1);
  }
  const flick = false;
  const GW = gc('gw'),
    GWd = rgbs(...GW.map(v => v * 0.78)),
    GWl = rgbs(...GW.map(v => v * 1.19));
  g.fillStyle = rgbs(...GW);
  g.fillRect(0, 0, LW, 126);
  for (let x = 0; x < LW; x += 13) {
    g.fillStyle = GWd;
    g.fillRect(x, 0, 1, 126);
    g.fillStyle = GWl;
    g.fillRect(x + 1, 0, 1, 126);
  }
  g.fillStyle = '#1d1814';
  for (const [x, y] of KNOTS) g.fillRect(x, y, 2, 1);
  g.fillStyle = 'rgba(255,236,210,.05)';
  tri(195, 14, 110, 126, 300, 126);
  g.fillStyle = '#17130f';
  g.fillRect(0, 122, LW, 5);
  {
    const F = gc('gf');
    for (let i = 0; i < 6; i++) {
      g.fillStyle = rgbs(F[0] - i * 4, F[1] - i * 4, F[2] - i * 4);
      g.fillRect(0, 127 + i * 13, LW, 13);
    }
  }
  g.strokeStyle = 'rgba(20,22,26,.55)';
  g.lineWidth = 0.5;
  for (let x = -240; x <= 560; x += 46) {
    g.beginPath();
    g.moveTo(200 + (x - 200) * 0.35, 127);
    g.lineTo(x, 200);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(0, 158);
  g.lineTo(LW, 158);
  g.stroke();
  for (const [x, y, rx, ry] of OIL) {
    g.fillStyle = 'rgba(8,8,10,.45)';
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fill();
  }
  /* floor drain: a square cast-iron grate seen at an angle, with a damp patch round it */ {
    const cx = 161,
      cy = 187;
    g.fillStyle = 'rgba(14,20,30,.22)';
    g.beginPath();
    g.ellipse(cx, cy + 0.5, 21, 6, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(14,20,30,.18)';
    g.beginPath();
    g.ellipse(cx + 3, cy + 1, 13, 3.6, 0, 0, TAU);
    g.fill();
    const q = (x0, x1, y0, y1, k) => {
      g.beginPath();
      g.moveTo(cx + x0 - k, y0);
      g.lineTo(cx + x1 + k, y0);
      g.lineTo(cx + x1 + k + 2, y1);
      g.lineTo(cx + x0 - k - 2, y1);
      g.closePath();
      g.fill();
    };
    g.fillStyle = '#7c8089';
    q(-11, 11, cy - 4, cy + 4, 0);
    g.fillStyle = '#55595f';
    q(-11, 11, cy + 2.6, cy + 4, 0);
    g.fillStyle = '#121418';
    q(-9, 9, cy - 2.6, cy + 2.4, 0);
    g.fillStyle = '#5c6068';
    for (let i = -7; i <= 7; i += 2.8) {
      g.beginPath();
      g.moveTo(cx + i - 0.45, cy - 2.6);
      g.lineTo(cx + i + 0.45, cy - 2.6);
      g.lineTo(cx + i * 1.1 + 0.5, cy + 2.4);
      g.lineTo(cx + i * 1.1 - 0.5, cy + 2.4);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(150,156,166,.55)';
    g.fillRect(cx - 9, cy - 2.6, 18, 0.5);
    g.fillStyle = '#a4a9b2';
    g.fillRect(cx - 11, cy - 4, 22, 0.6);
    g.fillStyle = 'rgba(190,205,225,.35)';
    g.fillRect(cx + 4, cy + 5, 5, 0.7);
    g.fillRect(cx - 14, cy + 3.5, 4, 0.6);
  }
  const wx = 254,
    wy = 22,
    ww = 56,
    wh = 42;
  g.fillStyle = '#46372a';
  g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
  g.save();
  g.beginPath();
  g.rect(wx, wy, ww, wh);
  g.clip();
  /* the day's weather outside: same as on the test area behind the door */
  {
    const dw = dayWx().wx,
      eve = dayWx().sky == 'sunset',
      SK = wxSky(dw, eve);
    SK.forEach((cl, i) => {
      g.fillStyle = cl;
      g.fillRect(wx, wy + i * 11, ww, 11);
    });
    let lf = 0;
    if (dw == 'thundersnow') {
      lf = ltnTick();
      if (lf > 0.02) {
        g.fillStyle = 'rgba(220,228,255,' + (lf * 0.7).toFixed(2) + ')';
        g.fillRect(wx, wy, ww, wh);
        if (lf > 0.55) drawBolt(wx + 8 + LTN.x * (ww - 16), wy, wy + 20 + LTN.d * 8, 0.7, Math.min(1, lf));
      }
    }
    if (dw == 'clear') {
      const sx = eve ? wx + 40 : wx + 18,
        sy = eve ? wy + 36 : wy + 34;
      g.fillStyle = eve ? 'rgba(255,150,90,.45)' : 'rgba(255,220,160,.4)';
      g.beginPath();
      g.arc(sx, sy, 9, 0, TAU);
      g.fill();
      g.fillStyle = eve ? '#ffd0a0' : '#fff3d8';
      g.beginPath();
      g.arc(sx, sy, 4.5, 0, TAU);
      g.fill();
    }
    g.fillStyle = wxTree(dw, lf);
    for (let i = 0; i < 7; i++) {
      const tx = wx + 4 + i * 9,
        th = 14 + ((i * 7) % 9);
      tri(tx, wy + wh - th, tx - 4, wy + wh, tx + 4, wy + wh);
    }
    g.fillStyle = dw == 'thundersnow' ? '#8c92a6' : '#f4e2da';
    g.fillRect(wx, wy + wh - 4, ww, 4);
    if (dw == 'fog') {
      g.fillStyle = 'rgba(214,216,222,.55)';
      g.fillRect(wx, wy, ww, wh);
    }
    const nF = dw == 'clear' ? 12 : dw == 'fog' ? 0 : 40;
    for (let i = 0; i < nF; i++) {
      const f = FLAKES[i];
      g.fillStyle = 'rgba(220,230,245,.85)';
      if (dw == 'blizzard') {
        /* driven sideways by the wind */ const x = ((f.x * ww) / LW + fr * (1.2 + (i % 3) * 0.4) + i * 7) % ww,
          y = ((f.y * wh) / LH + fr * 0.25 + i * 3) % wh;
        g.fillRect(wx + ww - x, wy + y, 1.8, 0.7);
      } else g.fillRect(wx + (f.x * ww) / LW, wy + (f.y * wh) / LH, 0.8, 0.8);
    }
  }
  drawBirds(wx, wy, ww, wh);
  drawPeek(wx, wy, ww, wh);
  g.restore();
  g.fillStyle = '#46372a';
  g.fillRect(wx + ww / 2 - 1, wy, 2, wh);
  g.fillRect(wx, wy + wh / 2 - 1, ww, 2);
  g.fillStyle = '#5a4632';
  g.fillRect(wx - 5, wy + wh + 3, ww + 10, 3);
  g.fillStyle = 'rgba(230,238,250,.55)';
  for (let i = 0; i < 10; i++) {
    g.fillRect(wx + ((i * 3) % 9), wy + wh - 2 - ((i * 5) % 8), 1, 1);
    g.fillRect(wx + ww - 1 - ((i * 3) % 9), wy + ((i * 5) % 8), 1, 1);
  }
  g.fillStyle = 'rgba(255,206,150,.13)';
  g.beginPath();
  g.moveTo(wx, wy + wh);
  g.lineTo(wx + ww, wy + wh);
  g.lineTo(wx - 40, 200);
  g.lineTo(wx - 150, 200);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,230,190,.5)';
  for (let i = 0; i < 14; i++) {
    const t = (fr * 0.002 + i * 0.37) % 1,
      mx = wx + 20 - t * 130 + Math.sin(fr * 0.01 + i) * 6,
      my = wy + wh + t * 120;
    g.fillRect(mx, my, 0.8, 0.8);
  }
  drawTyreClock(88, 28);
  /* the racing calendar: the biggest thing on the wall after the tyre clock, as it is where the racing starts */ g.save();
  g.translate(160, 43);
  g.rotate(0.035);
  g.scale(0.84, 0.84);
  g.translate(-188, -38);
  g.fillStyle = '#8a8a86';
  g.fillRect(205, 38, 2, 3);
  g.fillStyle = '#ece8dc';
  g.fillRect(188, 41, 36, 46);
  /* a chequered flag along the bottom */ for (let i = 0; i < 9; i++)
    for (let r = 0; r < 2; r++) {
      g.fillStyle = (i + r) % 2 ? '#f4f2ec' : '#1c1c20';
      g.fillRect(188 + i * 4, 82 + r * 2.5, 4, 2.5);
    }
  /* rally green, the circled day still red */ g.fillStyle = '#2e6b3c';
  g.fillRect(188, 41, 36, 15);
  txt('RACING', 206, 47, '#f6eee6', 5.4, 'center', 0);
  txt('1996', 206, 54, '#f6eee6', 7, 'center', 0);
  txt('JANUARY', 206, 61.5, '#3a3a3a', 4.6, 'center', 0);
  g.fillStyle = '#55555a';
  for (let r = 0; r < 4; r++) for (let cc = 0; cc < 7; cc++) g.fillRect(191.5 + cc * 4.4, 64.5 + r * 4.1, 2.4, 2.4);
  g.strokeStyle = '#c03028';
  g.lineWidth = 0.7;
  g.strokeRect(203.9, 67.6, 4.4, 4.4);
  g.restore();
  drawRecBoard();
  /* work table under the window: coffee maker, phone and radio */ g.save();
  g.translate(118, 0);
  g.fillStyle = '#5a4630';
  g.fillRect(118, 100, 72, 5);
  g.fillStyle = '#3a2c1e';
  g.fillRect(120, 105, 3, 18);
  g.fillRect(185, 105, 3, 18);
  g.fillRect(118, 114, 72, 2);

  g.save();
  g.translate(-4, 0);
  /* the coffee maker sits a little apart from the radio */ g.fillStyle = '#141416';
  g.fillRect(153, 98, 18, 2.5);
  g.fillStyle = '#1e1e22';
  g.fillRect(164, 80, 7, 19);
  g.fillStyle = '#2a2a30';
  g.fillRect(153, 79, 18, 6);
  g.fillStyle = '#3a3a42';
  g.fillRect(153, 79, 18, 1.2);
  g.fillStyle = 'rgba(150,170,190,.55)';
  g.fillRect(154.5, 88, 9, 10);
  g.fillStyle = '#3a1e0c';
  g.fillRect(155, 92 + Math.sin(fr * 0.01) * 0.4, 8, 5.6);
  g.fillStyle = '#5a3218';
  g.fillRect(155, 92, 8, 1);
  g.fillStyle = 'rgba(255,236,200,.7)';
  for (let i = 0; i < 3; i++) {
    const t = (fr * 0.03 + i * 0.33) % 1;
    g.fillRect(156 + ((i * 3 + fr * 0.01) % 6), 97 - t * 5, 0.8, 0.8);
  }
  g.fillStyle = '#1e1e22';
  g.fillRect(154, 86.5, 10, 1.5);
  g.fillRect(162.5, 89, 1.5, 6);
  g.fillStyle = (fr >> 5) & 1 ? '#ff3a2a' : '#c02818';
  g.fillRect(166.5, 95, 2, 1.6);
  for (let i = 0; i < 7; i++) {
    const t = (fr * 0.012 + i / 7) % 1,
      x = 158 + Math.sin(t * 7 + i * 1.7) * 3 * t + t * 2,
      y = 79 - t * 24,
      r = 0.8 + t * 2.4;
    g.fillStyle = 'rgba(235,238,242,' + (0.42 * (1 - t)).toFixed(3) + ')';
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  g.restore();
  drawRadio();
  g.restore();
  drawPhone();
  drawMagTop();
  drawRadioBoom();
  {
    const X = 198,
      Y = 83,
      Wd = 31,
      Hd = 44,
      sh = [Y + 14, Y + 28, Y + Hd - 2],
      RB = rng(77),
      BC = ['#a03028', '#2f5a8a', '#c8a040', '#3a6a3a', '#7a3a6a', '#d8d0b8', '#2a2a30', '#b86a30', '#4a8a8a'];
    g.fillStyle = 'rgba(10,8,6,.55)';
    g.fillRect(X + 1, Y + Hd - 1, Wd + 2, 3);
    g.fillStyle = '#4a3424';
    g.fillRect(X, Y, Wd, Hd);
    g.fillStyle = '#22170f';
    g.fillRect(X + 2, Y + 2, Wd - 4, Hd - 4);
    g.fillStyle = '#634832';
    g.fillRect(X - 1, Y - 1, Wd + 2, 2.5);
    for (const y of sh) g.fillRect(X + 1, y, Wd - 2, 2);
    for (let r = 0; r < 3; r++) {
      const yb = sh[r],
        top = r ? sh[r - 1] + 2 : Y + 2,
        lim = r == 0 ? X + 17 : r == 2 ? X + 15 : X + Wd - 3;
      let x = X + 2.5;
      while (x < lim) {
        const bw = 1.6 + RB() * 1.9,
          bh = Math.min(yb - top - 1, 7 + RB() * 5);
        g.fillStyle = BC[(RB() * BC.length) | 0];
        g.fillRect(x, yb - bh, bw, bh);
        g.fillStyle = 'rgba(255,255,255,.2)';
        g.fillRect(x, yb - bh + 1.5, bw, 0.6);
        x += bw + 0.3;
      }
      if (r == 1) {
        g.save();
        g.translate(X + Wd - 3, yb);
        g.rotate(-0.25);
        g.fillStyle = '#2f5a8a';
        g.fillRect(-2.2, -11, 2.2, 11);
        g.restore();
      }
    }
    g.fillStyle = '#e8e2ce';
    g.fillRect(X + 18, sh[0] - 5, 10.5, 5);
    g.fillStyle = '#2a2a30';
    g.fillRect(X + 18.6, sh[0] - 4.4, 9.3, 1.2);
    g.fillStyle = '#8a8a90';
    g.fillRect(X + 18.6, sh[0] - 2.6, 6, 0.5);
    g.fillRect(X + 18.6, sh[0] - 1.6, 8, 0.5);
    const MG = ['#c83030', '#e8c040', '#2f5a8a', '#e8e2ce', '#3a6a3a'];
    for (let i = 0; i < 5; i++) {
      g.fillStyle = MG[i];
      g.fillRect(X + 16 + (i % 2) * 0.8, sh[2] - 1.5 - i * 1.5, 11, 1.4);
    }
  }
  drawTrophyCab();

  g.fillStyle = '#3a3a3a';
  g.fillRect(150, 11, 90, 3);
  g.fillStyle = flick ? '#6a7268' : '#eef4e6';
  g.fillRect(152, 14, 86, 1.6);
  drawLeftWall();
  {
    const CX = 214,
      CY = 132,
      SC = 290,
      pj = showPj(CX, CY, SC),
      st_ = [GARAGE_IN[0] - GARAGE_PARK[0], GARAGE_IN[1] - GARAGE_PARK[1]],
      sx = st_[0],
      sz = st_[1],
      hm = Math.atan2(-sz, -sx),
      q = clamp((driveIn - 0.2) / 0.58, 0, 1),
      e = 1 - Math.pow(1 - q, 3);
    let th = Math.PI + carRot,
      ox = 0,
      oz = 0;
    if (driveIn < 1 && scr == 'depart') {
      /* leaving: first straighten up in place to whichever way out is closer (reverse or nose first), then roll out along that line - never sideways */
      const tg = Math.abs(wrapA(th - Math.PI)) <= Math.PI / 2 ? Math.PI : 0,
        rq = clamp((q - 0.8) / 0.2, 0, 1),
        mq = clamp(q / 0.8, 0, 1),
        me = 1 - Math.pow(1 - mq, 3);
      th = tg + wrapA(th - tg) * rq * rq * (3 - 2 * rq);
      ox = sx * (1 - me);
      oz = sz * (1 - me);
    } else if (driveIn < 1) {
      const b = clamp((q - 0.55) / 0.45, 0, 1),
        bb = b * b * (3 - 2 * b);
      ox = sx * (1 - e);
      oz = sz * (1 - e);
      th = hm + wrapA(th - hm) * bb;
    }
    /* wheels roll with the car: forward travel spins them forwards, reversing spins them backwards */
    {
      const pv = driveIn < 1 && Array.isArray(garageTrav) ? garageTrav : null;
      garageTrav = driveIn < 1 ? [ox, oz] : 0;
      if (pv) {
        const dx = ox - pv[0],
          dz = oz - pv[1];
        if (Math.hypot(dx, dz) < 1) garageWRot += clamp((dx * Math.cos(th) + dz * Math.sin(th)) / 0.16, -0.15, 0.15);
      }
    }
    let gp = garageParts;
    if (gp.wheels && driveIn < 1) {
      const phI = ((Math.floor(garageWRot / (Math.PI / 16)) % 8) + 8) % 8;
      gp = garageWC[phI] || (garageWC[phI] = gp.body.concat(...gp.wheels.map(w => w.ph[phI])));
    }
    const WA = gp.wheels ? Math.max(...garageParts.wheels.map(w => w.a)) : 0.64,
      WB = gp.wheels ? garageParts.wheels.reduce((s, w) => s + Math.abs(w.b), 0) / garageParts.wheels.length : 0.415;
    g.save();
    g.beginPath();
    g.moveTo(0, 142);
    g.lineTo(30, 127);
    g.lineTo(LW, 127);
    g.lineTo(LW, LH);
    g.lineTo(0, LH);
    g.closePath();
    g.clip();
    drawSnowTracks(v => pj([v[0] + GARAGE_PARK[0], v[1], v[2] + GARAGE_PARK[1]]), sx, sz, ox, oz, WA, WB);
    g.restore();
    ox += GARAGE_PARK[0];
    oz += GARAGE_PARK[1];
    if (driveIn < 1) {
      const w0 = floorAt(CX, CY, SC, 0, 142),
        w1 = floorAt(CX, CY, SC, 30, 127),
        side = (x, z) => (w1[0] - w0[0]) * (z - w0[1]) - (w1[1] - w0[1]) * (x - w0[0]),
        inS = Math.sign(side(0, 0));
      drawShowCar(CX, CY, SC, th, gp, 1, 0, ox, oz, {
        out: c => Math.sign(side(c[0], c[2])) != inS,
        clip: () => {
          g.beginPath();
          g.rect(30, 0, LW - 30, LH);
          g.moveTo(0, 17);
          g.lineTo(28, 26);
          g.lineTo(28, 128);
          g.lineTo(0, 142);
          g.closePath();
          g.moveTo(0, 142);
          g.lineTo(30, 127);
          g.lineTo(30, LH);
          g.lineTo(0, LH);
          g.closePath();
          g.clip('nonzero');
        }
      });
    } else if (scr != 'paint') {
      /* the engine running shakes the car a little */ const sk = typeof GREV != 'undefined' ? GREV.shake : 0,
        jt = () => (sk ? (Math.random() - 0.5) * 0.007 * sk : 0);
      const behind = garageExhaustBehind(pj);
      if (behind) drawGarageExhaust(pj, SC);
      drawShowCar(CX, CY, SC, th + jt(), garageOpen || gp, 1, 0, ox + jt(), oz + jt());
      if (!behind) drawGarageExhaust(pj, SC);
    }
  }
  /* the bucket stands in front of the car, on top of the snow tracks */ drawBucket();
  drawWash();
  drawDog();
  drawFlies();
  if (flick) {
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.fillRect(0, 0, LW, LH);
  }
}
/* the radio on the work table: an antenna, and when it plays it bounces to the beat */
function drawRadio() {
  const on = radioOn && musicOn && !muted && typeof AC != 'undefined' && AC && scr != 'race',
    bpm = on && typeof radioBpm == 'function' ? radioBpm() : 0,
    ph = bpm ? ((AC.currentTime * bpm) / 60) % 1 : 0,
    b = bpm ? Math.pow(1 - ph, 3) : 0,
    sx = 1 + b * 0.07,
    sy = 1 - b * 0.05,
    jy = -b * 1.1;
  g.save();
  g.translate(179, 100);
  g.scale(sx, sy);
  g.translate(0, jy);
  /* antenna: a thin rod from the back corner, swaying with the music */ const sw = bpm
      ? Math.sin(((AC.currentTime * bpm) / 60) * Math.PI) * 0.12
      : 0,
    ax = 4.6,
    ay = -6,
    an = -0.55 + sw;
  g.strokeStyle = '#b8bcc4';
  g.lineWidth = 0.45;
  g.beginPath();
  g.moveTo(ax, ay);
  g.lineTo(ax + Math.sin(an) * -9, ay - Math.cos(an) * 9);
  g.stroke();
  g.fillStyle = '#d8dce4';
  g.beginPath();
  g.arc(ax + Math.sin(an) * -9, ay - Math.cos(an) * 9, 0.5, 0, TAU);
  g.fill();
  g.fillStyle = '#2a2a30';
  g.fillRect(ax - 0.5, ay - 0.3, 1.2, 0.9);
  g.fillStyle = '#6a3a2a';
  g.fillRect(-7, -6, 14, 6);
  g.fillStyle = '#7c4a36';
  g.fillRect(-7, -6, 14, 0.8);
  /* speaker grille, the cone pumps on the beat */ g.fillStyle = '#2a1a14';
  g.beginPath();
  g.arc(-3.6, -3, 2.1 + b * 0.35, 0, TAU);
  g.fill();
  g.fillStyle = '#4a3024';
  g.beginPath();
  g.arc(-3.6, -3, 0.8 + b * 0.3, 0, TAU);
  g.fill();
  g.fillStyle = on ? '#e8d080' : '#c8b070';
  g.fillRect(-0.8, -4.6, 6, 2);
  g.fillStyle = '#3a2a1a';
  g.fillRect(on ? -0.8 + ((fr * 0.02) % 5) : 1.2, -4.6, 0.5, 2);
  g.fillStyle = '#222';
  g.fillRect(3, -2.2, 1.4, 1.4);
  g.fillRect(5, -2.2, 1.4, 1.4);
  if (on) {
    g.fillStyle = b > 0.5 ? '#ff4a2a' : '#8a2a1a';
    g.fillRect(5.6, -5.2, 0.8, 0.6);
  }
  g.restore();
  /* little notes drifting up while it plays */ if (bpm) {
    for (let i = 0; i < 2; i++) {
      const t = ((AC.currentTime * bpm) / 120 + i * 0.5) % 1,
        x = 176 + i * 5 + Math.sin(t * 6 + i) * 2,
        y = 93 - t * 14;
      g.globalAlpha = (1 - t) * 0.8;
      g.fillStyle = '#f0e0b0';
      g.fillRect(x, y, 1, 1);
      g.fillRect(x + 0.8, y - 2.2, 0.3, 2.4);
      g.globalAlpha = 1;
    }
  }
}
function drawPhone() {
  const rg = save && save.callQ && save.callQ.length && !callOpen,
    sh = rg ? ((fr >> 1) & 1 ? 0.7 : -0.7) : 0,
    x = 250 + sh,
    y = 85;
  g.fillStyle = '#2a2a30';
  g.fillRect(247, 97, 13, 3);
  g.fillStyle = '#44444c';
  g.fillRect(247, 97, 13, 0.8);
  g.fillStyle = rg ? '#ff5030' : '#40c050';
  g.fillRect(257.5, 98.2, 1.2, 0.9);
  g.fillStyle = '#24262c';
  g.fillRect(x, y, 7, 13);
  g.fillStyle = '#3c3f48';
  g.fillRect(x, y, 7, 1);
  g.fillRect(x, y, 1, 13);
  g.fillStyle = '#1a1a1e';
  g.fillRect(x + 5, y - 3.5, 1.4, 3.5);
  g.fillStyle = rg && (fr >> 3) & 1 ? '#c8f8a8' : '#7a9a6a';
  g.fillRect(x + 1.3, y + 1.6, 4.4, 3.4);
  g.fillStyle = '#4a5a40';
  g.fillRect(x + 1.8, y + 2.4, 2.6, 0.5);
  g.fillStyle = '#8a8e98';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) g.fillRect(x + 1.4 + c * 1.5, y + 6.4 + r * 1.9, 0.9, 1);
  if (rg) {
    g.strokeStyle = 'rgba(255,224,128,.8)';
    g.lineWidth = 0.5;
    for (const s of [1, 2]) {
      g.beginPath();
      g.arc(x + 3.5, y + 5, 4 + s * 2.2, -0.5, 0.5);
      g.stroke();
      g.beginPath();
      g.arc(x + 3.5, y + 5, 4 + s * 2.2, Math.PI - 0.5, Math.PI + 0.5);
      g.stroke();
    }
    txt('RING!', x + 3.5, y - 7, '#ffe080', 5.5, 'center', 0);
  }
}
/* birds: now and then a flock flies past the window, and a small bird lands on the snowy ledge outside, hops and pecks, then flies off.
   A great tit, a bullfinch or a sparrow, in turn */
function drawBirds(wx, wy, ww, wh) {
  if (driveIn < 1) return;
  const T = fr % 4200;
  if (T < 420) {
    const k = (fr / 4200) | 0,
      R = rng(k * 17 + 3),
      n = 3 + ((R() * 4) | 0),
      dir = R() < 0.5 ? 1 : -1,
      y0 = wy + 6 + R() * 12;
    g.strokeStyle = '#2a2a34';
    g.lineWidth = 0.6;
    for (let i = 0; i < n; i++) {
      const x = dir > 0 ? wx - 10 + T * 0.22 - i * 6 : wx + ww + 10 - T * 0.22 + i * 6,
        y = y0 + (i % 2 ? 2.4 : -1.6) * Math.ceil(i / 2) * 0.6 + Math.sin(T * 0.05 + i) * 0.8,
        f = Math.sin(T * 0.45 + i * 1.7) * 1.3;
      g.beginPath();
      g.moveTo(x - 2, y - f);
      g.lineTo(x, y);
      g.lineTo(x + 2, y - f);
      g.stroke();
    }
  }
  const Q = (fr + 2000) % 5400;
  if (Q > 960) return;
  const k = ((fr + 2000) / 5400) | 0,
    R = rng(k * 29 + 11),
    kind = ['tit', 'bullfinch', 'sparrow'][k % 3],
    sx = wx + 10 + R() * (ww - 20),
    ly = wy + wh - 4,
    dir = R() < 0.5 ? 1 : -1;
  let x = sx,
    y = ly,
    fly = 0,
    face = dir,
    peck = 0;
  if (Q < 90) {
    const u = Q / 90;
    x = sx - dir * (1 - u) * 50;
    y = ly - (1 - u) * (1 - u) * 28;
    fly = 1;
  } else if (Q > 870) {
    const u = (Q - 870) / 90;
    x = sx + dir * u * 50;
    y = ly - u * u * 28;
    fly = 1;
  } else {
    const q = Q - 90,
      h = (q / 160) | 0;
    x = sx + [0, 3, 3, -1, -1, 2][h % 6] * dir;
    const hp = q % 160;
    if (hp < 10) y = ly - Math.sin((hp / 10) * Math.PI) * 2;
    face = [1, 1, -1, -1, 1, -1][h % 6] * dir;
    peck = hp > 60 && hp < 90 && (hp >> 3) & 1;
  }
  const C = {
    tit: ['#3a5a7a', '#f0d040', '#141418', '#f4f4f0'],
    bullfinch: ['#6a6e7a', '#e05a44', '#141418', '#6a6e7a'],
    sparrow: ['#8a6a48', '#d8c8b0', '#5a4430', '#c8b8a0']
  }[kind];
  g.save();
  g.translate(x, y);
  g.scale(face, 1);
  /* tail, body, belly, head, cap, cheek, eye, beak, legs */
  g.fillStyle = C[0];
  g.fillRect(-4.5, -3, 2, 1.2);
  g.beginPath();
  g.ellipse(0, -2.4, 2.9, 2, 0, 0, TAU);
  g.fill();
  g.fillStyle = C[1];
  g.beginPath();
  g.ellipse(0.6, -1.8, 2, 1.4, 0, 0, TAU);
  g.fill();
  const hx = 2.3,
    hy = peck ? -2.4 : -4.4;
  g.fillStyle = C[0];
  g.beginPath();
  g.arc(hx, hy, 1.5, 0, TAU);
  g.fill();
  g.fillStyle = C[2];
  g.fillRect(hx - 1.3, hy - 1.5, 2.6, 1.1);
  g.fillStyle = C[3];
  g.fillRect(hx - 0.6, hy - 0.2, 1.2, 1);
  g.fillStyle = '#08080a';
  g.fillRect(hx + 0.4, hy - 0.6, 0.7, 0.7);
  g.fillStyle = kind == 'bullfinch' ? '#202024' : '#3a3020';
  g.fillRect(hx + 1.4, hy - 0.2, 1.1, 0.6);
  if (fly) {
    const f = Math.sin(fr * 0.9) * 2.2;
    g.fillStyle = C[0];
    g.beginPath();
    g.moveTo(-1.5, -2.6);
    g.lineTo(1.2, -2.6);
    g.lineTo(-0.6, -2.6 - f);
    g.closePath();
    g.fill();
  } else {
    g.fillStyle = '#3a3028';
    g.fillRect(-0.6, -0.5, 0.4, 0.8);
    g.fillRect(0.6, -0.5, 0.4, 0.8);
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.beginPath();
    g.moveTo(-1.6, -2.4);
    g.lineTo(1.4, -2.8);
    g.lineTo(-1.2, -1.4);
    g.closePath();
    g.fill();
  }
  g.restore();
}
/* now and then someone peeks in through the window: forest animals and the neighbours */
const PEEK = ['elk', 'neighbour', 'fox', 'auntie', 'hare', 'kid', 'owl'];
let peekT = 0;
function drawPeek(wx, wy, ww, wh) {
  /* nobody at the window while the car drives in; the first visitor after a minute parked, then about every 150 s */
  if (driveIn < 1 || scr == 'depart') {
    peekT = 0;
    return;
  }
  if (++peekT < 3600) return;
  const CY = 9000,
    q = peekT - 3600,
    p = q % CY,
    k = ((q / CY) | 0) + ((save && save.raceN) || 0),
    who = PEEK[k % PEEK.length];
  if (p > 420) return;
  const up = p < 50 ? p / 50 : p > 360 ? 1 - (p - 360) / 60 : 1,
    e = up * up * (3 - 2 * up),
    R = rng(k * 31 + 5),
    cx = wx + 12 + R() * (ww - 24),
    by = wy + wh + 2,
    look = Math.sin(p * 0.03) * 1.2,
    blink = p % 140 < 6;
  const eye = (x, y) => {
    g.fillStyle = '#14100c';
    if (blink) g.fillRect(x - 0.6, y, 1.4, 0.5);
    else g.fillRect(x - 0.6, y - 0.6, 1.3, 1.3);
  };
  g.save();
  g.translate(cx + look, by - e * (who == 'owl' ? 16 : 20));
  if (who == 'elk') {
    g.fillStyle = '#4a3422';
    g.fillRect(-5, 4, 10, 14);
    g.fillRect(-3, 0, 8, 8);
    g.fillRect(3, 4, 6, 6);
    g.fillStyle = '#2a1c12';
    g.fillRect(8, 7, 1.5, 1.5);
    g.fillStyle = '#6a5034';
    g.fillRect(-3, -1, 3, 2);
    g.fillStyle = '#c8b896';
    for (const s of [-1, 1]) {
      g.fillRect(-1 + s * 4, -5, 1.2, 5);
      g.fillRect(-1 + s * 4 - 2 * (s < 0), -6, 3, 1);
      g.fillRect(-1 + s * 6, -8, 1, 3);
    }
    eye(2, 3);
  } else if (who == 'fox') {
    g.fillStyle = '#d06a24';
    g.fillRect(-5, 2, 10, 16);
    g.fillStyle = '#e08a3c';
    tri(-5, 2, -3, -3, -1, 2);
    tri(1, 2, 3, -3, 5, 2);
    g.fillStyle = '#f6e8d8';
    g.fillRect(-4, 7, 8, 4);
    g.fillRect(-1, 10, 2, 2);
    g.fillStyle = '#2a1a10';
    g.fillRect(-0.6, 11, 1.2, 1);
    eye(-2, 5);
    eye(2, 5);
  } else if (who == 'hare') {
    g.fillStyle = '#e8eaf0';
    g.fillRect(-4, 4, 8, 14);
    g.fillRect(-3, -6, 2, 10);
    g.fillRect(1, -7, 2, 11);
    g.fillStyle = '#e8b0b8';
    g.fillRect(-2.6, -4, 1, 6);
    g.fillRect(1.4, -5, 1, 7);
    g.fillStyle = '#d08090';
    g.fillRect(-0.5, 9, 1, 0.8);
    eye(-2, 7);
    eye(2, 7);
  } else if (who == 'owl') {
    g.fillStyle = '#6a5a4a';
    g.fillRect(-5, 0, 10, 16);
    tri(-5, 0, -4, -3, -2, 0);
    tri(2, 0, 4, -3, 5, 0);
    g.fillStyle = '#e8dcc0';
    g.beginPath();
    g.arc(-2.2, 4, 2.2, 0, TAU);
    g.arc(2.2, 4, 2.2, 0, TAU);
    g.fill();
    g.fillStyle = '#e0a020';
    g.fillRect(-0.5, 5.5, 1, 1.5);
    g.fillStyle = '#14100c';
    if (blink) {
      g.fillRect(-3, 4, 1.8, 0.5);
      g.fillRect(1.4, 4, 1.8, 0.5);
    } else {
      g.fillRect(-2.8, 3.4, 1.3, 1.3);
      g.fillRect(1.6, 3.4, 1.3, 1.3);
    }
  } else {
    const kid = who == 'kid',
      skin = kid ? '#f0c8a8' : '#e8b898',
      w = kid ? 8 : 10;
    g.fillStyle = who == 'auntie' ? '#3a5a8a' : kid ? '#2a8a4a' : '#5a4a3a';
    g.fillRect(-w / 2 - 2, 10, w + 4, 10);
    g.fillStyle = skin;
    g.fillRect(-w / 2, 0, w, 11);
    if (who == 'neighbour') {
      g.fillStyle = '#4a4a52';
      g.fillRect(-w / 2 - 1, -2, w + 2, 3);
      g.fillRect(-w / 2, -3, w, 1.5);
      g.fillStyle = '#7a5a3a';
      g.fillRect(-3, 7, 6, 1.2);
    } else if (who == 'auntie') {
      g.fillStyle = '#c03838';
      g.fillRect(-w / 2 - 1, -2, w + 2, 4);
      g.fillRect(-w / 2 - 1, 1, 2, 8);
      g.fillRect(w / 2 - 1, 1, 2, 8);
      g.strokeStyle = '#2a2a30';
      g.lineWidth = 0.5;
      g.strokeRect(-3.6, 3.6, 2.6, 2);
      g.strokeRect(1, 3.6, 2.6, 2);
    } else {
      g.fillStyle = '#e8c040';
      g.fillRect(-w / 2, -2, w, 3);
      g.fillStyle = '#d04040';
      g.fillRect(-1, -4, 2, 2);
    }
    eye(-2.2, 4.6);
    eye(2.2, 4.6);
    g.fillStyle = '#a05a4a';
    g.fillRect(-1.2, 8.4, 2.4, 0.7);
    /* hands on the sill */ if (e > 0.9) {
      g.fillStyle = skin;
      g.fillRect(-w / 2 - 4, 18, 3, 2);
      g.fillRect(w / 2 + 1, 18, 3, 2);
    }
  }
  g.restore();
  /* breath fog on the glass */ if (who != 'owl' && e > 0.8) {
    g.fillStyle = 'rgba(235,240,248,' + (0.25 * Math.max(0, Math.sin(p * 0.05))).toFixed(3) + ')';
    g.beginPath();
    g.ellipse(cx + look, by - e * 20 + 12, 5, 3, 0, 0, TAU);
    g.fill();
  }
}
function floorAt(cx, cy, sc, x, y) {
  const a = (x - cx) / sc,
    b = -(y - cy) / sc,
    dir = [MF[0] + MR[0] * a + MU[0] * b, MF[1] + MR[1] * a + MU[1] * b, MF[2] + MR[2] * a + MU[2] * b],
    t = -ME[1] / dir[1];
  return [ME[0] + dir[0] * t, ME[2] + dir[2] * t];
}
/* the day's sky outside, shared by the window and the open door */
function wxSky(dw, eve) {
  return (
    {
      clear: eve ? ['#3c3c78', '#a06890', '#e8806a', '#ffb070'] : ['#6a86c0', '#b49cc0', '#f0b090', '#ffd8a0'],
      snow: ['#8a94a8', '#a2aabb', '#b8bfcc', '#c8ced8'],
      blizzard: ['#a8afbc', '#b8bec8', '#c6cbd3', '#d2d6dc'],
      fog: ['#c4c7cd', '#cacdd2', '#d0d2d6', '#d6d8dc'],
      thundersnow: ['#262a3a', '#323648', '#404456', '#4e5264']
    }[dw] || ['#6a86c0', '#b49cc0', '#f0b090', '#ffd8a0']
  );
}
function wxTree(dw, lf) {
  return (
    {
      clear: '#3e4c72',
      snow: '#5a667e',
      blizzard: '#8a93a4',
      fog: '#a8aeba',
      thundersnow: lf > 0.3 ? '#5a6278' : '#1c2130'
    }[dw] || '#3e4c72'
  );
}
function doorOpen() {
  const p = driveIn;
  if (p >= 1) return 0;
  return p < 0.18 ? p / 0.18 : p < 0.82 ? 1 : Math.max(0, 1 - (p - 0.82) / 0.14);
}
let trackSeed = 1,
  trackBorn = 0;
/* the snow off the tyres melts away on the warm floor in about two minutes */ const TRACK_MELT = 120000;
function drawSnowTracks(pj, sx, sz, ox, oz, wa, wb) {
  wa = wa || 0.64;
  wb = wb || 0.415;
  const L = Math.hypot(sx, sz) || 1,
    dx = -sx / L,
    dz = -sz / L,
    nx = -dz,
    nz = dx,
    R = rng(trackSeed),
    melt = scr == 'depart' ? 0 : clamp((performance.now() - trackBorn) / TRACK_MELT, 0, 1.2),
    done =
      (scr == 'depart' ? 1 : 1 - Math.hypot(ox, oz) / L) +
      (wa - 0.2) / L; /* driving out leaves the tracks on the floor */
  for (const side of [-1, 1])
    for (let t = 0; t < done - 0.04; t += 0.016) {
      const a = R() * 0.08,
        px = sx + -sx * t + nx * side * wb + (R() - 0.5) * 0.03,
        pz = sz + -sz * t + nz * side * wb + (R() - 0.5) * 0.03,
        mr = R(),
        /* each clump melts at its own pace, leaving a damp patch before it dries */ mk = clamp(
          melt * 1.6 - mr * 0.6,
          0,
          1
        ),
        al = 0.9 * (1 - t * 0.55) * (0.65 + R() * 0.35) * (1 - mk);
      if (al < 0.05 && mk < 0.4) continue;
      if (mk > 0) {
        const wv = 0.18 * Math.sin(Math.min(1, mk * 1.2) * Math.PI) * (1 - t * 0.5),
          ww = (0.1 + a * 0.4) * 1.15,
          lw = 0.26,
          cw = [
            [px - dx * lw - nx * ww, 0, pz - dz * lw - nz * ww],
            [px + dx * lw - nx * ww, 0, pz + dz * lw - nz * ww],
            [px + dx * lw + nx * ww, 0, pz + dz * lw + nz * ww],
            [px - dx * lw + nx * ww, 0, pz - dz * lw + nz * ww]
          ].map(pj);
        if (wv > 0.02) {
          g.fillStyle = 'rgba(30,36,48,' + wv.toFixed(2) + ')';
          g.beginPath();
          cw.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
          g.closePath();
          g.fill();
        }
        if (al < 0.05) continue;
      }
      const w = (0.1 + a * 0.4) * (1 - mk * 0.55),
        ln = 0.24 * (1 - mk * 0.4),
        c = [
          [px - dx * ln - nx * w, 0, pz - dz * ln - nz * w],
          [px + dx * ln - nx * w, 0, pz + dz * ln - nz * w],
          [px + dx * ln + nx * w, 0, pz + dz * ln + nz * w],
          [px - dx * ln + nx * w, 0, pz - dz * ln + nz * w]
        ].map(pj);
      g.fillStyle = 'rgba(244,247,252,' + al.toFixed(2) + ')';
      g.beginPath();
      c.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
      g.closePath();
      g.fill();
    }
}
const DOG_X = 268,
  DOG_Y = 146;
function drawDog() {
  const x = DOG_X,
    y = DOG_Y,
    b = 1 + 0.05 * Math.sin(fr * 0.045);
  g.fillStyle = '#4a5a7a';
  g.beginPath();
  g.ellipse(x, y + 3, 22, 6, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#5a6a8a';
  g.beginPath();
  g.ellipse(x, y + 2, 20, 4.5, 0, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(16,20,34,.38)';
  g.beginPath();
  g.ellipse(x + 3, y + 3.2, 17, 3.6, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(x + 17.5, y + 3.4, 4.2, 1.6, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#c86a24';
  g.beginPath();
  g.ellipse(x + 2, y - 3 * b, 13, 6 * b, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#e08a3c';
  g.beginPath();
  g.ellipse(x + 3, y - 4 * b, 11, 4.6 * b, 0, 0, TAU);
  g.fill();
  /* curly tail coiled up beside him */ g.strokeStyle = '#c86a24';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x + 13, y - 3 * b);
  g.arc(x + 17.5, y - 0.2, 3.2, Math.PI * 1.1, Math.PI * 1.1 + Math.PI * 1.85);
  g.stroke();
  g.strokeStyle = '#f6c890';
  g.lineWidth = 1.1;
  g.beginPath();
  g.arc(x + 17.5, y - 0.2, 3.2, Math.PI * 0.1, Math.PI * 0.85);
  g.stroke();
  g.fillStyle = '#f6e2c8';
  g.beginPath();
  g.ellipse(x - 7, y + 0.5, 4, 2.4, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#d47830';
  g.beginPath();
  g.ellipse(x - 10, y - 2, 6, 4.4, -0.2, 0, TAU);
  g.fill();
  g.fillStyle = '#f0b070';
  g.beginPath();
  g.ellipse(x - 15, y - 0.5, 3.2, 2.2, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#2a1a10';
  g.fillRect(x - 18, y - 1.2, 1.4, 1.2);
  g.fillStyle = '#9a4a18';
  tri(x - 11, y - 6, x - 6, y - 6.5, x - 7, y - 1.5);
  g.strokeStyle = '#2a1a10';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(x - 13, y - 3);
  g.lineTo(x - 11, y - 2.6);
  g.stroke();
  for (let i = 0; i < 3; i++) {
    const t = (fr * 0.006 + i / 3) % 1;
    g.globalAlpha = 1 - t;
    txt('z', x - 14 + t * 8 + i, y - 8 - t * 16, '#e8eef8', 4 + t * 3, 'center', 0);
    g.globalAlpha = 1;
  }
}
function drawFlies() {
  g.strokeStyle = '#4a4a4a';
  g.lineWidth = 0.4;
  const sw = Math.sin(fr * 0.012) * 1.2;
  g.beginPath();
  g.moveTo(246, 0);
  g.lineTo(246 + sw * 0.4, 10);
  g.stroke();
  g.save();
  g.translate(246 + sw * 0.4, 10);
  g.rotate(sw * 0.03);
  g.fillStyle = '#b8902c';
  g.fillRect(-1.6, 0, 3.2, 26);
  g.fillStyle = '#d8b048';
  g.fillRect(-1.6, 0, 1, 26);
  g.fillStyle = '#1a1a1a';
  for (const [fx_, fy_] of [
    [-0.6, 4],
    [0.7, 9],
    [-0.3, 15],
    [0.5, 19],
    [0, 23]
  ])
    g.fillRect(fx_ - 0.5, fy_, 1.1, 0.9);
  g.restore();
  for (let i = 0; i < 1; i++) {
    const s1 = 1 + i * 0.31,
      x = 170 + 70 * Math.sin(fr * 0.011 * s1 + i * 2.1) + 9 * Math.sin(fr * 0.13 * s1 + i),
      y = 58 + 26 * Math.sin(fr * 0.016 * s1 + i * 1.3) + 4 * Math.sin(fr * 0.17 + i * 3);
    g.fillStyle = 'rgba(220,225,235,.6)';
    g.fillRect(x - 1.2, y - 1.1 + ((fr >> 1) & 1) * 0.4, 1, 0.7);
    g.fillRect(x + 0.3, y - 1.1 + ((fr >> 1) & 1) * 0.4, 1, 0.7);
    g.fillStyle = '#111';
    g.fillRect(x - 0.6, y - 0.5, 1.3, 1);
  }
}
function drawLeftWall() {
  {
    const o = doorOpen(),
      D = gc('gd');
    g.fillStyle = rgbs(...gc('gw').map(v => v * 0.79));
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(30, 6);
    g.lineTo(30, 127);
    g.lineTo(0, 142);
    g.closePath();
    g.fill();
    const X0 = 0,
      X1 = 28,
      top = t => 17 + t * 9,
      bot = t => 142 - t * 14; /* wide door: the car's whole width fits through */
    g.save();
    g.beginPath();
    g.moveTo(X0, top(0));
    g.lineTo(X1, top(1));
    g.lineTo(X1, bot(1));
    g.lineTo(X0, bot(0));
    g.closePath();
    g.clip();
    {
      const DW = dayWx(),
        dw = DW.wx,
        eve = DW.sky == 'sunset',
        SK = wxSky(dw, eve),
        lf = dw == 'thundersnow' ? LTN.f : 0,
        sg = g.createLinearGradient(0, 20, 0, 92);
      SK.forEach((cl, i) => sg.addColorStop(i / 3, cl));
      g.fillStyle = sg;
      g.fillRect(0, 0, 30, 92);
      g.fillStyle = dw == 'thundersnow' ? '#8c92a6' : '#f2f0f6';
      g.fillRect(0, 92, 30, 50);
      g.fillStyle = 'rgba(0,0,0,.06)';
      g.fillRect(0, 110, 30, 32);
      if (dw == 'clear') {
        const sx = eve ? 22 : 9;
        g.fillStyle = eve ? 'rgba(255,150,90,.45)' : 'rgba(255,220,160,.4)';
        g.beginPath();
        g.arc(sx, 84, 6, 0, TAU);
        g.fill();
        g.fillStyle = eve ? '#ffd0a0' : '#fff3d8';
        g.beginPath();
        g.arc(sx, 84, 3, 0, TAU);
        g.fill();
      }
      g.fillStyle = wxTree(dw, lf);
      for (let i = 0; i < 4; i++) tri(6 + i * 6, 84 - i * 2, 2 + i * 6, 96, 10 + i * 6, 96);
      if (lf > 0.02) {
        g.fillStyle = 'rgba(220,228,255,' + (lf * 0.6).toFixed(2) + ')';
        g.fillRect(0, 0, 30, 142);
      }
      if (dw == 'fog') {
        g.fillStyle = 'rgba(214,216,222,.55)';
        g.fillRect(0, 0, 30, 142);
      }
      const nF = dw == 'clear' ? 4 : dw == 'fog' ? 0 : dw == 'blizzard' ? 26 : 14;
      for (let i = 0; i < nF; i++) {
        const f = FLAKES[i + 60];
        g.fillStyle = 'rgba(230,236,248,.85)';
        if (dw == 'blizzard') {
          const x = ((f.x * 30) / LW + fr * (1.2 + (i % 3) * 0.4) + i * 7) % 30,
            y = ((f.y * 142) / LH + fr * 0.25 + i * 9) % 142;
          g.fillRect(30 - x, y, 1.8, 0.7);
        } else
          g.fillRect(
            ((f.x * 30) / LW + Math.sin(fr * 0.02 + i) * 1.5 + 30) % 30,
            ((f.y * 142) / LH + fr * 0.3 + i * 11) % 142,
            0.9,
            0.9
          );
      }
    }
    const hh = 1 - o;
    for (let i = 0; i < 14; i++) {
      const f0 = i / 14,
        f1 = (i + 1) / 14;
      if (f0 >= hh) break;
      const yA = t => top(t) + (bot(t) - top(t)) * f0,
        yB = t => top(t) + (bot(t) - top(t)) * Math.min(f1, hh);
      g.fillStyle = i % 2 ? rgbs(D[0] - 10, D[1] - 10, D[2] - 10) : rgbs(...D);
      g.beginPath();
      g.moveTo(X0, yA(0));
      g.lineTo(X1, yA(1));
      g.lineTo(X1, yB(1));
      g.lineTo(X0, yB(0));
      g.closePath();
      g.fill();
    }
    g.restore();
    g.strokeStyle = '#1e1812';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(X0, top(0));
    g.lineTo(X1, top(1));
    g.lineTo(X1, bot(1));
    g.lineTo(X0, bot(0));
    g.stroke();
    if (o > 0) {
      g.fillStyle = 'rgba(255,236,210,' + (0.16 * o).toFixed(3) + ')';
      g.beginPath();
      g.moveTo(X1, bot(1));
      g.lineTo(X0, bot(0));
      g.lineTo(120, 200);
      g.lineTo(200, 200);
      g.closePath();
      g.fill();
    }
  }
  g.fillStyle = '#6a4a2a';
  g.fillRect(50, 46, 16, 22);
  g.fillStyle = '#f0ece0';
  g.fillRect(52, 50, 12, 16);
  g.fillStyle = '#8a8a90';
  g.fillRect(55, 44, 6, 4);
  g.fillStyle = '#7a7a84';
  for (let i = 0; i < 5; i++) g.fillRect(53.5, 53 + i * 2.6, 9 - (i % 2) * 3, 0.7);
  g.fillStyle = '#b04030';
  g.fillRect(53.5, 63.5, 5, 0.8);
  g.fillStyle = '#5a4632';
  g.fillRect(70, 62, 44, 3);
  g.fillStyle = '#3a2c1e';
  g.fillRect(73, 65, 2, 5);
  g.fillRect(109, 65, 2, 5);
  for (const [x, cl] of [
    [73, '#c03028'],
    [83, '#2c5aa8'],
    [93, '#e0b030'],
    [103, '#e8e8e4']
  ]) {
    g.fillStyle = '#8a8a90';
    g.fillRect(x, 52, 8, 10);
    g.fillStyle = cl;
    g.fillRect(x, 54, 8, 6);
    g.fillStyle = '#b0b0b6';
    g.fillRect(x, 51, 8, 1.5);
    g.fillStyle = cl;
    g.fillRect(x + 2, 60, 1, 3);
  }
  g.fillStyle = '#8a2420';
  g.fillRect(58, 88, 50, 38);
  g.fillStyle = '#a8302a';
  g.fillRect(58, 88, 50, 4);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = '#6a1a18';
    g.fillRect(60, 95 + i * 6, 46, 0.8);
    g.fillStyle = '#c8c8cc';
    g.fillRect(78, 97 + i * 6, 10, 1.2);
  }
  g.fillStyle = '#202022';
  g.fillRect(60, 126, 4, 3);
  g.fillRect(102, 126, 4, 3);
  g.fillStyle = '#b8b8c0';
  g.fillRect(55, 90, 2, 14);
  g.fillStyle = '#9aa0a8';
  g.fillRect(64, 85.5, 14, 1.6);
  g.fillStyle = '#d0a030';
  g.fillRect(84, 84.5, 4, 2.2);
  g.fillStyle = '#9aa0a8';
  g.fillRect(88, 85.2, 10, 1);
}
const GSPOTS = [
  { id: 'race', x: 158, y: 42, w: 34, h: 44, tip: 'GO RACING', act: () => go('events', evSel) },
  {
    id: 'tune',
    x: 56,
    y: 82,
    w: 54,
    h: 46,
    tip: 'TUNE THE CAR',
    act: () => {
      /* after a run the setup opens on the stage just driven; otherwise on the stage picked last time */ if (
        LAST &&
        LAST !== tuneLast
      ) {
        tuneLast = LAST;
        tuneTrack = LAST.ti;
      }
      go('tune');
    }
  },
  { id: 'records', x: 116, y: 42, w: 38, h: 33, tip: 'WORLD LEADERBOARD', act: () => go('records', evSel || 0) },
  /* a secret: a magazine lying on top of the trophy cabinet. Not in the keyboard order, it has to be found */
  {
    id: 'mag',
    x: 200,
    y: 36,
    w: 24,
    h: 9,
    tip: 'SOMETHING ON TOP OF THE CABINET...',
    act: () => {
      magPage = 0;
      magLoad();
      sfxPage();
      go('mag');
    }
  },
  { id: 'trophies', x: 196, y: 43, w: 35, h: 39, tip: 'TROPHY CABINET', act: () => go('trophies') },
  {
    id: 'shelf',
    x: 196,
    y: 82,
    w: 35,
    h: 46,
    tip: 'BOOKSHELF',
    act: () => {
      shelfRet = false;
      go('shelf');
    }
  },
  {
    id: 'paint',
    x: 68,
    y: 46,
    w: 48,
    h: 24,
    tip: 'PAINT & BODY SHOP',
    act: () => {
      draft = paintBase();
      go('paint');
    }
  },
  { id: 'data', x: 47, y: 42, w: 22, h: 28, tip: 'LAST RUN DATA', act: () => go('data') },
  {
    id: 'dog',
    x: DOG_X - 24,
    y: DOG_Y - 12,
    w: 48,
    h: 20,
    tip: 'SHH... LOKI IS SLEEPING',
    act: () => {
      let i;
      do {
        i = (Math.random() * LOKI.length) | 0;
      } while (i == lokiLast && LOKI.length > 1);
      lokiLast = i;
      msgBox = LOKI[i];
    }
  },
  {
    id: 'coffee',
    x: 266,
    y: 76,
    w: 20,
    h: 25,
    tip: 'DRINK COFFEE',
    act: () => {
      if (save.coffee) {
        writeSave();
        saveNote('GAME SAVED');
        msgBox = sayOne('refill', SAY.refill);
        return;
      }
      save.coffee = true;
      writeSave();
      saveNote('GAME SAVED');
      msgBox = sayOne('coffee', SAY.coffee);
      for (let i = 0; i < 8; i++) setTimeout(() => AC && bubble(0.035), i * 60);
    }
  },
  {
    id: 'phone',
    x: 244,
    y: 80,
    w: 22,
    h: 21,
    tip: 'TELEPHONE',
    act: () => {
      if (save.callQ && save.callQ.length) callOpen = save.callQ[0];
      else msgBox = sayOne('nocall', SAY.nocall);
    }
  },
  {
    id: 'sponsors',
    x: 232,
    y: 0,
    w: 88,
    h: 10,
    tip: 'YOUR SPONSORS - SEE OR END DEALS',
    act: () => {
      dropAsk = -1;
      go('sponsors');
    }
  },
  {
    id: 'radio',
    x: 289,
    y: 90,
    w: 18,
    h: 12,
    get tip() {
      return fr - radBoom < 600 ? 'THE RADIO IS SMOKING...' : radioOn ? radioNow() : 'RADIO OFF - CLICK TO TUNE IN';
    },
    act: () => {
      /* the radio only gets PASIRADIO: a click gives a burst of static and the next song */
      if (fr - radBoom < 600) return;
      radClk = radClk.filter(f => fr - f < 150);
      radClk.push(fr);
      /* eight clicks in under three seconds is too much for it */ if (radClk.length >= 8) {
        radClk = [];
        radBoom = fr;
        radioOn = false;
        prefSet('sisurally_radio', false);
        radioBoomSnd();
        return;
      }
      /* Pasi usually has something to say about it */ rTalk = radioOn && Math.random() < 0.75;
      radioOn = true;
      rCh = 0;
      rReset = true;
      prefSet('sisurally_radio', true);
      radioStatic();
    }
  },
  {
    id: 'bucket',
    x: 68,
    y: 142,
    w: 20,
    h: 18,
    get tip() {
      return curOwn().dirt ? 'WASH THE CAR - BUCKET AND SPONGE' : 'BUCKET AND SPONGE - THE CAR IS CLEAN';
    },
    act: washCar
  },
  { id: 'quit', x: 0, y: 8, w: 28, h: 128, tip: 'GARAGE DOOR - DRIVE TO THE TEST AREA', act: () => goTestArea() }
];
const GORDER = [
  'race',
  'tune',
  'shelf',
  'paint',
  'data',
  'records',
  'trophies',
  'phone',
  'sponsors',
  'coffee',
  'radio',
  'bucket',
  'quit'
];
/* the arrows move to the nearest thing in that direction on screen: first looking nearly straight that way (within about 27 degrees),
   then wider (45 degrees). Being off to the side costs twice as much as being far ahead. Nothing that way, and the choice stays put */
function gNav(k) {
  const ux = k == 'left' ? -1 : k == 'right' ? 1 : 0,
    uy = k == 'up' ? -1 : k == 'down' ? 1 : 0,
    cur = GSPOTS.find(q => q.id == GORDER[gsel % GORDER.length]),
    cx = cur.x + cur.w / 2,
    cy = cur.y + cur.h / 2;
  let best = -1,
    bs = 1e9;
  for (const cone of [0.5, 1]) {
    GORDER.forEach((id, i) => {
      if (i == gsel % GORDER.length) return;
      const q = GSPOTS.find(o => o.id == id),
        ahead = (q.x + q.w / 2 - cx) * ux + (q.y + q.h / 2 - cy) * uy;
      /* sideways distance to the nearest edge, so a tall door or a wide sign counts as level with you */ const side =
        ux ? Math.max(q.y - cy, 0, cy - (q.y + q.h)) : Math.max(q.x - cx, 0, cx - (q.x + q.w));
      if (ahead <= 2 || side > ahead * cone) return;
      const sc = ahead + side * 2;
      if (sc < bs) {
        bs = sc;
        best = i;
      }
    });
    if (best >= 0) break;
  }
  if (best >= 0) {
    gsel = best;
    sfxSel();
  }
}
/* the bucket on the garage floor: the only way to get the dirt and snow off the car */
let washT = 0;
function washCar() {
  if (washT) return;
  const o = curOwn();
  if (!o.dirt) {
    msgBox = sayOne('clean', SAY.clean);
    return;
  }
  msgBox = null;
  washT = 1;
}
function drawBucket() {
  const x = 78,
    y = 158,
    o = save && curOwn(),
    soap = washT > 0;
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.beginPath();
  g.ellipse(x, y, 8, 2.2, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#8a929c';
  g.beginPath();
  g.moveTo(x - 6, y - 11);
  g.lineTo(x + 6, y - 11);
  g.lineTo(x + 4.6, y);
  g.lineTo(x - 4.6, y);
  g.closePath();
  g.fill();
  g.fillStyle = '#a8b0ba';
  g.fillRect(x - 5.2, y - 9.5, 1.1, 8.5);
  g.fillStyle = '#6a727c';
  g.fillRect(x - 5.8, y - 7, 11.6, 0.7);
  g.fillRect(x - 5.2, y - 3.2, 10.4, 0.7);
  g.fillStyle = '#c0c8d2';
  g.beginPath();
  g.ellipse(x, y - 11, 6, 1.6, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#5a86b0';
  g.beginPath();
  g.ellipse(x, y - 10.8, 5, 1.1, 0, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(240,246,252,.9)';
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.arc(x - 3.6 + i * 1.8, y - 11 - (i % 2) * 0.4 + (soap ? Math.sin(fr * 0.3 + i) * 0.3 : 0), 0.7, 0, TAU);
    g.fill();
  }
  g.strokeStyle = '#5a626c';
  g.lineWidth = 0.6;
  g.beginPath();
  g.ellipse(x, y - 11, 6, 6.5, 0, Math.PI * 1.08, Math.PI * 1.92);
  g.stroke();
  if (!washT) {
    g.fillStyle = '#e8c840';
    g.fillRect(x + 1.8, y - 13.6, 4.2, 2.5);
    g.fillStyle = '#b89828';
    g.fillRect(x + 1.8, y - 11.6, 4.2, 0.6);
  }
}
/* washing, drawn over the car: the sponge goes round it, water runs off, and the dirt comes off a layer at a time */
function drawWash() {
  const o = save && curOwn();
  if (washT && o) {
    if (scr != 'garage' || driveIn < 1) {
      washT = 0;
      return;
    }
    washT++;
    const a = washT * 0.11,
      sx = 160 + Math.cos(a) * 40,
      sy = 124 + Math.sin(a * 1.7) * 9;
    g.fillStyle = 'rgba(150,190,230,.55)';
    for (let i = 0; i < 6; i++) {
      const k = (washT * 3 + i * 17) % 40;
      g.fillRect(sx - 8 + i * 3.2, sy + 4 + k * 0.6, 0.7, 1.6);
    }
    g.fillStyle = 'rgba(250,252,255,.85)';
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(sx - 3 + i * 2.2, sy - 2.6 + Math.sin(washT * 0.4 + i) * 0.6, 1, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#e8c840';
    g.fillRect(sx - 3, sy - 2, 6, 3.6);
    g.fillStyle = '#b89828';
    g.fillRect(sx - 3, sy + 1, 6, 0.6);
    if (washT % 22 == 0) {
      sfxSplash();
      if (o.dirt) {
        o.dirt.v = Math.round((o.dirt.v - 1 / 6) * 100) / 100;
        if (o.dirt.v <= 0.03) delete o.dirt;
      }
    }
    if (!o.dirt && washT % 22 == 21) {
      washT = 0;
      msgBox = sayOne('washed', SAY.washed);
      autoSave();
    }
  }
}
let shelfRet = false,
  picked = false;
/* the mirrors' own picture, as sharp as the game's */
const MC = document.createElement('canvas');
const MIR = { ok: 0 };
function fitMirror() {
  if (MC.width == c.width) return;
  MC.width = c.width;
  MC.height = c.height;
  MIR.ok = 0;
}
function back(si, gi) {
  if (shelfRet) go('shelf', si);
  else go('garage', gi);
}
function cashTag(x, y) {
  const s = 'CASH ' + mk(save.money),
    w = s.length * 3.95 + 9;
  g.fillStyle = 'rgba(6,10,20,.94)';
  g.fillRect(x - w, y, w, 11);
  g.strokeStyle = PAL.warm;
  g.lineWidth = 0.6;
  g.strokeRect(x - w + 0.3, y + 0.3, w - 0.6, 10.4);
  txt(s, x - 4.5, y + 7.8, PAL.warm, 6.5, 'right', 0);
}
function phc(c, bw) {
  if (!bw) return c;
  let r,
    gg,
    b,
    a = 1;
  if (c[0] == '#') {
    if (c.length == 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    r = parseInt(c.slice(1, 3), 16);
    gg = parseInt(c.slice(3, 5), 16);
    b = parseInt(c.slice(5, 7), 16);
  } else {
    const v = c.match(/[\d.]+/g).map(Number);
    r = v[0];
    gg = v[1];
    b = v[2];
    a = v[3] != null ? v[3] : 1;
  }
  const l = Math.round(r * 0.3 + gg * 0.59 + b * 0.11);
  return 'rgba(' + l + ',' + l + ',' + l + ',' + a + ')';
}
function drawJumpPhoto(x, y, w, h, bw, car) {
  car = car || makinenParts();
  g.save();
  g.translate(x, y);
  g.scale(w / 40, h / 32);
  g.beginPath();
  g.rect(0, 0, 40, 32);
  g.clip();
  const sk = g.createLinearGradient(0, 0, 0, 20);
  sk.addColorStop(0, phc('#aeb4ba', bw));
  sk.addColorStop(1, phc('#e2ded2', bw));
  g.fillStyle = sk;
  g.fillRect(0, 0, 40, 32);
  g.fillStyle = phc('#4e544a', bw);
  for (let i = 0; i < 15; i++) {
    const tx = i * 3 - 1,
      th = 3.5 + ((i * 37) % 5);
    tri(tx, 17.5 - th, tx - 1.9, 18.5, tx + 1.9, 18.5);
  }
  g.fillRect(0, 18, 40, 2);
  g.fillStyle = phc('#ecebe4', bw);
  g.beginPath();
  g.moveTo(0, 32);
  g.lineTo(0, 23.5);
  g.quadraticCurveTo(9, 19.5, 17, 24.8);
  g.lineTo(40, 26.5);
  g.lineTo(40, 32);
  g.closePath();
  g.fill();
  g.strokeStyle = phc('#cfccc2', bw);
  g.lineWidth = 0.5;
  g.beginPath();
  g.moveTo(0, 26);
  g.quadraticCurveTo(9, 22.6, 17, 26.2);
  g.lineTo(40, 28.4);
  g.stroke();
  g.fillStyle = phc('rgba(70,70,80,.28)', bw);
  g.beginPath();
  g.ellipse(25, 28.4, 6.5, 0.9, 0, 0, TAU);
  g.fill();
  for (let i = 0; i < 7; i++) {
    const sx = 29 + i * 1.6,
      sy = 25.9 + (i % 2) * 0.5;
    g.fillStyle = [phc('#33343a', bw), phc('#6a2a24', bw), phc('#2a3a5a', bw), phc('#4a4a3a', bw)][i % 4];
    g.fillRect(sx, sy - 2.6, 1.2, 2.6);
    g.fillStyle = phc('#d4c0a8', bw);
    g.fillRect(sx + 0.2, sy - 3.3, 0.8, 0.8);
  }
  g.fillStyle = phc('rgba(252,252,252,.9)', bw);
  for (let i = 0; i < 22; i++) {
    const px = 6 + ((i * 13) % 11) + i * 0.25,
      py = 17 + ((i * 7) % 7) - i * 0.1;
    g.fillRect(px, py, 0.6 + (i % 3) * 0.45, 0.6 + (i % 2) * 0.4);
  }
  if (car) {
    g.save();
    g.translate(21.5, 12.2);
    g.rotate(-0.12);
    drawShowCar(0, 0, 45, Math.PI - 0.32, car, 1.35, 0, 0, 0, null, 0);
    g.restore();
  } else {
    g.save();
    g.translate(21.5, 13.8);
    g.rotate(-0.15);
    g.scale(1.3, 1.3);
    g.fillStyle = phc('#121214', bw);
    g.beginPath();
    g.arc(-4.6, 2.5, 1.75, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(4.3, 2.7, 1.75, 0, TAU);
    g.fill();
    g.fillStyle = phc('#8a8a90', bw);
    g.fillRect(-5, 2.1, 0.8, 0.8);
    g.fillRect(3.9, 2.3, 0.8, 0.8);
    g.fillStyle = phc('#a42628', bw);
    g.fillRect(-7, -1.2, 14, 3.5);
    g.fillStyle = phc('#7a1a1c', bw);
    g.fillRect(-7, 1.6, 14, 0.7);
    g.fillStyle = phc('#a42628', bw);
    g.beginPath();
    g.moveTo(-6, -1.2);
    g.lineTo(-5.4, -4.6);
    g.lineTo(3.2, -4.6);
    g.lineTo(4.6, -1.2);
    g.closePath();
    g.fill();
    g.fillStyle = phc('#f2f0ea', bw);
    g.fillRect(-5.6, -5.3, 9, 0.9);
    g.fillStyle = phc('#2c323c', bw);
    g.beginPath();
    g.moveTo(-5.1, -1.6);
    g.lineTo(-4.7, -4.1);
    g.lineTo(-1, -4.1);
    g.lineTo(-1, -1.6);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(-0.4, -1.6);
    g.lineTo(-0.4, -4.1);
    g.lineTo(2.9, -4.1);
    g.lineTo(3.9, -1.6);
    g.closePath();
    g.fill();
    g.fillStyle = phc('#f2f0ea', bw);
    g.beginPath();
    g.arc(-2.6, 0.4, 1.3, 0, TAU);
    g.fill();
    g.fillStyle = phc('#222', bw);
    g.fillRect(-2.9, -0.2, 0.6, 1.2);
    g.fillStyle = phc('#f4ecbc', bw);
    g.fillRect(6.4, -0.9, 0.8, 1.2);
    g.fillStyle = phc('#f6f0c8', bw);
    g.beginPath();
    g.arc(7.4, 0.2, 0.7, 0, TAU);
    g.fill();
    g.fillStyle = phc('#222', bw);
    g.fillRect(-7.2, 1, 1.2, 0.6);
    g.restore();
  }
  for (let i = 0; i < 70; i++) {
    g.fillStyle = i % 2 ? phc('rgba(0,0,0,.09)', bw) : phc('rgba(255,255,255,.1)', bw);
    g.fillRect((i * 53) % 40, (i * 29 + i * 0.37) % 32, 0.5, 0.5);
  }
  const vg = g.createRadialGradient(20, 16, 9, 20, 16, 27);
  vg.addColorStop(0, phc('rgba(0,0,0,0)', bw));
  vg.addColorStop(1, phc('rgba(50,36,12,.38)', bw));
  g.fillStyle = vg;
  g.fillRect(0, 0, 40, 32);
  g.fillStyle = phc('rgba(190,150,80,.13)', bw);
  g.fillRect(0, 0, 40, 32);
  g.restore();
}
const REC_BOARD = { x: 119, y: 46, w: 32, h: 25 };
/* the framed black-and-white jump photo on the wall: Timo's MINI, or once you are the Flying Finn, your own car */
function drawRecBoard(r, finn) {
  r = r || REC_BOARD;
  if (finn == null) finn = !!(save && save.flyin) && scr != 'crown';
  const X = r.x,
    Y = r.y,
    Wd = r.w,
    Hd = r.h,
    k = Wd / 50;
  g.strokeStyle = '#1a1612';
  g.lineWidth = 0.5 * k;
  g.beginPath();
  g.moveTo(X + 10 * k, Y + 1 * k);
  g.lineTo(X + Wd / 2, Y - 4 * k);
  g.lineTo(X + Wd - 10 * k, Y + 1 * k);
  g.stroke();
  g.fillStyle = '#8a8a90';
  g.fillRect(X + Wd / 2 - 0.8 * k, Y - 5 * k, 1.6 * k, 1.6 * k);
  g.fillStyle = 'rgba(10,8,6,.5)';
  g.fillRect(X + 1.5 * k, Y + 1.5 * k, Wd, Hd);
  g.fillStyle = '#14100c';
  g.fillRect(X, Y, Wd, Hd);
  g.fillStyle = '#2e241a';
  g.fillRect(X + k, Y + k, Wd - 2 * k, Hd - 2 * k);
  g.fillStyle = '#ecebe6';
  g.fillRect(X + 3 * k, Y + 3 * k, Wd - 6 * k, Hd - 6 * k);
  drawJumpPhoto(X + 5.5 * k, Y + 5.5 * k, Wd - 11 * k, Hd - 11 * k, 1, finn ? finnParts() : null);
  if (finn) txt('FLYING FINN', X + Wd / 2, Y + Hd - 3.6 * k, '#4a4640', 2.6 * k, 'center', 0);
  {
    /* the gold trophy stands in the snow in the corner of the picture, under the same glass */ const px = X + 5.5 * k,
      py = Y + Hd - 5.5 * k;
    g.save();
    g.beginPath();
    g.rect(px, Y + 5.5 * k, Wd - 11 * k, Hd - 11 * k);
    g.clip();
    g.fillStyle = 'rgba(60,50,30,.25)';
    g.beginPath();
    g.ellipse(px + 5 * k, py - 0.8 * k, 4 * k, 0.9 * k, 0, 0, TAU);
    g.fill();
    drawCup(px + 5 * k, py - 0.9 * k, 1.45 * k, 1);
    g.fillStyle = 'rgba(190,150,80,.12)';
    g.fillRect(px + 1 * k, py - 9 * k, 8 * k, 9 * k);
    g.restore();
  }
  g.fillStyle = 'rgba(255,255,255,.07)';
  tri(X + 3 * k, Y + 3 * k, X + 22 * k, Y + 3 * k, X + 3 * k, Y + 22 * k);
}
function drawCup(x, y, s, pl) {
  const C =
    pl == 1
      ? ['#f0c840', '#a07a18', '#fff0a0']
      : pl == 2
        ? ['#d0d4dc', '#7a808a', '#ffffff']
        : ['#c8803c', '#7a4a1c', '#f0b070'];
  g.fillStyle = '#2a1e14';
  g.fillRect(x - 1.5 * s, y - s, 3 * s, s);
  g.fillStyle = C[1];
  g.fillRect(x - 0.35 * s, y - 2.1 * s, 0.7 * s, 1.2 * s);
  g.fillRect(x - s, y - 1.3 * s, 2 * s, 0.4 * s);
  g.fillStyle = C[0];
  g.beginPath();
  g.moveTo(x - 1.6 * s, y - 4.9 * s);
  g.lineTo(x + 1.6 * s, y - 4.9 * s);
  g.lineTo(x + 0.7 * s, y - 2.1 * s);
  g.lineTo(x - 0.7 * s, y - 2.1 * s);
  g.closePath();
  g.fill();
  g.strokeStyle = C[0];
  g.lineWidth = 0.35 * s;
  g.beginPath();
  g.arc(x - 1.45 * s, y - 3.9 * s, 0.65 * s, Math.PI * 0.5, Math.PI * 1.5);
  g.stroke();
  g.beginPath();
  g.arc(x + 1.45 * s, y - 3.9 * s, 0.65 * s, -Math.PI * 0.5, Math.PI * 0.5);
  g.stroke();
  g.fillStyle = C[2];
  g.fillRect(x - 1.1 * s, y - 4.6 * s, 0.4 * s, 1.6 * s);
}
function drawTrophyCab() {
  /* stands on top of the bookshelf */ const X = 198,
    Y = 46,
    Wd = 31,
    Hd = 36,
    ih = (Hd - 6) / 4;
  g.fillStyle = 'rgba(10,8,6,.55)';
  g.fillRect(X + 1, Y + Hd - 1, Wd + 2, 3);
  g.fillStyle = '#4a2e1a';
  g.fillRect(X, Y, Wd, Hd);
  g.fillStyle = '#6a4428';
  g.fillRect(X - 1, Y - 2, Wd + 2, 3);
  g.fillStyle = '#120e0a';
  g.fillRect(X + 2, Y + 3, Wd - 4, Hd - 6);
  for (let k = 0; k < 4; k++) {
    const ci = 3 - k,
      yb = Y + 3 + ih * (k + 1);
    g.fillStyle = '#6a4428';
    g.fillRect(X + 2, yb - 1.2, Wd - 4, 1.2);
    g.fillStyle = ci <= save.cls ? '#c8a048' : '#3a2e1c';
    g.fillRect(X + Wd / 2 - 2, yb - 1, 4, 0.8);
    /* cups in two staggered rows (back row raised) once there are more stages than fit side by side */
    const n = TRACKS.length,
      rows = n > 6 ? 2 : 1,
      per = Math.ceil(n / rows),
      slot = (Wd - 6) / per,
      sc = Math.min(0.95, slot / 4.4);
    for (let row = rows - 1; row >= 0; row--)
      for (let ti = row; ti < n; ti += rows) {
        const r = save.results[ti + '_' + ci];
        if (!r || r > 3) continue;
        const col = (ti - row) / rows;
        drawCup(X + 3 + slot * (col + 0.5) + (row ? slot * 0.35 : 0), yb - 1.2 - (row ? 1.8 : 0), sc, r);
      }
  }
  g.fillStyle = 'rgba(180,200,230,.06)';
  g.fillRect(X + 2, Y + 3, Wd - 4, Hd - 6);
  g.strokeStyle = 'rgba(220,235,255,.16)';
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(X + 5, Y + Hd - 4);
  g.lineTo(X + 18, Y + 4);
  g.moveTo(X + 11, Y + Hd - 4);
  g.lineTo(X + 24, Y + 4);
  g.stroke();
  g.fillStyle = '#c8a048';
  g.fillRect(X + Wd - 5, Y + Hd / 2 - 2, 1, 4);
}
const SHELF = [
  { n: "KAAPPINEN'S AUTOPARTS", d: 'PARTS AND TIRES CATALOGUE', c: '#e8c040', ic: 'parts', go: () => go('parts') },
  {
    n: 'AUTOJERMU',
    d: 'BUY AND CHANGE CARS',
    c: '#a03028',
    ic: 'car',
    go: () => {
      go('dealer');
      sel = Math.max(
        0,
        CARS.findIndex(x => x.id == save.car)
      );
    }
  },
  { n: 'CAREER STATS', d: 'RESULTS, BEST TIMES AND RECORDS', c: '#2f5a8a', ic: 'stats', go: () => go('stats') },
  { n: 'FINANCE BOOK', d: 'EARNINGS, REPAIRS AND TAXES', c: '#2a5a50', ic: 'fin', go: () => go('finance') },
  { n: 'MY NOTEBOOK', d: 'TIPS AND TRICKS', c: '#3a6a3a', ic: 'note', go: () => go('notebook') },
  {
    n: 'THE STORY SO FAR',
    d: 'HOW IT ALL STARTED',
    c: '#7a3a6a',
    ic: 'story',
    go: () => {
      storyT = 0;
      go('story');
    }
  },
  { n: 'SETTINGS', d: 'GRAPHICS, SOUND AND CAMERA', c: '#6a6e78', ic: 'gear', go: () => go('settings') },
  {
    n: 'PATCH NOTES',
    d: 'WHAT IS NEW IN EACH VERSION',
    c: '#3a5a7a',
    ic: 'patch',
    go: () => {
      save.seenV = VERSION;
      writeSave();
      patchY = 0;
      go('patch');
    }
  },
  {
    n: 'CREDITS & FEEDBACK',
    d: 'WHO MADE IT, AND WHERE TO SEND FEEDBACK',
    c: '#b8862a',
    ic: 'credits',
    go: () => go('credits')
  }
];
/* the first six are the garage books; settings, patch notes and credits stand a little apart at the end of the shelf */
const SHELF_SPLIT = 6,
  shelfY = i => 44 + i * 13.2 + (i >= SHELF_SPLIT ? 8 : 0),
  shelfIx = ic => SHELF.findIndex(o => o.ic == ic);
const FEEDBACK_MAIL = 'info@sisurally.net';
let patchY = 0;
/* little cover icons for the bookshelf, 12x12 at (x,y) */
function shelfIcon(o, x, y) {
  const c = o.c;
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.fillRect(x + 1, y + 1, 12, 12);
  if (o.ic == 'patch') {
    /* a printed sheet with a red NEW corner */ g.fillStyle = '#e8e4d8';
    g.fillRect(x + 1, y, 10, 12);
    g.fillStyle = '#6a6e78';
    for (let r = 0; r < 4; r++) g.fillRect(x + 2.5, y + 3.4 + r * 2.2, 7 - (r % 2) * 2, 0.8);
    g.fillStyle = '#d03a2a';
    g.fillRect(x + 6, y, 5, 2.6);
    return;
  }
  if (o.ic == 'credits') {
    /* a golden book with a letter on the cover */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#7a5418';
    g.fillRect(x, y, 1.2, 12);
    g.fillStyle = '#f4f0e6';
    g.fillRect(x + 2.6, y + 3.4, 8, 5.6);
    g.strokeStyle = '#8a7a5a';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(x + 2.6, y + 3.4);
    g.lineTo(x + 6.6, y + 6.6);
    g.lineTo(x + 10.6, y + 3.4);
    g.stroke();
    g.fillStyle = '#d03a2a';
    g.fillRect(x + 8.4, y + 6.8, 1.6, 1.6);
    return;
  }
  if (o.ic == 'parts') {
    /* yellow parts catalogue with a spanner */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#2a2a30';
    g.fillRect(x, y, 12, 2.4);
    txt('KA', x + 6, y + 2, '#e8c040', 2.6, 'center', 0);
    g.save();
    g.translate(x + 6, y + 7.4);
    g.rotate(-0.7);
    g.fillStyle = '#4a4e58';
    g.fillRect(-0.8, -3.6, 1.6, 7.2);
    g.beginPath();
    g.arc(0, -3.8, 1.9, 0, TAU);
    g.fill();
    g.fillStyle = c;
    g.fillRect(-0.6, -6, 1.2, 2.4);
    g.fillStyle = '#4a4e58';
    g.beginPath();
    g.arc(0, 3.8, 1.6, 0, TAU);
    g.fill();
    g.restore();
  } else if (o.ic == 'car') {
    /* glossy car magazine: red cover, white masthead, a car */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#f4f0e6';
    g.fillRect(x + 0.8, y + 0.8, 10.4, 2.6);
    g.fillStyle = c;
    g.fillRect(x + 1.6, y + 1.6, 8.8, 1);
    g.fillStyle = '#f0c040';
    g.fillRect(x + 1.5, y + 7, 9, 2.2);
    g.fillRect(x + 3.3, y + 5.3, 4.6, 1.9);
    g.fillStyle = '#3a3c66';
    g.fillRect(x + 4, y + 5.8, 3.2, 1.3);
    g.fillStyle = '#141418';
    g.beginPath();
    g.arc(x + 3.6, y + 9.4, 1.2, 0, TAU);
    g.arc(x + 8.4, y + 9.4, 1.2, 0, TAU);
    g.fill();
  } else if (o.ic == 'stats') {
    /* blue binder with a bar chart */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#e8ecf4';
    g.fillRect(x + 1.5, y + 1.5, 9, 9);
    g.fillStyle = '#d8a030';
    for (const [i, h] of [
      [0, 3],
      [1, 5.5],
      [2, 4],
      [3, 7]
    ])
      g.fillRect(x + 2.5 + i * 2, y + 9.5 - h, 1.4, h);
    g.fillStyle = '#2a2a30';
    g.fillRect(x + 2, y + 9.5, 8, 0.5);
  } else if (o.ic == 'fin') {
    /* dark green account book with a coin */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#c8a050';
    g.fillRect(x, y, 1.4, 12);
    g.fillStyle = '#f4f0e6';
    g.fillRect(x + 2.8, y + 1.6, 8, 3);
    g.fillStyle = '#e8b830';
    g.beginPath();
    g.arc(x + 6.8, y + 8.2, 2.7, 0, TAU);
    g.fill();
    txt('M', x + 6.8, y + 9.6, '#6a4a10', 3.8, 'center', 0);
  } else if (o.ic == 'note') {
    /* green spiral notebook */ g.fillStyle = c;
    g.fillRect(x + 1, y, 11, 12);
    g.fillStyle = '#f4eed8';
    g.fillRect(x + 3.5, y + 2.5, 6.5, 4);
    g.fillStyle = '#8a8a90';
    for (let i = 0; i < 5; i++) g.fillRect(x, y + 1 + i * 2.4, 2.4, 1);
    g.fillStyle = '#6a6a70';
    g.fillRect(x + 4.5, y + 3.8, 4.5, 0.5);
    g.fillRect(x + 4.5, y + 5, 3.5, 0.5);
  } else if (o.ic == 'story') {
    /* old purple photo album with a snapshot */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#c8a050';
    g.fillRect(x, y, 1.2, 12);
    g.fillStyle = '#f4f0e6';
    g.fillRect(x + 2.6, y + 2.4, 7.4, 7);
    g.fillStyle = '#8ab0d8';
    g.fillRect(x + 3.4, y + 3.2, 5.8, 3.2);
    g.fillStyle = '#e8eef6';
    g.fillRect(x + 3.4, y + 6.4, 5.8, 2.2);
    g.fillStyle = '#a03028';
    g.fillRect(x + 4.6, y + 5.4, 3, 1.4);
  } else {
    /* settings: a cog */ g.fillStyle = '#3a3c44';
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#c8ccd4';
    g.save();
    g.translate(x + 6, y + 6);
    for (let i = 0; i < 8; i++) {
      g.rotate(TAU / 8);
      g.fillRect(-0.9, -5, 1.8, 2.2);
    }
    g.beginPath();
    g.arc(0, 0, 3.4, 0, TAU);
    g.fill();
    g.fillStyle = '#3a3c44';
    g.beginPath();
    g.arc(0, 0, 1.4, 0, TAU);
    g.fill();
    g.restore();
  }
}
const CAMN = ['HELICOPTER', 'CHASE', 'COCKPIT'];
