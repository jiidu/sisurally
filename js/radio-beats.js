/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* The rap songs, the acid and the title theme: each with a beat and instruments of its own */
/* the second instrument plays the nearest chord tone under the melody */
function under(q, ch) {
  let b = 0;
  for (const c of ch)
    for (let k = -12; k <= 24; k += 12) {
      const x = c + k;
      if (x <= q - 3 && x > b) b = x;
    }
  return b || q - 5;
}
/* rap channel: "HOPPIPÄÄ", 92 BPM boom-bap. Dusty electric-piano loop Am7-Am7-Fmaj7-E7, swung 16ths,
   vinyl crackle and a rapper in made-up syllables: lines end on a rhyme vowel, hook shouts SI-SU RAL-LY.
   32 bars: intro 4 - verse 12 - hook 4 - verse 8 - hook 4 */
/* second song "MIINUSGOS": a cold trap beat at 140 BPM in half time: 808 bass that slides, rolling hi-hats, a sparse bell, a slower flow on the eighths */
/* HOPPIPÄÄ: West Coast G-funk like Warren G's "Regulate": laid back, a high whining synth.  MIINUSGOS: trap like Migos */
const RAPS = [
  {
    n: 'HOPPIPÄÄ',
    bpm: 94,
    whine: [
      [
        [0, 76, 6],
        [6, 74, 2],
        [8, 72, 4],
        [12, 69, 4]
      ],
      [
        [0, 72, 6],
        [6, 71, 2],
        [8, 69, 8]
      ],
      [
        [0, 69, 6],
        [6, 72, 2],
        [8, 76, 4],
        [12, 74, 4]
      ],
      [
        [0, 71, 6],
        [6, 68, 2],
        [8, 64, 8]
      ]
    ],
    ch: [
      [57, 60, 64, 67],
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [52, 56, 59, 62]
    ],
    b: [33, 33, 29, 28]
  }
];
let rapSong = 0;
const RAP_FLOW = [
    [1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 0],
    [0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 0, 0],
    [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 0],
    [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 0]
  ],
  RAP_HOOK = [
    [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0]
  ];
let rapG = null,
  rapRhyme = 0;
function rapInit() {
  if (!rapG) {
    rapG = AC.createGain();
    rapG.gain.value = 0;
    rapG.connect(radIn);
  }
}
function rapSyl(t, f0, d, v, vol) {
  const o = AC.createOscillator(),
    gg = AC.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(f0 * 0.9, t + d);
  gg.gain.setValueAtTime(0, t);
  gg.gain.linearRampToValueAtTime(vol, t + 0.01);
  gg.gain.setValueAtTime(vol * 0.85, t + d * 0.7);
  gg.gain.linearRampToValueAtTime(0, t + d);
  for (const [fq, q, a] of [
    [v[0], 7, 1],
    [v[1], 10, 0.6]
  ]) {
    const bp = AC.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = fq;
    bp.Q.value = q;
    const ga = AC.createGain();
    ga.gain.value = a * 1.6;
    o.connect(bp);
    bp.connect(ga);
    ga.connect(gg);
  }
  gg.connect(rapG);
  o.start(t);
  o.stop(t + d + 0.02);
}
function rapStep(st, t0, sd) {
  const bar = (st >> 4) % 32,
    e = st & 15,
    sec = bar < 4 ? 'in' : bar < 16 ? 'v' : bar < 20 ? 'h' : bar < 28 ? 'v' : 'h',
    bi = bar % 4,
    t = t0 + (e & 1 ? sd * 0.16 : 0);
  /* drums */ const brk = sec == 'in' && bar < 2;
  if (!brk) {
    if (e == 0 || (e == 10 && bi % 2 == 0) || (e == 7 && bi % 2 == 1) || (e == 14 && bi == 3)) kick(t, 0.75, rapG);
    if (e == 4 || e == 12) {
      nzb(t, 0.14, 0.3, 'bandpass', 1800, rapG, 0.7);
      nt(190, t, 0.07, 0.12, 'triangle', rapG);
      if (e == 12 && bi == 3) nzb(t + sd * 2, 0.1, 0.15, 'bandpass', 2000, rapG, 0.7);
    }
    if (e % 2 == 0) nzb(t, 0.025, e % 4 == 2 ? 0.06 : 0.04, 'highpass', 7500, rapG);
    if (e == 14 && bi % 2) nzb(t, 0.18, 0.05, 'highpass', 6000, rapG);
  }
  if (Math.random() < 0.35) nzb(t0 + Math.random() * sd, 0.004, 0.05, 'highpass', 3000, rapG);
  /* the G-funk whine: a high sine that glides between notes of the bar's chord, in the hook and every other verse bar */
  const SW = RAPS[rapSong].whine;
  if (SW && (sec == 'h' || (sec == 'v' && bar % 2))) {
    const w = SW[bi].find(q => q[0] == e);
    if (w) {
      const o = nt(mF(w[1]), t, sd * w[2] * 0.95, 0.03, 'sine', rapG, 0.03),
        l = AC.createOscillator(),
        lg = AC.createGain();
      l.frequency.value = 5.5;
      lg.gain.value = 22;
      l.connect(lg);
      lg.connect(o.detune);
      o.frequency.setValueAtTime(mF(w[1] + 2), t);
      o.frequency.exponentialRampToValueAtTime(mF(w[1]), t + 0.08);
      l.start(t);
      l.stop(t + sd * w[2]);
    }
  }
  /* keys and sub bass */
  const ch = RAPS[rapSong].ch[bi];
  if (e == 0 || (e == 6 && bi < 2) || e == 11) {
    const L = e == 0 ? sd * 5.5 : sd * 2.5;
    for (const m of ch) {
      nt(mF(m), t, L, 0.03, 'sine', rapG, 0.01);
      nt(mF(m + 12), t, L * 0.6, 0.008, 'triangle', rapG, 0.01);
    }
  }
  if (!brk && (e == 0 || (e == 10 && bi % 2 == 0) || (e == 7 && bi % 2 == 1)))
    nt(mF(RAPS[rapSong].b[bi] + 12), t, sd * (e == 0 ? 5 : 3), 0.2, 'sine', rapG, 0.01);
  if (sec == 'in' && bar == 3 && e >= 8 && e % 2 == 0) {
    /* scratch */ const s = AC.createBufferSource();
    s.buffer = noiseBuf;
    const f = AC.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 4;
    f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(e % 4 ? 2600 : 300, t + sd * 0.9);
    const gg = AC.createGain();
    gg.gain.setValueAtTime(0.25, t);
    gg.gain.linearRampToValueAtTime(0, t + sd * 0.9);
    s.connect(f);
    f.connect(gg);
    gg.connect(rapG);
    s.start(t);
    s.stop(t + sd);
  }
  /* vocals */
  if (sec == 'v') {
    const F = RAP_FLOW[(bar * 3 + (bar >> 2)) % 4];
    if (e == 0 && bi % 2 == 0) rapRhyme = (Math.random() * VOW.length) | 0;
    if (F[e]) {
      let n = 1;
      while (e + n < 16 && !F[e + n] && n < 2) n++;
      const end = !F.slice(e + 1).some(x => x),
        acc = e % 4 == 0 || end,
        v = end ? VOW[rapRhyme] : VOW[(Math.random() * VOW.length) | 0];
      if (Math.random() < 0.4) nzb(t, 0.03, 0.1, 'highpass', 3500, rapG, 1.2);
      rapSyl(
        t,
        (acc ? 131 : 110) * (1 + (Math.random() - 0.5) * 0.02),
        sd * n * (end ? 1.1 : 0.85),
        v,
        acc ? 0.5 : 0.4
      );
    }
  } else if (sec == 'h') {
    const H = RAP_HOOK[bar % 2],
      k = H.slice(0, e + 1).filter(x => x).length - 1;
    if (H[e]) {
      const v = VOW[[2, 4, 0, 2, 0, 2][k % 6]];
      for (const [f, vo] of [
        [165, 0.5],
        [131, 0.35],
        [330, 0.15]
      ])
        rapSyl(t, f, sd * 1.6, v, vo);
      nzb(t, 0.04, 0.12, 'highpass', 3500, rapG, 1.2);
    }
  }
}
/* ---- music buses: everything plays through acG, straight to the speakers or through the garage radio band ---- */
let acG = null,
  acBass = null,
  acDly = null,
  acLast = null,
  psNow = null;
function initAcid() {
  acG = AC.createGain();
  acG.gain.value = 0; /* split: straight to the speakers (race, title) or through the garage radio band */
  acMain = AC.createGain();
  acRad = AC.createGain();
  acRad.gain.value = 0;
  acG.connect(acMain);
  acMain.connect(musBus);
  acG.connect(acRad);
  acRad.connect(radIn);
  const ws = AC.createWaveShaper(),
    cv = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = i / 512 - 1;
    cv[i] = Math.tanh(x * 2.6);
  }
  ws.curve = cv;
  const bg = AC.createGain();
  bg.gain.value = 0.55;
  ws.connect(bg);
  bg.connect(acG);
  acBass = ws;
  acDly = AC.createDelay(1);
  acDly.delayTime.value = (60 / 136) * 0.75;
  const fb = AC.createGain();
  fb.gain.value = 0.38;
  const dl = AC.createBiquadFilter();
  dl.type = 'lowpass';
  dl.frequency.value = 2400;
  const wet = AC.createGain();
  wet.gain.value = 0.45;
  acDly.connect(dl);
  dl.connect(fb);
  fb.connect(acDly);
  dl.connect(wet);
  wet.connect(acG);
}
function acNote(m, t0, dur, acc, slide, cut, hard) {
  const o = AC.createOscillator(),
    f = AC.createBiquadFilter(),
    gg = AC.createGain(),
    fq = mF(m);
  o.type = hard ? 'square' : 'sawtooth';
  if (slide && acLast) {
    o.frequency.setValueAtTime(acLast, t0);
    o.frequency.exponentialRampToValueAtTime(fq, t0 + 0.06);
  } else o.frequency.setValueAtTime(fq, t0);
  acLast = fq;
  f.type = 'lowpass';
  f.Q.value = acc ? 17 : 12;
  const pk = Math.min(9000, cut * (acc ? 4.2 : 2.6));
  f.frequency.setValueAtTime(pk, t0);
  f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.7), t0 + (acc ? 0.22 : 0.14));
  const v = (acc ? 0.2 : 0.13) * (hard ? 0.7 : 1);
  gg.gain.setValueAtTime(0, t0);
  gg.gain.linearRampToValueAtTime(v, t0 + 0.004);
  gg.gain.setValueAtTime(v, t0 + dur * 0.8);
  gg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + (slide ? 0.04 : 0.01));
  o.connect(f);
  f.connect(gg);
  gg.connect(acBass);
  o.start(t0);
  o.stop(t0 + dur + 0.08);
}
/* reese: two detuned saws, slow filter wobble, long notes */
function reese(m, t0, dur, cut) {
  const f = AC.createBiquadFilter(),
    gg = AC.createGain();
  f.type = 'lowpass';
  f.Q.value = 3;
  f.frequency.setValueAtTime(cut * 0.6, t0);
  f.frequency.linearRampToValueAtTime(cut * 1.5, t0 + dur * 0.5);
  f.frequency.linearRampToValueAtTime(cut * 0.7, t0 + dur);
  gg.gain.setValueAtTime(0, t0);
  gg.gain.linearRampToValueAtTime(0.16, t0 + 0.02);
  gg.gain.setValueAtTime(0.16, t0 + dur * 0.85);
  gg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.05);
  for (const d of [-14, 14]) {
    const o = AC.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = mF(m);
    o.detune.value = d;
    o.connect(f);
    o.start(t0);
    o.stop(t0 + dur + 0.1);
  }
  const sb = AC.createOscillator(),
    sg = AC.createGain();
  sb.type = 'sine';
  sb.frequency.value = mF(m - 12);
  sg.gain.setValueAtTime(0, t0);
  sg.gain.linearRampToValueAtTime(0.18, t0 + 0.02);
  sg.gain.setValueAtTime(0.18, t0 + dur * 0.85);
  sg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.05);
  sb.connect(sg);
  sg.connect(acG);
  sb.start(t0);
  sb.stop(t0 + dur + 0.1);
  f.connect(gg);
  gg.connect(acG);
}
/* hoover: detuned saws dropping in pitch */
function hoover(m, t0) {
  for (const d of [-20, 0, 20]) {
    const o = AC.createOscillator(),
      gg = AC.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(mF(m + 7), t0);
    o.frequency.exponentialRampToValueAtTime(mF(m), t0 + 0.35);
    o.detune.value = d;
    gg.gain.setValueAtTime(0, t0);
    gg.gain.linearRampToValueAtTime(0.035, t0 + 0.03);
    gg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
    o.connect(gg);
    gg.connect(acG);
    gg.connect(acDly);
    o.start(t0);
    o.stop(t0 + 1.5);
  }
}
function acSnare(t0, v) {
  nzb(t0, 0.16, 0.3 * v, 'bandpass', 1800, acG, 0.7);
  nzb(t0, 0.06, 0.18 * v, 'highpass', 5000, acG);
  nt(200, t0, 0.07, 0.12 * v, 'triangle', acG);
}
/* ---- title theme: "SISU RALLY", 140 BPM in A minor, Am-F-C-G.
   4-bar intro (pads + snare roll), A: the hook, B: the hook an octave up with stabs and arp, then a 4-bar breakdown and back to A ---- */
const TH_BPM = 140,
  TH_ROOT = [45, 41, 48, 43],
  TH_CH = [
    [57, 60, 64],
    [53, 57, 60],
    [55, 60, 64],
    [55, 59, 62]
  ],
  /* melody per bar: [step, midi note, length in 16ths] */
  TH_A = [
    [
      [0, 69, 2],
      [2, 72, 2],
      [4, 76, 6],
      [10, 74, 2],
      [12, 72, 2],
      [14, 74, 2]
    ],
    [
      [0, 72, 6],
      [6, 69, 2],
      [8, 72, 4],
      [12, 77, 4]
    ],
    [
      [0, 76, 6],
      [6, 72, 2],
      [8, 67, 4],
      [12, 72, 4]
    ],
    [
      [0, 74, 8],
      [8, 71, 4],
      [12, 74, 2],
      [14, 79, 2]
    ],
    [
      [0, 69, 2],
      [2, 72, 2],
      [4, 76, 6],
      [10, 74, 2],
      [12, 72, 2],
      [14, 74, 2]
    ],
    [
      [0, 72, 6],
      [6, 69, 2],
      [8, 72, 4],
      [12, 77, 4]
    ],
    [
      [0, 76, 6],
      [6, 79, 2],
      [8, 84, 4],
      [12, 83, 4]
    ],
    [
      [0, 79, 6],
      [6, 77, 2],
      [8, 76, 8]
    ]
  ],
  TH_B = [
    [
      [0, 81, 4],
      [4, 79, 2],
      [6, 76, 2],
      [8, 79, 8]
    ],
    [
      [0, 77, 4],
      [4, 76, 2],
      [6, 72, 2],
      [8, 77, 8]
    ],
    [
      [0, 76, 4],
      [4, 79, 4],
      [8, 84, 8]
    ],
    [
      [0, 83, 6],
      [6, 79, 2],
      [8, 74, 4],
      [12, 71, 4]
    ]
  ],
  TH = { root: TH_ROOT, ch: TH_CH, A: TH_A, B: TH_B };
