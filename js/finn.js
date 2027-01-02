/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* The Flying Finn: the crowning when every gold trophy is in the cabinet */
/* ---------- THE FLYING FINN: crowned when every gold trophy is in the cabinet ---------- */
let crownT = 0,
  crownPrev = false,
  crownRet = 'garage',
  CONF = [],
  finnKey = '',
  finnP = null;
/* the player's car in black and white for the photo on the wall */
function greyParts(P) {
  const gy = c => {
      if (!Array.isArray(c)) return c;
      const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
      return [l, l, l];
    },
    fc = o => {
      if (!o || typeof o != 'object' || Array.isArray(o)) return o;
      const r = {};
      for (const k in o) r[k] = gy(o[k]);
      return r;
    };
  return P.map(p => {
    if (Array.isArray(p)) {
      const q = p.slice();
      q[6] = gy(q[6]);
      q[7] = fc(q[7]);
      return q;
    }
    return Object.assign({}, p, { c: gy(p.c) });
  });
}
function finnParts() {
  if (!garageParts) return null;
  if (finnKey !== garageKey) {
    finnKey = garageKey;
    finnP = greyParts(garageParts);
  }
  return finnP;
}
/* Timo's car in the old photo: the game's own MINI, the JOHN KOOPA S, red with the white roof, built like any car in the game */
let makP = null;
function makinenParts() {
  if (!makP) {
    try {
      const d = carBy('minni');
      makP = greyParts(carParts(d, defLook(d), {}, 0, null));
    } catch (e) {
      makP = [];
    }
  }
  return makP.length ? makP : null;
}
let fanBus = null,
  fanUntil = 0; /* the music pauses while a fanfare plays */
/* one fanfare at a time: a second one asked for while the first is still playing (a world record on the results
   screen, the crown going up) is left out, so two never play on top of each other */
function sfxFanfare() {
  if (!AC || AC.currentTime < fanUntil) return;
  if (!fanBus) {
    fanBus = AC.createBiquadFilter();
    fanBus.type = 'lowpass';
    fanBus.frequency.value = 2800;
    const o = AC.createGain();
    o.gain.value = 0.9;
    fanBus.connect(o);
    o.connect(master);
  }
  const t0 = AC.currentTime + 0.05;
  fanUntil = t0 + 5.3;
  /* the music waits until the last crash has died away */ const br = (m, s, d, v) => {
      for (const dt of [-8, 8]) nt(mF(m), t0 + s, d, v || 0.034, 'sawtooth', fanBus, 0.025, dt);
    },
    bs = (m, s, d) => nt(mF(m), t0 + s, d, 0.11, 'triangle', master, 0.01),
    tim = (s, v) => {
      kick(t0 + s, v, master);
      nzb(t0 + s, 0.18, v * 0.12, 'lowpass', 300, master);
    };
  /* ta-ta-ta TAAA, a rising call, a held dominant, a timpani roll and the big C major landing with a crash */
  br(67, 0, 0.11);
  br(67, 0.13, 0.11);
  br(67, 0.26, 0.11);
  br(72, 0.4, 0.5);
  bs(48, 0.4, 0.5);
  tim(0.4, 0.6);
  br(76, 0.95, 0.21);
  bs(45, 0.95, 0.42);
  br(74, 1.18, 0.21);
  br(72, 1.41, 0.19);
  bs(41, 1.41, 0.42);
  br(76, 1.62, 0.2);
  br(79, 1.85, 1);
  for (const m of [55, 59, 62]) br(m, 1.85, 1, 0.022);
  bs(43, 1.85, 1);
  tim(1.85, 0.6);
  for (let s = 2.5; s < 2.98; s += 0.055) tim(s, 0.18 + (s - 2.5) * 0.9);
  br(84, 3, 1.9, 0.04);
  for (const m of [60, 64, 67, 72]) br(m, 3, 1.9, 0.024);
  bs(36, 3, 1.9);
  bs(48, 3, 1.9);
  tim(3, 0.85);
  nzb(t0 + 3, 2.4, 0.26, 'highpass', 5000, master);
  nzb(t0 + 3, 0.5, 0.14, 'bandpass', 2500, master);
}
function drawCrownIcon(cx, by, w) {
  const s = w / 14;
  g.fillStyle = '#f0c440';
  g.beginPath();
  g.moveTo(cx - 6.5 * s, by);
  g.lineTo(cx - 7 * s, by - 7 * s);
  g.lineTo(cx - 3.6 * s, by - 3.6 * s);
  g.lineTo(cx, by - 9 * s);
  g.lineTo(cx + 3.6 * s, by - 3.6 * s);
  g.lineTo(cx + 7 * s, by - 7 * s);
  g.lineTo(cx + 6.5 * s, by);
  g.closePath();
  g.fill();
  g.fillStyle = '#a87a18';
  g.fillRect(cx - 6.5 * s, by - 1.4 * s, 13 * s, 1.4 * s);
  g.fillStyle = '#d83040';
  g.fillRect(cx - 0.7 * s, by - 3 * s, 1.4 * s, 1.4 * s);
  g.fillStyle = '#3a6ad8';
  g.fillRect(cx - 4.6 * s, by - 2 * s, 1 * s, 1 * s);
  g.fillRect(cx + 3.6 * s, by - 2 * s, 1 * s, 1 * s);
  g.fillStyle = '#fff6c0';
  g.fillRect(cx - 0.4 * s, by - 8.4 * s, 0.8 * s, 0.8 * s);
}
let crownAgain = false;
const RECAP_L = 600;
function startCrown(preview, again) {
  crownPrev = !!preview;
  crownAgain = !!again;
  crownRet = scr;
  crownT = 0;
  CONF = [];
  msgBox = null;
  PHOTOS = null;
  go('crown');
}
function crownDone() {
  CONF = [];
  if (crownPrev || crownAgain) {
    go(crownRet == 'crown' ? 'garage' : crownRet);
    return;
  }
  save.flyin = true;
  writeSave();
  if (!save.ended) {
    storyT = 0;
    go('ending');
  } else go('garage');
}
/* "what it took": the career in numbers, and the photos taken along the way dropping onto a pile */
function recapCards() {
  if (!PHOTOS) {
    PHOTOS = loadPhotos()
      .slice(-8)
      .map(p => {
        const im = new Image();
        im.src = p.d;
        return { img: im, c: p.c };
      });
    /* not enough snapshots: press photos of the stages won, imagined from the stage itself */
    const won = TRACKS.map((tr, i) => i).filter(i => CLASSES.some((c, ci) => save.results[i + '_' + ci] == 1));
    won.sort((a, b) => ((a * 5) % 11) - ((b * 5) % 11));
    for (let n = 0; PHOTOS.length < 6 && n < won.length; n++) {
      const i = won[n],
        ci = [3, 2, 1, 0].find(c => save.results[i + '_' + c] == 1);
      if (PHOTOS.some(q => q.ti == i)) continue;
      PHOTOS.push({ c: TRACKS[i].n + ' - ' + (CLASSES[ci] ? CLASSES[ci].n : '') + ' WIN', ti: i, v: n });
    }
  }
  return PHOTOS;
}
/* an imagined press photo of a stage: the scenery of the stage, your car sideways in it, the crowd and the spray */
function drawRallyPhoto(ti, v) {
  const tr = TRACKS[ti] || TRACKS[0],
    sf = tr.surf,
    R = rng(ti * 13 + v * 7 + 5),
    grey = tr.wx == 'fog' || tr.wx == 'blizzard' || tr.wx == 'storm';
  g.save();
  g.translate(-28, -20);
  g.scale(1.4, 1.4);
  g.beginPath();
  g.rect(0, 0, 40, 25);
  g.clip();
  const summer = sf == 'gravel' || sf == 'tarmac',
    sk = g.createLinearGradient(0, 0, 0, 12);
  sk.addColorStop(0, grey ? '#8e96a0' : sf == 'tarmac' ? '#3c86c8' : summer ? '#6aa6d8' : '#7c9cc8');
  sk.addColorStop(1, grey ? '#c8ccd0' : sf == 'tarmac' ? '#bfe0f0' : summer ? '#d4ecf4' : '#f0d4c0');
  g.fillStyle = sk;
  g.fillRect(0, 0, 40, 25);
  if (sf == 'tarmac') {
    g.fillStyle = '#1e5c96';
    g.fillRect(0, 9.5, 40, 3);
    g.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 6; i++) g.fillRect(R() * 38, 10 + R() * 2, 1.6, 0.25);
    for (let i = 0; i < 7; i++) {
      const hx = i * 6 - 1 + R() * 2,
        hh = 3 + R() * 3;
      g.fillStyle = ['#e8c890', '#d88a6a', '#f0e0c0', '#c8a070'][i % 4];
      g.fillRect(hx, 12.5 - hh, 5, hh);
      g.fillStyle = '#a04a30';
      g.fillRect(hx - 0.3, 12.5 - hh - 0.8, 5.6, 0.8);
      g.fillStyle = '#3a3a44';
      for (let w = 0; w < 2; w++) g.fillRect(hx + 1 + w * 2.2, 12.5 - hh + 1, 0.9, 1);
    }
    g.fillStyle = '#8a8a90';
    g.fillRect(0, 12.5, 40, 12.5);
  } else if (sf == 'ice') {
    g.fillStyle = grey ? '#5a6058' : '#3a4a44';
    for (let i = 0; i < 20; i++) {
      const tx = i * 2.1,
        th = 1.5 + R() * 1.6;
      tri(tx, 9 - th, tx - 1, 9.4, tx + 1, 9.4);
    }
    g.fillStyle = '#dfe8ee';
    g.fillRect(0, 9.3, 40, 1);
    const ic = g.createLinearGradient(0, 10, 0, 25);
    ic.addColorStop(0, '#b4cce0');
    ic.addColorStop(1, '#e4eef6');
    g.fillStyle = ic;
    g.fillRect(0, 10.2, 40, 15);
    g.strokeStyle = 'rgba(255,255,255,.6)';
    g.lineWidth = 0.25;
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.moveTo(R() * 40, 11 + R() * 13);
      g.lineTo(R() * 40, 11 + R() * 13);
      g.stroke();
    }
  } else if (tr.desert) {
    for (let i = 0; i < 3; i++) {
      g.fillStyle = ['#e0b878', '#d6aa68', '#e8c68c'][i];
      g.beginPath();
      g.ellipse(4 + i * 15 + R() * 5, 14, 13, 3.5 + R() * 2.5, 0, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#e8c68c';
    g.fillRect(0, 13, 40, 12);
    for (let i = 0; i < 3; i++) {
      const px = 3 + R() * 34;
      g.fillStyle = '#7a5c3c';
      g.fillRect(px - 0.2, 8.5, 0.5, 5);
      g.fillStyle = '#4a7a34';
      tri(px, 8, px - 2.4, 9.6, px + 0.3, 8.9);
      tri(px, 8, px + 2.6, 9.6, px - 0.3, 8.9);
    }
  } else {
    const tc = summer ? (grey ? '#3e5034' : '#2e5a2a') : grey ? '#4e5650' : '#2a3830';
    g.fillStyle = tc;
    for (let i = 0; i < 18; i++) {
      const tx = i * 2.4 - 1 + R(),
        th = 3 + R() * 4;
      tri(tx, 12 - th, tx - 1.4, 12.5, tx + 1.4, 12.5);
    }
    if (summer) {
      g.fillStyle = '#4a7a34';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.ellipse(R() * 40, 10.5, 1.6, 2.2, 0, 0, TAU);
        g.fill();
      }
    } else {
      g.fillStyle = 'rgba(240,244,248,.8)';
      for (let i = 0; i < 18; i++) {
        const tx = i * 2.4 - 1;
        g.fillRect(tx - 0.6, 9 + R() * 2, 1.2, 0.4);
      }
    }
    g.fillStyle = summer ? '#6a8c3c' : '#eef0f2';
    g.fillRect(0, 12.3, 40, 13);
  }
  /* the road sweeping through the picture */
  g.fillStyle =
    sf == 'tarmac' ? '#5a5c62' : sf == 'gravel' ? '#a8865a' : sf == 'ice' ? 'rgba(150,176,200,.55)' : '#d8d4cc';
  g.beginPath();
  g.moveTo(-2, 25);
  g.quadraticCurveTo(14, 15, 42, 15.5);
  g.lineTo(42, 19.5);
  g.quadraticCurveTo(18, 19, 8, 25);
  g.closePath();
  g.fill();
  if (sf == 'tarmac') {
    g.strokeStyle = '#f0f0f0';
    g.lineWidth = 0.3;
    g.setLineDash([1.2, 1]);
    g.beginPath();
    g.moveTo(3, 25);
    g.quadraticCurveTo(16, 17.2, 42, 17.5);
    g.stroke();
    g.setLineDash([]);
    for (let i = 0; i < 14; i++) {
      g.fillStyle = i % 2 ? '#e8e8e8' : '#c82a2a';
      g.fillRect(i * 3, 14.2, 3, 0.8);
    }
  }
  /* the crowd on the bank */
  for (let i = 0; i < 9; i++) {
    const sx = 24 + i * 1.7 + R() * 0.6,
      sy = 14.4 + R() * 0.6;
    g.fillStyle = ['#2a2e3a', '#8a2a24', '#2a4a7a', '#c8a030', '#3a3a2a'][i % 5];
    g.fillRect(sx, sy - 2.2, 1.1, 2.2);
    g.fillStyle = '#e0c4a8';
    g.fillRect(sx + 0.2, sy - 2.9, 0.7, 0.7);
    if (i % 3 == 0) {
      g.fillStyle = '#2a2a2a';
      g.fillRect(sx + 0.1, sy - 3.1, 0.9, 0.3);
    }
  }
  /* the spray thrown up by the car */
  const cx = 17 + (v % 3) * 2,
    cy = 19.2,
    spr = sf == 'gravel' ? 'rgba(150,120,80,' : sf == 'tarmac' ? 'rgba(200,200,205,' : 'rgba(250,252,255,';
  for (let i = 0; i < 26; i++) {
    const a = R(),
      d = R();
    g.fillStyle = spr + (0.25 + 0.5 * (1 - a)) + ')';
    const px = cx - 6 - a * 12,
      py = cy - 1 - d * 4.5 + a * 1.5,
      r = 0.4 + a * 1.6;
    g.beginPath();
    g.arc(px, py, r, 0, TAU);
    g.fill();
  }
  g.fillStyle = 'rgba(30,30,40,.3)';
  g.beginPath();
  g.ellipse(cx, cy + 1.3, 5, 0.8, 0, 0, TAU);
  g.fill();
  if (garageParts) {
    g.save();
    g.translate(cx, cy - 1.6);
    g.rotate(-0.06);
    drawShowCar(0, 0, 40, [0.45, -0.4, 0.9, 2.6][v % 4], garageParts, 1.2, 0, 0, 0, null, 0);
    g.restore();
  } else {
    g.fillStyle = '#c42a2a';
    g.fillRect(cx - 5, cy - 2.5, 10, 2.5);
    g.fillRect(cx - 3.5, cy - 4.5, 6, 2);
    g.fillStyle = '#121214';
    g.beginPath();
    g.arc(cx - 3, cy, 1.2, 0, TAU);
    g.arc(cx + 3, cy, 1.2, 0, TAU);
    g.fill();
  }
  if ((sf != 'tarmac' && sf != 'gravel') || tr.wx == 'snow' || tr.wx == 'blizzard') {
    g.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 14; i++) g.fillRect(R() * 40, R() * 25, 0.4, 0.4);
  }
  /* the print: grain, warm tint, vignette */
  for (let i = 0; i < 40; i++) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.09)';
    g.fillRect(R() * 40, R() * 25, 0.4, 0.4);
  }
  g.fillStyle = 'rgba(200,160,90,.1)';
  g.fillRect(0, 0, 40, 25);
  const vg = g.createRadialGradient(20, 12.5, 8, 20, 12.5, 24);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(40,28,10,.4)');
  g.fillStyle = vg;
  g.fillRect(0, 0, 40, 25);
  g.restore();
}
function drawRecap(t) {
  drawGarage();
  g.fillStyle = 'rgba(4,6,12,.86)';
  g.fillRect(0, 0, LW, LH);
  const a = q => clamp(q, 0, 1),
    fade = 1 - a((t - RECAP_L + 30) / 30);
  g.globalAlpha = fade;
  g.globalAlpha = fade * a((t - 5) / 25);
  txt('WHAT IT TOOK', LW / 2, 22, '#f0c440', 11, 'center');
  g.globalAlpha = fade;
  const wins = Object.values(save.results || {}).filter(v => v == 1).length,
    ST = [
      ['STAGES DRIVEN', save.raceN || 0],
      ['STAGE WINS', wins],
      ['CARS OWNED', Object.keys(save.owned || {}).length],
      [
        'BEST WORLD RANK',
        (() => {
          const r = TRACKS.map((t, i) => lbMine(i))
            .filter(Boolean)
            .map(m => m.rank);
          return r.length ? '#' + Math.min(...r) : '-';
        })()
      ]
    ];
  ST.forEach(([k, v], i) => {
    const t0 = 40 + i * 45;
    if (t < t0) return;
    g.globalAlpha = fade * a((t - t0) / 20);
    const y = 56 + i * 26;
    txt(k, 18, y, PAL.lab, 6);
    const num = typeof v == 'number' ? Math.round(v * a((t - t0) / 50)) : v;
    txt('' + num, 18, y + 12, i == 3 ? PAL.grn : PAL.txt, 11);
  });
  g.globalAlpha = fade;
  const C = recapCards(),
    slots = [
      [150, 58],
      [214, 50],
      [278, 60],
      [166, 116],
      [232, 112],
      [290, 122],
      [198, 84],
      [258, 92]
    ];
  C.forEach((p, i) => {
    const t0 = 60 + i * 55;
    if (t < t0) return;
    const R = rng(i * 31 + 7),
      dr = 1 - Math.pow(1 - a((t - t0) / 26), 3),
      [sx, sy] = slots[i % slots.length],
      x = sx,
      y = sy - (1 - dr) * 60,
      rot = (R() - 0.5) * 0.36;
    g.save();
    g.translate(x, y);
    g.rotate(rot * dr + (1 - dr) * 0.6);
    g.globalAlpha = fade * a((t - t0) / 10);
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fillRect(-29, -21, 62, 50);
    g.fillStyle = '#f2efe6';
    g.fillRect(-31, -23, 62, 50);
    if (p.img && p.img.complete && p.img.naturalWidth) g.drawImage(p.img, -28, -20, 56, 35);
    else if (p.ti != null) drawRallyPhoto(p.ti, p.v);
    else {
      g.fillStyle = '#3a4050';
      g.fillRect(-28, -20, 56, 35);
    }
    const cp = p.c.split(' - ');
    txt(cp[0], 0, 20, '#2a2a34', 4.4, 'center', 0);
    if (cp[1]) txt(cp[1], 0, 25, '#7a4030', 3.8, 'center', 0);
    g.restore();
  });
  g.globalAlpha = 1;
  if (t > RECAP_L - 120 && (fr >> 4) & 1) txt('PRESS ENTER', LW / 2, 192, PAL.lab, 5.5, 'center');
  hot(0, 0, LW, LH, { click: () => SCREENS.crown.key('enter') });
}
function drawCrown() {
  if (++crownT <= RECAP_L) {
    drawRecap(crownT);
    return;
  }
  const t = crownT - RECAP_L,
    ez = q => {
      q = clamp(q, 0, 1);
      return q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
    },
    big = { x: 85, y: 30, w: 150, h: 117 },
    wall = REC_BOARD;
  drawGarage();
  const mv = ez((t - 300) / 80),
    dk = Math.min(1, t / 30) * (1 - mv) * 0.82;
  g.fillStyle = 'rgba(4,6,12,' + dk.toFixed(3) + ')';
  g.fillRect(0, 0, LW, LH);
  if (t > 30 && mv < 1) {
    g.fillStyle = 'rgba(255,226,160,' + (0.1 * Math.min(1, (t - 30) / 30) * (1 - mv)).toFixed(3) + ')';
    g.beginPath();
    g.moveTo(140, 0);
    g.lineTo(180, 0);
    g.lineTo(250, 170);
    g.lineTo(70, 170);
    g.closePath();
    g.fill();
  }
  const r = {
    x: big.x + (wall.x - big.x) * mv,
    y: big.y + (wall.y - big.y) * mv,
    w: big.w + (wall.w - big.w) * mv,
    h: big.h + (wall.h - big.h) * mv
  };
  if (t > 30) {
    g.globalAlpha = Math.min(1, (t - 30) / 30);
    drawRecBoard(r, true);
    g.globalAlpha = 1;
  }
  /* the crown drops onto the frame, then fades as the photo goes up on the wall */
  if (t > 60) {
    const land = ez((t - 60) / 80),
      ca = 1 - ez((t - 300) / 30);
    if (ca > 0) {
      g.globalAlpha = ca;
      drawCrownIcon(r.x + r.w / 2, r.y + 2 - (1 - land) * 70, r.w * 0.24);
      g.globalAlpha = 1;
    }
  }
  if (t == 140) {
    sfxFanfare();
    const R = rng(7);
    for (let i = 0; i < 140; i++)
      CONF.push({
        x: R() * LW,
        y: -R() * 80,
        vx: (R() - 0.5) * 0.6,
        vy: 0.5 + R() * 0.9,
        a: R() * 6,
        c: ['#f0c440', '#e04040', '#ffffff', '#3a7ad8', '#50b050'][(R() * 5) | 0]
      });
  }
  if (t >= 140 && t < 150) {
    g.fillStyle = 'rgba(255,240,200,' + (((150 - t) / 10) * 0.5).toFixed(2) + ')';
    g.fillRect(0, 0, LW, LH);
  }
  for (const p of CONF) {
    p.x += p.vx + Math.sin(fr * 0.05 + p.a) * 0.3;
    p.y += p.vy;
    p.a += 0.15;
    g.fillStyle = p.c;
    g.fillRect(p.x, p.y, 1.6, Math.abs(Math.sin(p.a)) * 1.6 + 0.4);
  }
  CONF = CONF.filter(p => p.y < LH + 4);
  const ta = 1 - ez((t - 300) / 30);
  if (t > 140 && ta > 0) {
    g.globalAlpha = ta;
    const T_ = 'THE FLYING FINN',
      n = Math.min(T_.length, Math.floor((t - 140) / 5));
    txt(T_.slice(0, n), LW / 2, 168, '#f0c440', 14, 'center');
    if (t > 230) txt('EVERY GOLD TROPHY IN THE CABINET', LW / 2, 181, '#e4eaf4', 6.5, 'center');
    g.globalAlpha = 1;
  }
  if (t > 385) {
    panel(60, 150, 200, 30, null);
    txt(
      crownPrev
        ? 'PREVIEW - THE TITLE IS EARNED ON THE ROAD'
        : crownAgain
          ? 'THE DAY YOU BECAME THE FLYING FINN'
          : 'YOUR OWN POSTER IS ON THE GARAGE WALL',
      LW / 2,
      162,
      PAL.warm,
      6.5,
      'center'
    );
    if ((fr >> 4) & 1) txt('PRESS ENTER', LW / 2, 174, PAL.lab, 6, 'center');
  }
  hot(0, 0, LW, LH, { click: () => SCREENS.crown.key('enter') });
}
