/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Sisu Rally - core helpers. 3D is laid out in 480x300 units, UI in 320x200 units scaled 1.5x. The RESOLUTION setting
   only gives the canvas more pixels per unit, so nothing that is drawn needs to know about it. */
const c = document.getElementById('c');
let g = c.getContext('2d', { alpha: false });
const W = 480,
  H = 300,
  US = 1.5,
  LW = 320,
  LH = 200,
  TAU = Math.PI * 2;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  nrm = a => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const RGBC = new Map();
const rgbs = (r, gg, b) => {
  const k = (clamp(r | 0, 0, 255) << 16) | (clamp(gg | 0, 0, 255) << 8) | clamp(b | 0, 0, 255);
  let v = RGBC.get(k);
  if (v === undefined) {
    v = 'rgb(' + (k >> 16) + ',' + ((k >> 8) & 255) + ',' + (k & 255) + ')';
    if (RGBC.size > 60000) RGBC.clear();
    RGBC.set(k, v);
  }
  return v;
};
function rng(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const wrapA = a => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};
function fmt(s) {
  if (s == null || !isFinite(s)) return '-:--.--';
  const m = Math.floor(s / 60),
    r = s - m * 60;
  return m + ':' + (r < 10 ? '0' : '') + r.toFixed(2);
}
const mk = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' MK';
let fr = 0;
/* canvas pixels per 3D unit: 1 in the RETRO resolution */
let pxScale = 1;
const uiT = () => g.setTransform(US * pxScale, 0, 0, US * pxScale, 0, 0),
  rawT = () => g.setTransform(pxScale, 0, 0, pxScale, 0, 0),
  /* the line round a 3D shape that hides the gap to its neighbour: under one canvas pixel, because thicker ones are
     much slower to draw */
  seamWidth = (w = 0.6) => w / pxScale,
  /* down to a whole canvas pixel */
  snapPx = v => Math.floor(v * pxScale) / pxScale;
const PAL = {
  txt: '#e4eaf4',
  dim: '#8a98b4',
  lab: '#6f7d99',
  warm: '#d8b46a',
  red: '#d07a68',
  grn: '#9cc8a4',
  bd: '#3a4a6a',
  bg: 'rgba(6,10,20,.9)',
  sel: '#24304c'
};
function txt(s, x, y, col, sz, al, sh) {
  g.font = 'bold ' + (sz || 8) + 'px monospace';
  g.textAlign = al || 'left';
  if (sh !== 0) {
    g.fillStyle = 'rgba(2,4,10,.85)';
    g.fillText(s, x + 0.7, y + 0.7);
  }
  g.fillStyle = col || PAL.txt;
  g.fillText(s, x, y);
  g.textAlign = 'left';
}
function tri(a, b, cc, d, e, f) {
  g.beginPath();
  g.moveTo(a, b);
  g.lineTo(cc, d);
  g.lineTo(e, f);
  g.closePath();
  g.fill();
}
function poly(p, col) {
  g.fillStyle = col;
  g.strokeStyle = col;
  g.beginPath();
  g.moveTo(p[0][0], p[0][1]);
  for (let k = 1; k < p.length; k++) g.lineTo(p[k][0], p[k][1]);
  g.closePath();
  g.fill();
  g.stroke();
}
function pulseCol() {
  const p = 0.5 + 0.5 * Math.sin(fr * 0.08);
  return rgbs(106 + p * 120, 122 + p * 108, 154 + p * 88);
}
/* the biggest panel drawn this frame: the close button sits in its top right corner */
let BIGP = null;
function panel(x, y, w, h, title) {
  if (!BIGP || BIGP.f !== fr || w * h > BIGP.w * BIGP.h) BIGP = { f: fr, x, y, w, h };
  g.fillStyle = PAL.bg;
  g.fillRect(x, y, w, h);
  g.lineWidth = 0.8;
  g.strokeStyle = PAL.bd;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (title) {
    g.fillStyle = '#1a2440';
    g.fillRect(x + 3, y + 3, w - 6, 11);
    txt(title, x + w / 2, y + 11.5, PAL.txt, 8, 'center', 0);
  }
}
function wrapText(s, w, cw) {
  const max = Math.max(4, Math.floor(w / (cw || 4.85))),
    out = [];
  for (const para of String(s).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      if ((line ? line + ' ' : '').length + word.length > max) {
        out.push(line);
        line = word;
      } else line = (line ? line + ' ' : '') + word;
    }
    out.push(line);
  }
  return out;
}
function para(s, x, y, w, col, lh, sz) {
  const ls = wrapText(s, w, sz ? sz * 0.6 : 4.85);
  ls.forEach((l, i) => txt(l, x, y + i * (lh || 9), col || PAL.txt, sz || 8, 'left', 0));
  return ls.length * (lh || 9);
}
function selRow(x, y, w, h, on) {
  if (!on) return;
  g.fillStyle = PAL.sel;
  g.fillRect(x, y, w, h);
  g.lineWidth = 0.8;
  g.strokeStyle = pulseCol();
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
/* the player's own settings, kept in this browser: resolution, draw distance, detail, snow and rain, rear mirror, volumes (0-10), camera shake, speed units, hints in the garage */
const OPT_DEF = { res: 1, dist: 1, det: 0, wx: 1, mir: 1, vM: 10, vMu: 10, vFx: 10, shake: 1, mph: 0, hint: 1 };
const OPT = (() => {
  let o = {};
  try {
    o = JSON.parse(localStorage.getItem('sisurally_opt') || '{}') || {};
  } catch (e) {
    /* blocked storage or damaged settings: the defaults are used */
  }
  return Object.assign({}, OPT_DEF, o);
})();
function optSave() {
  lsSet('sisurally_opt', JSON.stringify(OPT));
}
/* the RESOLUTION setting: 480x300, 960x600 or 1920x1200 */
const RESOLUTIONS = [
  { n: 'RETRO', scale: 1 },
  { n: 'SHARP', scale: 2 },
  { n: 'ULTRA', scale: 4 }
];
const resolution = () => RESOLUTIONS[OPT.res] || RESOLUTIONS[0];
/* the page shows the canvas with hard pixels, which looks rough when a big canvas is squeezed into a smaller window */
function smoothIfShrunk() {
  const shrunk = c.width > c.clientWidth * devicePixelRatio;
  c.style.imageRendering = pxScale > 1 && shrunk ? 'auto' : '';
}
function applyResolution() {
  pxScale = resolution().scale;
  c.width = W * pxScale;
  c.height = H * pxScale;
  smoothIfShrunk();
}
applyResolution();
addEventListener('resize', smoothIfShrunk);
/* draw distance: how far the ground reaches and how far the clear-weather fog starts */
const DDM = () => [0.75, 1, 1.3, 1.6][OPT.dist] || 1;
/* fixed detail levels; 0 is AUTO, where the game lowers the detail itself when the frame rate drops */
const DETF = [0, 0.4, 0.7, 1];
/* speed in the player's units: metres per second to km/h or mph */
const SPK = () => (OPT.mph ? 2.23694 : 3.6),
  SPL = () => (OPT.mph ? 'MPH' : 'KM/H');
