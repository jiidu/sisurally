/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* HOT STUFF: the computer magazine on top of the trophy cabinet */
/* ---------- HOT STUFF: a computer magazine on top of the trophy cabinet that takes the game apart ---------- */
let magPage = 0;
const MAG = { files: null },
  MAG_N = 5;
/* the game's own files, counted when this version was made (refresh with the line counter before a release): [name, lines, bytes] */
const MAG_FILES = [
  /*MAGSTATS*/ ['index.html', 223, 19852],
  ['start.js', 77, 2282],
  ['core.js', 191, 6534],
  ['data.js', 2556, 85869],
  ['world.js', 600, 20222],
  ['track-sides.js', 423, 14421],
  ['props.js', 843, 28645],
  ['car-model.js', 1192, 39236],
  ['car-paint.js', 611, 20770],
  ['render.js', 346, 10699],
  ['scenery.js', 654, 21833],
  ['sky.js', 189, 7283],
  ['world-items.js', 486, 14236],
  ['render-world.js', 335, 9796],
  ['physics.js', 2688, 98162],
  ['save.js', 539, 16993],
  ['title.js', 764, 24204],
  ['garage.js', 2089, 65055],
  ['settings.js', 619, 18678],
  ['visitors.js', 838, 27479],
  ['screens.js', 2111, 67007],
  ['shop-models.js', 392, 12812],
  ['finn.js', 543, 17350],
  ['magazine.js', 1088, 34937],
  ['results.js', 390, 14031],
  ['replay.js', 1228, 36131],
  ['online.js', 1142, 35161],
  ['sound.js', 438, 12309],
  ['radio-beats.js', 386, 11133],
  ['songs.js', 1603, 27879],
  ['band.js', 794, 23684],
  ['radio.js', 611, 21159],
  ['sounds.js', 571, 14892],
  ['voices.js', 195, 6067],
  ['input.js', 566, 15169],
  ['car-sound.js', 478, 17038],
  ['main.js', 182, 4965],
  ['favicon.svg', 24, 1171]
];
function magLoad() {
  if (!MAG.files) MAG.files = MAG_FILES.map(([n, l, b]) => ({ n, l, b }));
  if (typeof lbStats == 'function') lbStats();
}
const kb = b => (b / 1024).toFixed(0) + ' KB',
  INKM = '#24242c',
  GREYM = '#6a6458',
  REDM = '#c01810';
/* an open magazine: two printed pages side by side, the fold down the middle, the other pages' edges at the sides */
function magSpread() {
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(16, 190, 292, 3);
  g.fillRect(306, 15, 3, 176);
  g.fillStyle = '#e4ddca';
  g.fillRect(12, 13, 2, 177);
  g.fillRect(306, 13, 2, 177);
  g.fillStyle = '#f5f1e6';
  g.fillRect(14, 12, 292, 178);
  g.fillStyle = 'rgba(60,40,10,.05)';
  for (let i = 0; i < 260; i++) g.fillRect(14 + ((i * 97) % 292), 12 + ((i * 61) % 178), 1, 1);
  /* the fold: the paper curves down into the binding */ const gr = g.createLinearGradient(142, 0, 178, 0);
  gr.addColorStop(0, 'rgba(60,40,10,0)');
  gr.addColorStop(0.42, 'rgba(60,40,10,.1)');
  gr.addColorStop(0.5, 'rgba(30,20,5,.34)');
  gr.addColorStop(0.58, 'rgba(60,40,10,.1)');
  gr.addColorStop(1, 'rgba(60,40,10,0)');
  g.fillStyle = gr;
  g.fillRect(142, 12, 36, 178);
  g.fillStyle = 'rgba(30,20,5,.4)';
  g.fillRect(159.7, 12, 0.6, 178);
}
/* a spread's running heads and page numbers, and the headline on the left-hand page */
function magTop(sec, head, by, n) {
  txt('HOT STUFF  12/96', 24, 20, REDM, 5, 'left', 0);
  const w = sec.length * 3 + 8;
  g.fillStyle = REDM;
  g.fillRect(286 - w, 14, w, 8);
  txt(sec, 282, 20.5, '#fff', 5, 'right', 0);
  g.fillStyle = INKM;
  g.fillRect(24, 24, 126, 0.6);
  g.fillRect(172, 24, 126, 0.6);
  txt(head, 24, 36, INKM, 9, 'left', 0);
  txt(by, 24, 43, GREYM, 4.6, 'left', 0);
  g.fillStyle = REDM;
  g.fillRect(24, 46, 36, 1.2);
  g.fillStyle = INKM;
  g.fillRect(24, 180, 126, 0.4);
  g.fillRect(172, 180, 126, 0.4);
  txt('' + n, 24, 186.5, INKM, 5, 'left', 0);
  txt('' + (n + 1), 298, 186.5, INKM, 5, 'right', 0);
  txt('HOT STUFF', 150, 186.5, GREYM, 4.2, 'right', 0);
  txt('THE COMPUTER MAGAZINE', 172, 186.5, GREYM, 4.2, 'left', 0);
}
/* body text with a big red first letter */
function magDrop(s, x, y, w) {
  txt(s[0], x, y + 8, REDM, 13, 'left', 0);
  return para(s.slice(1), x + 10, y, w - 10, INKM, 5.4, 4.6);
}
function magSub(t, x, y) {
  txt(t, x, y, REDM, 6.2, 'left', 0);
}
function magCap(t, x, y, w) {
  return para(t, x, y, w, GREYM, 5, 4.2);
}
/* a small advert in a box */
function magAd(x, y, w, h, L, col) {
  g.fillStyle = col || '#fff6d0';
  g.fillRect(x, y, w, h);
  g.strokeStyle = INKM;
  g.lineWidth = 0.6;
  g.setLineDash([2, 1.5]);
  g.strokeRect(x + 0.3, y + 0.3, w - 0.6, h - 0.6);
  g.setLineDash([]);
  L.forEach(([t, sz, c], i) =>
    txt(t, x + w / 2, y + 8 + L.slice(0, i).reduce((a, q) => a + q[1] + 2.5, 0), c || INKM, sz, 'center', 0)
  );
  txt('ADVERTISEMENT', x + w - 2, y + h - 2, GREYM, 3.6, 'right', 0);
}
function box(x, y, w, h, t, col) {
  g.fillStyle = col || '#ffe9a0';
  g.fillRect(x, y, w, h);
  g.strokeStyle = INKM;
  g.lineWidth = 0.8;
  g.strokeRect(x + 0.4, y + 0.4, w - 0.8, h - 0.8);
  const L = t.split('|');
  L.forEach((s, i) => txt(s, x + w / 2, y + h / 2 + 2.2 + (i - (L.length - 1) / 2) * 6.4, INKM, 5.2, 'center', 0));
}
function arrow(x0, y0, x1, y1, col) {
  g.strokeStyle = col || REDM;
  g.fillStyle = col || REDM;
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - 4 * Math.cos(a - 0.45), y1 - 4 * Math.sin(a - 0.45));
  g.lineTo(x1 - 4 * Math.cos(a + 0.45), y1 - 4 * Math.sin(a + 0.45));
  g.closePath();
  g.fill();
}
function axesM(x, y, w, h) {
  g.strokeStyle = '#5a5a64';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y + h);
  g.lineTo(x + w, y + h);
  g.stroke();
}
/* a 3.5" and a 5.25" floppy disk */
function floppy35(x, y, s) {
  g.fillStyle = '#2a2a34';
  g.fillRect(x, y, s, s);
  g.fillStyle = '#b8bcc8';
  g.fillRect(x + s * 0.25, y, s * 0.5, s * 0.32);
  g.fillStyle = '#2a2a34';
  g.fillRect(x + s * 0.52, y + s * 0.05, s * 0.12, s * 0.22);
  g.fillStyle = '#f4f0e0';
  g.fillRect(x + s * 0.15, y + s * 0.45, s * 0.7, s * 0.5);
  g.fillStyle = REDM;
  g.fillRect(x + s * 0.15, y + s * 0.45, s * 0.7, s * 0.1);
}
function floppy525(x, y, s) {
  g.fillStyle = '#18181e';
  g.fillRect(x, y, s, s);
  g.fillStyle = '#f4f0e0';
  g.beginPath();
  g.arc(x + s / 2, y + s / 2, s * 0.16, 0, TAU);
  g.fill();
  g.fillStyle = '#18181e';
  g.beginPath();
  g.arc(x + s / 2, y + s / 2, s * 0.08, 0, TAU);
  g.fill();
  g.fillStyle = '#6a6a70';
  g.fillRect(x + s * 0.44, y + s * 0.66, s * 0.12, s * 0.3);
  g.fillStyle = '#f4f0e0';
  g.fillRect(x + s * 0.1, y + s * 0.06, s * 0.5, s * 0.16);
}
/* the front cover, a single page */
function magCover() {
  const X = 86,
    W = 148;
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(X + 2, 190, W, 3);
  g.fillRect(X + W, 14, 3, 177);
  const gr = g.createLinearGradient(0, 12, 0, 190);
  gr.addColorStop(0, '#d83020');
  gr.addColorStop(1, '#701008');
  g.fillStyle = gr;
  g.fillRect(X, 12, W, 178);
  g.fillStyle = 'rgba(0,0,0,.18)';
  g.fillRect(X, 12, 2, 178);
  txt('ISSUE 12 / DEC 1996 - 29 MK', X + 6, 20, '#ffe0a0', 4.6, 'left', 0);
  txt('HOT STUFF', 161, 44, '#400800', 22, 'center', 0);
  txt('HOT STUFF', 160, 43, '#ffd020', 22, 'center', 0);
  txt('THE COMPUTER MAGAZINE FOR THE REST OF US', 160, 51, '#ffe0a0', 3.9, 'center', 0);
  /* the cover picture: a pair of glasses built out of bits, ones and zeros along the frames, a few loose bits still flying in */ magBitGlasses();
  g.save();
  g.translate(X + 6, 60);
  g.rotate(-0.08);
  g.fillStyle = '#ffd020';
  g.fillRect(0, 0, 66, 26);
  txt('EXCLUSIVE!', 33, 9, REDM, 6, 'center', 0);
  txt('SISU RALLY', 33, 17, INKM, 6, 'center', 0);
  txt('TAKEN APART', 33, 24, INKM, 5, 'center', 0);
  g.restore();
  /* a starburst */ g.fillStyle = '#ffe040';
  g.beginPath();
  for (let i = 0; i < 24; i++) {
    const r = i % 2 ? 13 : 18,
      a = (i / 24) * TAU + 0.1;
    g.lineTo(212 + Math.cos(a) * r, 74 + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  txt('FITS ON', 212, 73, REDM, 4.6, 'center', 0);
  txt('A FLOPPY?', 212, 79, REDM, 4.6, 'center', 0);
  for (const [i, t] of [
    'HOW BIG IS IT? WE COUNTED!',
    'HOW 3D WORKS ON 320 X 200',
    PD.length + ' SONGS AND ONLY TWO MP3S',
    'BIG AIR: HOW JUMPS WORK'
  ].entries())
    txt('> ' + t, X + 6, 146 + i * 7.5, '#fff', 4.6, 'left', 0);
  /* the barcode */ g.fillStyle = '#fff';
  g.fillRect(X + W - 30, 168, 24, 17);
  g.fillStyle = '#000';
  for (let i = 0; i < 20; i++) if ((i * 7) % 5 < 3) g.fillRect(X + W - 28 + i, 170, i % 3 ? 0.6 : 1.2, 10);
  txt('6 418 1996', X + W - 18, 183.5, '#000', 3, 'center', 0);
}
function magBitGlasses() {
  const R = rng(1996),
    bit = (x, y, a, c) => {
      g.globalAlpha = a;
      txt(R() < 0.5 ? '1' : '0', x, y + 1.3, c, 3.6, 'center', 0);
      g.globalAlpha = 1;
    };
  /* a rounded lens frame traced with bits */ const lens = (cx, cy, w, h, r) => {
    const P = [];
    const L = 2 * (w + h - 4 * r) + TAU * r;
    for (let d = 0; d < L; d += 3.4) {
      let t = d,
        x,
        y;
      const sw = w - 2 * r,
        sh = h - 2 * r;
      /* each condition takes a stretch off t, so the same ones are not duplicates */
      /* eslint-disable no-dupe-else-if */
      if (t < sw) {
        x = cx - sw / 2 + t;
        y = cy - h / 2;
      } else if ((t -= sw) < (Math.PI * r) / 2) {
        const a = -Math.PI / 2 + t / r;
        x = cx + sw / 2 + Math.cos(a) * r;
        y = cy - sh / 2 + Math.sin(a) * r;
      } else if ((t -= (Math.PI * r) / 2) < sh) {
        x = cx + w / 2;
        y = cy - sh / 2 + t;
      } else if ((t -= sh) < (Math.PI * r) / 2) {
        const a = t / r;
        x = cx + sw / 2 + Math.cos(a) * r;
        y = cy + sh / 2 + Math.sin(a) * r;
      } else if ((t -= (Math.PI * r) / 2) < sw) {
        x = cx + sw / 2 - t;
        y = cy + h / 2;
      } else if ((t -= sw) < (Math.PI * r) / 2) {
        const a = Math.PI / 2 + t / r;
        x = cx - sw / 2 + Math.cos(a) * r;
        y = cy + sh / 2 + Math.sin(a) * r;
      } else if ((t -= (Math.PI * r) / 2) < sh) {
        x = cx - w / 2;
        y = cy + sh / 2 - t;
      } else {
        t -= sh;
        const a = Math.PI + t / r;
        x = cx - sw / 2 + Math.cos(a) * r;
        y = cy - sh / 2 + Math.sin(a) * r;
      }
      P.push([x, y]);
    }
    return P;
  };
  const LY = 114;
  for (const cx of [136, 184]) {
    g.fillStyle = 'rgba(140,210,255,.16)';
    g.beginPath();
    g.ellipse(cx, LY, 19, 12, 0, 0, TAU);
    g.fill();
    /* the glass: faint bits inside, a glint */ for (let y = LY - 9; y <= LY + 9; y += 4.2)
      for (let x = cx - 16; x <= cx + 16; x += 4.2)
        if (((x - cx) / 18) ** 2 + ((y - LY) / 12) ** 2 < 0.8 && R() < 0.55) bit(x, y, 0.3, '#bfe8ff');
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx - 12, LY - 5);
    g.lineTo(cx - 6, LY - 9);
    g.stroke();
    for (const [x, y] of lens(cx, LY, 44, 30, 9)) bit(x, y, 1, '#ffd020');
  }
  /* the bridge and the arms */ for (let a = 0; a <= 1; a += 0.25)
    bit(156 + a * 8, LY - 9 - Math.sin(a * Math.PI) * 3, 1, '#ffd020');
  for (let i = 0; i < 5; i++) {
    bit(113 - i * 3.4, LY - 12 - i * 1.6, 1, '#ffd020');
    bit(207 + i * 3.4, LY - 12 - i * 1.6, 1, '#ffd020');
  }
  /* loose bits flying in from the right, still being put together */ for (let i = 0; i < 14; i++) {
    const k = i / 14;
    bit(216 - k * 30 + R() * 24, 96 + R() * 44, 0.25 + 0.6 * (1 - k), '#ffe890');
  }
}
/* pages 2-3: how big the game is, and who plays it */
function magNumbers() {
  magSpread();
  magTop('BY THE NUMBERS', 'HOW BIG IS SISU RALLY?', 'WE TOOK A RULER TO IT. BY TIMO TEKNO', 2);
  const F = MAG.files || [],
    st = typeof lbStats == 'function' ? lbStats() : null,
    L = F.reduce((a, f) => a + f.l, 0),
    Bt = F.reduce((a, f) => a + f.b, 0),
    fl = 1474560,
    le = 368640;
  magDrop(
    'ROADS, CARS, WEATHER AND THE SYNTH MUSIC LOAD IN ONE GO. LEAVE OUT THE TWO RECORDED SONGS: HOW MUCH IS THERE?',
    24,
    54,
    126
  );
  /* two big numbers */ for (const [i, [v, l]] of [
    [bigN(L), 'LINES OF CODE'],
    [kb(Bt), 'WITHOUT RECORDINGS']
  ].entries()) {
    const x = 24 + i * 66;
    g.fillStyle = '#fff';
    g.fillRect(x, 76, 60, 28);
    g.strokeStyle = INKM;
    g.lineWidth = 0.6;
    g.strokeRect(x + 0.3, 76.3, 59.4, 27.4);
    txt(v, x + 30, 92, REDM, 11, 'center', 0);
    txt(l, x + 30, 100, GREYM, 4.4, 'center', 0);
  }
  /* the disks */ floppy35(24, 112, 20);
  txt('3.5" FLOPPY, 1.44 MB', 50, 119, INKM, 5.2, 'left', 0);
  txt(
    Bt <= fl ? 'FITS ON ONE! ' + Math.round((Bt / fl) * 100) + '% FULL' : Math.ceil(Bt / fl) + ' DISKS',
    50,
    126,
    Bt <= fl ? '#2a8a3a' : REDM,
    5.2,
    'left',
    0
  );
  const n5 = Math.ceil(Bt / le);
  for (let i = 0; i < Math.min(n5, 4); i++) floppy525(24 + i * 6, 138 + i * 2, 18);
  txt('5.25" FLOPPY, 360 KB', 58, 145, INKM, 5.2, 'left', 0);
  txt(n5 + (n5 == 1 ? ' DISK' : ' DISKS'), 58, 152, REDM, 5.2, 'left', 0);
  txt('28.8K MODEM: ' + Math.ceil((Bt * 10) / 28800 / 60) + ' MIN TO DOWNLOAD', 24, 168, INKM, 4.8, 'left', 0);
  txt('C-CASSETTE: ' + Math.ceil((Bt * 10) / 1200 / 60) + ' MIN TO LOAD', 24, 175, INKM, 4.8, 'left', 0);
  /* the right-hand page: the drivers */ g.fillStyle = '#e8e0cc';
  g.fillRect(172, 32, 126, 64);
  magSub('THE DRIVERS', 176, 40);
  let y = 50;
  const row = (k, v, c) => {
    txt(k, 176, y, GREYM, 5, 'left', 0);
    txt(v, 294, y, c || INKM, 6, 'right', 0);
    y += 10;
  };
  if (st) {
    row('PLAYERS EVER', bigN(st.players));
    row('MOST ONLINE AT ONCE', bigN(Math.max(st.peak || 0, st.online)));
    row('ONLINE RIGHT NOW', bigN(Math.max(1, st.online)), '#2a8a3a');
    row('RUNS DRIVEN', bigN(st.runs));
  } else row(LB.off ? 'THE LEADERBOARD IS OFFLINE' : 'ASKING THE SERVER...', '');
  /* a pull quote */ txt('"', 174, 118, REDM, 16, 'left', 0);
  para('FASTER THAN A 486 HAS ANY RIGHT TO BE.', 186, 110, 108, REDM, 6.6, 6.2);
  magAd(172, 140, 126, 36, [
    ["KAAPPINEN'S AUTOPARTS", 6, REDM],
    ['WINTER TYRES FROM 199 MK!', 5],
    ['CALL 9-876 543 - OPEN SATURDAYS', 4.4, GREYM]
  ]);
}
/* pages 4-5: how a picture gets onto the screen */
function magFrame() {
  magSpread();
  magTop('HOW IT WORKS', 'HOW A FRAME IS DRAWN', '60 TIMES A SECOND. BY PIRKKO PIKSELI', 4);
  const S = [
    ['WORLD', '#cfe6c0'],
    ['CAMERA', '#ffe9a0'],
    ['SORT', '#ffd0b0'],
    ['PAINT', '#c8d8ff'],
    ['HUD', '#e8c8f0']
  ];
  S.forEach(([t, c], i) => {
    const x = 24 + (i % 3) * 45,
      y = 54 + ((i / 3) | 0) * 20;
    box(x, y, 36, 14, t, c);
    if (i % 3 < 2 && i < 4) arrow(x + 36, y + 7, x + 44, y + 7);
  });
  arrow(114, 68, 72, 74);
  /* perspective: an eye, a screen and a tree; far things come out small */
  magSub('PERSPECTIVE', 24, 104);
  const ex = 30,
    ey = 140;
  g.fillStyle = INKM;
  g.beginPath();
  g.ellipse(ex, ey, 5, 3, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(ex + 1.5, ey, 1.3, 0, TAU);
  g.fill();
  g.strokeStyle = '#2a6ab0';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(60, 110);
  g.lineTo(60, 146);
  g.stroke();
  txt('SCREEN', 60, 108, '#2a6ab0', 4.4, 'center', 0);
  const tree = (x, h) => {
    g.fillStyle = '#6a4a2a';
    g.fillRect(x - 1, ey - 2, 2, 6);
    g.fillStyle = '#2a7a3a';
    g.beginPath();
    g.moveTo(x, ey - h);
    g.lineTo(x - h * 0.35, ey);
    g.lineTo(x + h * 0.35, ey);
    g.closePath();
    g.fill();
  };
  tree(92, 24);
  tree(136, 24);
  g.strokeStyle = 'rgba(192,24,16,.6)';
  g.lineWidth = 0.6;
  g.setLineDash([2, 2]);
  for (const x of [92, 136]) {
    g.beginPath();
    g.moveTo(ex + 4, ey);
    g.lineTo(x, ey - 24);
    g.stroke();
  }
  g.setLineDash([]);
  const s1 = ((60 - ex) / (92 - ex)) * 24,
    s2 = ((60 - ex) / (136 - ex)) * 24;
  g.fillStyle = REDM;
  g.fillRect(58, ey - s1, 4, s1);
  g.fillStyle = '#e08020';
  g.fillRect(62, ey - s2, 4, s2);
  magCap(
    'PICTURE 1. TWO TREES OF THE SAME SIZE. THE FAR ONE COMES OUT SMALLER: SIZE X FOCUS / DISTANCE.',
    24,
    156,
    126
  );
  /* the right-hand page: the painter's algorithm */
  magSub("THE PAINTER'S TRICK", 172, 36);
  const P = [
    ['#9ab0d0', '1. SKY AND HILLS', 174, 42, 122, 28],
    ['#6a9a5a', '2. FAR FIELD', 184, 60, 102, 22],
    ['#c8a060', '3. ROAD', 200, 74, 70, 22],
    ['#d83020', '4. YOUR CAR', 216, 88, 38, 12]
  ];
  P.forEach(([c, t, x, y, w, h]) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
    g.strokeStyle = INKM;
    g.lineWidth = 0.5;
    g.strokeRect(x + 0.25, y + 0.25, w - 0.5, h - 0.5);
    txt(t, x + 2, y + 6, '#1a1a20', 4.4, 'left', 0);
  });
  magCap(
    'PICTURE 2. FAR THINGS ARE PAINTED FIRST AND NEAR ONES ON TOP OF THEM, SO NO Z-BUFFER IS NEEDED.',
    172,
    110,
    126
  );
  magAd(
    172,
    140,
    126,
    36,
    [
      ['PIKSELI COMPUTERS', 6, '#2a4ab0'],
      ['486 DX2 66 MHZ - 8 MB RAM', 5],
      ['NOW WITH A CD-ROM DRIVE!', 4.4, GREYM]
    ],
    '#e8f0ff'
  );
}
/* pages 6-7: the physics and the radio */
function magGuts() {
  magSpread();
  magTop('UNDER THE BONNET', 'WHY YOUR CAR SLIDES', 'AND A RADIO WITH TWO RECORDS. BY VEIKKO VOIMA', 6);
  /* the grip circle: a tyre can brake, accelerate or corner, but the total stays inside the circle */
  magSub('THE GRIP CIRCLE', 24, 56);
  const cx = 60,
    cy = 96;
  g.strokeStyle = INKM;
  g.lineWidth = 1;
  g.beginPath();
  g.arc(cx, cy, 24, 0, TAU);
  g.stroke();
  g.strokeStyle = '#c8c0b0';
  g.lineWidth = 0.5;
  g.beginPath();
  g.moveTo(cx - 28, cy);
  g.lineTo(cx + 28, cy);
  g.moveTo(cx, cy - 28);
  g.lineTo(cx, cy + 28);
  g.stroke();
  arrow(cx, cy, cx + Math.cos(-0.9) * 22, cy + Math.sin(-0.9) * 22);
  txt('GAS', cx, cy - 30, GREYM, 4.4, 'center', 0);
  txt('BRAKE', cx, cy + 34, GREYM, 4.4, 'center', 0);
  txt('TURN', cx + 30, cy + 1.5, GREYM, 4.4, 'left', 0);
  magCap('BRAKE HARD AND THERE IS NO GRIP LEFT FOR TURNING. THAT IS WHY YOU SLIDE STRAIGHT ON.', 24, 138, 126);
  /* big air */ magSub('BIG AIR', 24, 158);
  para(
    'OFF A REAL JUMP THE CAR LEAVES AT THE ANGLE OF THE RAMP AND FLIES. A POTHOLE NEVER THROWS IT.',
    24,
    164,
    126,
    INKM,
    4.8,
    4.2
  );
  /* the right-hand page: a car from above with the forces on it */
  magSub('FORCES ON THE CAR', 172, 36);
  g.save();
  g.translate(206, 70);
  g.rotate(-0.35);
  g.fillStyle = '#2a6ab0';
  g.fillRect(-10, -20, 20, 40);
  g.fillStyle = '#9ac0ff';
  g.fillRect(-7, -12, 14, 7);
  g.fillStyle = '#101018';
  for (const [x, y] of [
    [-12, -14],
    [10, -14],
    [-12, 9],
    [10, 9]
  ])
    g.fillRect(x, y, 3, 7);
  arrow(-11, -10, -26, -10, REDM);
  arrow(-11, 13, -24, 13, REDM);
  arrow(0, -22, 0, -36, '#2a8a3a');
  g.restore();
  txt('TYRES PUSH', 172, 98, REDM, 4.4, 'left', 0);
  txt('ENGINE', 214, 44, '#2a8a3a', 4.4, 'left', 0);
  magCap('THE TYRES HOLD THE CAR IN THE CORNER. ASK TOO MUCH AND THEY LET GO.', 236, 60, 62);
  /* the radio: made by the computer as you play */
  g.fillStyle = '#e8e0cc';
  g.fillRect(172, 106, 126, 70);
  magSub('TWO MP3S!', 176, 114);
  /* a little keyboard */ for (let i = 0; i < 8; i++) {
    g.fillStyle = '#fff';
    g.fillRect(238 + i * 7, 108, 6.4, 14);
  }
  g.fillStyle = INKM;
  for (const i of [0, 1, 3, 4, 5]) g.fillRect(242.5 + i * 7, 108, 3.8, 8);
  para(
    'THE TWO LYREBIRD SONGS ARE RECORDINGS. THE OTHER ' +
      PD.filter(S => S.own != 'track').length +
      ' SONGS ON PASIRADIO ARE PLAYED NOTE BY NOTE AS YOU LISTEN: OSCILLATORS, FILTERS AND NOISE. EVEN PASI IS A SYNTH. THE TUNES ARE OLD ENOUGH TO BE FREE: BACH, MOZART, GRIEG AND FRIENDS.',
    176,
    128,
    118,
    INKM,
    5.2,
    4.4
  );
  /* little waveform */ g.strokeStyle = '#2a6ab0';
  g.lineWidth = 0.8;
  g.beginPath();
  for (let i = 0; i < 60; i++) {
    const x = 236 + i,
      y = 168 + Math.sin(i * 0.5) * 4 * Math.sin(i * 0.06);
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
}
/* pages 8-9: how the game keeps its frame rate */
function magFast() {
  magSpread();
  magTop('TIPS', 'HOW IT STAYS FAST', '3 TRICKS FOR MORE FPS. BY TIMO TEKNO', 8);
  /* level of detail: small squares near the car, 2x2 blocks far away */
  magSub('1. BIG BLOCKS FAR AWAY', 24, 56);
  for (let r = 0; r < 6; r++) {
    const near = r >= 3,
      y = 60 + r * 8,
      sz = near ? 4 : 8;
    for (let c = 0; c < (near ? 28 : 14); c++) {
      g.fillStyle = (r + c) % 2 ? '#7aa86a' : '#5a8a4a';
      g.fillRect(24 + c * sz, y, sz, near ? 4 : 8);
      if (near) {
        g.fillStyle = (r + c + 1) % 2 ? '#7aa86a' : '#5a8a4a';
        g.fillRect(24 + c * sz, y + 4, sz, 4);
      }
    }
  }
  g.fillStyle = '#d83020';
  g.fillRect(76, 102, 8, 6);
  magCap(
    'FAR GROUND IS DRAWN IN BLOCKS FOUR TIMES BIGGER: A QUARTER OF THE WORK WHERE IT IS SMALL ON THE SCREEN ANYWAY.',
    24,
    116,
    126
  );
  /* the automatic detail: frame rate and detail on one chart */
  txt('PICTURE 2. FRAME RATE AND DETAIL', 24, 140, GREYM, 4.4, 'left', 0);
  axesM(24, 144, 100, 30);
  g.lineWidth = 1;
  g.strokeStyle = '#2a6ab0';
  g.beginPath();
  for (let i = 0; i <= 50; i++) {
    const x = 24 + i * 2,
      f = i < 16 ? 60 : i < 22 ? 60 - (i - 16) * 5 : i < 34 ? 30 + (i - 22) * 2.5 : 60,
      y = 174 - f * 0.45;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
  g.strokeStyle = REDM;
  g.beginPath();
  for (let i = 0; i <= 50; i++) {
    const x = 24 + i * 2,
      d = i < 18 ? 1 : i < 26 ? 1 - (i - 18) * 0.06 : i < 40 ? 0.52 + (i - 26) * 0.034 : 1,
      y = 174 - d * 27;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
  txt('FPS', 128, 152, '#2a6ab0', 4.4, 'left', 0);
  txt('DETAIL', 128, 160, REDM, 4.4, 'left', 0);
  /* the right-hand page */
  magSub('2. AUTOMATIC DETAIL', 172, 36);
  para(
    'WHEN THE FRAME RATE DROPS, THE GAME QUIETLY PULLS THE DETAIL IN, AND LETS IT OUT AGAIN WHEN THERE IS TIME TO SPARE. YOU KEEP DRIVING SMOOTHLY.',
    172,
    43,
    126,
    INKM,
    5.4,
    4.6
  );
  magSub('3. FEW PIXELS', 172, 80);
  g.strokeStyle = INKM;
  g.lineWidth = 0.6;
  g.strokeRect(172.3, 84.3, 64, 36);
  g.fillStyle = REDM;
  g.fillRect(172, 109, 11, 11);
  txt('320X200', 177.5, 116, '#fff', 2.6, 'center', 0);
  txt('FULL HD', 204, 100, GREYM, 4.4, 'center', 0);
  para('320 X 200 IS 64 000 PIXELS. FULL HD HAS 32 TIMES MORE TO PAINT, EVERY FRAME.', 242, 88, 56, INKM, 5.2, 4.4);
  magAd(
    172,
    140,
    126,
    36,
    [
      ['ROUTA WINTER TYRES', 6, '#2a4ab0'],
      ['GRIP WHEN IT MATTERS.', 5],
      ['AT ALL GOOD GARAGES', 4.4, GREYM]
    ],
    '#e8f0ff'
  );
}
/* the magazine on top of the trophy cabinet: only its red edge and a dog-eared corner show */
/* the radio blowing up: a flash, sparks, soot and smoke that rises for ten seconds */
let radBoom = -9999,
  radClk = [];
function drawRadioBoom() {
  const a = fr - radBoom;
  if (a > 600) return;
  const x = 298,
    y = 96;
  g.fillStyle = 'rgba(16,12,10,' + (0.6 * (1 - a / 600)).toFixed(3) + ')';
  g.fillRect(289, 90, 18, 12);
  if (a < 14) {
    const k = 1 - a / 14;
    g.fillStyle = 'rgba(255,200,90,' + k.toFixed(3) + ')';
    g.beginPath();
    g.arc(x, y, 4 + a * 1.6, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,255,220,' + k.toFixed(3) + ')';
    g.beginPath();
    g.arc(x, y, 2 + a * 0.6, 0, TAU);
    g.fill();
  }
  if (a < 50) {
    const R = rng(radBoom | 0);
    for (let i = 0; i < 16; i++) {
      const an = -Math.PI * R(),
        sp = 0.8 + R() * 1.6,
        px = x + Math.cos(an) * sp * a,
        py = y + Math.sin(an) * sp * a + 0.02 * a * a;
      g.fillStyle = i % 3 ? '#ffd060' : '#ff7030';
      g.fillRect(px, py, 0.9, 0.9);
    }
  }
  for (let i = 0; i < 7; i++) {
    const ph = (a * 0.5 + i * 13) % 90,
      al = (1 - ph / 90) * Math.min(1, (600 - a) / 120) * 0.5;
    if (al <= 0) continue;
    g.fillStyle = 'rgba(70,70,76,' + al.toFixed(3) + ')';
    g.beginPath();
    g.arc(x - 3 + (i % 3) * 3 + Math.sin(ph * 0.1 + i) * 2, y - 4 - ph * 0.6, 2 + ph * 0.07, 0, TAU);
    g.fill();
  }
}
function drawMagTop() {
  g.fillStyle = '#8a1208';
  g.fillRect(203, 42.2, 17, 1.9);
  g.fillStyle = '#d83020';
  g.fillRect(203, 41.6, 17, 1);
  g.fillStyle = '#ffd020';
  g.fillRect(205, 41.6, 5, 0.7);
  g.fillStyle = '#f4f0e0';
  g.fillRect(203.5, 43.4, 15.5, 0.5);
  g.fillStyle = '#d83020';
  g.beginPath();
  g.moveTo(219, 41.6);
  g.lineTo(221.5, 43.6);
  g.lineTo(219, 44.1);
  g.closePath();
  g.fill();
}
function drawMag() {
  [magCover, magNumbers, magFrame, magGuts, magFast][magPage]();
  BIGP = magPage ? { f: fr, x: 14, y: 12, w: 292, h: 178 } : { f: fr, x: 86, y: 12, w: 148, h: 178 };
}
/* turning pages: the magazine does not wrap round from the back cover to the front */
function magTurn(d) {
  const p = Math.max(0, Math.min(MAG_N - 1, magPage + d));
  if (p != magPage) {
    magPage = p;
    sfxPage();
  }
}
function paperBg() {
  g.fillStyle = '#d9d1b9';
  g.fillRect(14, 12, 292, 178);
  g.fillStyle = '#c6bda3';
  for (let y = 32; y < 188; y += 9) g.fillRect(14, y, 292, 0.6);
  g.fillStyle = '#c07060';
  g.fillRect(34, 12, 0.8, 178);
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(306, 14, 3, 178);
  g.fillRect(16, 190, 292, 3);
}
const INK = '#2a2a34',
  INK2 = '#5a5a64',
  RED = '#a04030';
function ntxt(s, x, y, col, sz, al) {
  txt(s, x, y, col || INK, sz || 7, al, 0);
}
function npara(s, x, y, w, col, sz) {
  return para(s, x, y, w, col || INK, 9, sz || 6.5);
}
function drawNotebook() {
  paperBg();
  const pg = NOTEBOOK[nbPage],
    ok = save.cls >= pg.cls;
  ntxt('MY NOTEBOOK  -  PAGE ' + (nbPage + 1) + '/' + NOTEBOOK.length, 40, 24, INK2, 6.5);
  ntxt(ok ? pg.t : '???', 290, 24, RED, 7, 'right');
  if (!ok) {
    npara(
      'I have not figured this page out yet. I will write it down once I reach the ' + clsN(pg.cls) + '.',
      44,
      70,
      240,
      INK,
      7
    );
    return endNb();
  }
  [nbTyres, nbPressure, nbBalance, nbCoffee, nbGearing, nbSprings, nbDiff, nbMakinen][nbPage]();
  endNb();
}
function endNb() {
  ntxt('LEFT/RIGHT: TURN PAGE   ESC: CLOSE', 160, 186, INK2, 6, 'center');
}
function axes(x0, y0, x1, y1) {
  g.strokeStyle = INK;
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(x0, y1);
  g.lineTo(x0, y0);
  g.lineTo(x1, y0);
  g.stroke();
}
/* the coffee page: mostly a big stain, and a secret scribbled next to it */
function nbCoffee() {
  const ring = (x, y, r, a) => {
    g.strokeStyle = 'rgba(120,70,30,' + a + ')';
    g.lineWidth = 2.2;
    g.beginPath();
    g.arc(x, y, r, 0.2, TAU - 0.4);
    g.stroke();
    g.lineWidth = 0.8;
    g.strokeStyle = 'rgba(120,70,30,' + a * 0.6 + ')';
    g.beginPath();
    g.arc(x + 0.6, y - 0.4, r - 2.4, 0, TAU);
    g.stroke();
    g.fillStyle = 'rgba(150,95,45,' + a * 0.18 + ')';
    g.beginPath();
    g.arc(x, y, r - 1, 0, TAU);
    g.fill();
  };
  ring(104, 104, 30, 0.55);
  ring(132, 122, 29, 0.3);
  g.fillStyle = 'rgba(120,70,30,.35)';
  for (const [x, y, r] of [
    [142, 78, 2.2],
    [150, 84, 1.2],
    [80, 138, 1.6],
    [160, 96, 0.9]
  ]) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  npara('Sorry about the stain.', 178, 62, 110, INK2, 6);
  npara(
    'Strange thing though: every time I have a cup of coffee in the garage before a race, the car seems to hold the road a little better. Just a touch. Maybe it is the car, maybe it is my hands.',
    178,
    80,
    112,
    INK,
    6
  );
  npara('Only one cup! The second one does nothing but shake.', 178, 150, 112, RED, 6);
  ntxt('(KEEP THIS TO YOURSELF)', 104, 176, INK2, 5.5, 'center');
}
function nbTyres() {
  ntxt('GRIP OF EACH BRAND, STOCK = 100', 44, 38, INK, 6.5);
  [
    ['DING DONG', 'STOCK', 100, '#7a7060'],
    ['KUMI-KUSTI', 'SPORT', 105, '#3a4a6a'],
    ['NICE YEAR', 'RALLY', 110, '#a04030']
  ].forEach(([n, d, v, c], i) => {
    const y = 52 + i * 20;
    ntxt(n, 44, y + 5, INK, 6.5);
    ntxt(d, 44, y + 11.5, INK2, 5);
    g.fillStyle = c;
    g.fillRect(104, y - 1, (v - 90) * 7.5, 10);
    ntxt('' + v, 110 + (v - 90) * 7.5, y + 7, INK, 7);
  });
  npara(
    'I fit the right tires for every stage myself: studs for the ice, friction tires for the snow, gravel tires for the summer. What you can do is buy a better brand. It grips more everywhere.',
    44,
    122,
    250,
    INK,
    6.2
  );
  ntxt('Note to self: beside the road the snow is deep. No tire helps there.', 44, 172, RED, 5.8);
}
function nbPressure() {
  ntxt('GRIP AGAINST TIRE PRESSURE', 44, 38, INK, 6.5);
  axes(56, 150, 290, 52);
  const X = p => 56 + ((p - 1) / 1.8) * 230,
    Y = v => 150 - ((v - 0.7) / 0.32) * 92;
  for (let p = 1; p <= 2.81; p += 0.3) {
    ntxt(p.toFixed(1), X(p), 158, INK2, 5.5, 'center');
    g.fillStyle = INK;
    g.fillRect(X(p), 150, 0.8, 2);
  }
  ntxt('BAR', 292, 158, INK2, 5.5);
  ntxt('GRIP', 40, 56, INK2, 5.5);
  const cols = { snow: '#3a4a6a', packed: INK, ice: RED, gravel: '#7a5a30' };
  for (const s in SURF) {
    g.strokeStyle = cols[s];
    g.lineWidth = 1.1;
    g.beginPath();
    for (let p = 1; p <= 2.8; p += 0.05) {
      const v = Math.max(0.7, 1 - 0.12 * (p - SURF[s].pOpt) ** 2);
      p < 1.02 ? g.moveTo(X(p), Y(v)) : g.lineTo(X(p), Y(v));
    }
    g.stroke();
    ntxt(SURF[s].n, X(SURF[s].pOpt), Y(1) - 4, cols[s], 5.5, 'center');
  }
  npara(
    'Loose snow wants a soft, wide footprint. Ice wants a hard, narrow tire so the studs bite.',
    44,
    170,
    250,
    INK,
    6
  );
}
function nbBalance() {
  ntxt('UNDERSTEER', 90, 40, INK, 7, 'center');
  ntxt('OVERSTEER', 230, 40, RED, 7, 'center');
  for (const [cx, os] of [
    [90, 0],
    [230, 1]
  ]) {
    g.strokeStyle = INK2;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(cx - 40, 112, 50, -Math.PI / 2, 0);
    g.stroke();
    g.lineWidth = 0.8;
    g.setLineDash([2, 2]);
    g.strokeStyle = INK;
    g.beginPath();
    g.arc(cx - 40, 112, 50, -Math.PI / 2, 0);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = os ? RED : INK;
    g.lineWidth = 1;
    g.beginPath();
    if (!os) {
      g.moveTo(cx - 40, 62);
      g.quadraticCurveTo(cx + 10, 62, cx + 28, 98);
    } else {
      g.moveTo(cx - 40, 62);
      g.quadraticCurveTo(cx - 6, 64, cx + 4, 82);
    }
    g.stroke();
    g.save();
    g.translate(os ? cx + 4 : cx + 28, os ? 82 : 98);
    g.rotate(os ? 0.2 : 1.1);
    g.fillStyle = os ? RED : INK;
    g.fillRect(-4, -2, 8, 4);
    g.restore();
  }
  ntxt('FRONT SLIDES, CAR RUNS WIDE', 90, 124, INK, 5.5, 'center');
  ntxt('REAR SLIDES, TAIL SWINGS OUT', 230, 124, RED, 5.5, 'center');
  const a = [
      '- softer FRONT bar',
      '- stiffer REAR bar',
      '- brake bias to the REAR',
      '- less DIFF LOCK',
      '- lift off to tuck the nose'
    ],
    b = [
      '- stiffer FRONT bar',
      '- softer REAR bar',
      '- brake bias to the FRONT',
      '- more DIFF LOCK',
      '- smoother on the throttle'
    ];
  a.forEach((s, i) => ntxt(s, 48, 136 + i * 8, INK, 5.8));
  b.forEach((s, i) => ntxt(s, 186, 136 + i * 8, RED, 5.8));
}
function nbGearing() {
  ntxt('FINAL DRIVE: TOP SPEED AGAINST PULL', 44, 38, INK, 6.5);
  axes(56, 140, 290, 52);
  const X = f => 56 + ((f - 3) / 3) * 230;
  g.strokeStyle = INK;
  g.lineWidth = 1.1;
  g.beginPath();
  for (let f = 3; f <= 6; f += 0.1) {
    const y = 140 - (((200 / f) * 3.6 - 110) / 150) * 84;
    f < 3.05 ? g.moveTo(X(f), y) : g.lineTo(X(f), y);
  }
  g.stroke();
  g.strokeStyle = RED;
  g.beginPath();
  for (let f = 3; f <= 6; f += 0.1) {
    const y = 140 - ((f - 2.6) / 3.6) * 84;
    f < 3.05 ? g.moveTo(X(f), y) : g.lineTo(X(f), y);
  }
  g.stroke();
  ntxt('TOP SPEED', X(3.2), 62, INK, 5.8);
  ntxt('PULL', X(5.6), 70, RED, 5.8, 'right');
  for (let f = 3; f <= 6.01; f += 0.5) ntxt(f.toFixed(1), X(f), 148, INK2, 5.5, 'center');
  npara(
    'Bouncing off the rev limiter before the braking point? Lower the number. Never reaching the limiter at all? Raise it. Tight forest roads love short gears. Fast fells want them long.',
    44,
    158,
    250,
    INK,
    6
  );
}
function nbSprings() {
  ntxt('SPRINGS & RIDE HEIGHT', 44, 38, INK, 6.5);
  g.strokeStyle = INK;
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 44; x < 160; x += 2)
    x == 44 ? g.moveTo(x, 110 + Math.sin(x * 0.25) * 5) : g.lineTo(x, 110 + Math.sin(x * 0.25) * 5);
  g.stroke();
  g.fillStyle = INK;
  g.fillRect(78, 78, 46, 12);
  g.strokeStyle = INK2;
  g.beginPath();
  for (const wx of [84, 116]) {
    for (let i = 0; i < 5; i++) {
      g.moveTo(wx - 2, 90 + i * 3);
      g.lineTo(wx + 2, 91.5 + i * 3);
    }
  }
  g.stroke();
  g.beginPath();
  g.arc(84, 106, 4, 0, TAU);
  g.arc(116, 106, 4, 0, TAU);
  g.stroke();
  ntxt('BUMPY: SOFT + HIGH', 102, 128, INK, 6, 'center');
  g.beginPath();
  g.moveTo(180, 110);
  g.lineTo(296, 110);
  g.stroke();
  g.fillStyle = RED;
  g.fillRect(214, 94, 46, 10);
  g.strokeStyle = RED;
  g.beginPath();
  g.arc(220, 106, 4, 0, TAU);
  g.arc(254, 106, 4, 0, TAU);
  g.stroke();
  ntxt('SMOOTH: STIFF + LOW', 238, 128, RED, 6, 'center');
  npara(
    'Too low and too soft on a bumpy road and the sump hits the ground. Deep snow drags a low car to a stop. On glassy ice, stiff and low feels sharp and keeps the car flat.',
    44,
    142,
    250,
    INK,
    6
  );
}
function nbDiff() {
  ntxt('DIFFERENTIAL, TORQUE SPLIT AND BRAKES', 44, 38, INK, 6.5);
  axes(56, 110, 170, 52);
  g.strokeStyle = INK;
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(56, 104);
  g.lineTo(168, 58);
  g.stroke();
  g.strokeStyle = RED;
  g.beginPath();
  g.moveTo(56, 58);
  g.lineTo(168, 104);
  g.stroke();
  ntxt('TRACTION', 160, 56, INK, 5.5, 'right');
  ntxt('TURN-IN', 160, 100, RED, 5.5, 'right');
  ntxt('0%', 56, 118, INK2, 5.5, 'center');
  ntxt('DIFF LOCK 100%', 168, 118, INK2, 5.5, 'right');
  npara(
    'Open diff: the inside wheel spins away power in tight corners. Locked: power goes down but the car wants to go straight.',
    184,
    58,
    112,
    INK,
    6
  );
  npara(
    '4WD: more torque to the rear makes the car rotate on the throttle. More to the front pulls it straight but pushes wide.\nBRAKES: more front bias is stable. More rear bias rotates the car into corners, but lock the rears and you are a passenger.',
    44,
    132,
    250,
    INK,
    6
  );
}
function nbMakinen() {
  g.fillStyle = '#e8dfc0';
  g.fillRect(46, 36, 110, 74);
  g.fillStyle = '#bdb293';
  for (let y = 58; y < 106; y += 4) g.fillRect(50, y, 102, 1);
  ntxt('TIMO MÄKINEN', 101, 46, INK, 7, 'center');
  ntxt('A VILLAGE LEGEND', 101, 54, INK, 5, 'center');
  npara(
    'Everyone in the village tells it a bit differently. One winter in the sixties Timo Mäkinen drove these roads in a MINI faster than anyone before or since. Nobody wrote the times down. Grandpa swore he saw it.',
    166,
    40,
    130,
    INK,
    6
  );
  npara(
    'My list for the fastest time in the world:\n- an A class car with every part fitted\n- the best brand of tires\n- pressure right for every surface\n- gearing right for every track\n- springs and height to suit the bumps\n- and you need to be brave on the lake.',
    46,
    118,
    250,
    RED,
    6
  );
}
