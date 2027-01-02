/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* The sky, the weather and lightning. */
function drawSky() {
  const f = nrm([cF[0], 0, cF[2]]),
    hp = pr3(cam[0] + f[0] * 400, cam[1], cam[2] + f[2] * 400),
    hy = hp ? clamp(hp[1], -40, H + 40) : -40;
  const fg = rgbs(currentTrack.fog[0], currentTrack.fog[1], currentTrack.fog[2]);
  g.fillStyle = fg;
  g.fillRect(0, 0, W, H);
  if (hy > 0) {
    const gr = g.createLinearGradient(0, Math.min(0, hy - 200), 0, hy);
    gr.addColorStop(0, currentTrack.sky[0]);
    gr.addColorStop(0.6, currentTrack.sky[1]);
    gr.addColorStop(1, currentTrack.sky[2]);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, hy);
    const gr2 = g.createLinearGradient(0, hy - 6, 0, hy + 20);
    gr2.addColorStop(0, currentTrack.sky[2]);
    gr2.addColorStop(1, fg);
    g.fillStyle = gr2;
    g.fillRect(0, hy - 6, W, 26);
    const sp = pr3(cam[0] + LDIR[0] * 400, cam[1] + LDIR[1] * 120, cam[2] + LDIR[2] * 400);
    if (sp && sp[1] < hy && !currentTrack.noSun) {
      const sc = currentTrack.sun;
      for (const [r, a] of [
        [46, 0.12],
        [26, 0.22],
        [14, 0.5]
      ]) {
        g.fillStyle = 'rgba(' + sc + ',' + a + ')';
        g.beginPath();
        g.arc(sp[0], sp[1], r, 0, TAU);
        g.fill();
      }
      g.fillStyle = 'rgb(255,248,230)';
      g.beginPath();
      g.arc(sp[0], sp[1], 8, 0, TAU);
      g.fill();
    }
  }
}
let currentWeather = { k: 'clear', n: 'CLEAR', grip: 1 };
function applyWeather() {
  const b =
    currentTrack._b ||
    (currentTrack._b = {
      fogD: currentTrack.fogD.slice(),
      fog: currentTrack.fog.slice(),
      sky: currentTrack.sky.slice(),
      snow: currentTrack.snow,
      amb: currentTrack.amb,
      tint: currentTrack.tint.slice(),
      head: currentTrack.head,
      sun: currentTrack.sun.slice(),
      snowCol: currentTrack.snowCol.slice()
    });
  Object.assign(currentTrack, {
    fogD: b.fogD.slice(),
    fog: b.fog.slice(),
    sky: b.sky.slice(),
    snow: b.snow,
    amb: b.amb,
    tint: b.tint.slice(),
    head: b.head,
    sun: b.sun.slice(),
    snowCol: b.snowCol.slice(),
    noSun: false
  });
  const mix = (c, t, k) => c.map((v, i) => Math.round(v + (t[i] - v) * k)),
    hx = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  if (currentWeather.k == 'snow') {
    currentTrack.fogD = [b.fogD[0] * 0.45, b.fogD[1] * 0.55];
    currentTrack.fog = mix(b.fog, [214, 220, 230], 0.6);
    currentTrack.sky = ['#8c96aa', '#b4bccc', hx(currentTrack.fog)];
    currentTrack.snow = 220;
    currentTrack.noSun = true;
    currentTrack.amb = b.amb * 0.95;
    if (currentWeather.hv) {
      currentTrack.fogD = [b.fogD[0] * 0.26, b.fogD[1] * 0.34];
      currentTrack.fog = mix(b.fog, [188, 194, 206], 0.8);
      currentTrack.sky = ['#8a92a2', '#a8b0be', hx(currentTrack.fog)];
      currentTrack.snow = 520;
      currentTrack.amb = b.amb * 0.86;
    }
  } else if (currentWeather.k == 'rain') {
    currentTrack.fogD = [b.fogD[0] * 0.55, b.fogD[1] * 0.62];
    currentTrack.fog = mix(b.fog, [140, 148, 160], 0.65);
    currentTrack.sky = ['#4c5462', '#6e7684', hx(currentTrack.fog)];
    currentTrack.snow = 0;
    currentTrack.noSun = true;
    currentTrack.amb = b.amb * 0.82;
    if (currentWeather.hv) {
      currentTrack.fogD = [b.fogD[0] * 0.36, b.fogD[1] * 0.44];
      currentTrack.fog = mix(b.fog, [110, 118, 128], 0.8);
      currentTrack.sky = ['#353b46', '#535a66', hx(currentTrack.fog)];
      currentTrack.amb = b.amb * 0.66;
    }
  } else if (currentWeather.k == 'fog') {
    currentTrack.fogD = [b.fogD[0] * 0.25, b.fogD[1] * 0.4];
    currentTrack.fog = mix(b.fog, [226, 228, 232], 0.5);
    const f = hx(currentTrack.fog);
    currentTrack.sky = [f, f, f];
    currentTrack.noSun = true;
    currentTrack.amb = b.amb * 0.92;
    /* a sandstorm: the same short view, in the colour of sand, with sand in the air */
    if (currentWeather.sand) {
      currentTrack.fog = mix(b.fog, [204, 158, 100], 0.75);
      const dust = hx(currentTrack.fog);
      currentTrack.sky = [dust, dust, dust];
      currentTrack.snow = 380;
    }
  }
  /* even the thickest fog and the worst blizzard leave the road visible a little way ahead */
  currentTrack.fogD = [Math.max(currentTrack.fogD[0], 6.5), Math.max(currentTrack.fogD[1], 25)];
  /* a clear morning at sunrise: pink and gold sky, low warm sun */
  if (DAWN && currentWeather.k == 'clear' && !NIGHT && b.amb > 0.5) {
    const L = DAWN == 'sunset' ? L_SUNSET : L_SUNRISE;
    currentTrack.sky = L.sky.slice();
    currentTrack.sun = L.sun.slice();
    currentTrack.fog = mix(currentTrack.fog, L.fog, 0.6);
    currentTrack.tint = currentTrack.tint.map((v, i) => v + (L.tint[i] - v) * 0.6);
    currentTrack.amb = b.amb * (DAWN == 'sunset' ? 0.92 : 1);
  }
  /* night version of a day stage: dark, headlights do the work */
  if (NIGHT && b.amb > 0.5) {
    currentTrack.amb = 0.2;
    currentTrack.tint = [0.8, 0.88, 1.15];
    currentTrack.head = 1;
    currentTrack.fog = mix(currentTrack.fog, [8, 10, 22], 0.88);
    currentTrack.fogD = [Math.min(currentTrack.fogD[0], 8), Math.min(currentTrack.fogD[1], 30)];
    currentTrack.sky = ['#010208', '#060a1c', hx(mix(currentTrack.fog, [18, 26, 54], 0.5))];
    currentTrack.sun = [190, 200, 230];
    currentTrack.snowCol = [150, 160, 190];
    if (currentWeather.k != 'clear') currentTrack.noSun = true;
  }
  if (qDay && qBase)
    for (let i = 0; i < qDay.length; i += 3)
      for (let k = 0; k < 3; k++) qBase[i + k] = qDay[i + k] * currentTrack.amb * currentTrack.tint[k];
}
let NIGHT = false,
  DAWN = false,
  jumpIndexes = [];
/* lightning: a flash with a flicker, the thunder follows after a delay that depends on how far away it struck */
let LTN = { f: 0, next: 900, x: 0.5, seed: 1, d: 0.5 };
function ltnTick() {
  if (--LTN.next <= 0) {
    LTN.f = 1;
    LTN.next = 900 + Math.random() * 1800;
    LTN.x = 0.15 + Math.random() * 0.7;
    LTN.seed = (Math.random() * 1e6) | 0;
    LTN.d = Math.random();
    if (typeof thunderSfx == 'function') thunderSfx(0.3 + LTN.d * 2.4, 1 - LTN.d * 0.6);
  } else {
    LTN.f *= 0.84;
    if (LTN.f > 0.25 && LTN.f < 0.4 && Math.random() < 0.3) LTN.f = 0.85;
  }
  return LTN.f;
}
function drawBolt(x, y0, y1, w, a) {
  const R = rng(LTN.seed),
    L = y1 - y0;
  g.strokeStyle = 'rgba(240,244,255,' + a.toFixed(2) + ')';
  g.lineWidth = w;
  g.lineJoin = 'round';
  g.beginPath();
  let px = x,
    py = y0;
  g.moveTo(px, py);
  while (py < y1) {
    py += L * (0.06 + R() * 0.08);
    px += (R() - 0.5) * L * 0.2;
    g.lineTo(px, py);
    if (R() < 0.2) {
      g.lineTo(px + (R() - 0.5) * L * 0.35, py + L * 0.16);
      g.moveTo(px, py);
    }
  }
  g.stroke();
}
/* after the world is drawn in thundery weather: the bolt in the sky and the whole view lighting up */
function wxFlash(run) {
  const f = run ? ltnTick() : LTN.f;
  if (f < 0.02) return;
  if (f > 0.55) drawBolt(LTN.x * W, 0, H * (0.18 + LTN.d * 0.1), (W / 320) * (1.4 - LTN.d * 0.8), Math.min(1, f));
  g.fillStyle = 'rgba(225,232,255,' + (f * (0.45 - LTN.d * 0.3)).toFixed(3) + ')';
  g.fillRect(0, 0, W, H);
}
