/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Shop: little 3D models of the parts */
/* ---------- little 3D models of the shop parts, built from the same boxes as the cars ---------- */
const PMODEL = {};
function partModel(p) {
  const k = p.id;
  if (PMODEL[k]) return PMODEL[k];
  const P = [],
    B = (a0, a1, b0, b1, h0, h1, c, fin) => P.push([a0, a1, b0, b1, h0, h1, c, 0, 0, null, 0, 0, null, fin || 0]);
  /* ring of boxes standing in the a-h plane, centred on (ca,ch) */
  const ring = (ca, ch, r, t, b0, b1, c, n) => {
    for (let i = 0; i < n; i++) {
      const an = (i / n) * TAU,
        s = ((TAU * r) / n) * 0.62;
      B(
        ca + Math.cos(an) * r - s,
        ca + Math.cos(an) * r + s,
        b0,
        b1,
        ch + Math.sin(an) * r - s,
        ch + Math.sin(an) * r + s,
        c
      );
    }
  };
  const ST = [200, 202, 210],
    RUB = [34, 34, 38],
    RIM = [170, 172, 180],
    RED = [200, 40, 32],
    GOLD = [200, 160, 60],
    DK = [60, 62, 70],
    AL = [180, 184, 192];
  if (p.tyre) {
    ring(0, 0.5, 0.4, 0.1, -0.14, 0.14, RUB, 20);
    ring(0, 0.5, 0.3, 0.1, -0.15, 0.15, RUB, 16);
    ring(0, 0.5, 0.19, 0.1, -0.1, 0.1, p.tyre == 'winter' ? [230, 230, 226] : RIM, 12);
    B(-0.06, 0.06, -0.11, 0.11, 0.44, 0.56, DK);
    if (p.tyre != 'winter')
      for (let i = 0; i < 24; i++) {
        const an = (i / 24) * TAU,
          r = 0.47,
          l = p.tyre == 'spikes' ? 0.06 : 0.025;
        B(
          Math.cos(an) * r - 0.012,
          Math.cos(an) * r + 0.012,
          -0.1 + (i % 3) * 0.09,
          -0.08 + (i % 3) * 0.09,
          0.5 + Math.sin(an) * r - 0.012,
          0.5 + Math.sin(an) * r + 0.012 + (Math.sin(an) > 0 ? l : 0),
          ST,
          3
        );
      }
    else
      for (let i = 0; i < 20; i++) {
        const an = (i / 20) * TAU;
        B(
          Math.cos(an) * 0.4 - 0.015,
          Math.cos(an) * 0.4 + 0.015,
          -0.15,
          0.15,
          0.5 + Math.sin(an) * 0.4 - 0.015,
          0.5 + Math.sin(an) * 0.4 + 0.015,
          [52, 52, 58]
        );
      }
  } else if (p.tq) {
    const BR = p.tq == 2 ? [230, 190, 40] : [60, 120, 220];
    ring(0, 0.5, 0.4, 0.1, -0.14, 0.14, RUB, 20);
    ring(0, 0.5, 0.3, 0.1, -0.15, 0.15, RUB, 16);
    ring(0, 0.5, 0.19, 0.1, -0.1, 0.1, RIM, 12);
    B(-0.06, 0.06, -0.11, 0.11, 0.44, 0.56, DK);
    for (let i = 0; i < 10; i++) {
      const an = (i / 10) * TAU;
      B(
        Math.cos(an) * 0.35 - 0.03,
        Math.cos(an) * 0.35 + 0.03,
        -0.155,
        -0.15,
        0.5 + Math.sin(an) * 0.35 - 0.03,
        0.5 + Math.sin(an) * 0.35 + 0.03,
        BR
      );
    }
  } else if (p.id == 'tb1' || p.id == 'tb2') {
    const k = p.id == 'tb2' ? 1.25 : 1,
      HOT = [196, 132, 70];
    ring(0, 0.5, 0.22 * k, 0.1, -0.12 * k, 0.12 * k, AL, 14);
    B(-0.12 * k, 0.12 * k, -0.13 * k, 0.13 * k, 0.38, 0.62, [150, 152, 160], 3);
    ring(0, 0.5, 0.12 * k, 0.1, 0.12 * k, 0.2 * k, HOT, 10);
    B(0.18 * k, 0.5, -0.06, 0.06, 0.6, 0.72, AL, 3);
    B(0.46, 0.52, -0.09, 0.09, 0.58, 0.74, DK);
    B(-0.06, 0.06, -0.2 * k, -0.13 * k, 0.1, 0.38, HOT);
    B(-0.1, 0.1, -0.24 * k, -0.16 * k, 0.06, 0.12, DK);
  } else if (p.id == 'bias') {
    B(-0.25, 0.25, -0.1, 0.1, 0.3, 0.5, GOLD, 3);
    B(-0.32, -0.25, -0.06, 0.06, 0.36, 0.44, AL, 3);
    B(0.25, 0.32, -0.06, 0.06, 0.36, 0.44, AL, 3);
    B(-0.06, 0.06, -0.06, 0.06, 0.5, 0.62, DK);
    B(-0.03, 0.03, -0.03, 0.03, 0.62, 0.9, DK);
    B(-0.07, 0.07, -0.07, 0.07, 0.88, 0.96, RED, 1);
  } else if (p.id == 'gear') {
    for (let i = 0; i < 16; i++) {
      const an = (i / 16) * TAU;
      B(
        Math.cos(an) * 0.4 - 0.05,
        Math.cos(an) * 0.4 + 0.05,
        -0.06,
        0.06,
        0.5 + Math.sin(an) * 0.4 - 0.05,
        0.5 + Math.sin(an) * 0.4 + 0.05,
        AL,
        3
      );
    }
    ring(0, 0.5, 0.32, 0.1, -0.07, 0.07, AL, 16);
    ring(0, 0.5, 0.12, 0.1, -0.08, 0.08, DK, 8);
    B(-0.04, 0.04, -0.25, 0.25, 0.46, 0.54, DK);
  } else if (p.id == 'coil') {
    B(-0.07, 0.07, -0.07, 0.07, 0.08, 0.62, [220, 190, 40], 3);
    B(-0.04, 0.04, -0.04, 0.04, 0.62, 0.95, AL, 3);
    for (let i = 0; i < 7; i++) {
      const h = 0.18 + i * 0.1,
        o = (i % 2 ? 1 : -1) * 0.03;
      B(-0.17, 0.17, -0.17 + o, -0.13 + o, h, h + 0.035, RED, 1);
      B(-0.17, 0.17, 0.13 + o, 0.17 + o, h, h + 0.035, RED, 1);
      B(-0.17 + o, -0.13 + o, -0.17, 0.17, h + 0.03, h + 0.065, RED, 1);
      B(0.13 + o, 0.17 + o, -0.17, 0.17, h + 0.03, h + 0.065, RED, 1);
    }
    B(-0.2, 0.2, -0.2, 0.2, 0.12, 0.16, DK);
    B(-0.2, 0.2, -0.2, 0.2, 0.84, 0.88, DK);
  } else if (p.id == 'arb') {
    B(-0.05, 0.05, -0.5, 0.5, 0.4, 0.48, [230, 200, 40], 1);
    for (const s of [-1, 1]) {
      B(-0.4, 0, s * 0.5 - 0.05, s * 0.5 + 0.05, 0.4, 0.48, [230, 200, 40], 1);
      B(-0.46, -0.38, s * 0.5 - 0.06, s * 0.5 + 0.06, 0.36, 0.52, DK);
      B(-0.06, 0.06, s * 0.3 - 0.06, s * 0.3 + 0.06, 0.36, 0.56, RED);
    }
  } else if (p.id == 'lsd') {
    B(-0.3, 0.3, -0.25, 0.25, 0.25, 0.75, [90, 92, 100], 3);
    ring(0.3, 0.5, 0.2, 0.1, -0.2, 0.2, AL, 14);
    B(0.3, 0.36, -0.14, 0.14, 0.36, 0.64, AL, 3);
    for (let i = 0; i < 8; i++) {
      const an = (i / 8) * TAU;
      B(
        0.36,
        0.4,
        Math.cos(an) * 0.17 - 0.02,
        Math.cos(an) * 0.17 + 0.02,
        0.5 + Math.sin(an) * 0.17 - 0.02,
        0.5 + Math.sin(an) * 0.17 + 0.02,
        GOLD
      );
    }
    for (const s of [-1, 1]) B(-0.06, 0.06, s * 0.25, s * 0.55, 0.44, 0.56, DK);
  } else if (p.id == 'wt1') {
    B(-0.3, 0.3, -0.3, 0.3, 0.1, 0.18, DK);
    B(-0.3, 0.25, -0.32, -0.22, 0.18, 0.4, [40, 40, 46]);
    B(-0.3, 0.25, 0.22, 0.32, 0.18, 0.4, [40, 40, 46]);
    B(-0.3, -0.18, -0.3, 0.3, 0.18, 0.95, [40, 40, 46]);
    B(-0.32, -0.28, -0.08, 0.08, 0.7, 0.9, RED);
    B(-0.3, 0.2, -0.22, 0.22, 0.18, 0.24, [24, 24, 28]);
    B(-0.34, -0.3, -0.25, 0.25, 0.9, 0.96, AL);
  } else if (p.id == 'wt2') {
    B(-0.45, 0.45, -0.04, 0.04, 0.1, 0.9, [70, 72, 80], 3);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++)
        B(
          -0.3 + i * 0.3 - 0.07,
          -0.3 + i * 0.3 + 0.07,
          0.04,
          0.05,
          0.2 + j * 0.2 - 0.06,
          0.2 + j * 0.2 + 0.06,
          [10, 10, 14]
        );
    B(-0.45, 0.45, -0.05, 0.05, 0.88, 0.92, GOLD);
  } else if (p.id == 'eng1') {
    B(-0.5, 0.1, -0.05, 0.05, 0.45, 0.55, AL, 3);
    B(0.1, 0.55, -0.15, 0.15, 0.35, 0.65, [150, 152, 160], 3);
    B(0.55, 0.8, -0.07, 0.07, 0.44, 0.56, AL, 3);
    B(0.78, 0.84, -0.09, 0.09, 0.42, 0.58, [30, 30, 34]);
    B(-0.55, -0.45, -0.1, 0.1, 0.4, 0.6, DK);
  } else if (p.id == 'eng2') {
    B(-0.45, 0.45, -0.2, 0.2, 0.2, 0.45, [150, 40, 34], 3);
    B(-0.5, 0.5, -0.05, 0.05, 0.5, 0.58, AL, 3);
    for (let i = 0; i < 4; i++) {
      B(-0.35 + i * 0.23 - 0.05, -0.35 + i * 0.23 + 0.05, -0.18, -0.08, 0.45, 0.54, DK);
      B(-0.35 + i * 0.23 - 0.07, -0.35 + i * 0.23 + 0.07, -0.07, 0.07, 0.48, 0.6, GOLD);
    }
    B(0.45, 0.52, -0.12, 0.12, 0.3, 0.6, [30, 30, 34]);
  } else {
    B(-0.18, 0.18, -0.18, 0.18, 0.6, 0.92, AL, 3);
    for (let i = 0; i < 3; i++) B(-0.19, 0.19, -0.19, 0.19, 0.84 - i * 0.06, 0.86 - i * 0.06, DK);
    B(-0.05, 0.05, -0.08, 0.08, 0.2, 0.6, [150, 152, 160], 3);
    ring(0, 0.18, 0.12, 0.1, -0.09, 0.09, [150, 152, 160], 10);
    B(-0.2, 0.2, -0.2, 0.2, 0.92, 0.95, GOLD, 4);
  }
  return (PMODEL[k] = P);
}
function drawPartModel(p, x, y, w, h) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#1a2440');
  gr.addColorStop(1, '#0a0e1a');
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.04)';
  for (let k = 0; k < h; k += 3) g.fillRect(x, y + k, w, 1);
  drawShowCar(x + w / 2, y + h * 0.66, h * 3.8, fr * 0.02, partModel(p), 1.1, 0, 0, 0, null, 0);
  g.restore();
  g.strokeStyle = PAL.bd;
  g.lineWidth = 0.6;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
/* leaving the garage: the car drives out through the door, then fn runs */
let leaveFn = null;
function departThen(fn) {
  fadeTo(() => {
    msgBox = null;
    driveIn = 1;
    garageTrav = 0;
    leaveFn = () => fadeTo(fn);
    scr = 'depart';
    sel = 0;
  });
}
function goTestArea() {
  if (typeof lbLoad == 'function') lbLoad(LB_TEST, true);
  departThen(() => {
    const d = dayWx();
    currentWeather = WXS[d.wx] || WXS.clear;
    NIGHT = false;
    DAWN = d.wx == 'clear' ? d.sky || 'sunrise' : false;
    startSession('test', -1, save.cls);
  });
}
function partState(p) {
  const own = curOwn();
  if (own.parts[p.id]) return 'own';
  if (p.req && !own.parts[p.req]) return 'req';
  return 'buy';
}
const dealerCache = {};
function dealerParts(d) {
  if (!dealerCache[d.id]) dealerCache[d.id] = carParts(d, defLook(d), {});
  return dealerCache[d.id];
}
let draft = null;
const PAINTKEYS = ['pi', 'pi2', 'pi3', 'pt'];
let textEdit = false;
const BODYTABS = ['COLOURS', 'GRAPHICS', 'BODY', 'WHEELS', 'GARAGE'],
  BODYROWS = [
    [0, ['pi', 'PAINT'], ['pi2', 'SECOND COLOUR'], ['pi3', 'ACCENT COLOUR'], 'finish', 'bonnet', 'tint'],
    [
      1,
      'stripes',
      'decal',
      'livery',
      'number',
      'flag',
      'flagpos',
      'banner',
      ['txt', 'CAR TEXT'],
      ['pt', 'TEXT COLOUR']
    ],
    [2, 'bumper', 'spoiler', 'lights', 'roof', 'flaps'],
    [3, 'rim', 'wheels', 'tyrewall'],
    [4, ['gw', 'WALLS'], ['gf', 'FLOOR'], ['gd', 'DOOR']]
  ].flatMap(([tab, ...ks]) => ks.map(k => (Array.isArray(k) ? { k: k[0], n: k[1], tab } : { k, n: KIT[k].n, tab })));
function rowPrice(k, v) {
  return GAR[k]
    ? GAR[k].p
    : k == 'pi'
      ? PAINT_COST
      : k == 'pi2'
        ? PAINT2_COST
        : k == 'pi3'
          ? PAINT3_COST
          : k == 'pt'
            ? TEXTC_COST
            : k == 'txt'
              ? v
                ? TEXT_COST
                : 0
              : KIT[k].p[v || 0];
}
/* phones have no keyboard on the canvas: ask for the text with the browser's own prompt */
function touchText() {
  let t = null;
  try {
    t = prompt('TEXT ON THE CAR (MAX 10 LETTERS)', draft.txt || '');
  } catch (e) {
    /* prompts are blocked: the text stays as it was */
  }
  if (t == null) return;
  let o = '';
  for (let ch of t.toUpperCase()) {
    ch = { 'Ä': 'A', 'Å': 'A', 'Ö': 'O', 'Ü': 'U' }[ch] || ch;
    if (FONT[ch] && o.length < 10) o += ch;
  }
  draft.txt = o;
  sfxOk();
}
function payBody() {
  const own = curOwn(),
    cost = bodyCost(paintBase(), draft);
  textEdit = false;
  if (cost > save.money) {
    sfxNo();
    return;
  }
  save.money -= cost;
  const lk = Object.assign({}, draft);
  /* new paint gets rid of the rust */ if (lk.rust && lk.pi !== own.look.pi) delete lk.rust;
  save.garage = {};
  for (const k in GAR) {
    save.garage[k] = lk[k] || 0;
    delete lk[k];
  }
  own.look = lk;
  cost ? autoSave() : writeSave();
  cost ? sfxCash() : sfxOk();
}
function bodyCost(a, b) {
  let c = 0;
  if (a.pi != b.pi) c += PAINT_COST;
  if (a.pi2 != b.pi2) c += PAINT2_COST;
  if ((a.pi3 || 0) != (b.pi3 || 0)) c += PAINT3_COST;
  if ((a.pt || 0) != (b.pt || 0)) c += TEXTC_COST;
  if ((a.txt || '') != (b.txt || '')) c += TEXT_COST;
  for (const k in KIT) if ((a[k] || 0) != (b[k] || 0)) c += KIT[k].p[b[k] || 0];
  for (const k in GAR) if ((a[k] || 0) != (b[k] || 0)) c += GAR[k].p;
  return c;
}
/* the garage itself: walls, floor and door colours, kept in save.garage (index 0 = as it was) */
const GAR = {
  gw: {
    p: 400,
    o: [
      ['WOOD', [74, 60, 48]],
      ['RED BARN', [120, 44, 36]],
      ['WHITE', [196, 192, 182]],
      ['PALE BLUE', [104, 128, 150]],
      ['GREEN', [70, 98, 70]],
      ['MUSTARD', [176, 146, 70]],
      ['GREY', [96, 98, 104]],
      ['BLACK', [34, 34, 38]]
    ]
  },
  gf: {
    p: 300,
    o: [
      ['CONCRETE', [102, 106, 114]],
      ['DARK', [62, 64, 70]],
      ['RED', [132, 58, 50]],
      ['BLUE', [70, 92, 128]],
      ['GREEN', [72, 104, 80]],
      ['SAND', [150, 138, 112]]
    ]
  },
  gd: {
    p: 200,
    o: [
      ['OLIVE', [132, 140, 122]],
      ['RED', [176, 46, 38]],
      ['BLUE', [50, 84, 150]],
      ['WHITE', [222, 222, 214]],
      ['YELLOW', [212, 170, 40]],
      ['BLACK', [44, 44, 48]]
    ]
  }
};
let garLk = null;
function garSaved() {
  const s = (save && save.garage) || {},
    o = {};
  for (const k in GAR) o[k] = s[k] || 0;
  return o;
}
function gc(k) {
  const v = (garLk && garLk[k] != null ? garLk[k] : garSaved()[k]) || 0;
  return (GAR[k].o[v] || GAR[k].o[0])[1];
}
function paintBase() {
  return Object.assign({}, curOwn().look, garSaved());
}
