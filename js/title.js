/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Title screen: the backgrounds, the rally cars racing past and the forest animals */
/* ---------- backgrounds ---------- */
const mStars = [],
  farT = [],
  nearT = [];
(() => {
  const r = rng(11);
  for (let i = 0; i < 80; i++)
    mStars.push({ x: (r() * LW) | 0, y: (r() * 100) | 0, p: (r() * 240) | 0, c: r() < 0.3 ? '#8f9cb8' : '#4a5674' });
  for (let x = 0; x < LW; x += 3 + r() * 4) farT.push({ x, h: 4 + r() * 7 });
  for (let i = 0; i < 8; i++) {
    nearT.push({ x: r() * 46, h: 34 + r() * 34, b: 168 + r() * 12 });
    nearT.push({ x: LW - r() * 46, h: 34 + r() * 34, b: 168 + r() * 12 });
  }
  nearT.sort((a, b) => a.b - b.b);
})();
const hillY = x => 104 + Math.sin(x * 0.021) * 7 + Math.sin(x * 0.053 + 1) * 4,
  groundY = x => 146 + Math.sin(x * 0.03 + 2) * 3;
function spruceSil(x, b, h, c1, c2) {
  c1 = c1 || '#22304a';
  c2 = c2 || '#e8d8d8';
  g.fillStyle = c1;
  g.fillRect(x - 1, b - h * 0.12, 2, h * 0.12);
  for (let k = 0; k < 4; k++) {
    const by = b - h * (0.08 + k * 0.21),
      ty = by - h * 0.32,
      w = h * (0.3 - k * 0.06);
    g.fillStyle = c1;
    tri(x, ty, x - w, by, x + w, by);
    g.fillStyle = c2;
    tri(x, ty, x - w * 0.8, by - h * 0.03, x - w * 0.1, by - h * 0.07);
  }
}
function drawNight(tl) {
  const gr = g.createLinearGradient(0, 0, 0, 118);
  gr.addColorStop(0, '#3e5a96');
  gr.addColorStop(0.45, '#9c8cbc');
  gr.addColorStop(0.8, '#f0aa8c');
  gr.addColorStop(1, '#ffd49a');
  g.fillStyle = gr;
  g.fillRect(0, 0, LW, 118);
  g.fillStyle = 'rgba(255,255,255,.04)';
  for (let y = 0; y < 118; y += 3) g.fillRect(0, y, LW, 1);
  for (const s of mStars)
    if (s.y < 26) {
      g.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.2 * Math.sin(fr * 0.02 + s.p)).toFixed(2) + ')';
      g.fillRect(s.x, s.y, 1, 1);
    }
  if (tl) aurora();
  const sx = 196,
    sy = 102 + Math.sin(fr * 0.002) * 1.5;
  for (const [r, a] of [
    [70, 0.08],
    [40, 0.14],
    [22, 0.3]
  ]) {
    g.fillStyle = 'rgba(255,214,150,' + a + ')';
    g.beginPath();
    g.arc(sx, sy, r, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#fff3d8';
  g.beginPath();
  g.arc(sx, sy, 11, 0, TAU);
  g.fill();
  g.fillStyle = '#8a80b0';
  g.beginPath();
  g.moveTo(0, LH);
  for (let x = 0; x <= LW; x += 4) g.lineTo(x, hillY(x));
  g.lineTo(LW, LH);
  g.fill();
  g.fillStyle = '#6e6a9c';
  for (const t of farT) {
    const y = hillY(t.x) + 1;
    tri(t.x, y - t.h, t.x - t.h * 0.3, y, t.x + t.h * 0.3, y);
  }
  if (tl) {
    titleCabin();
    titleElk();
  }
  g.fillStyle = '#dcd2e2';
  g.beginPath();
  g.moveTo(0, LH);
  for (let x = 0; x <= LW; x += 4) g.lineTo(x, groundY(x));
  g.lineTo(LW, LH);
  g.fill();
  g.fillStyle = '#fbe6d6';
  for (let x = 0; x < LW; x += 4) g.fillRect(x, groundY(x) | 0, 4, 1.2);
  if (tl) {
    g.fillStyle = 'rgba(150,140,190,.28)';
    for (let x = 0; x < LW; x += 2) {
      const y = groundY(x);
      g.fillRect(x, y + 2.2, 2, 0.8);
      g.fillRect(x, y + 6.4, 2, 1);
    }
    titleHare(0);
    titleCar();
    titleFox();
    titleHare(1);
  }
  g.fillStyle = 'rgba(120,110,170,.22)';
  for (const t of nearT) {
    const dir = t.x < LW / 2 ? -1 : 1;
    g.beginPath();
    g.moveTo(t.x - 3, t.b);
    g.lineTo(t.x + 3, t.b);
    g.lineTo(t.x + dir * t.h * 1.4, t.b + 6);
    g.lineTo(t.x + dir * t.h * 1.4 - 6 * dir, t.b + 8);
    g.fill();
  }
  for (const t of nearT) spruceSil(t.x, t.b, t.h);
  if (tl) titleOwl();
  for (let i = 0; i < (tl ? 150 : 40); i++) {
    const f = FLAKES[i];
    g.fillStyle = 'rgba(255,255,255,' + (0.4 + f.z * 0.5).toFixed(2) + ')';
    const s = f.z > 0.8 ? 1.4 : 0.8;
    g.fillRect(f.x, f.y, s, s);
  }
}
function aurora() {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let b = 0; b < 3; b++) {
    const y0 = 8 + b * 7,
      col = b == 1 ? [150, 110, 230] : [90, 240, 160];
    for (let x = 0; x < LW; x += 2) {
      const w = Math.sin(x * 0.018 + fr * 0.006 + b * 2) * 6 + Math.sin(x * 0.047 - fr * 0.009 + b) * 3,
        a = Math.max(0, Math.sin(x * 0.011 + fr * 0.004 + b * 1.7)) * 0.13 * (1 - b * 0.25),
        h = 14 + Math.sin(x * 0.03 + fr * 0.01 + b) * 6;
      if (a < 0.01) continue;
      const gr = g.createLinearGradient(0, y0 + w, 0, y0 + w + h);
      gr.addColorStop(0, 'rgba(' + col + ',0)');
      gr.addColorStop(0.7, 'rgba(' + col + ',' + a.toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = gr;
      g.fillRect(x, y0 + w, 2, h);
    }
  }
  g.restore();
}
function titleCabin() {
  const x = 62,
    y = hillY(62) + 1;
  g.fillStyle = '#4a4470';
  g.fillRect(x - 6, y - 6, 12, 6);
  g.beginPath();
  g.moveTo(x - 8, y - 6);
  g.lineTo(x, y - 11);
  g.lineTo(x + 8, y - 6);
  g.closePath();
  g.fill();
  g.fillStyle = '#f4f0fa';
  g.beginPath();
  g.moveTo(x - 8.5, y - 6);
  g.lineTo(x, y - 11.5);
  g.lineTo(x + 8.5, y - 6);
  g.lineTo(x + 7, y - 6.8);
  g.lineTo(x, y - 10.2);
  g.lineTo(x - 7, y - 6.8);
  g.closePath();
  g.fill();
  const fl = 0.75 + 0.25 * Math.sin(fr * 0.13) * Math.sin(fr * 0.071);
  g.fillStyle = 'rgba(255,190,90,' + (0.18 * fl).toFixed(3) + ')';
  g.beginPath();
  g.arc(x - 2, y - 3, 5, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,206,120,' + fl.toFixed(2) + ')';
  g.fillRect(x - 3.5, y - 4.5, 3, 2.5);
  g.fillStyle = '#3a3460';
  g.fillRect(x + 3, y - 12, 2, 4);
  for (let i = 0; i < 6; i++) {
    const t = (fr * 0.006 + i / 6) % 1,
      px = x + 4 + t * 14 + Math.sin(t * 6 + i) * 2,
      py = y - 13 - t * 22;
    g.fillStyle = 'rgba(230,226,240,' + (0.35 * (1 - t)).toFixed(3) + ')';
    g.beginPath();
    g.arc(px, py, 1 + t * 3, 0, TAU);
    g.fill();
  }
}
/* ---------- title screen: a pack of rally cars racing past at dusk ---------- */
const TC_SPD = 1.7,
  TC_LEN = 640;
const TPACK = [
  {
    d: 0,
    lane: 7,
    s: 1.12,
    ph: 0,
    id: 'fjord',
    look: { pi: 0, pi2: 11, pi3: 4, stripes: 2, number: 2, lights: 1, flaps: 1, rim: 4, wheels: 1, flag: 1, flagpos: 0 }
  },
  {
    d: -34,
    lane: 2.5,
    s: 1,
    ph: 2.1,
    id: 'minni',
    look: { pi: 4, pi2: 0, pi3: 0, stripes: 0, number: 5, lights: 2, bumper: 1, flaps: 2, rim: 4, wheels: 1 }
  },
  {
    d: -70,
    lane: -1.5,
    s: 0.9,
    ph: 4.2,
    id: 'audit',
    look: { pi: 12, pi2: 7, pi3: 7, stripes: 0, livery: 3, number: 1, spoiler: 3, lights: 3, rim: 5, wheels: 2 }
  }
];
const tcT = () => fr % TC_LEN;
function tcX(c) {
  const t = tcT();
  return -70 + t * TC_SPD + c.d + Math.sin(t * 0.021 + c.ph) * 12 + Math.sin(t * 0.047 + c.ph * 1.7) * 5;
}
/* lead car position (the hare listens for it) */
function titleCarX() {
  const x = Math.max(...TPACK.map(tcX));
  return x > LW + 90 ? null : x;
}
/* the moment in the loop when the last car has left the screen */
const TC_GONE = (() => {
  for (let t = 60; t < TC_LEN; t++) {
    const x = Math.max(
      ...TPACK.map(c => -70 + t * TC_SPD + c.d + Math.sin(t * 0.021 + c.ph) * 12 + Math.sin(t * 0.047 + c.ph * 1.7) * 5)
    );
    if (x > LW + 90) return t;
  }
  return TC_LEN;
})();
function titleCar() {
  /* once the pack is off the screen, a new one is on its way */ {
    const lp = Math.floor(fr / TC_LEN);
    if (tcT() >= TC_GONE && tcLoop != lp) {
      tcLoop = lp;
      shuffleTitleCars();
    }
  }
  if (titleCarX() == null) return;
  /* speed streaks over the snow */
  g.fillStyle = 'rgba(255,255,255,.35)';
  for (let i = 0; i < 14; i++) {
    const sp = 3 + ((i * 7) % 5),
      x = LW + 30 - ((fr * sp + i * 97) % (LW + 90)),
      y = groundY(x) + 3 + ((i * 5) % 13),
      l = 10 + ((i * 11) % 18);
    g.fillRect(x, y, l, 0.6);
  }
  [...TPACK].sort((a, b) => a.lane - b.lane).forEach(tcDraw);
}
function tcDraw(c) {
  const x = tcX(c);
  if (x < -60 || x > LW + 60) return;
  const s = c.s,
    y = groundY(x) + c.lane,
    a = Math.atan2(groundY(x + 8) - groundY(x - 8), 16),
    t = fr + c.ph * 40,
    bump = Math.sin(t * 0.53) * 0.45 + Math.sin(t * 0.21) * 0.3,
    pitch = Math.sin(t * 0.09) * 0.025;
  /* snow roost behind the rear wheels */
  for (let j = 0; j < 6; j++) {
    const cx = x - 16 * s - j * 8 * s + Math.sin(t * 0.05 + j) * 1.5,
      cy = y - 3 * s - j * 1.8 * s,
      r = (2.5 + j * 2) * s;
    g.fillStyle = 'rgba(248,244,252,' + (0.22 * (1 - j / 6)).toFixed(3) + ')';
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.fill();
  }
  for (let i = 0; i < 34; i++) {
    const sp = 0.8 + ((i * 13) % 7) / 7,
      k = ((t * 2.8 * sp + i * 29) % 100) / 100,
      lift = (4 + ((i * 7) % 5) * 1.8) * s,
      px = x - 13 * s - k * (34 + (i % 6) * 5) * s,
      py = y - 1 - Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.9) * lift + k * k * 3,
      sz = (1 + k * 1.6) * s;
    g.fillStyle = 'rgba(252,250,255,' + (0.8 * (1 - k)).toFixed(3) + ')';
    g.fillRect(px, py, sz, sz);
  }
  g.save();
  g.translate(x, y);
  g.rotate(a + pitch);
  g.scale(s, s);
  /* headlight + rally light beams */
  g.save();
  g.globalCompositeOperation = 'lighter';
  const lg = g.createLinearGradient(18, 0, 90, 0);
  lg.addColorStop(0, 'rgba(255,236,180,.5)');
  lg.addColorStop(1, 'rgba(255,236,180,0)');
  g.fillStyle = lg;
  g.beginPath();
  g.moveTo(18, -6.5);
  g.lineTo(90, -16);
  g.lineTo(90, 4);
  g.lineTo(18, -4);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,236,180,.16)';
  g.beginPath();
  g.ellipse(48, 1, 30, 3, 0, 0, TAU);
  g.fill();
  g.restore();
  /* ground shadow */
  g.fillStyle = 'rgba(60,50,110,.35)';
  g.beginPath();
  g.ellipse(0, 0.6, 21, 1.6, 0, 0, TAU);
  g.fill();
  g.translate(0, bump - 1);
  /* the car itself: a real game car with a livery you could build in the paint shop, wheels spinning */
  const P = tcParts(c),
    ph = (fr >> 1) % 8,
    gp = P.wheels ? P.wc[ph] || (P.wc[ph] = P.body.concat(...P.wheels.map(w => w.ph[ph]))) : P,
    sc = TC_SC,
    o = showPj(0, 0, sc)([0, 0, 0]);
  drawShowCar(-o[0], -o[1], sc, Math.PI, gp, 0.85, 0, 0, 0, null, 0);
  g.restore();
}
/* title cars: models and looks that can all be made in the game */
const TC_SC = 112;
let tcCache = {};
/* every visit to the title screen brings a different pack: three different cars, each in its own random paint and kit */
function shuffleTitleCars() {
  const R = rng((Math.random() * 1e9) | 0),
    ids = shuffleR(
      CARS.map(c => c.id),
      R
    );
  const pk = a => a[(R() * a.length) | 0],
    flag = () => 1 + ((R() * (KIT.flag.o.length - 1)) | 0),
    /* everyday car colours: white, cream, silver, black, red, dark red, yellow, green, blue, navy, graphite, brown */ BASIC =
      [0, 1, 2, 3, 4, 5, 7, 9, 11, 12, 14, 13];
  TPACK.forEach((c, i) => {
    c.id = ids[i % ids.length];
    const d = carBy(c.id),
      r = R();
    let L;
    if (r < 0.45) {
      /* plain: one ordinary colour, hardly any kit */ L = Object.assign(defLook(d), {
        pi: pk(BASIC),
        stripes: 0,
        livery: 0,
        decal: 0,
        txt: '',
        spoiler: 0,
        bonnet: 0,
        lights: R() < 0.4 ? 1 + ((R() * 2) | 0) : 0,
        rim: (R() * 5) | 0,
        wheels: pk([0, 0, 1, 3]),
        number: R() < 0.4 ? 1 + ((R() * (KIT.number.o.length - 1)) | 0) : 0,
        flag: R() < 0.35 ? flag() : 0,
        flagpos: (R() * 4) | 0
      });
    } else if (r < 0.8) {
      /* two colours: a stripe, racing stripes, a two-tone or a side band */ const a = pk(BASIC);
      let b = pk(BASIC);
      if (b == a) b = a == 0 ? 3 : 0;
      L = Object.assign(defLook(d), {
        pi: a,
        pi2: b,
        pi3: b,
        stripes: pk([1, 2, 3, 6]),
        livery: 0,
        decal: 0,
        bonnet: R() < 0.2 ? 1 : 0,
        lights: (R() * 3) | 0,
        rim: (R() * 7) | 0,
        wheels: pk([0, 1, 3, 4]),
        number: R() < 0.6 ? 1 + ((R() * (KIT.number.o.length - 1)) | 0) : 0,
        flag: R() < 0.5 ? flag() : 0,
        flagpos: (R() * 5) | 0
      });
    } else {
      /* the odd one out: loud colours, flames, tigers, big wings */ L = aiLook(3, R, (R() * 1e6) | 0);
      L.pi = pk([6, 8, 16, 17, 18, 22, 10, 19]);
      L.pi2 = pk([3, 0, 7, 22, 8]);
      L.decal = 1 + ((R() * 6) | 0);
      L.flag = flag();
      L.flagpos = (R() * 5) | 0;
    }
    L.spon = [];
    c.look = L;
  });
  tcCache = {};
}
let tcLoop = -1;
shuffleTitleCars();
function tcParts(c) {
  if (!tcCache[c.id]) {
    const d = carBy(c.id),
      p = carParts(d, Object.assign(defLook(d), c.look, { spon: [] }), {});
    p.wc = {};
    tcCache[c.id] = p;
  }
  return tcCache[c.id];
}
/* ---------- forest animals on the title screen ---------- */
/* the elk walks in from the right when the title opens, grazes a long while, then wanders off and comes back later */
function titleElk() {
  const P = 3400,
    WK = 300,
    OUT = 2700,
    t = titleT % P,
    EX = 252,
    far = LW + 18;
  let ex = EX,
    dir = 1,
    walk = false;
  if (t < WK) {
    ex = far - ((far - EX) * t) / WK;
    dir = -1;
    walk = true;
  } else if (t >= OUT + WK) return;
  else if (t >= OUT) {
    ex = EX + ((far - EX) * (t - OUT)) / WK;
    walk = true;
  }
  g.save();
  g.translate(ex, hillY(ex) + 1);
  g.scale(1.35 * dir, 1.35);
  const x = 0,
    y = 0,
    gr = !walk && Math.sin(fr * 0.012) > -0.2,
    hb = gr ? Math.max(0, Math.sin(fr * 0.05)) * 1.2 : 0,
    c = '#3c3662',
    rim = '#d8c0d0';
  g.fillStyle = c;
  g.fillRect(x - 5, y - 9, 10, 4.5);
  g.fillRect(x - 4, y - 10, 5, 1.5);
  for (const lx of [-4.5, -3, 3, 4.2]) {
    const sw = walk ? Math.sin(t * 0.16 + lx * 1.3) * 0.9 : 0;
    g.fillRect(x + lx - 0.5 + sw, y - 5, 1, 5);
  }
  if (gr) {
    g.fillRect(x + 4, y - 8, 2, 2);
    g.fillRect(x + 5.5, y - 6.5 + hb, 2, 2);
    g.fillRect(x + 6.5, y - 4.8 + hb, 3, 2.2);
  } else {
    g.fillRect(x + 4, y - 11, 2, 4);
    g.fillRect(x + 5, y - 12.5, 4.2, 2.4);
    g.fillRect(x + 8, y - 11.6, 1.5, 1.4);
    g.fillRect(x + 4.5, y - 10.4, 1, 2.4);
    g.fillRect(x + 3.5, y - 15, 1, 2.6);
    g.fillRect(x + 2, y - 15.4, 3, 1);
    g.fillRect(x + 6, y - 15, 1, 2.6);
    g.fillRect(x + 5.6, y - 15.6, 3, 1);
  }
  g.fillStyle = rim;
  g.fillRect(x - 4, y - 10.4, 4.5, 0.6);
  g.fillRect(x - 5, y - 9.3, 1, 0.6);
  g.fillStyle = 'rgba(230,220,240,.5)';
  g.fillRect(x - 6, y - 0.2, 13, 0.8);
  g.restore();
}
function titleOwl() {
  const t = nearT.filter(q => q.x > LW / 2).sort((a, b) => b.h - a.h)[0];
  if (!t) return;
  const x = t.x + 1,
    y = t.b - t.h * 0.62,
    turn = Math.sin(fr * 0.004) > 0.6 ? 1 : 0,
    blink = fr % 260 < 6;
  g.fillStyle = '#4a3e48';
  g.beginPath();
  g.ellipse(x, y - 3, 2.6, 3.6, 0, 0, TAU);
  g.fill();
  g.fillRect(x - 2.4, y - 8, 4.8, 3.4);
  g.fillRect(x - 2.4, y - 9.2, 1, 1.4);
  g.fillRect(x + 1.4, y - 9.2, 1, 1.4);
  g.fillStyle = '#8a7468';
  g.fillRect(x - 1.4, y - 4, 2.8, 3.6);
  g.fillStyle = '#5a4a50';
  g.fillRect(x - 1, y - 3, 2, 0.5);
  g.fillRect(x - 1, y - 1.6, 2, 0.5);
  g.fillStyle = '#2a2030';
  g.fillRect(x - 3.4, y + 0.4, 6.8, 0.8);
  g.fillStyle = '#d8b060';
  g.fillRect(x - 0.8, y + 0.3, 0.6, 0.7);
  g.fillRect(x + 0.4, y + 0.3, 0.6, 0.7);
  if (!blink) {
    g.fillStyle = 'rgba(255,170,40,.25)';
    g.beginPath();
    g.arc(x + turn * 0.6, y - 6.4, 3, 0, TAU);
    g.fill();
    g.fillStyle = '#ffb02a';
    g.fillRect(x - 1.7 + turn * 0.6, y - 7, 1.3, 1.3);
    g.fillRect(x + 0.4 + turn * 0.6, y - 7, 1.3, 1.3);
    g.fillStyle = '#120c10';
    g.fillRect(x - 1.2 + turn * 0.8, y - 6.6, 0.5, 0.5);
    g.fillRect(x + 0.9 + turn * 0.8, y - 6.6, 0.5, 0.5);
  } else {
    g.fillStyle = '#2a2030';
    g.fillRect(x - 1.7, y - 6.4, 1.3, 0.4);
    g.fillRect(x + 0.4, y - 6.4, 1.3, 0.4);
  }
  g.fillStyle = '#e8a030';
  g.fillRect(x - 0.3, y - 5.6, 0.6, 0.8);
}
/* mountain hare: sits by the road, bolts when the car comes */
function titleHare(front) {
  const cx = titleCarX(),
    hx0 = 118,
    flee = cx != null && cx > hx0 - 70 ? (cx - (hx0 - 70)) / TC_SPD : 0,
    t = tcT();
  /* once the cars have gone it hops back in from the right to its spot */ const back =
      flee <= 0 && cx == null && t > TC_GONE ? (t - TC_GONE) * 1.3 : -1,
    coming = back >= 0 && back < LW + 14 - hx0;
  if (front != flee > 0) return;
  let x = hx0,
    y = groundY(hx0) + 11,
    hop = 0;
  if (flee > 0) {
    const d = Math.min(flee * 1.6, 260);
    x = hx0 + d;
    y = groundY(x) + 11 + d * 0.06;
    hop = Math.abs(Math.sin(flee * 0.22)) * 5;
    if (x > LW + 10) return;
  } else if (coming) {
    x = LW + 14 - back;
    const d = x - hx0;
    y = groundY(x) + 11 + d * 0.06;
    hop = Math.abs(Math.sin(back * 0.14)) * 4.5;
  }
  const ear = fr % 140 < 8 ? 1 : 0,
    sit = flee <= 0 && !coming;
  g.fillStyle = 'rgba(120,110,170,.3)';
  g.beginPath();
  g.ellipse(x, y + 0.5, 4, 1, 0, 0, TAU);
  g.fill();
  y -= hop;
  if (coming) {
    g.save();
    g.translate(x, 0);
    g.scale(-1, 1);
    g.translate(-x, 0);
  }
  g.fillStyle = '#f6f2fa';
  if (sit) {
    g.beginPath();
    g.ellipse(x, y - 2.4, 3.3, 2.6, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(x + 2.6, y - 4.6, 1.8, 1.6, 0, 0, TAU);
    g.fill();
    g.fillRect(x + 1.8 - ear * 0.6, y - 9, 0.9, 4.5);
    g.fillRect(x + 3, y - 9 + ear, 0.9, 4.5 - ear);
    g.fillStyle = '#2a2440';
    g.fillRect(x + 1.8 - ear * 0.6, y - 9, 0.9, 1);
    g.fillRect(x + 3, y - 9 + ear, 0.9, 1);
    g.fillRect(x + 3.4, y - 5, 0.6, 0.6);
  } else {
    g.beginPath();
    g.ellipse(x, y - 2.6, 4.2, 1.9, -0.15, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(x + 3.6, y - 3.8, 1.6, 1.3, 0, 0, TAU);
    g.fill();
    g.fillRect(x + 2.8, y - 7.6, 0.9, 4);
    g.fillRect(x + 3.6, y - 7.2, 0.9, 3.6);
    g.fillRect(x - 4.6, y - 2, 2.4, 0.8);
    g.fillRect(x + 2, y - 1.2, 1.6, 0.8);
    g.fillStyle = '#2a2440';
    g.fillRect(x + 2.8, y - 7.6, 0.9, 0.9);
    g.fillRect(x + 3.6, y - 7.2, 0.9, 0.9);
    g.fillRect(x + 4.2, y - 4.2, 0.6, 0.6);
  }
  if (coming) g.restore();
}
/* red fox trotting along the forest edge, stops to listen now and then */
function titleFox() {
  const P = 1500,
    t = fr % P,
    stop = t > 560 && t < 700,
    tt = t <= 560 ? t : t < 700 ? 560 : t - 140;
  const x = LW + 20 - tt * 0.32;
  if (x < -20) return;
  const y = groundY(x) + 15,
    st = stop ? 0 : Math.floor(fr * 0.18) % 4,
    leg = [0, 1, 0, -1][st];
  g.fillStyle = 'rgba(120,110,170,.3)';
  g.beginPath();
  g.ellipse(x, y + 0.5, 6, 1.1, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#2a1a18';
  g.fillRect(x - 3.5 + leg * 0.6, y - 3, 0.9, 3);
  g.fillRect(x - 2.4 - leg * 0.6, y - 3, 0.9, 3);
  g.fillRect(x + 1.8 - leg * 0.6, y - 3, 0.9, 3);
  g.fillRect(x + 2.9 + leg * 0.6, y - 3, 0.9, 3);
  g.fillStyle = '#d86a26';
  g.fillRect(x - 4, y - 6, 8, 3.4);
  g.fillRect(x - 5, y - 5.6, 1.4, 2);
  const tw = Math.sin(fr * 0.1) * 0.8;
  g.beginPath();
  g.moveTo(x + 3.8, y - 5.6);
  g.quadraticCurveTo(x + 8, y - 6 + tw, x + 10.5, y - 3.4 + tw);
  g.lineTo(x + 9, y - 2.4 + tw);
  g.quadraticCurveTo(x + 7, y - 3.6, x + 3.8, y - 3.6);
  g.fill();
  g.fillStyle = '#f4ece4';
  g.fillRect(x + 9.4, y - 3.4 + tw, 1.4, 1.2);
  g.fillRect(x - 3, y - 3.4, 4, 0.8);
  const hy = stop ? -1.2 : 0;
  g.fillStyle = '#d86a26';
  g.fillRect(x - 7, y - 7.6 + hy, 3.2, 2.8);
  g.fillRect(x - 8.8, y - 6.4 + hy, 2, 1.4);
  g.fillRect(x - 6.8, y - 9 + hy, 1, 1.6);
  g.fillRect(x - 5.2, y - 9 + hy, 1, 1.6);
  g.fillStyle = '#f4ece4';
  g.fillRect(x - 8.6, y - 5.2 + hy, 2.4, 0.8);
  g.fillStyle = '#1a1010';
  g.fillRect(x - 9, y - 6.4 + hy, 0.6, 0.6);
  g.fillRect(x - 6.6, y - 6.8 + hy, 0.5, 0.5);
}
let titleT = 0,
  tGo = 0;
const LOGO_F = 'italic 900 SZpx "Arial Black","Impact","Helvetica Neue",sans-serif';
function titleLogo() {
  titleT++;
  const T_ = 'SISU RALLY',
    sz = 33,
    y = 48,
    f = LOGO_F.replace('SZ', sz),
    SK = -0.24;
  g.save();
  g.font = f;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const ws = [...T_].map(ch => g.measureText(ch).width * 0.96),
    tw = ws.reduce((a, b) => a + b, 0),
    x0 = (LW - tw) / 2 + 5;
  /* racing stripes sweeping in under the logo */
  const sin_ = clamp((titleT - 30) / 30, 0, 1),
    se = 1 - Math.pow(1 - sin_, 3);
  if (se > 0) {
    [
      ['#e8402a', 0],
      ['#f08a2a', 3.4],
      ['#f0c840', 6.8]
    ].forEach(([c, o], i) => {
      const yy = y + 5 + o,
        len = (x0 + tw * 0.55) * se;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(-10, yy);
      g.lineTo(len - i * 6, yy);
      g.lineTo(len - i * 6 - 4, yy + 2.4);
      g.lineTo(-10, yy + 2.4);
      g.closePath();
      g.fill();
      const rx = LW + 10 - (LW - x0 - tw * 0.55) * se;
      g.beginPath();
      g.moveTo(LW + 10, yy);
      g.lineTo(rx + i * 6 + 4, yy);
      g.lineTo(rx + i * 6, yy + 2.4);
      g.lineTo(LW + 10, yy + 2.4);
      g.closePath();
      g.fill();
    });
  }
  const letters = [];
  let cx = x0;
  for (let i = 0; i < T_.length; i++) {
    const lt = titleT - i * 4;
    if (T_[i] != ' ' && lt > 0) {
      const q = Math.min(1, lt / 24),
        drop = q < 1 ? -80 * Math.pow(1 - q, 2.2) * Math.cos(q * 8.5) : 0,
        sl = q < 1 ? (1 - q) * 40 : 0;
      letters.push({
        ch: T_[i],
        x: cx + sl,
        y: y + drop + (q >= 1 ? Math.sin(fr * 0.03 + i * 0.5) * 1.2 : 0),
        a: Math.min(1, lt / 6)
      });
    }
    cx += ws[i];
  }
  const sk = (L, fn) => {
    g.save();
    g.globalAlpha = L.a;
    g.translate(L.x, L.y);
    g.transform(1, 0, SK, 1, 0, 0);
    fn();
    g.restore();
  };
  /* deep extruded shadow, thick outline, chrome-and-sunset fill */
  for (const L of letters)
    sk(L, () => {
      g.fillStyle = '#0a0c20';
      for (let d = 4; d > 0; d--) g.fillText(L.ch, d * 0.55, d * 0.7);
    });
  for (const L of letters)
    sk(L, () => {
      g.lineJoin = 'round';
      g.strokeStyle = '#0a0c20';
      g.lineWidth = 3.2;
      g.strokeText(L.ch, 0, 0);
      g.strokeStyle = '#5a6aa8';
      g.lineWidth = 1;
      g.strokeText(L.ch, 0, 0);
    });
  const cg = g.createLinearGradient(0, y - sz * 0.75, 0, y + 1);
  cg.addColorStop(0, '#ffffff');
  cg.addColorStop(0.38, '#dce8fa');
  cg.addColorStop(0.5, '#7a8cc0');
  cg.addColorStop(0.53, '#2a3466');
  cg.addColorStop(0.62, '#ff9a5a');
  cg.addColorStop(0.85, '#ffd49a');
  cg.addColorStop(1, '#fff2cc');
  for (const L of letters)
    sk(L, () => {
      g.fillStyle = cg;
      g.translate(0, 0);
      g.fillText(L.ch, 0, 0);
    });
  /* travelling shine band, clipped to the glyphs by drawing them with a gradient fill */
  const sp = ((titleT - 60) % 260) * 2.4 - 40;
  if (titleT > 60) {
    const sg = g.createLinearGradient(sp - 14, y - sz, sp + 14, y);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.45, 'rgba(255,255,255,.95)');
    sg.addColorStop(0.55, 'rgba(255,255,255,.95)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    for (const L of letters)
      sk(L, () => {
        g.fillStyle = sg;
        g.translate(-L.x, -L.y);
        g.fillText(L.ch, L.x, L.y);
      });
  }
  /* glints popping on the letter edges */
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < letters.length; i++) {
    const L = letters[i],
      gp = (fr + i * 53) % 170;
    if (gp > 22 || titleT < 70) continue;
    const k = Math.sin((gp / 22) * Math.PI),
      gx = L.x + ws[0] * 0.25 + ((i * 7) % 5),
      gy = L.y - sz * 0.7 + ((i * 3) % 4);
    g.fillStyle = 'rgba(255,255,255,' + (0.9 * k).toFixed(2) + ')';
    g.fillRect(gx - 5 * k, gy - 0.3, 10 * k, 0.6);
    g.fillRect(gx - 0.3, gy - 5 * k, 0.6, 10 * k);
    g.fillStyle = 'rgba(255,240,200,' + (0.5 * k).toFixed(2) + ')';
    g.beginPath();
    g.arc(gx, gy, 1.6 * k, 0, TAU);
    g.fill();
  }
  g.restore();
  const st = clamp((titleT - 60) / 40, 0, 1);
  if (st > 0) {
    g.save();
    g.globalAlpha = st;
    g.font = 'italic bold 7px "Arial Black","Impact",sans-serif';
    g.textAlign = 'center';
    const sy = y + 20;
    g.fillStyle = '#0a0c20';
    g.fillText('F I N L A N D   ·   1 9 9 6', LW / 2 + 0.8, sy + 0.8);
    g.fillStyle = '#fff0dc';
    g.fillText('F I N L A N D   ·   1 9 9 6', LW / 2, sy);
    g.fillStyle = 'rgba(255,240,220,.55)';
    g.fillRect(LW / 2 - 90, sy - 2.6, 26, 0.6);
    g.fillRect(LW / 2 + 64, sy - 2.6, 26, 0.6);
    g.restore();
  }
}
function waveTitle(t, y, sz, cw) {
  g.font = 'bold ' + sz + 'px monospace';
  g.textAlign = 'left';
  const x0 = (LW - t.length * cw) / 2;
  for (let i = 0; i < t.length; i++) {
    const yy = y + Math.sin(fr * 0.035 + i * 0.55) * 2.5,
      x = x0 + i * cw;
    g.fillStyle = '#03060c';
    g.fillText(t[i], x + 1.5, yy + 1.5);
    g.fillStyle = '#33456a';
    g.fillText(t[i], x + 0.8, yy + 0.8);
    g.fillStyle = '#e4eaf4';
    g.fillText(t[i], x, yy);
  }
}
