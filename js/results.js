/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Results of a stage, and the pause menu */
/* ---------- data / results ---------- */
function analyse(L) {
  const t = L.tele,
    n = Math.max(1, t.n),
    lim = t.lim / n,
    spin = t.spin / n,
    off = t.off / n,
    us = t.usN > 40 ? t.us / t.usN : 0,
    tr = TRACKS[L.ti],
    su = L.su,
    pr = L.pr,
    F = L.F,
    sf = SURF[tr.surf],
    out = [];
  const pct = v => Math.round(v * 100);
  /* each note: what happened (with the proper term), then the fix and where to make it */
  if (Math.abs(su.p - sf.pOpt) > 0.25)
    out.push(
      su.p > sf.pOpt
        ? 'TIRE PRESSURE TOO HIGH: ' +
            su.p.toFixed(1) +
            ' bar makes a small, hard contact patch. Lower it to about ' +
            sf.pOpt.toFixed(1) +
            ' bar.'
        : 'TIRE PRESSURE TOO LOW: ' +
            su.p.toFixed(1) +
            ' bar lets the sidewalls flex. Raise it to about ' +
            sf.pOpt.toFixed(1) +
            ' bar.'
    );
  if (lim > 0.05)
    out.push(
      'REV LIMITER ' +
        pct(lim) +
        '% of the run: the gearing is too short. ' +
        (pr.gear ? 'Lower the FINAL DRIVE for longer gears.' : 'Buy the adjustable final drive to lengthen the gears.')
    );
  else if (lim < 0.004 && t.vtop < L.vmax * 0.8 && pr.gear)
    out.push(
      'GEARING TOO LONG: you never reached the top of the rev range. Raise the FINAL DRIVE for more pull out of corners.'
    );
  if (spin > 0.15)
    out.push(
      'WHEELSPIN ' +
        pct(spin) +
        '% of the run: too much power for the grip. Feed the throttle in gently' +
        (pr.lsd ? (su.diff < 100 ? ', add DIFF LOCK' : '') : ', a limited slip diff helps') +
        ' or use longer gears.'
    );
  /* balance advice offers only what can still be turned the right way: a setting already at its end is not suggested again */
  const fix = tight => {
    const o = [],
      aw = L.drive == 'AWD';
    if (pr.arb) {
      if (tight ? su.arbF > 1 : su.arbF < 10) o.push((tight ? 'soften' : 'stiffen') + ' the FRONT ANTI-ROLL BAR');
      if (tight ? su.arbR < 10 : su.arbR > 1) o.push((tight ? 'stiffen' : 'soften') + ' the REAR ANTI-ROLL BAR');
    }
    if (pr.lsd && (tight ? su.diff > 0 : su.diff < 100)) o.push((tight ? 'less' : 'more') + ' DIFF LOCK');
    if (pr.lsd && aw && (tight ? su.split < 80 : su.split > 20)) o.push((tight ? 'more' : 'less') + ' TORQUE TO REAR');
    if (pr.bias && (tight ? su.bias > 45 : su.bias < 80)) o.push('BRAKE BIAS to the ' + (tight ? 'REAR' : 'FRONT'));
    const pre =
      pr.arb && !o.slice(0, 2).some(s => s.includes('ANTI-ROLL')) ? 'The anti-roll bars are at their limit. ' : '';
    if (!o.length)
      return (
        pre +
        (pr.arb ? '' : 'Adjustable anti-roll bars let you tune it. ') +
        (tight ? 'Brake earlier and lift off to tuck the nose in.' : 'Be smoother on the throttle and the brakes.')
      );
    const s = o.slice(0, 3).join(', ');
    return pre + s.charAt(0).toUpperCase() + s.slice(1) + '.' + (pr.arb ? '' : ' Adjustable anti-roll bars help too.');
  };
  if (us > 0.03) out.push('UNDERSTEER: the front tires lose grip first and the car runs wide. ' + fix(true));
  else if (us < -0.03) out.push('OVERSTEER: the rear tires lose grip first and the tail swings out. ' + fix(false));
  if (t.bottom >= 3)
    out.push(
      'BOTTOMING OUT ' +
        t.bottom +
        ' times: the underbody hit the ground. ' +
        (pr.coil ? 'Raise the RIDE HEIGHT or use stiffer SPRINGS.' : 'Coilovers let you raise the car.')
    );
  if (pr.coil && F.sF < 0.96)
    out.push(
      su.spring > F.sOpt
        ? 'SPRINGS TOO STIFF: the wheels skip over bumps and lose contact. Soften the SPRINGS.'
        : 'SPRINGS TOO SOFT: the body rolls and wallows. Stiffen the SPRINGS.'
    );
  if (pr.coil && F.hF < 0.96)
    out.push(
      su.height > F.hOpt
        ? 'RIDE HEIGHT TOO HIGH: the centre of gravity is high and the car leans. Lower it a little.'
        : 'RIDE HEIGHT TOO LOW for this road: raise it a little.'
    );
  if (off > 0.12)
    out.push(
      'OFF ROAD ' +
        pct(off) +
        '% of the run. Deep snow, mud and grass slow the car a lot, so a short cut costs time. A higher RIDE HEIGHT ploughs through a little better.'
    );
  if (!out.length)
    out.push('SETUP LOOKS GOOD. The time is in the driving now: brake earlier, get on the throttle sooner.');
  return out.slice(0, 4);
}
/* AUTO-TUNE, bought once for AUTO_TUNE_COST: the notes above turned into the setup for that stage, within the parts the car has */
const AUTO_TUNE_COST = 1000;
function autoTune(L) {
  const own = save.owned[L.car];
  if (!own) return null;
  const t = L.tele,
    n = Math.max(1, t.n),
    lim = t.lim / n,
    spin = t.spin / n,
    us = t.usN > 40 ? t.us / t.usN : 0,
    tr = TRACKS[L.ti],
    pr = own.parts,
    F = L.F,
    sf = SURF[tr.surf];
  const su = Object.assign({}, L.su),
    ch = [],
    lm = k => TUNE.find(r => r.k == k),
    set = (k, v, nm) => {
      const r = lm(k);
      v = Math.round(clamp(v, r.min, r.max) * 100) / 100;
      if (v !== su[k]) {
        ch.push(nm + ' ' + r.f(v));
        su[k] = v;
      }
    };
  set('p', Math.round(sf.pOpt * 10) / 10, 'PRESSURE');
  if (pr.gear) {
    if (lim > 0.05) set('fd', su.fd - (lim > 0.3 ? 0.8 : lim > 0.15 ? 0.5 : 0.3), 'FINAL DRIVE');
    else if (lim < 0.004 && t.vtop < L.vmax * 0.8) set('fd', su.fd + 0.3, 'FINAL DRIVE');
  }
  if (pr.coil) {
    set('spring', Math.round(F.sOpt), 'SPRINGS');
    set('height', Math.round(F.hOpt) + (t.bottom >= 3 ? 1 : 0), 'HEIGHT');
  }
  const bal = us > 0.03 ? 1 : us < -0.03 ? -1 : 0;
  if (bal && pr.arb) {
    set('arbF', su.arbF - 2 * bal, 'FRONT ARB');
    set('arbR', su.arbR + 2 * bal, 'REAR ARB');
  }
  if (pr.lsd) {
    if (spin > 0.15 && bal >= 0) set('diff', su.diff + 20, 'DIFF LOCK');
    else if (bal > 0 && !pr.arb) set('diff', su.diff - 20, 'DIFF LOCK');
    else if (bal < 0) set('diff', su.diff + 10, 'DIFF LOCK');
  }
  own.setups[L.ti] = su;
  L.tuned = 1;
  autoSave();
  return ch;
}
function autoTuneBtn(x, y, w) {
  const L = LAST;
  if (!save.owned[L.car]) {
    txt('DRIVE THIS CAR AGAIN TO AUTO-TUNE', x + w / 2, y + 7, PAL.dim, 5.4, 'center');
    return;
  }
  if (!save.autoTune)
    btn('AUTO-TUNE: BUY ONCE ' + mk(AUTO_TUNE_COST), x, y, w, () => {
      if (save.money < AUTO_TUNE_COST) {
        sfxNo();
        L.tuneMsg = 'AUTO-TUNE costs ' + mk(AUTO_TUNE_COST) + '. Not enough cash yet.';
        return;
      }
      save.money -= AUTO_TUNE_COST;
      save.autoTune = 1;
      autoSave();
      sfxCash();
      L.tuneMsg =
        'AUTO-TUNE is yours. From now on it sets the car up from the data of every run, as often as you like.';
    });
  else if (L.tuned) txt('AUTO-TUNED FOR ' + TRACKS[L.ti].n, x + w / 2, y + 7, PAL.grn, 5.4, 'center');
  else
    btn('AUTO-TUNE FOR ' + TRACKS[L.ti].n, x, y, w, () => {
      const ch = autoTune(L);
      if (!ch) return;
      sfxOk();
      L.tuneMsg = ch.length
        ? 'Set up for ' + TRACKS[L.ti].n + ': ' + ch.join(', ') + '.'
        : 'The setup was already right for ' + TRACKS[L.ti].n + '. The time is in the driving now.';
    });
}
function bar(x, y, w, v, col) {
  g.fillStyle = '#1c2640';
  g.fillRect(x, y, w, 4);
  g.fillStyle = col;
  g.fillRect(x, y, w * clamp(v, 0, 1), 4);
}
function carStatBox(x, y, w) {
  const d = curDef(),
    o = curOwn();
  txt('YOUR CAR', x, y, PAL.warm, 6.2);
  txt(d.n, x + w, y, PAL.lab, 4.8, 'right');
  statBars(x, y + 10, w, carStats(d, o.parts), null, 7);
}
function drawData() {
  panel(8, 14, 304, 172, 'LAST RUN DATA');
  if (!LAST) {
    para(
      'No data yet. Do a PRACTICE run from RACE EVENTS or drive in the TEST AREA behind the garage door, then come back here.',
      20,
      40,
      130,
      PAL.txt
    );
    panel(156, 30, 150, 56, null);
    carStatBox(162, 42, 138);
    txt('ESC: BACK', LW / 2, 195, PAL.lab, 6, 'center');
    return;
  }
  const L = LAST,
    t = L.tele,
    n = Math.max(1, t.n),
    tr = TRACKS[L.ti];
  let y = 37;
  txt(tr.n + ' · ' + carBy(L.car).n, 16, y, PAL.warm, 7);
  y += 11;
  txt('LAPS', 16, y, PAL.lab, 6.5);
  y += 8;
  const laps = L.laps.slice(-5);
  if (!laps.length) {
    txt('NO COMPLETE LAPS', 16, y, PAL.dim, 6.5);
    y += 8;
  }
  laps.forEach((l, i) => {
    txt(fmt(l), 16, y, l == Math.min(...L.laps) ? PAL.grn : PAL.txt, 6.5);
    y += 8;
  });
  y = Math.max(y + 3, 98);
  txt('TOP SPEED ' + Math.round(t.vtop * SPK()) + ' ' + SPL(), 16, y, PAL.txt, 6.5);
  y += 11;
  const rows = [
    ['REV LIMITER', t.lim / n, PAL.red],
    ['WHEELSPIN', t.spin / n, PAL.warm],
    ['OFF ROAD', t.off / n, PAL.dim]
  ];
  rows.forEach(([s, v, c2]) => {
    txt(s, 16, y, PAL.lab, 6);
    txt(Math.round(v * 100) + '%', 146, y, PAL.txt, 6, 'right');
    bar(80, y - 4, 40, v * 2, c2);
    y += 9;
  });
  txt('BOTTOM-OUTS', 16, y, PAL.lab, 6);
  txt(String(t.bottom), 146, y, PAL.txt, 6, 'right');
  y += 11;
  const us = t.usN > 40 ? t.us / t.usN : 0;
  txt('UNDER', 16, y, PAL.lab, 5.5);
  txt('OVER', 146, y, PAL.lab, 5.5, 'right');
  g.fillStyle = '#1c2640';
  g.fillRect(44, y - 4, 74, 4);
  g.fillStyle = PAL.dim;
  g.fillRect(80.5, y - 6, 1, 8);
  g.fillStyle = PAL.warm;
  g.fillRect(80 + clamp(-us * 500, -36, 36) - 1.5, y - 6, 3, 8);
  y += 12;
  txt('MECHANICAL GRIP', 16, y, PAL.lab, 6);
  txt(Math.round(L.F.mech * 100) + '%', 146, y, PAL.txt, 6, 'right');
  y += 9;
  txt('TIRES', 16, y, PAL.lab, 6);
  txt(TYRE_BRAND(L.pr), 146, y, PAL.txt, 6, 'right');
  panel(156, 30, 150, 148, null);
  txt('MY NOTES', 162, 41, PAL.warm, 6.5);
  let yy = 50;
  for (const s of L.tuneMsg ? [L.tuneMsg] : analyse(L)) {
    if (yy > 152) break;
    yy += para('- ' + s, 162, yy, 140, '#d6dde9', 7, 5.6) + 4;
  }
  autoTuneBtn(162, 164, 138);
  txt('ESC: BACK', LW / 2, 195, PAL.lab, 6, 'center');
}
function drawResults() {
  const r = RES;
  if (!r) {
    go('garage');
    return;
  }
  if (r.mode == 'race') {
    panel(20, 18, 280, 160, 'RESULTS - ' + TRACKS[r.ti].n);
    r.rows.forEach((w, i) => {
      const y = 40 + i * 12;
      if (w.me) {
        g.fillStyle = PAL.sel;
        g.fillRect(26, y - 8, 268, 11);
      }
      txt(i + 1 + '.', 30, y, w.me ? PAL.warm : PAL.txt, 7);
      txt(w.name, 44, y, w.me ? PAL.warm : PAL.txt, 7);
      txt(w.car, 150, y, PAL.dim, 6);
      txt(w.time != null ? fmt(w.time) : w.dnf ? 'DNF' : '--:--.--', 290, y, w.dnf ? PAL.red : PAL.txt, 7, 'right');
    });
    /* the world record was already celebrated on the road and is not announced again here; the lines close up to fit the panel */
    let y = 88;
    if (r.time != null) y = drawWorldCmp(r, y, 1);
    else y += 10;
    /* the money as one sum: prize + sponsors - repairs, then the total */ const sp = (r.spon || []).reduce(
        (a, q) => a + q[1],
        0
      ),
      bo = r.promo ? r.promo.bonus : 0,
      tot = (r.prize || 0) + sp + bo - (r.repair || 0),
      F = [r.prize ? 'PRIZE ' + bigN(r.prize) : 'NO PRIZE'];
    if (sp) F.push('+ SPONSORS ' + bigN(sp));
    if (bo) F.push('+ CLASS BONUS ' + bigN(bo));
    if (r.repair) F.push('- REPAIRS ' + bigN(r.repair));
    const N = [
      [F.join('  '), PAL.lab, 6.5],
      [
        'TOTAL ' + (tot < 0 ? '-' : tot ? '+' : '') + mk(Math.abs(tot)),
        tot > 0 ? PAL.grn : tot < 0 ? PAL.red : PAL.dim,
        7.5
      ]
    ];
    if (r.dirtCut)
      N.splice(1, 0, ['DIRTY CAR: THE SPONSORS PAID ' + Math.round(r.dirtCut * 100) + '% LESS', PAL.red, 6.5]);
    if (r.pb && !(r.judge && r.judge.wr)) N.push(['NEW PERSONAL BEST', PAL.warm, 6.5]);
    if (r.promo) {
      N.push(['ALL STAGES WON! PROMOTED TO THE ' + r.promo.to, PAL.grn, 7]);
      N.push(['NEW CARS AND NOTEBOOK PAGES UNLOCKED', PAL.grn, 6.5]);
    }
    if (r.legend) N.push(['EVERY GOLD TROPHY IS YOURS. THE WHOLE VILLAGE IS TALKING.', PAL.grn, 6.5]);
    const gap = Math.min(10, (166 - y) / N.length),
      k = Math.min(1, gap / 9);
    y += 2;
    for (const [t, c, sz] of N) {
      txt(t, LW / 2, y + gap * 0.6, c, Math.max(5, sz * k), 'center');
      y += gap;
    }
  } else {
    panel(24, 20, 272, 150, null);
    goldBar(27, 23, 266, 'TIME ATTACK - ' + TRACKS[r.ti].n);
    txt(
      r.time != null ? fmt(r.time) : 'NO TIME',
      LW / 2,
      64,
      r.judge && r.judge.wr ? '#f6d050' : PAL.txt,
      18,
      'center'
    );
    let y = 84;
    if (r.time != null) {
      y = drawWorldCmp(r, y);
      const d = r.prev != null ? r.time - r.prev : null;
      txt(
        d == null
          ? 'YOUR FIRST TIME ON THIS STAGE'
          : d < 0
            ? 'NEW PERSONAL BEST  -' + (-d).toFixed(2) + ' S'
            : 'YOUR BEST ' + fmt(r.prev) + '  +' + d.toFixed(2) + ' S',
        LW / 2,
        y,
        d == null || d < 0 ? PAL.grn : PAL.dim,
        6.5,
        'center'
      );
      y += 10;
    }
  }
  txt(
    'ARROWS: CHOOSE   ENTER: SELECT   D: RUN DATA' + (REPLAY ? '   P: REPLAY' : ''),
    LW / 2,
    192,
    PAL.lab,
    6,
    'center'
  );
}
/* the buttons under the results, in reading order: TRY AGAIN on its own row above the others in a time attack */
function resOpts() {
  const o = [];
  if (RES && RES.mode == 'attack' && pending && pending.mode == 'attack') o.push({ id: 'r', n: 'TRY AGAIN' });
  /* CONTINUE goes by Esc's road, so a click on it never turns into Enter (which presses whichever button is chosen) */ o.push(
    { id: 'esc', n: 'CONTINUE' },
    { id: 'd', n: 'RUN DATA' }
  );
  if (REPLAY) o.push({ id: 'p', n: 'REPLAY' });
  return o;
}

/* ---------- HUD & pause ---------- */
function pauseOpts() {
  const snd = 'SOUND: ' + (muted ? 'OFF' : 'ON');
  return session.test
    ? ['RESUME', 'BACK TO GARAGE', 'RESTART', snd]
    : session.mode == 'practice'
      ? ['RESUME', 'END SESSION', 'RESTART', snd]
      : ['RESUME', 'RESTART', 'RETIRE TO GARAGE', snd];
}
