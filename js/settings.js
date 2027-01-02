/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Settings, the finance and statistics pages, and the buttons and stage maps that the screens share */
/* ---------- settings: three pages, each value changed with < > (or left and right), and RESET TO DEFAULTS ---------- */
let setTab = 0,
  setRst = -999;
const SET_TABS = ['GRAPHICS', 'SOUND', 'OTHER'],
  onOff = b => (b ? 'ON' : 'OFF');
function lsSet(k, v) {
  try {
    localStorage.setItem(k, v);
  } catch (e) {}
}
/* each row: l the label, v the value shown, f(d) changes it one step (d -1 or 1); vol rows are 0-10 bars */
function setRows() {
  const vol = (l, k) => ({
    l,
    vol: k,
    f: d => {
      OPT[k] = d > 0 && OPT[k] >= 10 ? 0 : clamp(OPT[k] + d, 0, 10);
      applyVol();
    }
  });
  return [
    [
      {
        l: 'RESOLUTION',
        v: resolution().n,
        f: d => {
          OPT.res = (OPT.res + d + RESOLUTIONS.length) % RESOLUTIONS.length;
          applyResolution();
        }
      },
      {
        l: 'DRAW DISTANCE',
        v: ['SHORT', 'NORMAL', 'FAR', 'VERY FAR'][OPT.dist],
        f: d => {
          OPT.dist = (OPT.dist + d + 4) % 4;
        }
      },
      {
        l: 'DETAIL',
        v: ['AUTO', 'LOW', 'MEDIUM', 'HIGH'][OPT.det],
        f: d => {
          OPT.det = (OPT.det + d + 4) % 4;
          DET = OPT.det ? DETF[OPT.det] : 1;
        }
      },
      {
        l: 'SNOW AND RAIN',
        v: OPT.wx ? 'FULL' : 'LIGHT',
        f: () => {
          OPT.wx = OPT.wx ? 0 : 1;
        }
      },
      {
        l: 'REAR MIRROR',
        v: onOff(OPT.mir),
        f: () => {
          OPT.mir = OPT.mir ? 0 : 1;
        }
      },
      {
        l: 'SHOW FPS',
        v: onOff(showFps),
        f: () => {
          showFps = !showFps;
          lsSet('sisurally_fps2', showFps ? '1' : '0');
        }
      }
    ],
    [
      {
        l: 'SOUND',
        v: onOff(!muted),
        f: () => {
          muted = !muted;
          applyMute();
        }
      },
      vol('MASTER VOLUME', 'vM'),
      vol('MUSIC VOLUME', 'vMu'),
      vol('ENGINE AND EFFECTS', 'vFx'),
      {
        l: 'MUSIC',
        v: onOff(musicOn),
        f: () => {
          musicOn = !musicOn;
          prefSet('sisurally_music', musicOn);
        }
      },
      {
        l: 'RACE MUSIC',
        v: onOff(raceMusic),
        f: () => {
          raceMusic = !raceMusic;
          prefSet('sisurally_racemusic2', raceMusic);
        }
      },
      {
        l: 'GARAGE RADIO',
        v: onOff(radioOn),
        f: () => {
          radioOn = !radioOn;
          prefSet('sisurally_radio', radioOn);
        }
      }
    ],
    [
      {
        l: 'CAMERA',
        v: CAMN[camMode],
        f: d => {
          camMode = (camMode + d + 3) % 3;
          lsSet('sunrise_cam2', camMode);
        }
      },
      {
        l: 'CAMERA SHAKE',
        v: onOff(OPT.shake),
        f: () => {
          OPT.shake = OPT.shake ? 0 : 1;
        }
      },
      {
        l: 'SPEED',
        v: SPL(),
        f: () => {
          OPT.mph = OPT.mph ? 0 : 1;
        }
      },
      {
        l: 'HINTS IN THE GARAGE',
        v: onOff(OPT.hint),
        f: () => {
          OPT.hint = OPT.hint ? 0 : 1;
        }
      }
    ]
  ][setTab];
}
/* everything back as it is in a new game: the chase camera, sound and music on, race music off */
function setReset() {
  Object.assign(OPT, OPT_DEF);
  optSave();
  applyResolution();
  muted = false;
  applyMute();
  musicOn = true;
  prefSet('sisurally_music', true);
  raceMusic = false;
  prefSet('sisurally_racemusic2', false);
  radioOn = true;
  prefSet('sisurally_radio', true);
  camMode = 1;
  lsSet('sunrise_cam2', 1);
  showFps = false;
  lsSet('sisurally_fps2', '0');
  DET = 1;
  setRst = -999;
}
/* sel 0 is the page tabs, then the rows, then RESET TO DEFAULTS and BACK */
function setKey(k) {
  const rows = setRows(),
    n = rows.length + 3,
    ri = sel - 1;
  if (k == 'up') {
    sel = (sel + n - 1) % n;
    sfxSel();
  } else if (k == 'down') {
    sel = (sel + 1) % n;
    sfxSel();
  } else if (k == 'esc' || (k == 'enter' && sel == n - 1)) {
    setRst = -999;
    back(shelfIx('gear'), 2);
  } else if (sel == 0 && (k == 'left' || k == 'right' || k == 'enter')) {
    setTab = (setTab + (k == 'left' ? 2 : 1)) % 3;
    sfxSel();
  } else if (sel == n - 2 && k == 'enter') {
    if (fr - setRst < 240) {
      setReset();
      sfxOk();
    } else {
      setRst = fr;
      sfxSel();
    }
  } else if (rows[ri] && (k == 'left' || k == 'right' || k == 'enter')) {
    rows[ri].f(k == 'left' ? -1 : 1);
    optSave();
    sfxSel();
  }
}
/* the finance book: totals on the left, the tax on the right, the latest entries under it */
const FINN = {
  prize: 'PRIZE MONEY',
  spon: 'SPONSORS',
  bonus: 'CLASS BONUS',
  other: 'GIFTS AND ODD JOBS',
  sabo: 'SHADY DEALS',
  repair: 'CAR REPAIRS',
  tax: 'TAX PAID',
  seized: 'TAKEN BY THE BEAR'
};
function drawFinance() {
  const F = fin(),
    t = F.tot,
    open = taxOpen(),
    due = taxDue(),
    neg = a => (a ? '-' + mk(a) : mk(0));
  panel(8, 14, 304, 172, 'FINANCE BOOK');
  let y = 40;
  const kv = (k, v, c, x, w, b) => {
      txt(k, x, y, b ? PAL.txt : PAL.lab, 6);
      txt(v, x + w, y, c || PAL.txt, 6.4, 'right');
      y += 10;
    },
    ln = (x, w) => {
      g.fillStyle = PAL.bd;
      g.fillRect(x, y - 6, w, 0.6);
      y += 3;
    };
  txt('EARNED', 16, y, PAL.warm, 7);
  y += 11;
  for (const k of ['prize', 'spon', 'bonus', 'other']) kv(FINN[k], mk(t[k]), PAL.txt, 16, 134);
  ln(16, 134);
  const all = t.prize + t.spon + t.bonus + t.other;
  kv('ALL EARNINGS', mk(all), PAL.grn, 16, 134, 1);
  y += 6;
  txt('SPENT', 16, y, PAL.warm, 7);
  y += 11;
  kv(FINN.repair, neg(t.repair), t.repair ? PAL.red : PAL.txt, 16, 134);
  kv(FINN.tax, neg(t.tax), t.tax ? PAL.red : PAL.txt, 16, 134);
  if (t.seized) kv(FINN.seized, neg(t.seized), PAL.red, 16, 134);
  if (t.sabo) kv(FINN.sabo, neg(t.sabo), PAL.red, 16, 134);
  ln(16, 134);
  kv(
    'LEFT AFTER THOSE',
    (all < t.repair + t.tax ? '-' : '') + mk(Math.abs(all - t.repair - t.tax)),
    PAL.grn,
    16,
    134,
    1
  );
  if (F.from) txt('THE BOOK STARTS FROM RACE ' + (F.from + 1), 16, 180, PAL.lab, 5);
  panel(160, 30, 146, 74, null);
  y = 41;
  txt('THE NEXT TAX BILL', 166, y, PAL.warm, 7);
  y += 11;
  kv('INCOME SO FAR', mk(F.inc), PAL.txt, 166, 134);
  kv('REPAIRS OFF', neg(F.rep), PAL.txt, 166, 134);
  kv('TAX ' + Math.round(TAX.rate * 100) + '% SO FAR', mk(due), due ? PAL.red : PAL.txt, 166, 134, 1);
  const n = Math.max(1, F.next - (save.raceN || 0));
  kv('TAX MAN COMES IN', n + (n > 1 ? ' RACES' : ' RACE'), PAL.txt, 166, 134);
  if (open) kv('UNPAID BILL', mk(open), (fr >> 4) & 1 ? '#ff6040' : PAL.red, 166, 134, 1);
  y = 116;
  txt('LATEST ENTRIES', 166, y, PAL.warm, 7);
  y += 10;
  const L = F.log.slice(-6).reverse();
  if (!L.length) para('Nothing yet. Drive a race and the numbers will follow.', 166, y, 134, PAL.dim, 8, 6);
  for (const q of L) {
    txt('RACE ' + q.r, 166, y, PAL.lab, 5);
    txt(FINN[q.k], 194, y, PAL.dim, 5.2);
    txt((q.a < 0 ? '-' : '+') + bigN(Math.abs(q.a)), 300, y, q.a < 0 ? PAL.red : PAL.grn, 6, 'right');
    y += 9;
  }
}
function drawStats() {
  panel(8, 14, 304, 172, 'CAREER STATS');
  const C = CLASSES[save.cls];
  let y = 33;
  const kv = (k, v, x, col) => {
    txt(k, x, y, PAL.lab, 6);
    txt(v, x + 138, y, col || PAL.txt, 6.5, 'right');
  };
  kv('CLASS', clsFull(save.cls), 16, PAL.warm);
  kv('CASH', mk(save.money), 164, PAL.warm);
  y += 10;
  kv('STAGES DRIVEN', '' + (save.raceN || 0), 16);
  kv('CARS OWNED', '' + Object.keys(save.owned).length, 164);
  y += 10;
  kv('SPONSORS', '' + (save.sponsors || []).length, 16);
  kv('WORLD LEADERBOARD', save.lbName || 'NO NAME YET', 164, PAL.grn);
  y += 15;
  txt('STAGE', 16, y, PAL.lab, 6);
  txt('WORLD #1', 150, y, PAL.lab, 6, 'right');
  txt('YOUR BEST', 204, y, PAL.lab, 6, 'right');
  txt('BEST FINISH', 266, y - 8, PAL.lab, 5, 'center');
  CLASSES.forEach((c, i) => txt(c.id, 227 + i * 26, y, PAL.lab, 6, 'center'));
  y += 3;
  g.fillStyle = PAL.bd;
  g.fillRect(14, y, 292, 0.6);
  y += 10;
  const UL = unlockedStages();
  TRACKS.forEach((tr, ti) => {
    const un = UL.includes(ti),
      b = myBest(ti);
    txt(un ? tr.n : '? ? ?', 16, y, un ? PAL.txt : '#4a5470', 6.5);
    if (un) lbLoad(ti);
    {
      const tp = lbTop1(ti);
      txt(tp ? fmt(tp.t) : '-', 150, y, PAL.dim, 6.5, 'right');
    }
    txt(b ? fmt(b) : '-', 204, y, PAL.txt, 6.5, 'right');
    CLASSES.forEach((c, ci) => {
      const r = save.results[ti + '_' + ci];
      txt(
        r ? (r == 1 ? '1ST' : r == 2 ? '2ND' : r == 3 ? '3RD' : r + 'TH') : '-',
        227 + ci * 26,
        y,
        r == 1 ? PAL.warm : r ? PAL.txt : '#4a5470',
        6,
        'center'
      );
    });
    y += 12;
  });
  {
    const st = lbStats();
    g.fillStyle = '#8a6a20';
    g.fillRect(14, y - 5, 292, 0.6);
    if (st) {
      const kw = (k, v, x) => {
        txt(k, x, y + 4, PAL.lab, 5.2);
        txt(v, x + k.length * 3.5 + 4, y + 4, '#f6d050', 6.5);
      };
      kw('ONLINE NOW', '' + Math.max(1, st.online), 16);
      kw('PLAYERS EVER', bigN(st.players), 96);
      kw('TODAY', '' + st.today, 188);
      kw('RUNS DRIVEN', bigN(st.runs), 234);
    } else txt(LB.off ? 'THE WORLD STATS ARE OFFLINE.' : 'LOADING THE WORLD STATS...', 16, y + 4, PAL.dim, 5.5);
  }
}
function garageSpots() {
  /* the car shows its make and model */ hot(85, 80, 180, 90, { drag: 1, tip: curDef().n });
  for (const sp of GSPOTS)
    hot(sp.x, sp.y, sp.w, sp.h, {
      click: () => {
        if (driveIn < 1) return;
        sfxOk();
        msgBox = sp.id == 'coffee' ? msgBox : null;
        sp.act();
      },
      tip: sp.tip,
      gid: sp.id
    });
  let h = hotAt(MX, MY);
  if (lastInput == 'key') {
    const id = GORDER[gsel % GORDER.length];
    h = HOT.find(q => q.gid == id);
  }
  if (!h || !h.tip) return;
  const pc = pulseCol();
  g.lineWidth = 1;
  g.strokeStyle = pc;
  if (!h.drag) g.strokeRect(h.x + 0.5, h.y + 0.5, h.w - 1, h.h - 1);
  /* a tip can have two lines: the first, a heading, in another colour */
  const L = h.tip.split('\n'),
    H = L.length * 9 + 2,
    tw = Math.max(...L.map(l => l.length)) * 4.3 + 10,
    tx = clamp((lastInput == 'key' ? h.x + h.w / 2 : MX) - tw / 2, 2, LW - tw - 2),
    ty = clamp((lastInput == 'key' ? h.y : MY) - 7 - H, 12, LH - H - 3);
  g.fillStyle = 'rgba(6,8,14,.92)';
  g.fillRect(tx, ty, tw, H);
  g.strokeRect(tx + 0.5, ty + 0.5, tw - 1, H - 1);
  L.forEach((l, i) => txt(l, tx + tw / 2, ty + 8 + i * 9, L.length > 1 && !i ? '#80d0ff' : '#fff0d0', 7, 'center', 0));
}
/* close: a cross in the top right corner of the screen's panel (Esc does the same) */
function backBtn() {
  const P = BIGP && BIGP.f === fr ? BIGP : { x: 8, y: 14, w: 304 },
    s = 11,
    x = P.x + P.w - s - 3,
    y = P.y + 3,
    on = hot(x - 2, y - 2, s + 4, s + 4, { click: () => SCREENS[scr].key('esc'), tip: 'CLOSE' });
  g.fillStyle = on ? '#8a2a24' : '#3a1c22';
  g.fillRect(x, y, s, s);
  g.strokeStyle = on ? pulseCol() : '#7a4a50';
  g.lineWidth = 0.8;
  g.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
  g.strokeStyle = on ? '#fff' : '#e8d0d0';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(x + 3, y + 3);
  g.lineTo(x + s - 3, y + s - 3);
  g.moveTo(x + s - 3, y + 3);
  g.lineTo(x + 3, y + s - 3);
  g.stroke();
}
function btn(label, x, y, w, cb, lit) {
  const on = hot(x, y, w, 11, { click: cb });
  g.fillStyle = on
    ? PAL.sel
    : lit
      ? 'rgba(190,120,30,' + (0.45 + 0.2 * Math.sin(fr * 0.12)).toFixed(2) + ')'
      : 'rgba(6,10,20,.9)';
  g.fillRect(x, y, w, 11);
  g.strokeStyle = on || lit ? pulseCol() : PAL.bd;
  g.lineWidth = 0.8;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, 10);
  txt(label, x + w / 2, y + 8, PAL.txt, 7, 'center', 0);
}
function keycap(x, y, lab, w) {
  w = w || Math.max(12, lab.length * 4.6 + 6);
  g.fillStyle = '#d8d4c8';
  g.fillRect(x, y, w, 11);
  g.fillStyle = '#a8a498';
  g.fillRect(x, y + 9, w, 2);
  g.strokeStyle = '#4a4840';
  g.lineWidth = 0.6;
  g.strokeRect(x + 0.3, y + 0.3, w - 0.6, 10.4);
  txt(lab, x + w / 2, y + 7.6, '#222', 6.5, 'center', 0);
  return w;
}
function stageKm(ti) {
  const t = TRACKS[ti];
  if (t._km) return t._km;
  let L = 0,
    p0 = null;
  const n = 240;
  for (let i = 0; i <= n; i++) {
    const p = t.open ? t.path(i / n) : t.path((i / n) * TAU);
    if (p0) L += Math.hypot(p[0] - p0[0], p[1] - p0[1]);
    p0 = p;
  }
  if (t.open) L *= (ROAD_POINTS - 114) / ROAD_POINTS;
  t._km = ((L * 2.3) / 1000).toFixed(1);
  return t._km;
}
const S3D = {};
function stage3D(ti) {
  if (S3D[ti]) return S3D[ti];
  const t = TRACKS[ti],
    G = 44,
    st = N / G,
    H = new Float32Array((G + 1) * (G + 1));
  let lo = 1e9,
    hi = -1e9;
  for (let i = 0; i <= G; i++)
    for (let j = 0; j <= G; j++) {
      const v = t.h(i * st, j * st);
      H[i * (G + 1) + j] = v;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  const pa = k => (t.open ? t.path(k / (ROAD_POINTS - 1)) : t.path((k / ROAD_POINTS) * TAU)),
    P = [],
    hp = new Float32Array(ROAD_POINTS),
    J = [];
  for (let k = 0; k < ROAD_POINTS; k++) {
    const q = pa(k);
    hp[k] = t.h(q[0], q[1]);
    if (k % 4 == 0 || k == ROAD_POINTS - 1) P.push([q[0], hp[k], q[1]]);
  }
  const S0 = t.open ? 24 : 0,
    F0 = t.open ? ROAD_POINTS - 90 : ROAD_POINTS - 1;
  for (let k = S0 + 3; k < F0 - 10; k++) {
    if (hp[k] >= hp[k - 2] && hp[k] >= hp[k + 2] && hp[k] - hp[k + 8] > 0.45) {
      const q = pa(k);
      J.push([q[0], hp[k], q[1]]);
      k += 14;
    }
  }
  const R = rng(ti * 29 + 5),
    TR = new Uint8Array(G * G),
    LK = new Uint8Array(G * G);
  for (let i = 0; i < G; i++)
    for (let j = 0; j < G; j++) {
      const cx = (i + 0.5) * st,
        cz = (j + 0.5) * st;
      let d = 1e9;
      for (const q of P) d = Math.min(d, (q[0] - cx) ** 2 + (q[2] - cz) ** 2);
      const lk = t.lake && Math.hypot((cx - N / 2) / t.lake[0], (cz - N / 2) / t.lake[1]) < 1;
      LK[i * G + j] = lk ? 1 : 0;
      if (!lk && d > 81 && R() < t.trees * 1.6) TR[i * G + j] = 1;
    }
  const s0 = pa(S0),
    f0 = pa(F0);
  return (S3D[ti] = {
    G,
    st,
    H,
    lo,
    hi,
    P,
    J,
    TR,
    LK,
    s: [s0[0], t.h(s0[0], s0[1]), s0[1]],
    f: [f0[0], t.h(f0[0], f0[1]), f0[1]]
  });
}
function stageMap(ti, x, y, w, h) {
  const t = TRACKS[ti],
    m = stage3D(ti),
    G = m.G,
    st = m.st,
    RD = N * 0.5,
    HS = 2.4,
    rel = (m.hi - m.lo) * HS,
    sc = Math.min((w - 6) / (2 * RD), (h - 6) / (2 * RD * 0.46 + rel)),
    a = fr * 0.006 + ti,
    ca = Math.cos(a),
    sa = Math.sin(a),
    mx = x + w / 2,
    my = y + h / 2 + (rel * sc) / 2,
    pj = (X, Hh, Z) => {
      const dx = X - N / 2,
        dz = Z - N / 2;
      return [
        mx + (dx * ca - dz * sa) * sc,
        my + (dx * sa + dz * ca) * sc * 0.46 - (Hh - m.lo) * HS * sc,
        dx * sa + dz * ca
      ];
    };
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const bg = g.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, t.summer ? '#5a7ea8' : '#43557a');
  bg.addColorStop(1, '#141c2c');
  g.fillStyle = bg;
  g.fillRect(x, y, w, h);
  const Hv = (i, j) => m.H[i * (G + 1) + j],
    cells = [];
  for (let i = 0; i < G; i++)
    for (let j = 0; j < G; j++) {
      const cx = (i + 0.5) * st - N / 2,
        cz = (j + 0.5) * st - N / 2;
      if (cx * cx + cz * cz > RD * RD) continue;
      cells.push([cx * sa + cz * ca, i, j]);
    }
  cells.sort((p, q) => p[0] - q[0]);
  g.lineWidth = 0.6;
  for (const [, i, j] of cells) {
    const h00 = Hv(i, j),
      h10 = Hv(i + 1, j),
      h11 = Hv(i + 1, j + 1),
      h01 = Hv(i, j + 1),
      q = [
        pj(i * st, h00, j * st),
        pj((i + 1) * st, h10, j * st),
        pj((i + 1) * st, h11, (j + 1) * st),
        pj(i * st, h01, (j + 1) * st)
      ];
    const nx = ((h00 + h01 - h10 - h11) * HS) / (2 * st),
      nz = ((h00 + h10 - h01 - h11) * HS) / (2 * st),
      sh = clamp(0.82 + (nx * -0.62 + nz * -0.46) * 0.9, 0.55, 1.15);
    const lk = m.LK[i * G + j],
      base = lk ? (t.desert ? t.iceCol[0] : [150, 178, 212]) : (i + j) & 1 ? t.off : t.off2,
      c = rgbs(base[0] * sh, base[1] * sh, base[2] * sh);
    g.fillStyle = c;
    g.strokeStyle = c;
    g.beginPath();
    g.moveTo(q[0][0], q[0][1]);
    for (let k = 1; k < 4; k++) g.lineTo(q[k][0], q[k][1]);
    g.closePath();
    g.fill();
    g.stroke();
    if (m.TR[i * G + j]) {
      const c0 = pj((i + 0.5) * st, (h00 + h11) / 2, (j + 0.5) * st),
        th = Math.max(2, st * sc * 1.3);
      g.fillStyle = t.summer ? '#2e5a2c' : '#3a5a48';
      tri(c0[0], c0[1] - th, c0[0] - th * 0.4, c0[1], c0[0] + th * 0.4, c0[1]);
      if (!t.summer) {
        g.fillStyle = 'rgba(240,244,250,.8)';
        tri(c0[0], c0[1] - th, c0[0] - th * 0.18, c0[1] - th * 0.55, c0[0] + th * 0.18, c0[1] - th * 0.55);
      }
    }
  }
  const rp = m.P.map(q => pj(q[0], q[1] + 0.15, q[2]));
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  rp.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
  g.strokeStyle = '#1a1a20';
  g.lineWidth = 2.6;
  g.stroke();
  g.strokeStyle = t.surf == 'gravel' ? '#d8b080' : t.surf == 'ice' ? '#7a9ac8' : '#ffffff';
  g.lineWidth = 1.3;
  g.stroke();
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  for (const jp of m.J) {
    const q = pj(jp[0], jp[1] + 0.2, jp[2]);
    g.fillStyle = '#ffb040';
    tri(q[0], q[1] - 4, q[0] - 2, q[1] - 0.5, q[0] + 2, q[1] - 0.5);
  }
  {
    const f = pj(m.f[0], m.f[1] + 0.2, m.f[2]);
    g.fillStyle = '#d8d8d8';
    g.fillRect(f[0] - 0.3, f[1] - 7, 0.8, 7);
    for (let k = 0; k < 4; k++) {
      g.fillStyle = k % 3 ? '#fff' : '#111';
      g.fillRect(f[0] + 0.5 + (k & 1) * 2, f[1] - 7 + (k >> 1) * 2, 2, 2);
    }
    const s0 = pj(m.s[0], m.s[1] + 0.2, m.s[2]);
    g.fillStyle = '#20c050';
    g.beginPath();
    g.arc(s0[0], s0[1], 2.2, 0, TAU);
    g.fill();
    g.strokeStyle = '#0a3018';
    g.lineWidth = 0.6;
    g.stroke();
  }
  g.restore();
  g.strokeStyle = '#2e3b58';
  g.lineWidth = 0.8;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
function unlockedStages() {
  return TRACKS.map((t, i) => i);
}
function sponPlate(sp, cx, y) {
  const s = sp.s,
    lg = LOGOS[sp.logo],
    cw = (lg ? 6 : 0) + s.length * 4 - 1,
    px = 1.6,
    w = cw * px + 8,
    x = cx - w / 2;
  g.fillStyle = rgbs(...sp.col);
  g.fillRect(x, y, w, 5 * px + 6);
  g.strokeStyle = '#000';
  g.lineWidth = 0.6;
  g.strokeRect(x, y, w, 5 * px + 6);
  g.fillStyle = rgbs(...sp.tc);
  const put = (c0, c1, r) => g.fillRect(x + 4 + c0 * px, y + 3 + r * px, (c1 - c0) * px, px);
  if (lg) for (const [c0, c1, r] of bmRuns(lg)) put(c0, c1, r);
  for (const [c0, c1, r] of txtRuns(s)) put(c0 + (lg ? 6 : 0), c1 + (lg ? 6 : 0), r);
}
