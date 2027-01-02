/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* The band: the instruments, the styles and the player of the songs */
let pdSong = 0,
  pdOut = null,
  pdLd = null,
  pdEcho = null,
  pdRoom = null,
  pdTo = null;
const pdQ = {};
function pdInit() {
  if (!acG) initAcid();
  if (pdOut) return;
  pdOut = AC.createGain();
  pdOut.gain.value = 1;
  pdOut.connect(acG);
  pdTo = pdOut;
  /* a room: a reverb made from decaying noise */ const cv = AC.createConvolver(),
    n = (AC.sampleRate * 2.2) | 0,
    ir = AC.createBuffer(2, n, AC.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  }
  cv.buffer = ir;
  pdRoom = AC.createGain();
  pdRoom.gain.value = 0.22;
  const lp = AC.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3500;
  pdOut.connect(pdRoom);
  pdRoom.connect(lp);
  lp.connect(cv);
  cv.connect(acG);
  /* the tune goes through its own bus with a send to the echo */ pdLd = AC.createGain();
  pdLd.connect(pdOut);
  pdEcho = AC.createGain();
  pdEcho.gain.value = 0.3;
  pdLd.connect(pdEcho);
  pdEcho.connect(acDly);
}
const pdS = () => PD[pdSong],
  pdBpm = st => {
    const S = PD[pdSong];
    return (
      S.bpm *
      (S.accel ? 1 + S.accel * Math.min(1, Math.max(0, st - 2 * S.per) / (S.len - 3 * S.per)) : 1) *
      (S.rit && st > S.rit[0] ? 1 - (1 - S.rit[1]) * Math.min(1, (st - S.rit[0]) / (S.len - 50 - S.rit[0])) : 1)
    );
  };
function pdStart(i) {
  pdInit();
  trackStop();
  pdSong = ((i % PD.length) + PD.length) % PD.length;
  const S = PD[pdSong];
  if (acDly) acDly.delayTime.setValueAtTime((60 / S.bpm) * 0.75, AC.currentTime);
  psNow = { n: S.s || S.n, f: fr };
  if (pdRoom) {
    pdRoom.gain.setValueAtTime(S.keep ? 0 : S.sty == 'techno' ? 0.1 : 0.22, AC.currentTime);
    pdEcho.gain.setValueAtTime(S.keep ? 0 : S.sty == 'techno' ? 0.4 : 0.3, AC.currentTime);
  }
  if (S.own == 'rap') {
    rapInit();
    rapSong = 0;
  }
}
/* ---- the instruments ---- */
function osc(type, f, t, end, det) {
  const o = AC.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (det) o.detune.value = det;
  o.start(t);
  o.stop(end);
  return o;
}
function vibr(os, t, end, rate, depth, delay) {
  const l = AC.createOscillator(),
    lg = AC.createGain();
  l.frequency.value = rate;
  lg.gain.setValueAtTime(0, t);
  lg.gain.linearRampToValueAtTime(depth, t + delay);
  l.connect(lg);
  for (const o of os) lg.connect(o.detune);
  l.start(t);
  l.stop(end);
}
function vca(t, a, peak, sus, dec, end, rel, dest) {
  const gg = AC.createGain();
  gg.gain.setValueAtTime(0, t);
  gg.gain.linearRampToValueAtTime(peak, t + a);
  gg.gain.setTargetAtTime(sus, t + a, dec);
  gg.gain.setTargetAtTime(0, end, rel);
  gg.connect(dest || pdTo || pdOut);
  return gg;
}
function filt(type, f, q) {
  const b = AC.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q || 0.7;
  return b;
}
/* the instruments: synth lead, piano, glockenspiel, plucked strings, banjo, harpsichord, flute, whistle, strings, fiddle, brass,
   trumpet, clarinet, accordion, organ and bagpipes */
function I(k, m, t, d, v) {
  v = v || 1;
  const f = mF(m),
    end = t + d,
    stop = end + 0.9;
  if (k == 'pno') {
    const lp = filt('lowpass', 5000);
    lp.frequency.setTargetAtTime(900, t, 0.25);
    const gg = vca(t, 0.004, 0.11 * v, 0, 0.55, end, 0.09);
    lp.connect(gg);
    for (const [ty, mu, a, dt] of [
      ['triangle', 1, 1, 0],
      ['sine', 2, 0.35, 3],
      ['sawtooth', 1, 0.18, -4]
    ]) {
      const o = osc(ty, f * mu, t, stop, dt),
        ga = AC.createGain();
      ga.gain.value = a;
      o.connect(ga);
      ga.connect(lp);
    }
    nzb(t, 0.02, 0.03 * v, 'bandpass', 2400, pdOut, 1);
    return;
  }
  if (k == 'glock') {
    for (const [mu, a, dc] of [
      [1, 1, 0.6],
      [2.76, 0.35, 0.25],
      [5.4, 0.15, 0.12]
    ]) {
      const o = osc('sine', f * mu, t, t + 2),
        gg = AC.createGain();
      gg.gain.setValueAtTime(0.075 * v * a, t);
      gg.gain.setTargetAtTime(0, t, dc);
      o.connect(gg);
      gg.connect(pdOut);
      if (mu == 1) gg.connect(acDly);
    }
    return;
  }
  if (k == 'pluck') {
    const lp = filt('lowpass', 3800, 2);
    lp.frequency.setTargetAtTime(500, t, 0.12);
    const gg = vca(t, 0.003, 0.085 * v, 0, 0.35, end + 0.2, 0.1);
    lp.connect(gg);
    for (const ty of ['sawtooth', 'triangle']) osc(ty, f, t, stop).connect(lp);
    return;
  }
  if (k == 'banjo') {
    const lp = filt('lowpass', 5200, 1.5);
    lp.frequency.setTargetAtTime(1400, t, 0.06);
    const gg = vca(t, 0.002, 0.09 * v, 0, 0.18, end + 0.1, 0.06);
    lp.connect(gg);
    osc('sawtooth', f, t, stop).connect(lp);
    osc('square', f * 2, t, t + 0.15).connect(lp);
    return;
  }
  if (k == 'hpsi') {
    const lp = filt('lowpass', 6500);
    lp.frequency.setTargetAtTime(2200, t, 0.08);
    const gg = vca(t, 0.002, 0.06 * v, 0, 0.45, end + 0.3, 0.1);
    lp.connect(gg);
    osc('sawtooth', f, t, stop).connect(lp);
    osc('square', f * 2, t, stop)
      .connect(filt('highpass', 900))
      .connect(lp);
    return;
  }
  if (k == 'flute') {
    const gg = vca(t, 0.06, 0.075 * v, 0.062 * v, 0.2, end, 0.08),
      o = osc('sine', f, t, stop),
      o2 = osc('triangle', f * 2, t, stop),
      g2 = AC.createGain();
    g2.gain.value = 0.12;
    vibr([o, o2], t, stop, 5, 12, 0.2);
    o.connect(gg);
    o2.connect(g2);
    g2.connect(gg);
    gg.connect(acDly);
    nzb(t, 0.08, 0.02 * v, 'bandpass', f * 2, pdOut, 2);
    return;
  }
  if (k == 'whist') {
    const gg = vca(t, 0.04, 0.05 * v, 0.045 * v, 0.2, end, 0.06),
      o = osc('sine', f * 2, t, stop);
    vibr([o], t, stop, 6, 25, 0.12);
    o.connect(gg);
    gg.connect(acDly);
    return;
  }
  if (k == 'str') {
    const lp = filt('lowpass', 2600),
      gg = vca(t, 0.09, 0.036 * v, 0.032 * v, 0.3, end, 0.18);
    lp.connect(gg);
    const os = [-6, 6].map(dt => osc('sawtooth', f, t, stop, dt));
    vibr(os, t, stop, 5.5, 14, 0.25);
    for (const o of os) o.connect(lp);
    return;
  }
  if (k == 'fiddle') {
    const bp = filt('bandpass', 2300, 0.8),
      gg = vca(t, 0.02, 0.065 * v, 0.055 * v, 0.2, end, 0.06),
      o = osc('sawtooth', f, t, stop);
    vibr([o], t, stop, 6, 18, 0.12);
    o.connect(bp);
    bp.connect(gg);
    return;
  }
  if (k == 'brass' || k == 'trp') {
    const lp = filt('lowpass', 500, 1.5);
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.linearRampToValueAtTime(k == 'trp' ? 3400 : 2600, t + 0.05);
    lp.frequency.setTargetAtTime(k == 'trp' ? 2200 : 1500, t + 0.05, 0.2);
    const gg = vca(t, 0.03, 0.06 * v, 0.05 * v, 0.2, end, 0.07);
    lp.connect(gg);
    const os = k == 'trp' ? [osc('sawtooth', f, t, stop)] : [-8, 8].map(dt => osc('sawtooth', f, t, stop, dt));
    vibr(os, t, stop, 5, 9, 0.18);
    for (const o of os) o.connect(lp);
    return;
  }
  if (k == 'clar') {
    const lp = filt('lowpass', 1700),
      gg = vca(t, 0.03, 0.055 * v, 0.05 * v, 0.2, end, 0.07),
      o = osc('square', f, t, stop);
    vibr([o], t, stop, 5, 10, 0.2);
    o.connect(lp);
    lp.connect(gg);
    return;
  }
  if (k == 'acc') {
    const lp = filt('lowpass', 2800),
      gg = vca(t, 0.025, 0.03 * v, 0.028 * v, 0.2, end, 0.06);
    lp.connect(gg);
    const os = [osc('sawtooth', f, t, stop, -9), osc('sawtooth', f, t, stop, 9), osc('square', f / 2, t, stop)];
    vibr(os, t, stop, 6, 4, 0);
    for (const o of os) o.connect(lp);
    return;
  }
  if (k == 'organ') {
    const gg = vca(t, 0.01, 0.05 * v, 0.045 * v, 0.2, end, 0.05),
      os = [
        [1, 0.5],
        [2, 0.35],
        [3, 0.2],
        [4, 0.12]
      ].map(([mu, a]) => {
        const o = osc('sine', f * mu, t, stop),
          ga = AC.createGain();
        ga.gain.value = a;
        o.connect(ga);
        ga.connect(gg);
        return o;
      });
    vibr(os, t, stop, 6.8, 9, 0);
    nzb(t, 0.015, 0.02 * v, 'highpass', 3000, pdOut);
    return;
  }
  if (k == 'syn') {
    const lp = filt('lowpass', 600, 6);
    lp.frequency.setValueAtTime(600, t);
    lp.frequency.linearRampToValueAtTime(3800, t + 0.01);
    lp.frequency.setTargetAtTime(900, t + 0.01, 0.08);
    const gg = vca(t, 0.003, 0.05 * v, 0.03 * v, 0.1, end, 0.05);
    lp.connect(gg);
    gg.connect(acDly);
    for (const dt of [-12, 12]) osc('sawtooth', f, t, stop, dt).connect(lp);
    return;
  }
  if (k == 'pipes') {
    const bp = filt('bandpass', 1900, 0.9),
      gg = vca(t, 0.01, 0.05 * v, 0.045 * v, 0.1, end, 0.04);
    bp.connect(gg);
    for (const o of [osc('sawtooth', f, t, stop), osc('square', f, t, stop, 5)]) o.connect(bp);
  }
}
/* bass: upright, sub and a tuba */
function Bs(k, m, t, d, v) {
  v = v || 1;
  const f = mF(m),
    end = t + d,
    stop = end + 0.4;
  if (k == 'sub') {
    const gg = vca(t, 0.01, 0.22 * v, 0.2 * v, 0.3, end, 0.05);
    osc('sine', f, t, stop).connect(gg);
    osc('triangle', f * 2, t, stop)
      .connect(filt('lowpass', 400))
      .connect(gg);
    return;
  }
  if (k == 'up') {
    const lp = filt('lowpass', 700);
    const gg = vca(t, 0.004, 0.2 * v, 0.04 * v, 0.25, end, 0.05);
    lp.connect(gg);
    osc('triangle', f, t, stop).connect(lp);
    osc('sine', f * 2, t, t + 0.12).connect(lp);
    return;
  }
  const lp = filt('lowpass', 520, 1.2),
    gg = vca(t, 0.025, 0.16 * v, 0.12 * v, 0.15, end, 0.05);
  lp.connect(gg);
  osc('sawtooth', f, t, stop).connect(lp);
}
/* a chord held: strings or organ */
function Pad(k, ch, t, d, v) {
  v = v || 1;
  for (const m of ch) {
    if (k == 'organ') {
      I('organ', m, t, d, 0.32 * v);
      continue;
    }
    const lp = filt('lowpass', 1900),
      gg = vca(t, 0.35, 0.014 * v, 0.013 * v, 0.4, t + d, 0.35);
    lp.connect(gg);
    for (const dt of [-9, 9]) osc('sawtooth', mF(m), t, t + d + 1, dt).connect(lp);
  }
}
/* a short stab of the chord */
function Stab(k, ch, t, d, v) {
  for (const m of ch) I(k, m + 12, t, d, (v || 1) * 0.45);
}
/* drums */
const Dk = (t, v) => kick(t, v, pdOut),
  Dsn = (t, v) => {
    nzb(t, 0.13, 0.24 * v, 'bandpass', 1900, pdOut, 0.8);
    nt(190, t, 0.07, 0.09 * v, 'triangle', pdOut);
  },
  Dcl = (t, v) => {
    for (let i = 0; i < 3; i++) nzb(t + i * 0.011, 0.05, 0.13 * v, 'bandpass', 1250, pdOut, 1.2);
    nzb(t + 0.033, 0.14, 0.08 * v, 'bandpass', 1400, pdOut, 1);
  },
  Dhh = (t, v, open) => nzb(t, open ? 0.2 : 0.035, 0.055 * v, 'highpass', open ? 6500 : 8000, pdOut),
  Dcr = (t, v) => nzb(t, 1.5, 0.12 * v, 'highpass', 4500, pdOut),
  Dtom = (t, f, v) => {
    const o = nt(f, t, 0.25, 0.16 * v, 'sine', pdOut, 0.002);
    o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.22);
  };
/* ---- styles: drums, bass and accompaniment for one step. c: e step in bar, per, bt, ch chord notes, r bass root,
   sd step length, part 'in' | 'p' | 'br' | 'end', role of the pass 'a' | 'b' | 'ab', n bar number in the song ---- */
const STY = {
  waltz(c, t) {
    const { e, ch, r, sd } = c;
    if (e == 0) {
      Bs('tuba', r + (c.n % 2 ? 7 : 0), t, sd * 3.2, 0.8);
      if (c.S.ld != 'str' && c.part != 'in') Pad('str', ch, t, sd * 11, 0.6);
    } else if (e == 4 || e == 8) Stab(c.S.comp || 'pluck', ch, t, sd * 2, 0.9);
  },
  polka(c, t) {
    const { e, ch, r, sd } = c;
    if (e == 0 || e == 8) {
      Bs('tuba', r + (e ? 7 : 0), t, sd * 3, 0.9);
      Dk(t, 0.3);
    }
    if (e == 4 || e == 12) {
      Stab(c.S.comp || 'acc', ch, t, sd * 1.6, 0.9);
      Dsn(t, 0.35);
    }
    if (e % 2 == 0) Dhh(t, 0.6);
    /* sleigh bells */ if (c.S.bells && e % 2 == 0)
      for (let k = 0; k < 3; k++) nzb(t + k * 0.014, 0.07, 0.035, 'highpass', 8500, pdOut);
  },
  humppa(c, t) {
    const { e, ch, r, sd } = c;
    if (e == 0 || e == 8) {
      Bs('tuba', r + (e ? 7 : 0), t, sd * 2.5);
      Dk(t, 0.4);
    }
    if (e == 4 || e == 12) {
      Stab(c.S.comp || 'acc', ch, t, sd * 1.4);
      Dsn(t, 0.55);
    }
    if (e % 2 == 0) Dhh(t, 0.9);
    if (c.part == 'p' && e == 14 && c.n % 4 == 3) Dsn(t, 0.3);
  },
  /* an orchestra: strings hold the chord, plucked basses walk the beats, timpani and brass when the tune comes round in full */
  orch(c, t) {
    const { e, ch, r, sd, per, bt } = c;
    if (e == 0) {
      Pad('str', ch, t, sd * per * 0.98, 0.9);
      if (c.role == 'ab') Dtom(t, mF(r), 0.8);
    }
    if (e % bt == 0) {
      Bs('up', r + ((e / bt) % 2 ? 7 : 0), t, sd * bt * 0.6, 0.7);
      if (c.role == 'ab') Stab('brass', ch, t, sd * 1.5, 0.55);
    }
  },
  /* baroque and chamber music: a harpsichord on the beats, a cello on every eighth */
  baroque(c, t) {
    const { e, ch, r, sd, bt } = c;
    if (e % bt == 0) Stab('hpsi', ch, t, sd * 2, 0.8);
    if (e % 2 == 0) Bs('up', r + (e % 4 == 2 ? 12 : 0), t, sd * 1.6, 0.6);
  },
  /* church organ: the chord held over a pedal note */
  hymn(c, t) {
    const { e, ch, r, sd, per } = c;
    if (e == 0) {
      Pad('organ', ch, t, sd * per * 0.98, 1);
      Bs('sub', r - 12, t, sd * per * 0.95, 0.7);
    }
  },
  /* solo piano: the left hand plays broken chords */
  /* in 3/8 (per 12, two bars of six sixteenths) the left hand breaks the chord in the first three sixteenths, as in Fur Elise;
    S.lh can leave a bar out (0) where the right hand plays alone */
  piano(c, t) {
    const { e, ch, r, sd, per } = c,
      L = [r, ...ch.map(m => m - 12)];
    if (per == 12) {
      const q = e % 6;
      if (q < 3 && !(c.part == 'p' && c.S.lh && !c.S.lh[c.ci % c.S.lh.length])) {
        const mi = ch.some(m => (m - r) % 12 == 3);
        I('pno', (mi ? [r, r + 7, r + 12] : [r, r + 12, r + 16])[q], t, sd * (q == 2 ? 4 : 3), 0.42);
      }
    } else if (e % 2 == 0)
      I('pno', e == 0 ? r : [L[1], L[3], L[2], L[3]][(e / 2) % 4], t, sd * (e == 0 ? 4 : 1.8), 0.38);
  },
  /* a brass band march: bass drum and cymbals together, snare, a tuba oom-pah */
  march(c, t) {
    const { e, ch, r, sd } = c;
    if (e % 4 == 0) {
      Bs('tuba', r + (e == 8 ? 7 : 0), t, sd * 2.5, 0.9);
      Stab('brass', ch, t, sd * 1.6, 0.5);
    }
    if (e == 0 || e == 8) {
      Dk(t, 0.45);
      Dhh(t, 0.3, 1);
    }
    if (e == 4 || e == 12) Dsn(t, 0.5);
    if (c.n % 2 && e >= 14) Dsn(t, 0.2);
  },
  /* a pipe band: drones on the key note and its fifth under the pipes, a slow bass drum */
  pipes(c, t) {
    const { e, sd, per } = c,
      K = c.S.C[0].r;
    if (e == 0) {
      for (const m of [K, K + 7]) I('pipes', m, t, sd * per * 0.99, 0.35);
      Dk(t, 0.35);
    }
    if (e == per / 2) Dsn(t, 0.12);
  },
  /* New Orleans jazz: tuba on one and three, a banjo on every beat, brushes, swung off-beats */
  dixie(c, t) {
    const { e, ch, r, sd } = c,
      tt = e % 4 == 2 ? t + sd * 0.3 : t;
    if (e == 0 || e == 8) Bs('tuba', r + (e ? 7 : 0), t, sd * 3, 0.9);
    if (e % 4 == 0) Stab('banjo', ch, t, sd * 1.2, 0.8);
    if (e == 4 || e == 12) nzb(t, 0.12, 0.12, 'bandpass', 3000, pdOut, 0.7);
    if (e % 4 == 2) Dhh(tt, 0.45);
  },
  /* a sea shanty: stamping feet, clapping, an accordion on the off-beats */
  shanty(c, t) {
    const { e, ch, r, sd } = c;
    if (e == 0 || e == 8) {
      Dk(t, 0.45);
      Bs('tuba', r + (e ? 7 : 0), t, sd * 3, 0.8);
    }
    if (e == 4 || e == 12) {
      Dcl(t, 0.7);
      Stab('acc', ch, t, sd * 1.5, 0.9);
    }
    if (e % 2 == 0) Dhh(t, 0.35);
  },
  /* an Irish jig: a bodhran on the beats, a guitar strum, the bass under it */
  reel(c, t) {
    const { e, ch, r, sd } = c;
    if (e == 0 || e == 6) {
      Dtom(t, 95, 0.6);
      Stab('pluck', ch, t, sd * 4, 0.8);
      Bs('up', r + (e ? 7 : 0), t, sd * 4, 0.7);
    }
    if (e == 3 || e == 9) Dtom(t, 150, 0.25);
  },
  classic(c, t) {
    const { e, ch, r, sd, per } = c;
    if (e == 0) {
      Pad('str', ch, t, sd * per * 0.98, 0.8);
      Bs('sub', r, t, sd * per * 0.9, 0.45);
      if (c.role == 'ab' && c.n % 2 == 0) Dtom(t, 90, 0.7);
    }
    const A = [...ch, ch[0] + 12];
    if (e % 2 == 0) I('pluck', A[(e / 2) % A.length] + 12, t, sd * 2, 0.45);
  },
  ballad(c, t) {
    const { e, ch, r, sd, per } = c;
    if (e == 0) {
      Pad('str', ch, t, sd * per * 0.98, 0.45);
      I('pno', r, t, sd * per * 0.9, 0.7);
    } else if (e % 2 == 0) I('pno', ch[(e / 2 - 1) % ch.length] + (e >= per / 2 ? 12 : 0), t, sd * 3, 0.4);
  },
  /* techno: a kick on every beat, open hats and the bass between them, claps on two and four; the kick drops out in the break */
  techno(c, t) {
    const { e, ch, r, sd, part, n } = c,
      brk = part == 'br';
    if (e % 4 == 0 && !brk) Dk(t, 0.6);
    if (e % 4 == 2) {
      Dhh(t, 0.6, 1);
      if (!brk) Bs('sub', r, t, sd * 1.6, 0.7);
    } else Dhh(t, 0.22);
    if ((e == 4 || e == 12) && part != 'in') Dcl(t, 0.6);
    if (e == 0 && n % 8 == 0) Dcr(t, 0.5);
    if (brk && e == 0) Pad('str', ch, t, sd * c.per, 0.8);
    if (part == 'p' && (e == 6 || e == 14) && c.role != 'a') Stab('syn', ch, t, sd, 0.6);
  },
  /* stride left hand on the eighths: bass (root, then the fifth) and the chord in turn */ rag(c, t) {
    const { e, ch, r, sd } = c;
    if (e % 4 == 0) {
      const b = e % 8 ? r + 7 : r;
      (I('pno', b + 12, t, sd * 1.8, 0.5), I('pno', b, t, sd * 1.8, 0.45));
    } else if (e % 4 == 2)
      Stab(
        'pno',
        ch.map(m => m - 12),
        t,
        sd * 1.4,
        1.05
      );
  }
};
/* one step of the current song */
/* AVE MARIA: Gounod's tune over Bach's first prelude in C. Every bar of the prelude is five notes, the first two held,
   the top three broken twice over; the last bars and the final cadence are written out */
const AVE_ARP = [
    [48, 52, 55, 60, 64],
    [48, 50, 57, 62, 65],
    [47, 50, 55, 62, 65],
    [48, 52, 55, 60, 64],
    [48, 52, 55, 60, 64],
    [48, 50, 57, 62, 65],
    [47, 50, 55, 62, 65],
    [48, 52, 55, 60, 64],
    [48, 52, 57, 64, 69],
    [48, 50, 54, 57, 62],
    [47, 50, 55, 62, 67],
    [47, 48, 52, 55, 60],
    [45, 48, 52, 55, 60],
    [50, 57, 62, 66, 72],
    [55, 59, 62, 67, 71],
    [55, 58, 64, 67, 73],
    [53, 57, 62, 69, 74],
    [53, 56, 62, 65, 71],
    [52, 55, 60, 67, 72],
    [52, 53, 57, 60, 65],
    [50, 53, 57, 60, 65],
    [43, 50, 55, 59, 65],
    [48, 52, 55, 60, 64],
    [48, 55, 58, 60, 64],
    [41, 53, 57, 60, 64],
    [42, 48, 57, 60, 63],
    [43, 55, 59, 60, 63],
    [44, 53, 59, 60, 62],
    [43, 53, 55, 59, 62],
    [43, 52, 55, 60, 64],
    [43, 50, 55, 60, 65],
    [43, 50, 55, 59, 65],
    [43, 51, 57, 60, 66],
    [43, 52, 55, 60, 67],
    [43, 50, 55, 60, 65],
    [43, 50, 55, 59, 65],
    [36, 48, 55, 58, 64]
  ],
  AVE_END = [36, 48, 53, 57, 60, 65, 60, 57, 60, 57, 53, 57, 53, 50, 53, 50],
  AVE_MEL = [
    [76, 32],
    [77, 28],
    [77, 4],
    [79, 16],
    [74, 16],
    [76, 32],
    [81, 20],
    [69, 4],
    [71, 4],
    [72, 4],
    [74, 15],
    [76, 2],
    [74, 15],
    [79, 19],
    [67, 5],
    [69, 4],
    [71, 4],
    [72, 14],
    [74, 2],
    [72, 16],
    [84, 20],
    [72, 4],
    [74, 3],
    [76, 5],
    [78, 12],
    [76, 4],
    [74, 8],
    [69, 8],
    [71, 24],
    [74, 8],
    [76, 20],
    [76, 3],
    [77, 4],
    [79, 5],
    [81, 16],
    [69, 16],
    [74, 20],
    [74, 4],
    [76, 4],
    [77, 4],
    [79, 16],
    [67, 13],
    [0, 3],
    [72, 20],
    [72, 4],
    [74, 4],
    [76, 4],
    [77, 20],
    [77, 4],
    [79, 3],
    [81, 4],
    [83, 13],
    [81, 4],
    [79, 8],
    [74, 8],
    [76, 25],
    [0, 5],
    [76, 2],
    [79, 16],
    [76, 13],
    [76, 3],
    [81, 16],
    [69, 14],
    [81, 3],
    [81, 15],
    [72, 13],
    [81, 4],
    [84, 15],
    [75, 14],
    [84, 3],
    [84, 15],
    [74, 13],
    [74, 4],
    [74, 19],
    [74, 4],
    [72, 4],
    [71, 4],
    [79, 12],
    [76, 4],
    [72, 16],
    [77, 19],
    [77, 5],
    [76, 4],
    [74, 4],
    [86, 12],
    [83, 4],
    [79, 12],
    [79, 4],
    [81, 20],
    [81, 4],
    [83, 3],
    [84, 5],
    [88, 19],
    [84, 5],
    [79, 4],
    [76, 4],
    [74, 20],
    [81, 4],
    [83, 4],
    [81, 4],
    [81, 4],
    [79, 4],
    [77, 4],
    [74, 4],
    [71, 4],
    [67, 4],
    [65, 4],
    [62, 5],
    [60, 31],
    [60, 36],
    [67, 2],
    [71, 2],
    [74, 2],
    [77, 2],
    [74, 3],
    [71, 2],
    [74, 2],
    [71, 2],
    [67, 2],
    [71, 2],
    [62, 2],
    [65, 2],
    [64, 3],
    [62, 4],
    [60, 1],
    [64, 32]
  ];
const AVE_M = {};
{
  let u = 128;
  for (const [m, l] of AVE_MEL) {
    if (m) AVE_M[u] = [m, l];
    u += l;
  }
}
function aveStep(st, t0, sd) {
  const b = st >> 5,
    e = st & 31;
  if (b < AVE_ARP.length) {
    const F = AVE_ARP[b];
    if (e % 2 == 0) {
      const j = [0, 1, 2, 3, 4, 2, 3, 4][(e >> 1) % 8],
        q = e % 16;
      I('pno', F[j], t0, sd * (j == 0 && q == 0 ? 15 : j == 1 && q == 2 ? 13 : 2.6), j < 2 ? 0.55 : 0.42);
    }
    if (e == 0) Pad('str', F.slice(1), t0, sd * 31, 0.28);
  } else if (b == AVE_ARP.length) {
    if (e % 2 == 0) I('pno', AVE_END[e >> 1], t0, sd * 2.6, 0.45);
    if (e == 0) Pad('str', [53, 57, 60], t0, sd * 31, 0.28);
  } else if (st == 1216) I('pno', 47, t0, sd * 2, 0.5);
  else if (st == 1218) {
    I('pno', 36, t0, sd * 32, 0.55);
    Pad('str', [55, 59, 65], t0, sd * 32, 0.3);
  } else if (st == 1252) {
    for (const m of [36, 48, 55, 60, 64]) I('pno', m, t0, sd * 44, 0.5);
    Pad('str', [48, 55, 64], t0, sd * 44, 0.35);
  }
  const w = AVE_M[st];
  if (w) {
    const d = sd * w[1] * 0.97;
    pdTo = pdLd;
    I('str', w[0], t0, d, 1.6);
    I('flute', w[0], t0, d, 0.45);
    pdTo = pdOut;
  }
}
function pdStep(st, t0, sd) {
  const S = PD[pdSong];
  if (S.own == 'ave') return aveStep(st, t0, sd);
  if (S.own == 'rap') return rapStep(st, t0, sd);
  if (S.own == 'theme') return themeStep(st, t0, sd);
  if (S.own == 'track') return trackPlay(RECORDINGS[S.track], t0, { pos: st * sd, gain: S.gain });
  const per = S.per,
    n = (st / per) | 0,
    e = st % per,
    B = S.B,
    H = Math.ceil(S.P / 2) * B,
    k = n - 2;
  /* intro, the first half of the passes, a two-bar break, the rest, the ending */
  let part,
    mb = 0,
    pass = 0;
  if (k < 0) part = 'in';
  else if (k < H) {
    part = 'p';
    pass = (k / B) | 0;
    mb = k % B;
  } else if (k < H + 2) part = 'br';
  else if (k - 2 < S.P * B) {
    part = 'p';
    pass = ((k - 2) / B) | 0;
    mb = (k - 2) % B;
  } else part = 'end';
  const role = part != 'p' ? '' : pass == S.P - 1 ? 'ab' : ['a', 'b', 'ab'][pass % 3],
    ci = part == 'p' ? mb * S.cpb + (S.cpb > 1 && e >= per / 2 ? 1 : 0) : n % 2 ? S.C.length - 1 : 0,
    C = S.C[ci % S.C.length];
  if (part == 'end') {
    if (e == 0) {
      Dk(t0, 0.6);
      Dcr(t0, 1);
      Pad('str', C.t, t0, sd * per, 1);
      Bs('up', C.r, t0, sd * per * 0.9, 0.8);
    }
    return;
  }
  STY[S.sty]({ S, e, per, bt: S.bt, ch: C.t, r: C.r, sd, part, role, n, ci }, t0);
  if (part == 'p') {
    const w = S.M[mb * per + e];
    if (w) {
      const m = w[0] + (S.oct || 0),
        d = sd * w[1] * 0.95;
      pdTo = pdLd;
      if (role == 'a' || role == 'ab') I(S.ld, m, t0, d);
      if (role == 'b') I(S.ld2 || S.ld, m + (S.ld2 == 'glock' ? 12 : 0), t0, d);
      if (role == 'ab' && S.ld2) I(S.ld2, under(m, C.t), t0, d, 0.6);
      const L3 = S.keep ? null : S.ld3 || LD3[S.sty];
      if (role == 'ab' && L3 && L3 != S.ld && L3 != S.ld2) I(L3, m + 12, t0, d, 0.3);
      pdTo = pdOut;
    }
    /* strings hold the chord softly under the second instrument */ if (
      role == 'b' &&
      e == 0 &&
      !S.keep &&
      !NOPAD[S.sty]
    )
      Pad('str', C.t, t0, sd * per * 0.98, 0.35);
  }
}
