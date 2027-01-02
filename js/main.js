/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Main loop, input, audio, fades. */
const K = {};
const prefGet = (k, d) => {
    try {
      const v = localStorage.getItem(k);
      return v == null ? d : v == '1';
    } catch (e) {
      return d;
    }
  },
  prefSet = (k, v) => {
    lsSet(k, v ? '1' : '0');
  };
let MX = -1,
  MY = -1,
  HOT = [],
  mDrag = false,
  mLastX = 0,
  lastInput = 'key',
  radioOn = prefGet('sisurally_radio', true),
  musicOn = prefGet('sisurally_music', true),
  raceMusic = prefGet('sisurally_racemusic2', false);
function hot(x, y, w, h, o) {
  o = o || {};
  o.x = x;
  o.y = y;
  o.w = w;
  o.h = h;
  HOT.push(o);
  return MX >= x && MX <= x + w && MY >= y && MY <= y + h;
}
function hotAt(x, y) {
  for (let i = HOT.length - 1; i >= 0; i--) {
    const h = HOT[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}
let raspG = null,
  raspF = null,
  raspLfo = null,
  raspAM = null,
  harshG = null,
  whO = null,
  whG = null,
  tbO = null,
  tbG = null,
  tbHG = null,
  outG = null,
  musBus = null,
  echoIn = null,
  tEng = null,
  tEngG = null,
  nextRing = 0,
  AC = null,
  master,
  eng,
  eng2,
  eng3,
  engSh,
  lastGear = 0,
  engCut = 0,
  engF,
  engG,
  skG,
  windG,
  humG,
  musG,
  radG,
  radHiss,
  noiseBuf,
  muted = (() => {
    try {
      return localStorage.getItem('sunrise_mute') == '1';
    } catch (e) {
      return false;
    }
  })(),
  fade = null,
  nextChord = 0,
  chordI = 0,
  nextCrow = 0,
  mGenre = '',
  mNext = 0,
  mStep = 0;
function initAudio() {
  if (AC) {
    if (AC.state == 'suspended') AC.resume().catch(() => {});
    return;
  }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    /* outG: the master volume; master: engine and effects; musBus: music and the garage radio */ outG =
      AC.createGain();
    outG.connect(AC.destination);
    master = AC.createGain();
    master.connect(outG);
    musBus = AC.createGain();
    musBus.connect(outG);
    applyVol();
    engF = AC.createBiquadFilter();
    engF.type = 'lowpass';
    engF.frequency.value = 560;
    engF.Q.value = 2.5;
    engG = AC.createGain();
    engG.gain.value = 0;
    engF.connect(engG);
    engG.connect(master);
    /* tunnel echo: a short slap-back with feedback, fed by the engine and the tyres */
    echoIn = AC.createGain();
    echoIn.gain.value = 0;
    {
      const ed = AC.createDelay(1),
        fb = AC.createGain(),
        lp = AC.createBiquadFilter();
      ed.delayTime.value = 0.12;
      fb.gain.value = 0.42;
      lp.type = 'lowpass';
      lp.frequency.value = 1600;
      echoIn.connect(ed);
      ed.connect(lp);
      lp.connect(fb);
      fb.connect(ed);
      lp.connect(master);
      engG.connect(echoIn);
    }
    engSh = AC.createWaveShaper();
    {
      const cv = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        const x = i / 512 - 1;
        cv[i] = Math.tanh(x * 3.2);
      }
      engSh.curve = cv;
    }
    engSh.connect(engF);
    eng3 = AC.createOscillator();
    eng3.type = 'sawtooth';
    eng3.frequency.value = 60;
    const g3 = AC.createGain();
    g3.gain.value = 0.28;
    eng3.connect(g3);
    g3.connect(engSh);
    eng3.start();
    eng = AC.createOscillator();
    eng.type = 'sawtooth';
    eng.frequency.value = 40;
    eng.connect(engSh);
    eng.start();
    eng2 = AC.createOscillator();
    eng2.type = 'square';
    eng2.frequency.value = 20;
    const g2 = AC.createGain();
    g2.gain.value = 0.4;
    g2.gain.value = 0.7;
    eng2.connect(g2);
    g2.connect(engSh);
    eng2.start();
    const buf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate),
      dd = buf.getChannelData(0);
    for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1;
    const nz = AC.createBufferSource();
    nz.buffer = buf;
    nz.loop = true;
    const bp = AC.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    bp.Q.value = 0.6;
    skG = AC.createGain();
    skG.gain.value = 0;
    nz.connect(bp);
    bp.connect(skG);
    skG.connect(master);
    skG.connect(echoIn);
    const lp = AC.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 360;
    windG = AC.createGain();
    windG.gain.value = 0.04;
    nz.connect(lp);
    lp.connect(windG);
    windG.connect(master);
    nz.start();
    /* the rally car's voice on top of the engine: a raspy exhaust (noise pulsed at the firing rate), a buzzing top end from the
    saturated engine, the straight-cut gearbox whining, and the turbo spooling up with a whistle and a hiss */
    {
      raspG = AC.createGain();
      raspG.gain.value = 0;
      const rb = AC.createBiquadFilter();
      rb.type = 'bandpass';
      rb.frequency.value = 1700;
      rb.Q.value = 0.9;
      raspF = rb;
      const rs = AC.createBufferSource();
      rs.buffer = buf;
      rs.loop = true;
      rs.connect(rb);
      rb.connect(raspG);
      raspLfo = AC.createOscillator();
      raspLfo.type = 'square';
      raspLfo.frequency.value = 40;
      raspAM = AC.createGain();
      raspAM.gain.value = 0;
      raspLfo.connect(raspAM);
      raspAM.connect(raspG.gain);
      raspLfo.start();
      rs.start();
      raspG.connect(master);
      raspG.connect(echoIn);
      const hp = AC.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 650;
      const pk = AC.createBiquadFilter();
      pk.type = 'peaking';
      pk.frequency.value = 2300;
      pk.Q.value = 1.4;
      pk.gain.value = 9;
      harshG = AC.createGain();
      harshG.gain.value = 0;
      engSh.connect(hp);
      hp.connect(pk);
      pk.connect(harshG);
      harshG.connect(master);
      harshG.connect(echoIn);
      whO = AC.createOscillator();
      whO.type = 'triangle';
      whO.frequency.value = 400;
      whG = AC.createGain();
      whG.gain.value = 0;
      whO.connect(whG);
      whG.connect(master);
      whO.start();
      tbO = AC.createOscillator();
      tbO.type = 'sine';
      tbO.frequency.value = 3000;
      tbG = AC.createGain();
      tbG.gain.value = 0;
      tbO.connect(tbG);
      tbG.connect(master);
      tbO.start();
      const th = AC.createBiquadFilter();
      th.type = 'bandpass';
      th.frequency.value = 5200;
      th.Q.value = 0.8;
      const ts = AC.createBufferSource();
      ts.buffer = buf;
      ts.loop = true;
      tbHG = AC.createGain();
      tbHG.gain.value = 0;
      ts.connect(th);
      th.connect(tbHG);
      tbHG.connect(master);
      ts.start(0.7);
    }
    const hum = AC.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 100;
    humG = AC.createGain();
    humG.gain.value = 0;
    hum.connect(humG);
    humG.connect(master);
    hum.start();
    musG = AC.createGain();
    musG.gain.value = 0;
    const mf = AC.createBiquadFilter();
    mf.type = 'lowpass';
    mf.frequency.value = 1500;
    musG.connect(mf);
    mf.connect(musBus);
    noiseBuf = buf;
    radG = AC.createGain();
    radG.gain.value = 0;
    const rh = AC.createBiquadFilter();
    rh.type = 'highpass';
    rh.frequency.value = 320;
    const rl = AC.createBiquadFilter();
    rl.type = 'lowpass';
    rl.frequency.value = 2700;
    radG.connect(rh);
    rh.connect(rl);
    rl.connect(musBus);
    radIn = rh;
    const hs = AC.createBufferSource();
    hs.buffer = buf;
    hs.loop = true;
    const hb = AC.createBiquadFilter();
    hb.type = 'highpass';
    hb.frequency.value = 3200;
    radHiss = AC.createGain();
    radHiss.gain.value = 0;
    hs.connect(hb);
    hb.connect(radHiss);
    radHiss.connect(musBus);
    hs.start();
  } catch (e) {
    AC = null;
  }
}
/* calm generative music: slow Am7 - Fmaj7 - Cmaj7 - G pads with a sparse pentatonic melody */
const CHORDS = [
    [220, 261.6, 329.6, 392],
    [174.6, 220, 261.6, 329.6],
    [130.8, 196, 261.6, 329.6],
    [196, 246.9, 293.7, 392]
  ],
  PENT = [440, 523.3, 587.3, 659.3, 784, 880];
function tone(f, t0, dur, vol, type, dest) {
  const o = AC.createOscillator(),
    gg = AC.createGain();
  o.type = type;
  o.frequency.value = f;
  gg.gain.setValueAtTime(0, t0);
  gg.gain.linearRampToValueAtTime(vol, t0 + Math.min(1.2, dur * 0.3));
  gg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(gg);
  gg.connect(dest);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}
/* ---- music engine: calm pads (title), radio schlager (garage), light rock (racing) ---- */
const mF = m => 440 * Math.pow(2, (m - 69) / 12);
function nt(f, t0, dur, vol, type, dest, att, det) {
  const o = AC.createOscillator(),
    gg = AC.createGain();
  o.type = type;
  o.frequency.value = f;
  if (det) o.detune.value = det;
  gg.gain.setValueAtTime(0, t0);
  gg.gain.linearRampToValueAtTime(vol, t0 + (att || 0.01));
  gg.gain.setValueAtTime(vol, t0 + Math.max(att || 0.01, dur * 0.55));
  gg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(gg);
  gg.connect(dest);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
  return o;
}
function nzb(t0, dur, vol, type, freq, dest, q) {
  const sN = AC.createBufferSource();
  sN.buffer = noiseBuf;
  const f = AC.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  if (q) f.Q.value = q;
  const gg = AC.createGain();
  gg.gain.setValueAtTime(vol, t0);
  gg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  sN.connect(f);
  f.connect(gg);
  gg.connect(dest);
  sN.start(t0, Math.random() * 1.5);
  sN.stop(t0 + dur + 0.02);
}
function kick(t0, v, dest) {
  const o = AC.createOscillator(),
    gg = AC.createGain();
  o.frequency.setValueAtTime(130, t0);
  o.frequency.exponentialRampToValueAtTime(42, t0 + 0.13);
  gg.gain.setValueAtTime(v, t0);
  gg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
  o.connect(gg);
  gg.connect(dest);
  o.start(t0);
  o.stop(t0 + 0.24);
}
let rTalk = false,
  radIn = null,
  acMain = null,
  acRad = null,
  talkBus = null,
  rCh = 0,
  rReset = false;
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
/* ---- PASIRADIO: real tunes that are free to use (public domain: classical pieces, marches, folk songs, shanties,
   fiddle tunes, ragtime and early jazz whose writers died long ago), written out from the old scores and played in
   their own style, not remixed. One engine plays them all: a style gives the accompaniment, an instrument the tune.
   A song: n name (s a shorter one for small displays), by who wrote it, sty style, bpm, per steps (16ths) per bar,
   bt steps per beat, ld lead and ld2 second instrument, ch chords (cpb per bar), mel [midi, length in 16ths] (0 = rest),
   oct lifts the tune, accel speeds the song up towards its end, race plays it in races, win on the results screen.
   Form: two bars of intro, the tune played several times (lead, second instrument, both in harmony), a two-bar
   break in the middle, one bar of ending. HOPPIPÄÄ and JUNPUTUS are the station's own tracks; HOPPIPÄÄ is, played by rapStep. */
const PD = [
  {
    n: 'THE BLUE DANUBE',
    by: 'J. STRAUSS II 1866',
    sty: 'waltz',
    bpm: 170,
    per: 12,
    ld: 'str',
    ld2: 'flute',
    comp: 'pluck',
    /* four-bar phrases: D F# A, the long note, then the two high notes on beat three and the next downbeat; the next phrase's pick-up ends each one */
    ch: ['D', 'D', 'D', 'D', 'D', 'D', 'A7', 'A7', 'A7', 'A7', 'A7', 'A7', 'A7', 'A7', 'A7', 'D', 'D', 'D', 'D', 'D'],
    mel: [
      [62, 4],
      [66, 4],
      [69, 4],
      [69, 8],
      [81, 4],
      [81, 8],
      [78, 4],
      [78, 8],
      [62, 4],
      [62, 4],
      [66, 4],
      [69, 4],
      [69, 8],
      [81, 4],
      [81, 8],
      [79, 4],
      [79, 8],
      [61, 4],
      [61, 4],
      [64, 4],
      [71, 4],
      [71, 8],
      [83, 4],
      [83, 8],
      [79, 4],
      [79, 8],
      [61, 4],
      [61, 4],
      [64, 4],
      [71, 4],
      [71, 8],
      [83, 4],
      [83, 8],
      [78, 4],
      [78, 8],
      [62, 4],
      [62, 4],
      [66, 4],
      [69, 4],
      [74, 8],
      [86, 4],
      [86, 8],
      [81, 4],
      [81, 8],
      [62, 4]
    ]
  },
  {
    n: 'OH! SUSANNA',
    by: 'S. FOSTER 1848',
    sty: 'polka',
    bpm: 132,
    per: 16,
    ld: 'banjo',
    ld2: 'fiddle',
    comp: 'banjo',
    race: 1,
    ch: ['C', 'C', 'G', 'C', 'C', 'F', 'C', 'C', 'C'],
    mel: [
      [0, 12],
      [72, 2],
      [74, 2],
      [76, 2],
      [79, 2],
      [79, 3],
      [81, 1],
      [79, 2],
      [76, 2],
      [72, 3],
      [74, 1],
      [76, 2],
      [76, 2],
      [74, 2],
      [72, 2],
      [74, 4],
      [72, 2],
      [74, 2],
      [76, 2],
      [79, 2],
      [79, 3],
      [81, 1],
      [79, 2],
      [76, 2],
      [72, 3],
      [74, 1],
      [76, 2],
      [76, 2],
      [74, 2],
      [74, 2],
      [72, 8],
      [77, 4],
      [77, 2],
      [81, 4],
      [81, 6],
      [79, 4],
      [79, 2],
      [76, 2],
      [72, 4],
      [74, 4],
      [76, 2],
      [79, 2],
      [79, 3],
      [81, 1],
      [79, 2],
      [76, 2],
      [72, 3],
      [74, 1],
      [76, 2],
      [76, 2],
      [74, 2],
      [74, 2],
      [72, 8]
    ]
  },
  {
    n: 'CAN-CAN',
    by: 'J. OFFENBACH 1858',
    sty: 'humppa',
    bpm: 168,
    per: 16,
    ld: 'trp',
    ld2: 'acc',
    comp: 'acc',
    race: 1,
    win: 1,
    ch: ['C', 'C', 'G7', 'C', 'C', 'C', 'G7', 'C'],
    mel: [
      [72, 8],
      [74, 2],
      [77, 2],
      [76, 2],
      [74, 2],
      [79, 4],
      [79, 4],
      [79, 2],
      [81, 2],
      [76, 2],
      [77, 2],
      [74, 4],
      [74, 4],
      [74, 2],
      [77, 2],
      [76, 2],
      [74, 2],
      [72, 2],
      [84, 2],
      [83, 2],
      [81, 2],
      [79, 2],
      [77, 2],
      [76, 2],
      [74, 2],
      [72, 8],
      [74, 2],
      [77, 2],
      [76, 2],
      [74, 2],
      [79, 4],
      [79, 4],
      [79, 2],
      [81, 2],
      [76, 2],
      [77, 2],
      [74, 4],
      [74, 4],
      [74, 2],
      [77, 2],
      [76, 2],
      [74, 2],
      [72, 2],
      [79, 2],
      [74, 2],
      [76, 2],
      [72, 8]
    ]
  },
  {
    n: 'CLEMENTINE',
    by: 'TRADITIONAL 1884',
    sty: 'waltz',
    bpm: 150,
    per: 12,
    ld: 'acc',
    ld2: 'whist',
    comp: 'acc',
    ch: ['C', 'C', 'C', 'C', 'G', 'G', 'G7', 'C', 'G7', 'C'],
    mel: [
      [0, 8],
      [72, 3],
      [72, 1],
      [72, 6],
      [67, 2],
      [76, 3],
      [76, 1],
      [76, 6],
      [72, 2],
      [72, 3],
      [76, 1],
      [79, 6],
      [79, 2],
      [77, 2],
      [76, 2],
      [74, 12],
      [0, 8],
      [74, 3],
      [76, 1],
      [77, 6],
      [77, 2],
      [76, 3],
      [74, 1],
      [76, 6],
      [72, 2],
      [72, 3],
      [76, 1],
      [74, 6],
      [67, 2],
      [71, 3],
      [74, 1],
      [72, 12]
    ]
  },
  {
    n: 'ODE TO JOY',
    by: 'L. VAN BEETHOVEN 1824',
    sty: 'orch',
    bpm: 112,
    per: 16,
    ld: 'str',
    ld2: 'brass',
    win: 1,
    ch: ['C', 'G', 'C', 'G', 'C', 'G', 'C', 'C', 'G', 'C', 'G', 'G', 'C', 'G', 'C', 'C'],
    mel: [
      [76, 4],
      [76, 4],
      [77, 4],
      [79, 4],
      [79, 4],
      [77, 4],
      [76, 4],
      [74, 4],
      [72, 4],
      [72, 4],
      [74, 4],
      [76, 4],
      [76, 6],
      [74, 2],
      [74, 8],
      [76, 4],
      [76, 4],
      [77, 4],
      [79, 4],
      [79, 4],
      [77, 4],
      [76, 4],
      [74, 4],
      [72, 4],
      [72, 4],
      [74, 4],
      [76, 4],
      [74, 6],
      [72, 2],
      [72, 8],
      [74, 4],
      [74, 4],
      [76, 4],
      [72, 4],
      [74, 4],
      [76, 2],
      [77, 2],
      [76, 4],
      [72, 4],
      [74, 4],
      [76, 2],
      [77, 2],
      [76, 4],
      [74, 4],
      [72, 4],
      [74, 4],
      [67, 8],
      [76, 4],
      [76, 4],
      [77, 4],
      [79, 4],
      [79, 4],
      [77, 4],
      [76, 4],
      [74, 4],
      [72, 4],
      [72, 4],
      [74, 4],
      [76, 4],
      [74, 6],
      [72, 2],
      [72, 8]
    ]
  },
  {
    n: 'SPRING',
    by: 'A. VIVALDI 1725',
    sty: 'baroque',
    bpm: 120,
    per: 16,
    cpb: 2,
    ld: 'fiddle',
    ld2: 'str',
    race: 1,
    /* each phrase is played twice (loud, then the echo), and the quick B A leads into the next one; the E at the end is the pick-up to the start */
    ch: ['E', 'E', 'E', 'E', 'E', 'B7', 'E', 'B7', 'E', 'E'],
    mel: [
      [68, 2],
      [68, 2],
      [68, 2],
      [66, 1],
      [64, 1],
      [71, 6],
      [71, 1],
      [69, 1],
      [68, 2],
      [68, 2],
      [68, 2],
      [66, 1],
      [64, 1],
      [71, 6],
      [71, 1],
      [69, 1],
      [68, 2],
      [69, 2],
      [71, 2],
      [69, 2],
      [68, 4],
      [66, 2],
      [71, 1],
      [69, 1],
      [68, 2],
      [69, 2],
      [71, 2],
      [69, 2],
      [68, 4],
      [66, 4],
      [64, 8],
      [0, 6],
      [64, 2]
    ]
  },
  {
    n: 'TOCCATA IN D MINOR',
    s: 'TOCCATA',
    by: 'J. S. BACH 1708',
    sty: 'hymn',
    bpm: 84,
    per: 16,
    ld: 'organ',
    ld2: 'organ',
    ch: ['Dm', 'A7', 'Dm', 'A7', 'Dm', 'A7', 'Dm', 'Dm'],
    mel: [
      [81, 1],
      [79, 1],
      [81, 6],
      [0, 8],
      [79, 1],
      [77, 1],
      [76, 1],
      [74, 1],
      [73, 4],
      [74, 8],
      [69, 1],
      [67, 1],
      [69, 6],
      [0, 8],
      [64, 2],
      [65, 2],
      [61, 4],
      [62, 8],
      [57, 1],
      [55, 1],
      [57, 6],
      [0, 8],
      [55, 1],
      [53, 1],
      [52, 1],
      [50, 1],
      [49, 4],
      [50, 8],
      [50, 2],
      [53, 2],
      [57, 2],
      [62, 2],
      [65, 2],
      [69, 2],
      [74, 2],
      [77, 2],
      [76, 4],
      [73, 4],
      [74, 8]
    ]
  },
  {
    n: 'SWAN LAKE',
    by: 'P. TCHAIKOVSKY 1876',
    sty: 'orch',
    bpm: 84,
    per: 16,
    ld: 'clar',
    ld2: 'str',
    ch: ['Bm', 'D', 'G', 'Bm'],
    mel: [
      [78, 8],
      [71, 2],
      [73, 2],
      [74, 2],
      [76, 2],
      [78, 6],
      [74, 2],
      [78, 6],
      [74, 2],
      [78, 6],
      [71, 2],
      [74, 2],
      [71, 2],
      [67, 2],
      [74, 2],
      [71, 16]
    ]
  },
  {
    n: 'EINE KLEINE NACHTMUSIK',
    s: 'NACHTMUSIK',
    by: 'W. A. MOZART 1787',
    sty: 'baroque',
    bpm: 130,
    per: 16,
    ld: 'str',
    ld2: 'fiddle',
    oct: 12,
    race: 1,
    win: 1,
    ch: ['G', 'G', 'D7', 'D7', 'G', 'G', 'D7', 'G'],
    mel: [
      [67, 4],
      [0, 2],
      [62, 2],
      [67, 4],
      [0, 2],
      [62, 2],
      [67, 2],
      [62, 2],
      [67, 2],
      [71, 2],
      [74, 8],
      [72, 4],
      [0, 2],
      [69, 2],
      [72, 4],
      [0, 2],
      [69, 2],
      [72, 2],
      [69, 2],
      [66, 2],
      [69, 2],
      [62, 8],
      [67, 4],
      [0, 2],
      [62, 2],
      [67, 4],
      [0, 2],
      [62, 2],
      [67, 2],
      [62, 2],
      [67, 2],
      [71, 2],
      [74, 8],
      [72, 4],
      [0, 2],
      [69, 2],
      [72, 4],
      [0, 2],
      [69, 2],
      [72, 2],
      [69, 2],
      [66, 2],
      [69, 2],
      [67, 8]
    ]
  },
  {
    n: 'TURKISH MARCH',
    by: 'W. A. MOZART 1783',
    sty: 'piano',
    bpm: 120,
    per: 16,
    ld: 'pno',
    ld2: 'pno',
    race: 1,
    win: 1,
    /* two 2/4 bars to a step-bar: the B A G# A run is the pick-up at the end, so C falls on the downbeat */
    ch: ['Am', 'Am', 'Em', 'Em'],
    mel: [
      [72, 2],
      [0, 2],
      [74, 1],
      [72, 1],
      [71, 1],
      [72, 1],
      [76, 2],
      [0, 2],
      [77, 1],
      [76, 1],
      [75, 1],
      [76, 1],
      [83, 1],
      [81, 1],
      [80, 1],
      [81, 1],
      [83, 1],
      [81, 1],
      [80, 1],
      [81, 1],
      [84, 4],
      [81, 2],
      [84, 2],
      [83, 2],
      [81, 2],
      [79, 2],
      [81, 2],
      [83, 2],
      [81, 2],
      [79, 2],
      [81, 2],
      [83, 2],
      [81, 2],
      [79, 2],
      [78, 2],
      [76, 4],
      [71, 1],
      [69, 1],
      [68, 1],
      [69, 1]
    ]
  },
  {
    n: 'FUR ELISE',
    by: 'L. VAN BEETHOVEN 1810',
    sty: 'piano',
    bpm: 84,
    per: 12,
    bt: 6,
    cpb: 2,
    ld: 'pno',
    ld2: 'pno',
    lh: [0, 1, 1, 1, 0, 1, 1, 1],
    ch: ['Am', 'Am', 'E', 'Am', 'Am', 'Am', 'E', 'Am'],
    mel: [
      [88, 1],
      [87, 1],
      [88, 1],
      [83, 1],
      [86, 1],
      [84, 1],
      [81, 2],
      [0, 1],
      [72, 1],
      [76, 1],
      [81, 1],
      [83, 2],
      [0, 1],
      [76, 1],
      [80, 1],
      [83, 1],
      [84, 2],
      [0, 1],
      [76, 1],
      [88, 1],
      [87, 1],
      [88, 1],
      [87, 1],
      [88, 1],
      [83, 1],
      [86, 1],
      [84, 1],
      [81, 2],
      [0, 1],
      [72, 1],
      [76, 1],
      [81, 1],
      [83, 2],
      [0, 1],
      [76, 1],
      [84, 1],
      [83, 1],
      [81, 4],
      [88, 1],
      [87, 1]
    ]
  },
  {
    n: 'IN THE HALL OF THE MOUNTAIN KING',
    s: 'MOUNTAIN KING',
    by: 'E. GRIEG 1875',
    sty: 'orch',
    bpm: 104,
    accel: 0.75,
    per: 16,
    ld: 'clar',
    ld2: 'str',
    oct: -12,
    race: 1,
    ch: ['Am', 'E', 'Am', 'C'],
    mel: [
      [69, 2],
      [71, 2],
      [72, 2],
      [74, 2],
      [76, 2],
      [72, 2],
      [76, 4],
      [75, 2],
      [71, 2],
      [75, 4],
      [74, 2],
      [70, 2],
      [74, 4],
      [69, 2],
      [71, 2],
      [72, 2],
      [74, 2],
      [76, 2],
      [72, 2],
      [76, 2],
      [81, 2],
      [79, 2],
      [76, 2],
      [72, 2],
      [76, 2],
      [79, 8]
    ]
  },
  {
    n: 'TOREADOR',
    by: 'G. BIZET 1875',
    sty: 'march',
    bpm: 116,
    per: 16,
    ld: 'brass',
    ld2: 'trp',
    race: 1,
    /* the refrain as it stands in the Prelude to Carmen (Schirmer score, Mutopia Project): two bars of 2/4 in each bar here */
    cpb: 2,
    ch: ['F', 'F', 'F', 'F', 'Gm7', 'F', 'G7', 'C'],
    mel: [
      [72, 4],
      [74, 3],
      [72, 1],
      [69, 4],
      [69, 4],
      [69, 3],
      [67, 1],
      [69, 3],
      [70, 1],
      [69, 4],
      [65, 4],
      [70, 4],
      [67, 3],
      [72, 1],
      [69, 4],
      [65, 4],
      [65, 4],
      [62, 3],
      [67, 1],
      [60, 8]
    ]
  },
  {
    n: 'AMAZING GRACE',
    by: 'TRADITIONAL 1835',
    sty: 'pipes',
    bpm: 110,
    per: 12,
    ld: 'pipes',
    ld2: 'pipes',
    ch: ['G', 'G', 'G', 'C', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'G', 'G', 'G', 'D', 'G'],
    mel: [
      [0, 8],
      [62, 4],
      [67, 8],
      [71, 2],
      [67, 2],
      [71, 8],
      [69, 4],
      [67, 8],
      [64, 4],
      [62, 8],
      [62, 4],
      [67, 8],
      [71, 2],
      [67, 2],
      [71, 8],
      [69, 4],
      [74, 12],
      [74, 8],
      [71, 2],
      [74, 2],
      [71, 8],
      [67, 4],
      [62, 8],
      [64, 4],
      [67, 8],
      [64, 2],
      [62, 2],
      [62, 8],
      [62, 4],
      [67, 8],
      [71, 2],
      [67, 2],
      [71, 8],
      [69, 4],
      [67, 12]
    ]
  },
  {
    n: 'WHEN THE SAINTS GO MARCHING IN',
    s: 'THE SAINTS',
    by: 'TRADITIONAL',
    sty: 'dixie',
    bpm: 180,
    per: 16,
    ld: 'trp',
    ld2: 'clar',
    race: 1,
    win: 1,
    ch: ['C', 'C', 'C', 'C', 'C', 'C', 'C', 'G', 'C', 'C7', 'C', 'F', 'C', 'C', 'G', 'C'],
    mel: [
      [0, 4],
      [72, 4],
      [76, 4],
      [77, 4],
      [79, 16],
      [0, 4],
      [72, 4],
      [76, 4],
      [77, 4],
      [79, 16],
      [0, 4],
      [72, 4],
      [76, 4],
      [77, 4],
      [79, 8],
      [76, 8],
      [72, 8],
      [76, 8],
      [74, 16],
      [0, 4],
      [76, 4],
      [76, 4],
      [74, 4],
      [72, 12],
      [72, 4],
      [76, 8],
      [79, 8],
      [79, 4],
      [77, 12],
      [0, 4],
      [76, 4],
      [77, 4],
      [79, 4],
      [76, 8],
      [72, 8],
      [74, 16],
      [72, 16]
    ]
  },
  {
    n: 'JINGLE BELLS',
    by: 'J. PIERPONT 1857',
    sty: 'polka',
    bells: 1,
    bpm: 150,
    per: 16,
    ld: 'clar',
    ld2: 'glock',
    comp: 'pno',
    race: 1,
    ch: ['C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'],
    mel: [
      [76, 4],
      [76, 4],
      [76, 8],
      [76, 4],
      [76, 4],
      [76, 8],
      [76, 4],
      [79, 4],
      [72, 6],
      [74, 2],
      [76, 16],
      [77, 4],
      [77, 4],
      [77, 6],
      [77, 2],
      [77, 4],
      [76, 4],
      [76, 4],
      [76, 2],
      [76, 2],
      [76, 4],
      [74, 4],
      [74, 4],
      [76, 4],
      [74, 8],
      [79, 8],
      [76, 4],
      [76, 4],
      [76, 8],
      [76, 4],
      [76, 4],
      [76, 8],
      [76, 4],
      [79, 4],
      [72, 6],
      [74, 2],
      [76, 16],
      [77, 4],
      [77, 4],
      [77, 6],
      [77, 2],
      [77, 4],
      [76, 4],
      [76, 4],
      [76, 2],
      [76, 2],
      [79, 4],
      [79, 4],
      [77, 4],
      [74, 4],
      [72, 16]
    ]
  },
  { n: 'SISU RALLY THEME', s: 'SISU RALLY', own: 'theme', bpm: TH_BPM, per: 16, len: 24 * 16 },
  { n: 'HOPPIPÄÄ', own: 'rap', bpm: 94, per: 16, len: 512 },
  /* recordings (RECORDINGS): len is the file's length in steps, rounded up to whole bars so that the ending rings out
     (69.2 s is 402 steps at 87 BPM, 62.1 s is 538 steps at 130 BPM). gain: the level of the other songs on the radio */
  { n: 'LYREBIRD-DNB-1', own: 'track', track: 'replay', gain: 0.45, bpm: 87, per: 16, len: 26 * 16 },
  { n: 'LYREBIRD-HOUSERALLY-1', own: 'track', track: 'stage', gain: 0.4, bpm: 130, per: 16, len: 34 * 16 },
  {
    n: 'AVE MARIA',
    by: 'J. S. BACH 1722 / C. GOUNOD 1859',
    own: 'ave',
    bpm: 118,
    per: 16,
    len: 1300,
    rit: [1224, 0.62]
  },
  {
    n: 'GREENSLEEVES',
    by: 'TRADITIONAL 1580',
    sty: 'classic',
    bpm: 120,
    per: 12,
    ld: 'flute',
    ld2: 'str',
    ch: ['Am', 'Am', 'C', 'G', 'Em', 'Am', 'E', 'E', 'Am', 'Am', 'C', 'G', 'Em', 'Am', 'E', 'Am'],
    mel: [
      [0, 8],
      [69, 4],
      [72, 8],
      [74, 4],
      [76, 6],
      [77, 2],
      [76, 4],
      [74, 8],
      [71, 4],
      [67, 6],
      [69, 2],
      [71, 4],
      [72, 8],
      [69, 4],
      [69, 6],
      [68, 2],
      [69, 4],
      [71, 8],
      [68, 4],
      [64, 8],
      [69, 4],
      [72, 8],
      [74, 4],
      [76, 6],
      [77, 2],
      [76, 4],
      [74, 8],
      [71, 4],
      [67, 6],
      [69, 2],
      [71, 4],
      [72, 6],
      [71, 2],
      [69, 4],
      [68, 6],
      [66, 2],
      [68, 4],
      [69, 12]
    ]
  },
  {
    n: 'CANON IN D',
    by: 'J. PACHELBEL 1680',
    sty: 'baroque',
    bpm: 72,
    per: 16,
    cpb: 2,
    ld: 'fiddle',
    ld2: 'str',
    ch: ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A', 'D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A'],
    mel: [
      [78, 8],
      [76, 8],
      [74, 8],
      [73, 8],
      [71, 8],
      [69, 8],
      [71, 8],
      [73, 8],
      [74, 4],
      [73, 4],
      [71, 4],
      [69, 4],
      [67, 4],
      [66, 4],
      [67, 4],
      [64, 4],
      [74, 4],
      [78, 4],
      [81, 4],
      [79, 4],
      [78, 4],
      [74, 4],
      [78, 4],
      [76, 4]
    ]
  },
  {
    n: 'MORNING MOOD',
    by: 'E. GRIEG 1875',
    sty: 'classic',
    bpm: 110,
    per: 12,
    ld: 'flute',
    ld2: 'str',
    ch: ['C', 'C', 'Am', 'C'],
    mel: [
      [79, 2],
      [76, 2],
      [74, 2],
      [72, 2],
      [74, 2],
      [76, 2],
      [79, 2],
      [76, 2],
      [74, 2],
      [72, 2],
      [74, 2],
      [76, 2],
      [79, 2],
      [76, 2],
      [79, 2],
      [81, 2],
      [76, 2],
      [81, 2],
      [79, 2],
      [76, 2],
      [74, 2],
      [72, 6]
    ]
  },
  {
    n: 'THE ENTERTAINER',
    s: 'ENTERTAINER',
    by: 'S. JOPLIN 1902',
    sty: 'rag',
    bpm: 80,
    per: 16,
    cpb: 2,
    ld: 'pno',
    ld2: 'glock',
    /* two 2/4 bars to a step-bar: the long C is held to the second beat, a sixteenth rest, then the run in from the upbeat */
    ch: ['C', 'C', 'G7', 'C', 'C', 'C', 'D7', 'G7'],
    mel: [
      [76, 1],
      [84, 2],
      [76, 1],
      [84, 2],
      [76, 1],
      [84, 5],
      [0, 1],
      [84, 1],
      [86, 1],
      [87, 1],
      [88, 1],
      [84, 1],
      [86, 1],
      [88, 2],
      [83, 1],
      [86, 2],
      [84, 4],
      [0, 2],
      [74, 1],
      [75, 1],
      [76, 1],
      [84, 2],
      [76, 1],
      [84, 2],
      [76, 1],
      [84, 5],
      [0, 1],
      [81, 1],
      [79, 1],
      [78, 1],
      [81, 1],
      [84, 1],
      [88, 2],
      [86, 1],
      [84, 1],
      [81, 1],
      [86, 5],
      [0, 2],
      [74, 1],
      [75, 1]
    ]
  },
  {
    n: 'GYMNOPEDIE NO. 1',
    s: 'GYMNOPEDIE',
    keep: 1,
    by: 'E. SATIE 1888',
    sty: 'ballad',
    bpm: 72,
    per: 12,
    ld: 'pno',
    ld2: 'flute',
    ch: ['Gmaj7', 'Dmaj7', 'Gmaj7', 'Dmaj7', 'Gmaj7', 'Dmaj7', 'Gmaj7', 'Dmaj7', 'Gmaj7', 'Dmaj7', 'Gmaj7', 'Dmaj7'],
    mel: [
      [0, 4],
      [78, 4],
      [81, 4],
      [79, 4],
      [78, 4],
      [73, 4],
      [71, 4],
      [73, 4],
      [74, 4],
      [69, 12],
      [66, 12],
      [66, 12],
      [0, 4],
      [78, 4],
      [81, 4],
      [79, 4],
      [78, 4],
      [73, 4],
      [71, 4],
      [73, 4],
      [74, 4],
      [69, 12],
      [66, 12],
      [66, 12]
    ]
  },
  {
    n: 'DRUNKEN SAILOR',
    by: 'SEA SHANTY, TRADITIONAL',
    sty: 'shanty',
    bpm: 150,
    per: 16,
    cpb: 2,
    ld: 'fiddle',
    ld2: 'acc',
    race: 1,
    win: 1,
    ch: ['Dm', 'Dm', 'C', 'C', 'Dm', 'Dm', 'C', 'Dm', 'Dm', 'Dm', 'C', 'C', 'Dm', 'Dm', 'C', 'Dm'],
    mel: [
      [69, 2],
      [69, 1],
      [69, 1],
      [69, 2],
      [69, 1],
      [69, 1],
      [69, 2],
      [62, 2],
      [65, 2],
      [69, 2],
      [67, 2],
      [67, 1],
      [67, 1],
      [67, 2],
      [67, 1],
      [67, 1],
      [67, 2],
      [60, 2],
      [64, 2],
      [67, 2],
      [69, 2],
      [69, 1],
      [69, 1],
      [69, 2],
      [69, 1],
      [69, 1],
      [69, 2],
      [71, 2],
      [72, 2],
      [74, 2],
      [72, 4],
      [69, 2],
      [67, 2],
      [64, 4],
      [62, 4],
      [69, 6],
      [69, 2],
      [69, 2],
      [62, 2],
      [65, 2],
      [69, 2],
      [67, 6],
      [67, 2],
      [67, 2],
      [60, 2],
      [64, 2],
      [67, 2],
      [69, 6],
      [69, 2],
      [69, 2],
      [71, 2],
      [72, 2],
      [74, 2],
      [72, 4],
      [69, 2],
      [67, 2],
      [64, 4],
      [62, 4]
    ]
  },
  {
    n: 'IEVAN POLKKA',
    by: 'FINNISH FOLK TUNE',
    sty: 'polka',
    bpm: 150,
    per: 16,
    cpb: 2,
    ld: 'acc',
    ld2: 'fiddle',
    comp: 'acc',
    race: 1,
    win: 1,
    ch: ['Am', 'Am', 'Am', 'Am', 'Am', 'Am', 'E', 'Am', 'C', 'G', 'Am', 'Am', 'C', 'G', 'E', 'Am'],
    mel: [
      [64, 2],
      [69, 2],
      [69, 2],
      [71, 2],
      [72, 2],
      [69, 2],
      [69, 2],
      [71, 2],
      [72, 2],
      [71, 2],
      [72, 2],
      [74, 2],
      [76, 4],
      [69, 4],
      [64, 2],
      [69, 2],
      [69, 2],
      [71, 2],
      [72, 2],
      [69, 2],
      [69, 2],
      [71, 2],
      [72, 2],
      [71, 2],
      [69, 2],
      [68, 2],
      [69, 8],
      [76, 2],
      [76, 2],
      [76, 2],
      [74, 2],
      [72, 2],
      [72, 2],
      [72, 2],
      [71, 2],
      [69, 2],
      [71, 2],
      [72, 2],
      [74, 2],
      [76, 8],
      [76, 2],
      [76, 2],
      [76, 2],
      [74, 2],
      [72, 2],
      [72, 2],
      [71, 2],
      [72, 2],
      [74, 2],
      [72, 2],
      [71, 2],
      [68, 2],
      [69, 8]
    ]
  },
  {
    n: 'SÄKKIJÄRVEN POLKKA',
    s: 'SÄKKIJÄRVI',
    by: 'FINNISH FOLK TUNE',
    sty: 'polka',
    bpm: 152,
    per: 16,
    cpb: 2,
    ld: 'acc',
    ld2: 'clar',
    comp: 'acc',
    race: 1,
    ch: ['Am', 'Am', 'E', 'Am', 'Am', 'Am', 'Dm', 'Am', 'C', 'G', 'F', 'Am', 'E', 'E', 'E', 'Am'],
    mel: [
      [76, 2],
      [69, 2],
      [69, 2],
      [69, 2],
      [69, 2],
      [68, 2],
      [69, 2],
      [71, 2],
      [72, 2],
      [71, 2],
      [69, 2],
      [68, 2],
      [69, 4],
      [64, 4],
      [76, 2],
      [69, 2],
      [69, 2],
      [69, 2],
      [69, 2],
      [68, 2],
      [69, 2],
      [71, 2],
      [72, 2],
      [74, 2],
      [72, 2],
      [71, 2],
      [69, 8],
      [72, 2],
      [72, 2],
      [71, 2],
      [72, 2],
      [74, 2],
      [74, 2],
      [72, 2],
      [74, 2],
      [76, 2],
      [77, 2],
      [76, 2],
      [74, 2],
      [72, 4],
      [69, 4],
      [71, 2],
      [71, 2],
      [69, 2],
      [71, 2],
      [72, 2],
      [71, 2],
      [69, 2],
      [68, 2],
      [69, 2],
      [71, 2],
      [69, 2],
      [68, 2],
      [69, 8]
    ]
  },
  {
    n: 'JUNPUTUS',
    by: 'PASIRADIO',
    sty: 'techno',
    bpm: 132,
    per: 16,
    ld: 'syn',
    ld2: 'syn',
    race: 1,
    ch: ['Am', 'Am', 'F', 'G'],
    mel: [
      [69, 1],
      [0, 1],
      [72, 1],
      [69, 1],
      [0, 1],
      [76, 1],
      [69, 1],
      [0, 1],
      [74, 2],
      [72, 1],
      [0, 1],
      [69, 2],
      [67, 2],
      [69, 1],
      [0, 1],
      [72, 1],
      [69, 1],
      [0, 1],
      [76, 1],
      [69, 1],
      [0, 1],
      [74, 2],
      [72, 1],
      [0, 1],
      [69, 2],
      [67, 2],
      [69, 1],
      [0, 1],
      [72, 1],
      [69, 1],
      [0, 1],
      [77, 1],
      [69, 1],
      [0, 1],
      [76, 2],
      [72, 1],
      [0, 1],
      [69, 2],
      [72, 2],
      [71, 1],
      [0, 1],
      [74, 1],
      [71, 1],
      [0, 1],
      [79, 1],
      [71, 1],
      [0, 1],
      [76, 4],
      [74, 4]
    ]
  },
  {
    n: 'THE WELLERMAN',
    s: 'WELLERMAN',
    by: 'SEA SHANTY, TRADITIONAL',
    sty: 'shanty',
    bpm: 104,
    per: 16,
    cpb: 2,
    ld: 'fiddle',
    ld2: 'acc',
    race: 1,
    ch: ['Am', 'Am', 'Dm', 'Dm', 'Am', 'C', 'E', 'Am', 'F', 'Am', 'Dm', 'Dm', 'F', 'Am', 'E', 'Am'],
    mel: [
      [69, 2],
      [69, 2],
      [69, 2],
      [69, 2],
      [72, 2],
      [76, 2],
      [76, 4],
      [77, 2],
      [77, 2],
      [74, 2],
      [74, 2],
      [77, 2],
      [81, 2],
      [81, 4],
      [76, 2],
      [76, 2],
      [76, 2],
      [74, 2],
      [72, 2],
      [74, 2],
      [76, 4],
      [76, 2],
      [74, 2],
      [72, 2],
      [71, 2],
      [69, 8],
      [81, 4],
      [79, 2],
      [77, 2],
      [76, 4],
      [72, 4],
      [74, 2],
      [74, 2],
      [77, 2],
      [77, 2],
      [81, 2],
      [81, 2],
      [81, 4],
      [81, 4],
      [79, 2],
      [77, 2],
      [76, 4],
      [72, 4],
      [76, 2],
      [74, 2],
      [72, 2],
      [71, 2],
      [69, 8]
    ]
  },
  {
    n: 'IRISH WASHERWOMAN',
    s: 'WASHERWOMAN',
    by: 'IRISH JIG, TRADITIONAL',
    sty: 'reel',
    bpm: 166,
    per: 12,
    bt: 6,
    ld: 'fiddle',
    ld2: 'whist',
    race: 1,
    ch: ['G', 'G', 'Am', 'D', 'G', 'G', 'D', 'G'],
    mel: [
      [71, 2],
      [67, 2],
      [67, 2],
      [62, 2],
      [67, 2],
      [67, 2],
      [71, 2],
      [67, 2],
      [71, 2],
      [74, 2],
      [72, 2],
      [71, 2],
      [72, 2],
      [69, 2],
      [69, 2],
      [64, 2],
      [69, 2],
      [69, 2],
      [72, 2],
      [69, 2],
      [72, 2],
      [76, 2],
      [74, 2],
      [72, 2],
      [71, 2],
      [67, 2],
      [67, 2],
      [62, 2],
      [67, 2],
      [67, 2],
      [71, 2],
      [67, 2],
      [71, 2],
      [74, 2],
      [72, 2],
      [71, 2],
      [72, 2],
      [71, 2],
      [72, 2],
      [69, 2],
      [74, 2],
      [72, 2],
      [71, 2],
      [67, 2],
      [67, 2],
      [67, 6]
    ]
  },
  {
    n: 'YANKEE DOODLE',
    by: 'TRADITIONAL 1775',
    sty: 'march',
    bpm: 120,
    per: 16,
    cpb: 2,
    ld: 'flute',
    ld2: 'brass',
    oct: 12,
    race: 1,
    ch: ['C', 'C', 'C', 'G', 'C', 'F', 'G', 'C', 'F', 'C', 'G7', 'C', 'F', 'C', 'G', 'C'],
    mel: [
      [72, 2],
      [72, 2],
      [74, 2],
      [76, 2],
      [72, 2],
      [76, 2],
      [74, 2],
      [67, 2],
      [72, 2],
      [72, 2],
      [74, 2],
      [76, 2],
      [72, 4],
      [71, 4],
      [72, 2],
      [72, 2],
      [74, 2],
      [76, 2],
      [77, 2],
      [76, 2],
      [74, 2],
      [72, 2],
      [71, 2],
      [67, 2],
      [69, 2],
      [71, 2],
      [72, 4],
      [72, 4],
      [69, 3],
      [71, 1],
      [69, 2],
      [67, 2],
      [69, 2],
      [71, 2],
      [72, 4],
      [67, 3],
      [69, 1],
      [67, 2],
      [65, 2],
      [64, 4],
      [67, 4],
      [69, 3],
      [71, 1],
      [69, 2],
      [67, 2],
      [69, 2],
      [71, 2],
      [72, 2],
      [69, 2],
      [67, 2],
      [72, 2],
      [71, 2],
      [74, 2],
      [72, 8]
    ]
  }
];
/* chords by name: root and type to MIDI notes around middle C, and the bass root an octave or two below */
const PC = {
    C: 0,
    'C#': 1,
    Db: 1,
    D: 2,
    'D#': 3,
    Eb: 3,
    E: 4,
    F: 5,
    'F#': 6,
    Gb: 6,
    G: 7,
    'G#': 8,
    Ab: 8,
    A: 9,
    'A#': 10,
    Bb: 10,
    B: 11
  },
  CQ = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6] };
function chd(s) {
  const r = s[1] == '#' || s[1] == 'b' ? s.slice(0, 2) : s[0],
    q = s.slice(r.length),
    p = PC[r];
  return {
    r: 40 + ((p - 4 + 12) % 12),
    t: CQ[q].map(i => 55 + ((((p + i - 55) % 12) + 12) % 12)).sort((a, b) => a - b)
  };
}
for (const S of PD) {
  if (S.own) continue;
  S.bt = S.bt || 4;
  S.cpb = S.cpb || 1;
  S.C = S.ch.map(chd);
  let u = 0;
  S.M = {};
  for (const [m, l] of S.mel) {
    if (m) S.M[u] = [m, l];
    u += l;
  }
  S.B = Math.round(u / S.per);
  S.P = Math.max(3, Math.ceil(32 / S.B));
  S.len = (2 + S.P * S.B + 2 + 1) * S.per;
}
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
/* the third voice each style adds on top of the tune */
const LD3 = {
    waltz: 'glock',
    polka: 'whist',
    orch: 'flute',
    baroque: 'flute',
    march: 'glock',
    shanty: 'whist',
    reel: 'flute',
    classic: 'glock',
    dixie: 'trp',
    humppa: 'clar'
  },
  NOPAD = { hymn: 1, pipes: 1, techno: 1, piano: 1, rag: 1, ballad: 1 };
/* ---- recorded songs: the only music that comes from files. They are loaded when first needed, and until then
   (or if the file cannot be had at all) the game plays its own synthesised music instead ---- */
const RECORDINGS = {
  /* gain: the level outside the radio. The stage list is quieter: it opens from the garage, where the radio is quiet */
  replay: { file: 'audio/lyrebird-dnb-1.mp3', gain: 0.3 },
  stage: { file: 'audio/lyrebird-houserally-1.mp3', gain: 0.13 }
};
/* the recording playing now: { src, out, at }, where at is the audio clock's time at the start of the song */
let trackNow = null;
async function trackLoad(T) {
  if (T.state) return;
  T.state = 'loading';
  try {
    const r = await fetch(T.file);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    T.buf = await AC.decodeAudioData(await r.arrayBuffer());
    T.state = 'ready';
  } catch (e) {
    T.state = 'failed';
    console.warn('Could not load ' + T.file, e);
  }
}
/* plays T from pos seconds into the song at time t0; does nothing when a recording is playing already */
function trackPlay(T, t0, { pos, gain, loop = false }) {
  if (trackNow || T.state != 'ready') return;
  /* late, for example after the tab was hidden: join the song where it would be by now */
  const start = Math.max(t0, AC.currentTime),
    late = pos + start - t0,
    offset = loop ? late % T.buf.duration : late;
  if (offset >= T.buf.duration) return;
  const src = AC.createBufferSource(),
    out = AC.createGain();
  src.buffer = T.buf;
  src.loop = loop;
  out.gain.value = gain;
  src.connect(out);
  out.connect(acG);
  src.start(start, offset);
  const playing = { src, out, at: start - offset };
  src.onended = () => {
    out.disconnect();
    if (trackNow == playing) trackNow = null;
  };
  trackNow = playing;
}
/* a short fade instead of a click; returns how far into the song it was */
function trackStop() {
  if (!trackNow) return 0;
  const { src, out, at } = trackNow,
    t = AC.currentTime;
  out.gain.setTargetAtTime(0, t, 0.06);
  src.stop(t + 0.4);
  trackNow = null;
  return Math.max(0, t - at);
}
/* where the looping song of a screen goes on from after a break */
let loopPos = 0;
function loopTick(T, t) {
  if (!trackNow) trackPlay(T, t, { pos: loopPos, gain: T.gain, loop: true });
}
/* a recording waits while something else is heard. On the radio its place is kept by the song's own steps instead */
function trackPause() {
  if (trackNow) loopPos = trackStop();
}
/* the game's clock stands still in a hidden tab, so nothing else would stop a recording there */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) trackPause();
});
/* the radio plays every song in random order, never the same twice in a row, and skips a recording not loaded yet */
function pdNext() {
  const skip = i => i == pdSong || (PD[i].own == 'track' && RECORDINGS[PD[i].track].state != 'ready');
  let j = shufNext(pdQ.i, PD.length);
  while (skip(j)) j = shufNext(j, PD.length);
  pdQ.i = j;
  pdStart(j);
}
function thLead(m, t0, dur, v) {
  const f = AC.createBiquadFilter(),
    gg = AC.createGain();
  f.type = 'lowpass';
  f.Q.value = 4;
  f.frequency.setValueAtTime(4200, t0);
  f.frequency.exponentialRampToValueAtTime(1600, t0 + dur + 0.05);
  gg.gain.setValueAtTime(0, t0);
  gg.gain.linearRampToValueAtTime(v, t0 + 0.01);
  gg.gain.setValueAtTime(v * 0.8, t0 + dur * 0.85);
  gg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.12);
  for (const d of [-9, 9]) {
    const o = AC.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = mF(m);
    o.detune.value = d;
    /* a little vibrato on long notes */ if (dur > 0.3) {
      const l = AC.createOscillator(),
        lg = AC.createGain();
      l.frequency.value = 5.5;
      lg.gain.setValueAtTime(0, t0);
      lg.gain.linearRampToValueAtTime(14, t0 + dur);
      l.connect(lg);
      lg.connect(o.detune);
      l.start(t0);
      l.stop(t0 + dur + 0.15);
    }
    o.connect(f);
    o.start(t0);
    o.stop(t0 + dur + 0.15);
  }
  const sq = AC.createOscillator(),
    sg = AC.createGain();
  sq.type = 'square';
  sq.frequency.value = mF(m - 12);
  sg.gain.value = 0.35;
  sq.connect(sg);
  sg.connect(f);
  sq.start(t0);
  sq.stop(t0 + dur + 0.15);
  f.connect(gg);
  gg.connect(acG);
  gg.connect(acDly);
}
function themeStep(st, t0, sd, T) {
  T = T || TH;
  if (st >= 24 * 16) st = 4 * 16 + ((st - 4 * 16) % (20 * 16));
  const bar = st >> 4,
    e = st & 15,
    ci = bar % 4,
    R0 = T.root[ci],
    CH = T.ch[ci],
    intro = bar < 4,
    sec = bar < 12 ? 'A' : bar < 20 ? 'B' : 'D';
  if (intro) {
    if (e == 0) for (const q of CH) nt(mF(q), t0, sd * 16, 0.02, 'sawtooth', acG, 0.5, (Math.random() - 0.5) * 16);
    if (e == 0) nt(mF(R0), t0, sd * 15, 0.08, 'triangle', acG, 0.3);
    if (bar >= 2 && e % 4 == 0) nzb(t0, 0.03, 0.02 + bar * 0.01, 'highpass', 8000, acG);
    if (bar == 3 && (e % 2 == 0 || e >= 8)) acSnare(t0, 0.25 + e * 0.04);
    if (bar == 3 && e == 0) hoover(R0 + 12, t0);
    return;
  }
  if (sec == 'D') {
    if (e == 0) {
      for (const q of CH) {
        nt(mF(q + 12), t0, sd * 16, 0.018, 'sawtooth', acG, 0.4, -12);
        nt(mF(q + 12), t0, sd * 16, 0.018, 'sawtooth', acG, 0.4, 12);
      }
      nt(mF(R0 - 12), t0, sd * 15, 0.1, 'sine', acG, 0.2);
    }
    const m = T.A[ci].find(n => n[0] == e);
    if (m && bar < 23) thLead(m[1], t0, sd * m[2] * 0.95, 0.022);
    if (e % 4 == 0) nzb(t0, 0.04, 0.03, 'highpass', 9000, acG);
    if (bar == 23 && e >= 4 && (e % 2 == 0 || e >= 12)) acSnare(t0, 0.3 + e * 0.04);
    return;
  }
  /* drums: big beat */
  if (e == 0 || e == 8 || (e == 10 && bar % 2) || (e == 14 && bar % 4 == 3)) kick(t0, 0.62, acG);
  if (e == 4 || e == 12) acSnare(t0, 1);
  if (e == 15 && bar % 2) acSnare(t0, 0.3);
  nzb(t0, 0.025, e % 4 == 2 ? 0.075 : 0.035, 'highpass', 8500, acG);
  if (e == 6 || e == 14) nzb(t0, 0.14, 0.05, 'highpass', 7000, acG);
  if (e == 0 && ci == 0) nzb(t0, 0.9, 0.06, 'highpass', 5000, acG);
  /* driving octave bass in 16ths */
  if (e % 2 == 0 || sec == 'B')
    acNote(R0 + (e % 4 == 2 ? 12 : 0), t0, sd * 0.55, e % 8 == 0, 0, sec == 'B' ? 700 : 450);
  /* lead */
  const L = sec == 'A' ? T.A[(bar - 4) % 8] : T.B[ci],
    m = L.find(n => n[0] == e);
  if (m) thLead(m[1], t0, sd * m[2] * 0.95, sec == 'B' ? 0.03 : 0.034);
  if (sec == 'B') {
    if (e == 3 || e == 6 || e == 11)
      for (const q of CH) {
        nt(mF(q), t0, sd * 1.1, 0.022, 'square', acG, 0.003, (Math.random() - 0.5) * 10);
        nt(mF(q), t0, sd * 1.1, 0.016, 'square', acDly, 0.003, 8);
      }
    if (e % 2 == 1) nt(mF(CH[(st >> 1) % 3] + 24), t0, sd * 0.7, 0.012, 'triangle', acDly, 0.003);
    if (bar == 12 && e == 0) hoover(R0 + 12, t0);
  }
}
/* ---- garage radio: several stations, one click tunes to the next ---- */
/* race music: the songs of the fast stations shuffled, none twice before all have played */
let raceQ = [];
function raceNext() {
  if (!raceQ.length) {
    raceQ = PD.map((S, i) => i).filter(i => PD[i].race);
    for (let i = raceQ.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [raceQ[i], raceQ[j]] = [raceQ[j], raceQ[i]];
    }
  }
  pdStart(raceQ.shift());
}
/* the cheerful ones, for the results screen */
const WIN_SONGS = PD.map((S, i) => i).filter(i => PD[i].win);
const RCH = [{ n: 'PASIRADIO 107.0 MHZ', k: 'pasi' }];
function radioBpm() {
  return pdS().bpm;
}
function radioNow() {
  const C = RCH[rCh],
    ad = adOn();
  if (ad) return C.n + '\n' + (ad.dj ? '' : 'AD: ') + ad.n;
  return C.n + '\n' + (pdS().s || pdS().n);
}
/* the radio blowing up: a bang, a crackle and a hiss */
function radioBoomSnd() {
  if (!AC) return;
  const t = AC.currentTime;
  kick(t, 1.4, master);
  nzb(t, 0.7, 0.5, 'lowpass', 500, master);
  nzb(t, 0.25, 0.3, 'bandpass', 2200, master, 0.6);
  for (let i = 0; i < 9; i++) nzb(t + 0.1 + Math.random() * 0.9, 0.015, 0.15, 'highpass', 3500, master);
  nzb(t + 0.3, 2.5, 0.05, 'highpass', 5000, master);
}
/* a burst of static as the dial turns */
function radioStatic() {
  if (!AC || !radIn) return;
  const t = AC.currentTime;
  nzb(t, 0.32, 0.3, 'bandpass', 2200, radIn, 0.4);
  for (let i = 0; i < 5; i++) nzb(t + Math.random() * 0.3, 0.01, 0.2, 'highpass', 3000, radIn);
}
/* stations play their songs in random order: never the same song twice in a row, and tuning in starts on a random one */
function shufNext(i, n) {
  return n < 2 ? 0 : i == null ? (Math.random() * n) | 0 : (i + 1 + ((Math.random() * (n - 1)) | 0)) % n;
}
function radioTune() {
  adStop();
  pdNext();
}
/* talk radio: two hosts chatting in made-up syllables, now and then a station jingle */
function talkPhrase(t, base, n, dest) {
  dest = dest || talkBus;
  const hi = base > 150 ? 1.15 : 1;
  for (let i = 0; i < n; i++) {
    const v = VOW[(Math.random() * VOW.length) | 0],
      d = 0.07 + Math.random() * 0.08,
      f0 = base * (1 + 0.1 * Math.sin(i * 1.3) + (Math.random() - 0.5) * 0.08) * (i == n - 1 ? 0.88 : 1);
    if (Math.random() < 0.5) {
      nzb(t, 0.035, 0.12, Math.random() < 0.5 ? 'highpass' : 'bandpass', 2500 + Math.random() * 2500, dest, 1.2);
      t += 0.03;
    }
    const o = AC.createOscillator(),
      gg = AC.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * (i == n - 1 ? 0.8 : 0.95 + Math.random() * 0.1), t + d);
    gg.gain.setValueAtTime(0, t);
    gg.gain.linearRampToValueAtTime(0.5, t + 0.015);
    gg.gain.setValueAtTime(0.45, t + d * 0.7);
    gg.gain.linearRampToValueAtTime(0, t + d);
    for (const [fq, q, a] of [
      [v[0] * hi, 7, 1],
      [v[1] * hi, 10, 0.6]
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
    gg.connect(dest);
    o.start(t);
    o.stop(t + d + 0.02);
    t += d + (i % 4 == 3 ? 0.09 : 0.01);
  }
  return t;
}
/* ad breaks: now and then between songs a station plays its jingle, an advert or two (a jingle, an excited
   voice selling something, the jingle again) and its jingle once more. The firms are made up for the game. */
const ADS = [
  { n: "KAAPPINEN'S AUTOPARTS", j: [72, 76, 79, 84, 0, 79, 84], w: 'square', v: 150 },
  { n: 'AUTOJERMU USED CARS', j: [67, 67, 72, 72, 76, 74, 72], w: 'triangle', v: 112 },
  { n: 'SISU SAUNA STOVES', j: [60, 64, 67, 72, 0, 67, 72], w: 'sine', v: 100 },
  { n: 'MAKKARA-MAIJA GRILL', j: [76, 74, 72, 74, 76, 76, 76], w: 'square', v: 190 },
  { n: 'ROUTA WINTER TYRES', j: [64, 67, 71, 76, 74, 71, 76], w: 'sawtooth', v: 128 },
  { n: 'KAHVI-KALLE COFFEE', j: [72, 71, 69, 67, 69, 0, 72], w: 'triangle', v: 175 },
  { n: 'TIMBER-TAPIO SAWMILL', j: [55, 55, 60, 60, 64, 62, 60], w: 'sawtooth', v: 96 },
  { n: 'LAKESIDE LOTTO', j: [79, 84, 88, 91, 88, 0, 96], w: 'sine', v: 200 }
];
/* each station's own sting: four notes up its own chord */
const ST_JIN = { pasi: [67, 72, 76, 79] };
let adBus = null,
  adG = null,
  adNow = null,
  adEnd = 0,
  adLast = null;
function adStop() {
  adEnd = 0;
  adNow = null;
  if (adG) {
    try {
      adG.disconnect();
    } catch (e) {
      /* already disconnected */
    }
    adG = null;
  }
}
function adSting(k, s, w) {
  const J = ST_JIN[k] || ST_JIN.pasi;
  J.forEach((m, i) => {
    nt(mF(m), s + i * 0.1, i == 3 ? 0.5 : 0.12, 0.05, w || 'square', adG, 0.005);
    nt(mF(m + 12), s + i * 0.1, i == 3 ? 0.5 : 0.1, 0.015, 'sine', adG, 0.005);
  });
  nzb(s + 0.3, 0.6, 0.05, 'highpass', 6000, adG);
  return s + 0.95;
}
function adJingle(A, s) {
  const d = 0.14;
  A.j.forEach((m, i) => {
    if (!m) return;
    const L = i == A.j.length - 1 ? d * 3 : d * 0.85;
    nt(mF(m), s + i * d, L, 0.05, A.w, adG, 0.005);
    nt(mF(m - 12), s + i * d, L, 0.025, 'triangle', adG, 0.005);
  });
  kick(s, 0.25, adG);
  kick(s + d * 4, 0.25, adG);
  return s + A.j.length * d + d * 2.5;
}
function adBusInit() {
  if (!adBus) {
    adBus = AC.createGain();
    adBus.gain.value = 0;
    const sh = AC.createWaveShaper(),
      cv = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = i / 512 - 1;
      cv[i] = Math.tanh(x * 2.5);
    }
    sh.curve = cv;
    const o = AC.createGain();
    o.gain.value = 0.24;
    adBus.connect(sh);
    sh.connect(o);
    o.connect(radIn);
  }
}
function adStart(t, k) {
  if (!radIn) return t;
  adBusInit();
  adStop();
  adG = AC.createGain();
  adG.connect(adBus);
  let s = t + 0.3;
  s = adSting(k, s);
  const n = Math.random() < 0.4 ? 2 : 1,
    list = [];
  for (let i = 0; i < n; i++) {
    adLast = shufNext(adLast, ADS.length);
    list.push({ A: ADS[adLast], at: s });
    const A = ADS[adLast];
    s = adJingle(A, s);
    for (let p = 0; p < 2 + ((Math.random() * 2) | 0); p++)
      s = talkPhrase(s, A.v * (1 + (Math.random() - 0.5) * 0.06), 5 + ((Math.random() * 7) | 0), adG) + 0.12;
    s = adJingle(A, s + 0.1) + 0.2;
  }
  s = adSting(k, s);
  adNow = list;
  adEnd = s + 0.3;
  return adEnd;
}
/* the advert playing right now, for the radio's tooltip */
function adOn() {
  if (!adNow || !AC || AC.currentTime > adEnd) return null;
  let a = adNow[0].A;
  for (const x of adNow) if (AC.currentTime >= x.at) a = x.A;
  return a;
}
/* the host: a low male voice that talks between songs, as if telling what was played and what comes next */
function djStart(t) {
  if (!radIn) return t;
  adBusInit();
  adStop();
  adG = AC.createGain();
  adG.connect(adBus);
  let s = t + 0.4;
  for (let p = 0, n = 1 + ((Math.random() * 2) | 0); p < n; p++)
    s =
      talkPhrase(s, 78 * (1 + (Math.random() - 0.5) * 0.08), 4 + ((Math.random() * 6) | 0), adG) +
      0.18 +
      Math.random() * 0.25;
  adNow = [{ A: { n: 'PASI: NEXT, ' + (pdS().s || pdS().n), dj: 1 }, at: t }];
  adEnd = s + 0.4;
  return adEnd;
}
/* dead air: only the hiss, for a while */
function quietStart(t, len) {
  adStop();
  adNow = [{ A: { n: '...', dj: 1 }, at: t }];
  adEnd = t + len;
  return adEnd;
}
/* after a song: the host says a few words, now and then an ad break, sometimes nothing at all for a while */
function adMaybe(t, k) {
  const r = Math.random();
  if (r < 0.1) adStart(t, k);
  else if (r < 0.65) djStart(t);
  else {
    const e = quietStart(t, 20 + Math.random() * 40);
    if (Math.random() < 0.5) djStart(e);
  }
}
let wasInG = false;
/* the stage list and the start screen of a stage, and the drive out of the garage from there */
function inStageMenu() {
  return scr == 'events' || scr == 'loading' || (scr == 'depart' && mGenre == 'stage');
}
/* the screens with a recorded song of their own. Without the file they sound as if they had none */
function recordingGenre() {
  const k = scr == 'replay' ? 'replay' : inStageMenu() ? 'stage' : '';
  return k && RECORDINGS[k].state != 'failed' ? k : '';
}
/* every visit to the garage starts with the radio on, on a random music station: never on the talk station and never
   switched off - those happen only when the player tunes there by hand during the visit */
function garageRadioIn() {
  radioOn = true;
  rCh = 0;
  if (mGenre == 'radio') rReset = true;
}
function musicTick() {
  const t = AC.currentTime,
    inG = [
      'garage',
      'depart',
      'tune',
      'parts',
      'paint',
      'dealer',
      'notebook',
      'mag',
      'data',
      'events',
      'shelf',
      'stats',
      'finance',
      'records',
      'trophies',
      'sponsors',
      'world',
      'wrank',
      'lbname',
      'lbcode',
      'settings',
      'patch',
      'credits',
      'loading'
    ].includes(scr),
    genre =
      !musicOn || scr == 'lbname'
        ? 'none'
        : recordingGenre() ||
          (scr == 'race' || scr == 'replay'
            ? raceMusic
              ? 'ps1'
              : 'none'
            : scr == 'results'
              ? 'win'
              : scr == 'title'
                ? 'theme'
                : inG
                  ? radioOn
                    ? 'radio'
                    : 'none'
                  : 'calm');
  if (inG && !wasInG && musicOn) {
    wasInG = true;
    garageRadioIn();
    return;
  }
  wasInG = inG;
  if (genre == 'radio' && mGenre == 'radio' && rReset) {
    mNext = t + 0.15;
    mStep = 0;
    radioTune();
    if (rTalk) djStart(t + 0.25);
  }
  rReset = false;
  rTalk = 0;
  if (genre != mGenre) {
    adStop();
    trackStop();
    if (genre == 'radio') {
      for (const k in RECORDINGS) trackLoad(RECORDINGS[k]);
      radioTune();
    }
    if (RECORDINGS[genre]) {
      if (!acG) initAcid();
      trackLoad(RECORDINGS[genre]);
      loopPos = 0;
    }
    mGenre = genre;
    mNext = t + 0.15;
    mStep = 0;
    if (genre == 'ps1') raceNext();
    if (genre == 'theme') {
      if (!acG) initAcid();
      acDly.delayTime.setValueAtTime((60 / TH_BPM) * 0.75, t);
      psNow = { n: 'SISU RALLY THEME', f: fr };
    }
    /* after a race: a fanfare, then something cheerful while the results are up */ if (genre == 'win') {
      pdStart(WIN_SONGS[(Math.random() * WIN_SONGS.length) | 0]);
      if (typeof sfxFanfare == 'function') sfxFanfare();
    }
    nextChord = t + 0.15;
  }
  /* a fanfare is playing: every music bus fades out and nothing new is scheduled until it is over */
  /* the same while the garage phone rings and while the call is on: the music waits where it was */ const phone =
      scr == 'garage' && save && (callOpen || (save.callQ && save.callQ.length)),
    hush = typeof fanUntil != 'undefined' && t < fanUntil ? fanUntil : phone ? t + 0.1 : 0;
  if (hush) {
    for (const b of [acG, rapG, talkBus, adBus, musG]) if (b) b.gain.setTargetAtTime(0, t, 0.06);
    trackPause();
    mNext = Math.max(mNext, hush);
    nextChord = Math.max(nextChord, hush);
    return;
  }
  musG.gain.setTargetAtTime(genre == 'calm' ? 0.75 : 0, t, 0.5);
  const rk = genre == 'radio' ? RCH[rCh].k : '';
  /* the radio hisses only in the dead air, never under the songs: a steady hiss in the garage was tiring */ const dead =
    genre == 'radio' && adNow && adNow[0].A.n == '...' && t < adEnd;
  radHiss.gain.setTargetAtTime(dead ? 0.0012 : 0, t, 0.4);
  /* the station's own rap track plays on its own bus */ const own = rk && rk != 'talk' && pdS().own == 'rap';
  /* the garage radio plays in the background, about two thirds as loud as it used to */ if (talkBus)
    talkBus.gain.setTargetAtTime(rk == 'talk' ? 0.65 : 0, t, 0.2);
  if (adBus) adBus.gain.setTargetAtTime(rk ? 0.65 : 0, t, 0.2);
  if (rapG) rapG.gain.setTargetAtTime(own ? 0.13 : 0, t, 0.3);
  if (genre == 'ps1' && !acG) raceNext();
  if (acG) {
    const rad = !!rk && rk != 'talk' && !own,
      on = genre == 'ps1' || genre == 'theme' || genre == 'win' || !!RECORDINGS[genre] || rad;
    acG.gain.setTargetAtTime(
      genre == 'ps1' || genre == 'win'
        ? 0.6
        : rad
          ? 0.14
          : genre == 'theme' || RECORDINGS[genre]
            ? 0.85
            : on
              ? 0.45
              : 0,
      t,
      on ? 0.3 : 0.15
    );
    acMain.gain.setTargetAtTime(rad ? 0 : 1, t, 0.05);
    acRad.gain.setTargetAtTime(rad ? 1 : 0, t, 0.05);
  }
  if (genre == 'calm') return calmTick();
  if (RECORDINGS[genre]) return loopTick(RECORDINGS[genre], t);
  if (genre == 'none') return;
  while (mNext < t + 0.25) {
    if (rk && adEnd > mNext) {
      mNext = adEnd;
      break;
    }
    const sd = genre == 'theme' ? 60 / TH_BPM / 4 : 60 / pdBpm(mStep) / 4;
    if (genre == 'theme') themeStep(mStep, mNext, sd);
    else {
      pdStep(mStep, mNext, sd);
      if (mStep >= pdS().len - 1) {
        mStep = -1;
        if (genre == 'radio') {
          pdNext();
          adMaybe(mNext + sd, rk);
        } else if (genre == 'ps1') raceNext();
        else pdStart(WIN_SONGS[(Math.random() * WIN_SONGS.length) | 0]);
      }
    }
    mStep++;
    mNext += sd;
  }
}
function calmTick() {
  const t = AC.currentTime;
  if (t < nextChord - 0.15) return;
  const ch = CHORDS[chordI++ % 4],
    t0 = Math.max(t, nextChord);
  for (const f of ch) {
    tone(f * 0.5, t0, 5.4, 0.045, 'sine', musG);
    tone(f, t0, 5, 0.016, 'triangle', musG);
  }
  for (let i = 0; i < 4; i++)
    if (Math.random() < 0.55)
      tone(
        PENT[(Math.random() * PENT.length) | 0] * (Math.random() < 0.3 ? 0.5 : 1),
        t0 + i * 1.2 + Math.random() * 0.15,
        1.8,
        0.03,
        'sine',
        musG
      );
  nextChord = t0 + 4.8;
}
function crow(vol) {
  const t = AC.currentTime,
    n = 2 + ((Math.random() * 2) | 0),
    bp = AC.createBiquadFilter(),
    out = AC.createGain();
  bp.type = 'bandpass';
  bp.frequency.value = 1050;
  bp.Q.value = 2.2;
  out.gain.value = vol * (0.6 + Math.random() * 0.4);
  bp.connect(out);
  if (AC.createStereoPanner) {
    const pn = AC.createStereoPanner();
    pn.pan.value = Math.random() * 1.6 - 0.8;
    out.connect(pn);
    pn.connect(master);
  } else out.connect(master);
  for (let i = 0; i < n; i++) {
    const t0 = t + i * (0.36 + Math.random() * 0.12),
      o = AC.createOscillator(),
      gg = AC.createGain(),
      lfo = AC.createOscillator(),
      lg = AC.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(600 + Math.random() * 90, t0);
    o.frequency.linearRampToValueAtTime(420, t0 + 0.3);
    gg.gain.setValueAtTime(0, t0);
    gg.gain.linearRampToValueAtTime(0.14, t0 + 0.03);
    gg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
    lfo.frequency.value = 48 + Math.random() * 20;
    lg.gain.value = 0.07;
    lfo.connect(lg);
    lg.connect(gg.gain);
    o.connect(gg);
    gg.connect(bp);
    o.start(t0);
    o.stop(t0 + 0.34);
    lfo.start(t0);
    lfo.stop(t0 + 0.34);
  }
}
function bubble(v) {
  const t = AC.currentTime,
    o = AC.createOscillator(),
    gg = AC.createGain(),
    f = 130 + Math.random() * 190;
  o.type = 'sine';
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 2.3, t + 0.05);
  gg.gain.setValueAtTime(v, t);
  gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(gg);
  gg.connect(master);
  o.start(t);
  o.stop(t + 0.09);
}
/* phone ringtone: tinny monophonic 90s mobile beeps, an original little tune */
/* ringtones from the old brick phone: each new call picks a different one. These are the classical pieces
   that shipped in its tone list (public-domain melodies, written out from the original scores), played the way
   the phone did: one square-wave voice, short staccato notes. [midi, length in steps], 0 = rest */
const RINGS = [
  {
    n: 'GRANDE VALSE',
    st: 0.105,
    mel: [
      [88, 1],
      [86, 1],
      [78, 2],
      [80, 2],
      [85, 1],
      [83, 1],
      [74, 2],
      [76, 2],
      [83, 1],
      [81, 1],
      [73, 2],
      [76, 2],
      [81, 5]
    ]
  },
  {
    n: 'ELISE',
    st: 0.095,
    mel: [
      [88, 1],
      [87, 1],
      [88, 1],
      [87, 1],
      [88, 1],
      [83, 1],
      [86, 1],
      [84, 1],
      [81, 2],
      [0, 1],
      [72, 1],
      [76, 1],
      [81, 1],
      [83, 2],
      [0, 1],
      [76, 1],
      [80, 1],
      [83, 1],
      [84, 2],
      [0, 1],
      [76, 1],
      [88, 1],
      [87, 1],
      [88, 1],
      [87, 1],
      [88, 1],
      [83, 1],
      [86, 1],
      [84, 1],
      [81, 3]
    ]
  },
  {
    n: 'MOZART 40',
    st: 0.12,
    mel: [
      [87, 1],
      [86, 1],
      [86, 2],
      [87, 1],
      [86, 1],
      [86, 2],
      [87, 1],
      [86, 1],
      [86, 2],
      [94, 3],
      [0, 1],
      [94, 1],
      [93, 1],
      [91, 2],
      [91, 1],
      [89, 1],
      [87, 2],
      [87, 1],
      [86, 1],
      [84, 2],
      [84, 3]
    ]
  },
  {
    n: 'TURKISH MARCH',
    st: 0.08,
    mel: [
      [83, 1],
      [81, 1],
      [80, 1],
      [81, 1],
      [84, 3],
      [0, 1],
      [86, 1],
      [84, 1],
      [83, 1],
      [84, 1],
      [88, 3],
      [0, 1],
      [89, 1],
      [88, 1],
      [87, 1],
      [88, 1],
      [95, 1],
      [93, 1],
      [92, 1],
      [93, 1],
      [95, 1],
      [93, 1],
      [92, 1],
      [93, 1],
      [96, 4]
    ]
  },
  {
    n: 'TOREADOR',
    st: 0.06,
    mel: [
      [84, 4],
      [86, 3],
      [84, 1],
      [81, 4],
      [81, 4],
      [81, 3],
      [79, 1],
      [81, 3],
      [82, 1],
      [81, 4],
      [77, 4],
      [82, 4],
      [79, 3],
      [84, 1],
      [81, 4],
      [77, 4],
      [77, 4],
      [74, 3],
      [79, 1],
      [72, 8]
    ]
  },
  {
    n: 'WILLIAM TELL',
    st: 0.085,
    mel: [
      [83, 1],
      [83, 1],
      [83, 2],
      [83, 1],
      [83, 1],
      [83, 2],
      [83, 1],
      [83, 1],
      [88, 2],
      [90, 2],
      [92, 2],
      [83, 1],
      [83, 1],
      [83, 2],
      [83, 1],
      [83, 1],
      [88, 2],
      [92, 1],
      [92, 1],
      [90, 2],
      [87, 2],
      [83, 3]
    ]
  },
  {
    n: 'BADINERIE',
    st: 0.075,
    mel: [
      [95, 2],
      [98, 1],
      [95, 1],
      [90, 2],
      [95, 1],
      [90, 1],
      [86, 2],
      [90, 1],
      [86, 1],
      [83, 4],
      [78, 1],
      [83, 1],
      [86, 1],
      [83, 1],
      [85, 1],
      [83, 1],
      [85, 1],
      [83, 1],
      [82, 1],
      [85, 1],
      [88, 1],
      [85, 1],
      [86, 2],
      [83, 2]
    ]
  }
];
let ringFor = null,
  ringI = (Math.random() * RINGS.length) | 0;
/* plays the current call's tone once and returns how long it lasts */
function ring() {
  const C = save && save.callQ && save.callQ[0];
  if (C !== ringFor) {
    ringFor = C;
    ringI = (ringI + 1 + ((Math.random() * (RINGS.length - 1)) | 0)) % RINGS.length;
  }
  const R = RINGS[ringI],
    t = AC.currentTime + 0.02,
    st = R.st;
  let u = 0;
  for (const [m, l] of R.mel) {
    if (m) {
      const t0 = t + u * st,
        o = AC.createOscillator(),
        gg = AC.createGain(),
        hp = AC.createBiquadFilter();
      o.type = 'square';
      o.frequency.value = mF(m);
      hp.type = 'highpass';
      hp.frequency.value = 700;
      gg.gain.setValueAtTime(0, t0);
      gg.gain.linearRampToValueAtTime(0.045, t0 + 0.004);
      gg.gain.setValueAtTime(0.045, t0 + l * st * 0.78);
      gg.gain.linearRampToValueAtTime(0, t0 + l * st * 0.9);
      o.connect(hp);
      hp.connect(gg);
      gg.connect(master);
      o.start(t0);
      o.stop(t0 + l * st);
    }
    u += l;
  }
  return u * st;
}
/* thunder: a low rolling rumble; a close strike starts with a sharp crack */
function thunderSfx(delay, v) {
  if (!AC || !noiseBuf) return;
  const t = AC.currentTime + delay,
    s = AC.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = AC.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(200 + 700 * v, t);
  f.frequency.exponentialRampToValueAtTime(70, t + 3);
  const gg = AC.createGain();
  gg.gain.setValueAtTime(0, t);
  gg.gain.linearRampToValueAtTime(0.5 * v, t + 0.08);
  gg.gain.setTargetAtTime(0.25 * v, t + 0.3, 0.5);
  gg.gain.setTargetAtTime(0, t + 1.4, 0.9);
  s.connect(f);
  f.connect(gg);
  gg.connect(master);
  s.start(t);
  s.stop(t + 6);
  if (v > 0.75) nzb(t, 0.3, 0.3 * v, 'highpass', 1400, master);
}
/* the player's bumps and crashes in a race are written down with the frame they happen on, so the replay can play them again */
function recSnd(k, a, b) {
  if (scr == 'race' && session && session.rec && session.phase != 'pause')
    (session.rec.ev || (session.rec.ev = [])).push([session.rec.frames.length, k, a, b]);
}
/* crash sounds: a low thump for every hit, then the material - wood knocks and twigs crack, a bush rustles,
   a rock thuds, metal crunches and rings, car on car scrapes; a hard hit adds a tinkle of glass */
function sfxCrash(f, mat) {
  recSnd(1, f, mat);
  if (!AC) return;
  const t = AC.currentTime,
    v = clamp(f / 14, 0.15, 1);
  kick(t, 0.55 * v, master);
  if (mat == 'wood') {
    nzb(t, 0.18, 0.28 * v, 'bandpass', 420, master, 1.2);
    nzb(t + 0.01, 0.05, 0.2 * v, 'highpass', 2500, master);
    if (f > 6)
      for (let i = 0; i < 3; i++)
        nzb(
          t + 0.08 + i * 0.05 + Math.random() * 0.04,
          0.04,
          0.13 * v,
          'bandpass',
          1800 + Math.random() * 800,
          master,
          3
        );
  } else if (mat == 'bush') nzb(t, 0.32, 0.2 * v, 'bandpass', 2600, master, 0.6);
  else if (mat == 'rock') {
    nzb(t, 0.12, 0.34 * v, 'lowpass', 700, master);
    nzb(t, 0.04, 0.2 * v, 'highpass', 3000, master);
  } else if (mat == 'car') {
    nzb(t, 0.32, 0.32 * v, 'bandpass', 900, master, 0.7);
    for (const fq of [220, 345, 520, 810])
      nt(fq * (1 + (Math.random() - 0.5) * 0.08), t + 0.01, 0.3, 0.028 * v, 'sawtooth', master, 0.002);
  } else {
    nzb(t, 0.22, 0.3 * v, 'bandpass', 1100, master, 0.9);
    for (const fq of [310, 467, 733, 1130])
      nt(fq * (1 + (Math.random() - 0.5) * 0.06), t, 0.25 + v * 0.2, 0.03 * v, 'square', master, 0.002);
  }
  if (f > 9)
    for (let i = 0; i < 6; i++)
      nt(3000 + Math.random() * 3500, t + 0.05 + Math.random() * 0.35, 0.06, 0.022 * v, 'sine', master, 0.001);
}
function speak(t) {
  if (muted || !window.speechSynthesis) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.rate = 1.3;
    u.pitch = 0.85;
    u.volume = 0.95;
    const v = speechSynthesis.getVoices().find(v => /^en/i.test(v.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) {
    /* no speech on this device: the game goes on without it */
  }
}
function buzz() {
  const t = AC.currentTime,
    o = AC.createOscillator(),
    gg = AC.createGain(),
    l = AC.createOscillator(),
    lg = AC.createGain(),
    d = 0.8 + Math.random() * 1.4;
  o.type = 'sawtooth';
  o.frequency.value = 200 + Math.random() * 60;
  l.frequency.value = 9 + Math.random() * 6;
  lg.gain.value = 25;
  l.connect(lg);
  lg.connect(o.frequency);
  gg.gain.setValueAtTime(0, t);
  gg.gain.linearRampToValueAtTime(0.006, t + 0.2);
  gg.gain.setValueAtTime(0.006, t + d - 0.2);
  gg.gain.linearRampToValueAtTime(0, t + d);
  o.connect(gg);
  gg.connect(master);
  o.start(t);
  o.stop(t + d + 0.05);
  l.start(t);
  l.stop(t + d + 0.05);
}
/* volumes 0-10, squared so the low steps are quiet enough; SOUND OFF silences everything */
function applyVol() {
  if (!outG) return;
  const v = x => (x / 10) * (x / 10);
  outG.gain.value = muted ? 0 : 0.7 * v(OPT.vM);
  master.gain.value = v(OPT.vFx);
  musBus.gain.value = v(OPT.vMu);
}
function applyMute() {
  applyVol();
  lsSet('sunrise_mute', muted ? '1' : '0');
}
function blip(f, d, v, type) {
  if (!AC) return;
  const o = AC.createOscillator(),
    gg = AC.createGain(),
    t = AC.currentTime;
  o.type = type || 'triangle';
  o.frequency.value = f;
  gg.gain.setValueAtTime(v || 0.06, t);
  gg.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(gg);
  gg.connect(master);
  o.start();
  o.stop(t + d + 0.02);
}
/* the engine catching and revving once: the sound of the START button */
function sfxRev() {
  if (!AC) return;
  const t = AC.currentTime,
    f = AC.createBiquadFilter(),
    gg = AC.createGain();
  f.type = 'lowpass';
  f.Q.value = 3;
  f.frequency.setValueAtTime(420, t);
  f.frequency.linearRampToValueAtTime(1700, t + 0.4);
  f.frequency.linearRampToValueAtTime(520, t + 1.2);
  gg.gain.setValueAtTime(0, t);
  gg.gain.linearRampToValueAtTime(0.2, t + 0.04);
  gg.gain.setValueAtTime(0.2, t + 0.55);
  gg.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
  f.connect(gg);
  gg.connect(master);
  for (const [d, ty, v] of [
    [-9, 'sawtooth', 0.5],
    [9, 'sawtooth', 0.5],
    [0, 'square', 0.3]
  ]) {
    const o = AC.createOscillator(),
      og = AC.createGain();
    o.type = ty;
    o.detune.value = d;
    const q = o.frequency;
    q.setValueAtTime(30, t);
    q.exponentialRampToValueAtTime(44, t + 0.1);
    q.exponentialRampToValueAtTime(132, t + 0.42);
    q.exponentialRampToValueAtTime(58, t + 0.9);
    q.exponentialRampToValueAtTime(44, t + 1.4);
    og.gain.value = v;
    o.connect(og);
    og.connect(f);
    o.start(t);
    o.stop(t + 1.45);
  }
  nzb(t, 0.12, 0.08, 'bandpass', 900, master, 1);
}
const sfxSel = () => blip(560, 0.05, 0.035),
  sfxOk = () => {
    blip(440, 0.08, 0.05);
    setTimeout(() => blip(660, 0.1, 0.05), 60);
  },
  sfxNo = () => blip(140, 0.18, 0.06, 'square'),
  sfxPage = () => blip(900, 0.04, 0.02, 'sine'),
  sfxCash = () => {
    blip(880, 0.08, 0.05);
    setTimeout(() => blip(1175, 0.08, 0.05), 70);
    setTimeout(() => blip(1568, 0.15, 0.05), 140);
  },
  sfxThump = v => {
    recSnd(0, v);
    blip(70 + Math.random() * 20, 0.25, v || 0.08, 'sine');
  },
  sfxCrack = v => {
    if (!AC || muted) return;
    const t = AC.currentTime;
    nzb(t, 0.06, 0.35 * v, 'highpass', 4200, master, 0.7);
    nzb(t + 0.015, 0.12, 0.18 * v, 'bandpass', 6500, master, 3);
    for (let i = 0; i < 5; i++) blip(2600 + Math.random() * 2600, 0.04, 0.012 * v, 'triangle');
  };

const KEYMAP = {
  KeyP: 'p',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Enter: 'enter',
  Space: 'enter',
  Escape: 'esc',
  Backspace: 'esc',
  KeyC: 'c',
  KeyR: 'r',
  KeyM: 'm',
  KeyT: 't',
  KeyB: 'b',
  KeyE: 'e'
};
addEventListener('keydown', e => {
  const code = e.code;
  /* Ctrl+E: preview the Flying Finn crowning */
  if (e.ctrlKey && code == 'KeyE') {
    e.preventDefault();
    initAudio();
    if (save && !fade && scr != 'race' && scr != 'crown' && scr != 'title' && scr != 'replay') startCrown(true);
    return;
  }
  if (typeof lbKeyDown == 'function' && lbKeyDown(e)) {
    initAudio();
    return;
  }
  if (textEdit && scr == 'paint' && draft) {
    e.preventDefault();
    initAudio();
    if (code == 'Enter' || code == 'NumpadEnter' || code == 'Escape') {
      textEdit = false;
      sfxOk();
      return;
    }
    if (code == 'Backspace') {
      draft.txt = (draft.txt || '').slice(0, -1);
      return;
    }
    let ch = (e.key || '').toUpperCase();
    ch = { 'Ä': 'A', 'Å': 'A', 'Ö': 'O', 'Ü': 'U' }[ch] || ch;
    if (ch.length == 1 && FONT[ch] && (draft.txt || '').length < 10) {
      draft.txt = (draft.txt || '') + ch;
      sfxSel();
    }
    return;
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Backspace'].includes(code))
    e.preventDefault();
  initAudio();
  lastInput = 'key';
  const first = !K[code];
  K[code] = true;
  if (!first || fade) return;
  let k = KEYMAP[code];
  if (code == 'KeyD' && scr == 'results') k = 'd';
  if (!k) return;
  if (k == 'p' && scr != 'results') return;
  if (k == 'm') {
    muted = !muted;
    applyMute();
    return;
  }
  if (scr == 'race' && session.phase != 'pause' && k != 'esc' && k != 'c' && k != 'r' && k != 'e') return;
  SCREENS[scr].key(k);
});
addEventListener('keyup', e => {
  K[e.code] = false;
});
addEventListener('blur', () => {
  for (const k in K) K[k] = false;
});
c.addEventListener('mousemove', e => {
  const r = c.getBoundingClientRect();
  MX = ((e.clientX - r.left) / r.width) * LW;
  MY = ((e.clientY - r.top) / r.height) * LH;
  lastInput = 'mouse';
  ptrMove();
});
function ptrMove() {
  if (mDrag) {
    if (scr == 'paint') {
      paintRot -= (MX - mLastX) * 0.03;
      paintHold = fr;
    } else carRot -= (MX - mLastX) * 0.03;
    mLastX = MX;
    return;
  }
  const h = hotAt(MX, MY);
  if (h && h.i != null && sel != h.i && !fade && !h.noHover) sel = h.i;
  c.style.cursor = h && !h.drag ? 'pointer' : scr == 'garage' ? 'grab' : 'default';
}
c.addEventListener('mousedown', e => {
  c.focus();
  initAudio();
  {
    const r = c.getBoundingClientRect();
    MX = ((e.clientX - r.left) / r.width) * LW;
    MY = ((e.clientY - r.top) / r.height) * LH;
    lastInput = 'mouse';
  }
  if (e.button != 0) return;
  ptrDown();
});
function ptrDown() {
  if (fade) return;
  const h = hotAt(MX, MY);
  if (scr == 'garage' && (!h || h.drag)) {
    if (driveIn >= 1) {
      mDrag = true;
      mLastX = MX;
      GREV.downX = MX;
      c.style.cursor = 'grabbing';
    }
    return;
  }
  if (scr == 'paint' && h && h.drag) {
    mDrag = true;
    mLastX = MX;
    paintHold = fr;
    c.style.cursor = 'grabbing';
    return;
  }
  if (!h) return;
  if (h.click) {
    h.click();
    return;
  }
  if (h.i != null) {
    if (h.lab && MX < h.lr) {
      sel = h.i;
      SCREENS[scr].key('right');
      return;
    }
    if (h.lr != null && MX >= h.lr) {
      sel = h.i;
      SCREENS[scr].key(MX < (h.lr + h.x + h.w) / 2 ? 'left' : 'right');
      return;
    }
    if (h.noHover) {
      if (sel != h.i || !picked) sfxSel();
      sel = h.i;
      picked = true;
      return;
    }
    if (sel == h.i || h.act) {
      sel = h.i;
      if (!h.noEnter) SCREENS[scr].key('enter');
    } else {
      sel = h.i;
      sfxSel();
    }
  }
}
c.addEventListener('dblclick', e => {
  if (fade) return;
  const h = hotAt(MX, MY);
  if (h && h.dbl && h.i != null) {
    sel = h.i;
    picked = true;
    SCREENS[scr].key('enter');
  }
});
addEventListener('mouseup', () => {
  if (mDrag) {
    mDrag = false;
    c.style.cursor = 'grab';
  }
});
/* the mouse wheel scrolls the patch notes */ c.addEventListener(
  'wheel',
  e => {
    if (scr != 'patch') return;
    e.preventDefault();
    patchY = Math.max(0, patchY + Math.sign(e.deltaY) * 18);
    lastInput = 'mouse';
  },
  { passive: false }
);
c.addEventListener('mouseleave', () => {
  MX = MY = -1;
});

/* ---- touch: taps work like clicks in the menus; while driving the screen corners are pedals and steering buttons ---- */
let touchUI = false,
  TOUCH = new Map(),
  TCH = null,
  tapId = null,
  firstTouch = true;
const TZONES = {
  left: [4, 128, 40, 54],
  right: [48, 128, 40, 54],
  gas: [278, 112, 38, 70],
  brake: [234, 146, 40, 36],
  hb: [234, 112, 40, 30]
};
function inZ(z, x, y) {
  const q = TZONES[z];
  return x >= q[0] - 2 && x <= q[0] + q[2] + 2 && y >= q[1] - 2 && y <= q[1] + q[3] + (q[1] + q[3] > 170 ? 20 : 2);
}
function touchDriving() {
  return scr == 'race' && session && session.phase != 'pause' && session.phase != 'done';
}
function tPos(t) {
  const r = c.getBoundingClientRect();
  return [((t.clientX - r.left) / r.width) * LW, ((t.clientY - r.top) / r.height) * LH];
}
function touchPoll() {
  if (!touchUI || !touchDriving()) {
    TCH = null;
    return;
  }
  let l = 0,
    r = 0,
    thr = 0,
    brk = 0,
    hb = false;
  for (const p of TOUCH.values()) {
    if (p.ui) continue;
    if (inZ('left', p.x, p.y)) l = 1;
    else if (inZ('right', p.x, p.y)) r = 1;
    else if (inZ('gas', p.x, p.y)) thr = 1;
    else if (inZ('brake', p.x, p.y)) brk = 1;
    else if (inZ('hb', p.x, p.y)) hb = true;
  }
  TCH = { steer: r - l, thr, brk, hb };
}
function touchFirst() {
  if (!firstTouch) return;
  firstTouch = false;
  const d = document.documentElement;
  try {
    const q = d.requestFullscreen && d.requestFullscreen({ navigationUI: 'hide' });
    if (q && q.then)
      q.then(() => {
        try {
          screen.orientation.lock('landscape').catch(() => {});
        } catch (e) {
          /* not every browser can lock the orientation */
        }
      }).catch(() => {});
  } catch (e) {
    /* no full screen here: the game runs in the page */
  }
}
c.addEventListener(
  'touchstart',
  e => {
    e.preventDefault();
    initAudio();
    touchUI = true;
    lastInput = 'touch';
    touchFirst();
    for (const t of e.changedTouches) {
      const [x, y] = tPos(t),
        h = hotAt(x, y),
        ui = !touchDriving() || !!(h && h.touch);
      TOUCH.set(t.identifier, { x, y, ui });
      if (ui && tapId == null) {
        tapId = t.identifier;
        MX = x;
        MY = y;
        const hv = hotAt(x, y);
        if (hv && hv.i != null && !hv.noHover && !hv.lr && !hv.act && sel != hv.i) {
          sel = hv.i;
          picked = true;
        }
        ptrDown();
      }
    }
  },
  { passive: false }
);
c.addEventListener(
  'touchmove',
  e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const p = TOUCH.get(t.identifier);
      if (!p) continue;
      const [x, y] = tPos(t);
      p.x = x;
      p.y = y;
      if (t.identifier == tapId && mDrag) {
        MX = x;
        MY = y;
        ptrMove();
      }
    }
  },
  { passive: false }
);
function touchEnd(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    TOUCH.delete(t.identifier);
    if (t.identifier == tapId) {
      tapId = null;
      if (mDrag) mDrag = false;
      MX = MY = -1;
    }
  }
}
c.addEventListener('touchend', touchEnd, { passive: false });
c.addEventListener('touchcancel', touchEnd, { passive: false });
addEventListener(
  'keydown',
  () => {
    touchUI = false;
  },
  true
);
addEventListener('mousemove', e => {
  if (e.movementX || e.movementY) touchUI = false;
});
/* on-screen buttons, drawn over everything when the last input was a touch */
function tBtn(x, y, w, h, lab, on, sz) {
  g.fillStyle = on ? 'rgba(240,200,64,.42)' : 'rgba(10,14,28,.34)';
  g.fillRect(x, y, w, h);
  g.strokeStyle = on ? 'rgba(255,230,140,.9)' : 'rgba(220,228,255,.4)';
  g.lineWidth = 0.8;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  txt(lab, x + w / 2, y + h / 2 + (sz || 8) * 0.36, on ? '#ffffff' : 'rgba(235,240,255,.8)', sz || 8, 'center', 0);
}
/* the driving buttons carry icons, not words: arrows, two pedals, the (P) lamp of the parking brake, and reset, camera and menu (three lines) up top */
const TICON = {
  left(x, y, c) {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x - 8, y);
    g.lineTo(x + 5, y - 9);
    g.lineTo(x + 5, y - 4);
    g.lineTo(x - 1, y);
    g.lineTo(x + 5, y + 4);
    g.lineTo(x + 5, y + 9);
    g.closePath();
    g.fill();
  },
  right(x, y, c) {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x + 8, y);
    g.lineTo(x - 5, y - 9);
    g.lineTo(x - 5, y - 4);
    g.lineTo(x + 1, y);
    g.lineTo(x - 5, y + 4);
    g.lineTo(x - 5, y + 9);
    g.closePath();
    g.fill();
  },
  gas(x, y, c) {
    tPedal(x, y, 7, 5, 13, c, 5);
  },
  brake(x, y, c) {
    tPedal(x, y, 11, 9, 7, c, 3);
  },
  hb(x, y, c) {
    g.strokeStyle = c;
    g.fillStyle = c;
    g.lineWidth = 1.3;
    g.beginPath();
    g.arc(x, y, 6, 0, TAU);
    g.stroke();
    g.beginPath();
    g.arc(x, y, 9, Math.PI * 0.72, Math.PI * 1.28);
    g.stroke();
    g.beginPath();
    g.arc(x, y, 9, -Math.PI * 0.28, Math.PI * 0.28);
    g.stroke();
    g.font = 'bold 8px monospace';
    g.textAlign = 'center';
    g.fillText('P', x, y + 2.9);
    g.textAlign = 'left';
  },
  menu(x, y, c) {
    g.fillStyle = c;
    for (let i = -1; i <= 1; i++) g.fillRect(x - 5, y + i * 3 - 0.6, 10, 1.3);
  },
  cam(x, y, c) {
    g.strokeStyle = c;
    g.fillStyle = c;
    g.lineWidth = 1;
    g.strokeRect(x - 5.5, y - 3, 11, 7);
    g.fillRect(x - 2, y - 4.6, 4, 1.8);
    g.beginPath();
    g.arc(x, y + 0.5, 2, 0, TAU);
    g.stroke();
  },
  reset(x, y, c) {
    g.strokeStyle = c;
    g.fillStyle = c;
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(x, y, 3.8, -Math.PI * 0.35, Math.PI * 1.45);
    g.stroke();
    tri(x + 1.2, y - 6.6, x + 4.8, y - 2.2, x + 0.2, y - 2.4);
  }
};
/* a pedal: a trapezoid, wider at the top, with grip ribs across it and its arm below */
function tPedal(x, y, wt, wb, hh, c, ribs) {
  g.fillStyle = c;
  g.strokeStyle = c;
  g.lineWidth = 1.3;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x - wt, y - hh);
  g.lineTo(x + wt, y - hh);
  g.lineTo(x + wb, y + hh);
  g.lineTo(x - wb, y + hh);
  g.closePath();
  g.globalAlpha = 0.25;
  g.fill();
  g.globalAlpha = 1;
  g.stroke();
  for (let i = 0; i < ribs; i++) {
    const yy = y - hh + ((i + 1) * 2 * hh) / (ribs + 1),
      w = wt + ((wb - wt) * (yy - y + hh)) / (2 * hh) - 3;
    g.fillRect(x - w, yy - 0.6, 2 * w, 1.2);
  }
  g.fillRect(x - 1, y + hh, 2, 3.5);
}
function tIcon(x, y, w, h, ic, on) {
  tBtn(x, y, w, h, '', on);
  TICON[ic](x + w / 2, y + h / 2, on ? '#ffffff' : 'rgba(235,240,255,.85)');
}
function drawTouchUI() {
  if (!touchUI) return;
  uiT();
  if (scr == 'race' && session) {
    const R = session;
    if (R.phase != 'pause' && R.phase != 'done') {
      const T = TCH || { steer: 0, thr: 0, brk: 0, hb: false },
        Z = TZONES;
      tIcon(...Z.left, 'left', T.steer < 0);
      tIcon(...Z.right, 'right', T.steer > 0);
      tIcon(...Z.gas, 'gas', T.thr > 0);
      tIcon(...Z.brake, 'brake', T.brk > 0);
      tIcon(...Z.hb, 'hb', T.hb);
      hot(LW - 20, 13, 18, 13, { touch: 1, click: () => SCREENS.race.key('esc') });
      tIcon(LW - 20, 13, 18, 13, 'menu', false);
      hot(LW - 40, 13, 18, 13, { touch: 1, click: () => SCREENS.race.key('c') });
      tIcon(LW - 40, 13, 18, 13, 'cam', false);
      if (R.phase == 'go') {
        hot(LW - 60, 13, 18, 13, { touch: 1, click: () => SCREENS.race.key('r') });
        tIcon(LW - 60, 13, 18, 13, 'reset', false);
      }
    }
    return;
  }
  if (scr == 'garage' && !callOpen && !visitOpen && driveIn >= 1) {
    hot(2, LH - 46, 30, 12, { click: () => SCREENS.garage.key('esc') });
    tBtn(2, LH - 46, 30, 12, '< MENU', false, 5);
  }
  if (scr == 'depart') {
    hot(0, 0, LW, LH, { click: () => SCREENS.depart.key('enter') });
  }
  if (scr == 'replay') {
    hot(2, LH - 26, 30, 12, { touch: 1, click: () => SCREENS.replay.key('c') });
    tBtn(2, LH - 26, 30, 12, 'CAM', false, 5);
  }
}

/* ---- co-driver on the intercom: made-up gibberish syllables through a crackly radio band ---- */
let voxBus = null,
  voxT = 0;
function initVox() {
  voxBus = AC.createGain();
  voxBus.gain.value = 1;
  const sh = AC.createWaveShaper(),
    cv = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = i / 512 - 1;
    cv[i] = Math.tanh(x * 5);
  }
  sh.curve = cv;
  const hp = AC.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 480;
  const lp = AC.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2500;
  lp.Q.value = 1.4;
  const pk = AC.createBiquadFilter();
  pk.type = 'peaking';
  pk.frequency.value = 1400;
  pk.gain.value = 7;
  pk.Q.value = 1;
  const out = AC.createGain();
  out.gain.value = 0.15;
  voxBus.connect(sh);
  sh.connect(hp);
  hp.connect(pk);
  pk.connect(lp);
  lp.connect(out);
  out.connect(master);
}
const VOW = [
  [730, 1090],
  [530, 1840],
  [270, 2290],
  [570, 840],
  [300, 870],
  [660, 1700],
  [400, 1500]
];
function voxCall(nSyl, urgent) {
  if (!AC || muted) return;
  if (!voxBus) initVox();
  const now = AC.currentTime;
  let t = Math.max(now + 0.02, voxT);
  if (t > now + 2.5) return;
  nzb(t, 0.05, 0.5, 'bandpass', 2600, voxBus, 0.6);
  t += 0.08;
  const t0 = t,
    base = 128 + (urgent ? 24 : 0) + Math.random() * 10,
    spd = urgent ? 0.8 : 1;
  for (let i = 0; i < nSyl; i++) {
    const v = VOW[(Math.random() * VOW.length) | 0],
      d = (0.07 + Math.random() * 0.07) * spd,
      f0 = base * (1 + 0.12 * Math.sin(i * 1.7) + (Math.random() - 0.5) * 0.08) * (i == nSyl - 1 ? 0.9 : 1);
    if (Math.random() < 0.65) {
      nzb(t, 0.03, 0.35, Math.random() < 0.5 ? 'highpass' : 'bandpass', 2500 + Math.random() * 2500, voxBus, 1.2);
      t += 0.03;
    }
    const o = AC.createOscillator(),
      gg = AC.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * (i == nSyl - 1 ? 0.82 : 0.96 + Math.random() * 0.1), t + d);
    gg.gain.setValueAtTime(0, t);
    gg.gain.linearRampToValueAtTime(0.5, t + 0.015);
    gg.gain.setValueAtTime(0.45, t + d * 0.7);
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
    gg.connect(voxBus);
    o.start(t);
    o.stop(t + d + 0.02);
    t += d + (i % 3 == 2 ? 0.06 : 0.008);
  }
  {
    const sN = AC.createBufferSource();
    sN.buffer = noiseBuf;
    const f = AC.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    f.Q.value = 0.5;
    const gg = AC.createGain();
    gg.gain.value = 0.05;
    sN.connect(f);
    f.connect(gg);
    gg.connect(voxBus);
    sN.start(t0 - 0.06, Math.random());
    sN.stop(t + 0.02);
  }
  nzb(t, 0.14, 0.4, 'bandpass', 3000, voxBus, 0.5);
  voxT = t + 0.22;
}

/* ---- the caller's voice on the garage phone: made-up syllables through a thin telephone band, one voice at a time.
   Each caller has a voice of their own (the pitch comes from who it is) and talks about as long as the text on the screen.
   The radio is quiet while the call is on (musicTick), and hanging up cuts the voice off. ---- */
let callVoxFor = null,
  callVoxG = null;
function callVoxStop() {
  if (callVoxG) {
    const g0 = callVoxG;
    callVoxG = null;
    try {
      g0.gain.setTargetAtTime(0, AC.currentTime, 0.03);
      setTimeout(() => {
        try {
          g0.disconnect();
        } catch (e) {
          /* already disconnected */
        }
      }, 300);
    } catch (e) {
      /* the audio was closed while the voice was fading */
    }
  }
}
function callVoxText(e) {
  if (e.t == 'dirt') return [e.id, DIRT_CALL[e.n - 1]];
  if (e.t == 'offer') {
    const sp = SPONSORS.find(q => q.id == e.id);
    return [e.id, sp ? sp.text : ''];
  }
  if (e.t == 'quit') {
    const sp = SPONSORS.find(q => q.id == e.id);
    return [
      e.id,
      e.why == 'dirt'
        ? QUIT_DIRT
        : e.why == 'rival'
          ? QUIT_RIVAL
          : QUIT_LOSE[(sp ? sp.id.length : 0) % QUIT_LOSE.length]
    ];
  }
  if (e.t == 'update')
    return ['workshop', 'hello a new version of the game is ready it comes in when the game starts again'];
  const m = MISC[e.i] || MISC[0];
  return [m.who || 'misc', m.text || ''];
}
function callVoxStart(c) {
  if (!AC || muted) return;
  const e = callOf(c),
    [who, text] = callVoxText(e);
  let h = 0;
  for (const ch of String(who)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  /* a low or a high voice, the same one every time this caller rings */ const base =
    h % 2 ? 82 + (h % 30) : 165 + (h % 45);
  callVoxG = AC.createGain();
  callVoxG.gain.value = 1;
  const hp = AC.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 420;
  const lp = AC.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3000;
  const o = AC.createGain();
  o.gain.value = 0.32;
  callVoxG.connect(hp);
  hp.connect(lp);
  lp.connect(o);
  o.connect(master);
  let t = AC.currentTime + 0.35,
    n = Math.min(60, Math.max(8, Math.round(String(text).split(/\s+/).length * 1.3)));
  while (n > 0) {
    const k = Math.min(n, 4 + ((Math.random() * 6) | 0));
    t = talkPhrase(t, base * (1 + (Math.random() - 0.5) * 0.05), k, callVoxG) + 0.16 + Math.random() * 0.22;
    n -= k;
  }
}
function callVoxTick() {
  const c = scr == 'garage' && callOpen && save && save.callQ ? save.callQ[0] : null;
  if (c === callVoxFor) return;
  callVoxFor = c;
  callVoxStop();
  if (c) callVoxStart(c);
}

/* ---- garage ambience: occasional gusts, the coffee maker, Loki, the neighbour's cows and someone fixing a car next door ---- */
let ambGust = 0,
  ambGustL = 1,
  ambGustV = 0,
  nextGust = 0,
  nextSnore = 0,
  nextPerc = 0,
  nextRepair = 0,
  nextMoo = 0;
function snore() {
  const t = AC.currentTime,
    sN = AC.createBufferSource();
  sN.buffer = noiseBuf;
  const f = AC.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 380;
  f.Q.value = 4;
  const gg = AC.createGain();
  gg.gain.setValueAtTime(0, t);
  gg.gain.linearRampToValueAtTime(0.05, t + 0.7);
  gg.gain.linearRampToValueAtTime(0, t + 1.2);
  const lfo = AC.createOscillator(),
    lg = AC.createGain();
  lfo.frequency.value = 28;
  lg.gain.value = 0.025;
  lfo.connect(lg);
  lg.connect(gg.gain);
  sN.connect(f);
  f.connect(gg);
  gg.connect(master);
  sN.start(t, Math.random());
  sN.stop(t + 1.25);
  lfo.start(t);
  lfo.stop(t + 1.25);
  nzb(t + 1.6, 0.9, 0.012, 'bandpass', 900, master, 0.7);
}
function whimper() {
  const t = AC.currentTime;
  for (let i = 0; i < 2 + ((Math.random() * 2) | 0); i++) {
    const t0 = t + i * 0.32,
      o = AC.createOscillator(),
      gg = AC.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(760, t0);
    o.frequency.linearRampToValueAtTime(980, t0 + 0.12);
    o.frequency.linearRampToValueAtTime(700, t0 + 0.24);
    gg.gain.setValueAtTime(0, t0);
    gg.gain.linearRampToValueAtTime(0.018, t0 + 0.04);
    gg.gain.linearRampToValueAtTime(0, t0 + 0.25);
    o.connect(gg);
    gg.connect(master);
    o.start(t0);
    o.stop(t0 + 0.27);
  }
}
function moo() {
  const t = AC.currentTime,
    o = AC.createOscillator(),
    f = AC.createBiquadFilter(),
    gg = AC.createGain(),
    d = 1.4 + Math.random() * 0.6;
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(118, t);
  o.frequency.linearRampToValueAtTime(132, t + 0.3);
  o.frequency.linearRampToValueAtTime(96, t + d);
  f.type = 'lowpass';
  f.frequency.setValueAtTime(300, t);
  f.frequency.linearRampToValueAtTime(700, t + 0.4);
  f.frequency.linearRampToValueAtTime(320, t + d);
  gg.gain.setValueAtTime(0, t);
  gg.gain.linearRampToValueAtTime(0.03, t + 0.25);
  gg.gain.setValueAtTime(0.03, t + d - 0.4);
  gg.gain.linearRampToValueAtTime(0, t + d);
  o.connect(f);
  f.connect(gg);
  gg.connect(master);
  o.start(t);
  o.stop(t + d + 0.05);
}
function percolate() {
  const n = 8 + ((Math.random() * 10) | 0);
  for (let i = 0; i < n; i++)
    setTimeout(() => AC && bubble(0.022 + Math.random() * 0.02), i * (70 + Math.random() * 60));
  setTimeout(() => AC && nzb(AC.currentTime, 0.5, 0.006, 'highpass', 5000, master), n * 80);
}
function clank(t0, v) {
  for (const [f, d] of [
    [820 + Math.random() * 80, 0.25],
    [1930, 0.16],
    [3150, 0.09]
  ]) {
    const o = AC.createOscillator(),
      gg = AC.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    gg.gain.setValueAtTime(v * (f < 1000 ? 1 : 0.5), t0);
    gg.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(gg);
    gg.connect(master);
    o.start(t0);
    o.stop(t0 + d + 0.02);
  }
  nzb(t0, 0.03, v * 1.4, 'lowpass', 400, master);
}
function repairSound() {
  const t = AC.currentTime,
    k = Math.random();
  if (k < 0.4) {
    const n = 6 + ((Math.random() * 8) | 0);
    for (let i = 0; i < n; i++) nzb(t + i * 0.075, 0.018, 0.06, 'highpass', 3800, master);
  } else if (k < 0.75) {
    const n = 2 + ((Math.random() * 3) | 0);
    for (let i = 0; i < n; i++) clank(t + i * (0.32 + Math.random() * 0.1), 0.03);
  } else {
    const o = AC.createOscillator(),
      f = AC.createBiquadFilter(),
      gg = AC.createGain(),
      d = 0.5 + Math.random() * 0.5;
    o.type = 'sawtooth';
    o.frequency.value = 70 + Math.random() * 20;
    f.type = 'bandpass';
    f.frequency.value = 900;
    f.Q.value = 1.5;
    gg.gain.setValueAtTime(0, t);
    gg.gain.linearRampToValueAtTime(0.025, t + 0.04);
    gg.gain.setValueAtTime(0.025, t + d - 0.05);
    gg.gain.linearRampToValueAtTime(0, t + d);
    o.connect(f);
    f.connect(gg);
    gg.connect(master);
    o.start(t);
    o.stop(t + d + 0.05);
  }
}
function garageAmb(t) {
  if (!nextSnore) {
    nextSnore = t + 3;
    nextPerc = t + 2;
    nextRepair = t + 6;
    nextMoo = t + 14;
    nextGust = t + 10;
  }
  if (t > nextSnore) {
    Math.random() < 0.85 ? snore() : whimper();
    nextSnore = t + 3.5 + Math.random() * 3;
  }
  if (t > nextPerc) {
    percolate();
    nextPerc = t + 5 + Math.random() * 6;
  }
  if (t > nextRepair) {
    repairSound();
    nextRepair = t + 7 + Math.random() * 12;
  }
  if (t > nextMoo) {
    moo();
    nextMoo = t + 25 + Math.random() * 30;
  }
  if (t > nextGust && ambGust <= 0) {
    ambGust = ambGustL = 180 + Math.random() * 200;
    ambGustV = 0.03 + Math.random() * 0.04;
    nextGust = t + 18 + Math.random() * 25;
  }
}
function sfxWiper() {
  if (!AC || muted) return;
  const t = AC.currentTime,
    o = AC.createOscillator(),
    gn = AC.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(90, t);
  o.frequency.linearRampToValueAtTime(70, t + 0.35);
  gn.gain.setValueAtTime(0, t);
  gn.gain.linearRampToValueAtTime(0.025, t + 0.05);
  gn.gain.linearRampToValueAtTime(0, t + 0.4);
  o.connect(gn);
  gn.connect(AC.destination);
  o.start(t);
  o.stop(t + 0.45);
}
function fadeTo(cb) {
  fade = { t: 0, cb };
}
/* ---- game controller (standard mapping): RT gas, LT brake, A handbrake, Y camera, X wipers, BACK reset, START pause ---- */
let PAD = null;
const padPrev = [],
  padRep = {};
function padKey(k) {
  if (fade || !SCREENS[scr]) return;
  initAudio();
  lastInput = 'pad';
  if (scr == 'race' && session && session.phase != 'pause' && k != 'esc' && k != 'c' && k != 'r' && k != 'e') return;
  SCREENS[scr].key(k);
}
function pollPad() {
  const gs = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const q of gs)
    if (q && q.connected) {
      gp = q;
      break;
    }
  if (!gp) {
    PAD = null;
    return;
  }
  const v = i => (gp.buttons[i] ? gp.buttons[i].value : 0),
    b = i => !!(gp.buttons[i] && gp.buttons[i].pressed),
    ax = gp.axes[0] || 0,
    ay = gp.axes[1] || 0,
    dz = x => (Math.abs(x) < 0.15 ? 0 : Math.sign(x) * Math.pow((Math.abs(x) - 0.15) / 0.85, 1.4));
  const driving = scr == 'race' && session && session.phase != 'pause';
  PAD = {
    steer: dz(ax) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0),
    thr: driving ? v(7) : 0,
    brk: driving ? v(6) : 0,
    hb: driving && (b(0) || b(5))
  };
  if (!driving) {
    PAD.thr = PAD.brk = 0;
  }
  const edge = (i, k) => {
    const on = b(i);
    if (on && !padPrev[i]) padKey(k);
    padPrev[i] = on;
  };
  if (driving) {
    edge(9, 'esc');
    edge(3, 'c');
    edge(2, 'e');
    edge(8, 'r');
  } else {
    edge(0, 'enter');
    edge(1, 'esc');
    edge(9, scr == 'race' ? 'esc' : 'enter');
    edge(3, 'c');
    const dirs = [
      ['up', b(12) || ay < -0.6],
      ['down', b(13) || ay > 0.6],
      ['left', b(14) || ax < -0.6],
      ['right', b(15) || ax > 0.6]
    ];
    for (const [k, on] of dirs) {
      if (on) {
        padRep[k] = (padRep[k] || 0) + 1;
        if (padRep[k] == 1 || (padRep[k] > 20 && padRep[k] % 7 == 0)) padKey(k);
      } else padRep[k] = 0;
    }
  }
}
/* brake squeal: now and then a press of the brake pedal makes the pads sing, loudest as the car slows down */
let sqO = null,
  sqG = null,
  sqWas = false,
  sqOn = false;
function brakeSqueal(t, p, ph, vol) {
  if (!sqO) {
    sqO = AC.createOscillator();
    sqO.type = 'triangle';
    const l = AC.createOscillator(),
      lg = AC.createGain();
    l.frequency.value = 7.5;
    lg.gain.value = 28;
    l.connect(lg);
    lg.connect(sqO.detune);
    l.start();
    const bp = AC.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3200;
    bp.Q.value = 2;
    sqG = AC.createGain();
    sqG.gain.value = 0;
    sqO.connect(bp);
    bp.connect(sqG);
    sqG.connect(master);
    sqO.start();
  }
  const brk = !!(p && p.brkOn && !p.off && ph == 'go');
  if (brk && !sqWas) {
    sqOn = Math.random() < 0.3;
    if (sqOn) {
      const f = 2500 + Math.random() * 1300;
      sqO.frequency.setValueAtTime(f, t);
    }
  }
  sqWas = brk;
  const v = brk && sqOn && p.spd > 1.2 ? (0.004 + 0.014 * clamp((18 - p.spd) / 14, 0, 1)) * vol : 0;
  sqG.gain.setTargetAtTime(v, t, v ? 0.06 : 0.03);
  if (v) sqO.frequency.setTargetAtTime(sqO.frequency.value * (1 + (Math.random() - 0.5) * 0.004), t, 0.1);
}
/* the turbo letting go when you lift: a blow-off hiss and the turbine whistling down */
function sfxTurbo(v, big) {
  if (!AC || muted || v < 0.05) return;
  const t = AC.currentTime,
    dur = 0.4 + 0.35 * v + (big ? 0.25 : 0);
  const sN = AC.createBufferSource();
  sN.buffer = noiseBuf;
  const f = AC.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(big ? 3000 : 4200, t);
  f.frequency.exponentialRampToValueAtTime(800, t + dur);
  const gg = AC.createGain();
  gg.gain.setValueAtTime(0, t);
  gg.gain.linearRampToValueAtTime(0.12 * v * (big ? 1.35 : 1), t + 0.025);
  gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  sN.connect(f);
  f.connect(gg);
  gg.connect(master);
  sN.start(t, Math.random() * 1.5);
  sN.stop(t + dur + 0.05);
  /* a flutter at the start, as the valve chatters */ for (let i = 0, n = big ? 7 : 5; i < n; i++)
    nzb(t + 0.02 + i * 0.038, 0.03, 0.05 * v * (1 - i / (n + 2)), 'highpass', 2300 + i * 120, master, 0.8);
  const o = AC.createOscillator(),
    og = AC.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime((big ? 4200 : 5400) * (0.7 + 0.3 * v), t);
  o.frequency.exponentialRampToValueAtTime(1200, t + dur * 1.4);
  og.gain.setValueAtTime(0.02 * v, t);
  og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.4);
  o.connect(og);
  og.connect(master);
  o.start(t);
  o.stop(t + dur * 1.4 + 0.05);
}
/* the car in the garage, bonnet up: hold the mouse still on the car (or hold G, or the pad's gas) to start it and rev it */
const GREV = { on: 0, rpm: 0, idle: 0, thr0: false, boost: 0, downX: -99, shake: 0, bang: 0 };
/* the garage is a small room: the bangs are quieter there */
const GARAGE_BANG_VOL = 0.5;
/* let go at high revs and the exhaust bangs, then crackles while the revs fall */
function garageBangs(G, lifted) {
  const ag = AGG[curDef().cls | 0] || 0.6;
  if (lifted && G.rpm > 0.45) carBang(G, 0.3 + 0.5 * ag, GARAGE_BANG_VOL);
  else if (!G.thr0 && G.rpm > 0.3 && Math.random() < 0.09 * ag)
    carBang(G, (0.15 + 0.35 * Math.random()) * ag, GARAGE_BANG_VOL);
}
function garageRev(t) {
  const G = GREV,
    ok = scr == 'garage' && driveIn >= 1 && !callOpen && !visitOpen && !!save;
  if (!ok) {
    G.on = 0;
    G.rpm = 0;
    G.idle = 0;
    G.boost = 0;
    G.bang = 0;
    G.thr0 = false;
    return false;
  }
  const hand = (mDrag && Math.abs(MX - G.downX) < 3) || !!K.KeyG || !!(PAD && PAD.thr > 0.4);
  const thr = hand;
  if (thr) {
    G.on = 1;
    G.idle = 180;
  } else if (G.idle > 0) {
    G.idle--;
    if (!G.idle) G.on = 0;
  }
  G.rpm = clamp(G.rpm + (thr ? 0.05 : -0.03), 0, 1);
  if (thr) G.boost = Math.min(1, G.boost + 0.035);
  else {
    if (G.thr0 && G.boost > 0.25 && G.rpm > 0.3) {
      const o = curOwn();
      if (hasTurbo(curDef(), o.parts)) sfxTurbo(G.boost * (0.5 + 0.5 * G.rpm), !!o.parts.tb2);
    }
    G.boost = Math.max(0, G.boost - 0.08);
  }
  const lifted = G.thr0 && !thr;
  G.thr0 = thr;
  garageBangs(G, lifted);
  G.shake = G.on ? 0.3 + G.rpm : 0;
  return G.on > 0;
}
/* washing the car: a slosh of water and the sponge squeaking */
function sfxSplash() {
  if (!AC || muted) return;
  const t = AC.currentTime;
  nzb(t, 0.4, 0.1, 'lowpass', 1600, master, 0.7);
  nzb(t + 0.04, 0.28, 0.05, 'bandpass', 3000, master, 1.4);
  for (let i = 0; i < 4; i++) setTimeout(() => blip(450 + Math.random() * 700, 0.05, 0.018, 'sine'), 60 + i * 70);
  setTimeout(() => blip(1900 + Math.random() * 300, 0.06, 0.012, 'square'), 300);
}
let turbo0 = false,
  turboB = 0,
  bigOn = false;
/* one anti-lag bang: a thump and a crack from the exhaust */
function sfxBang(v) {
  if (!AC || muted || v < 0.05) return;
  const t = AC.currentTime;
  kick(t, 0.45 * v, master);
  nzb(t, 0.08, 0.32 * v, 'lowpass', 900, master);
  nzb(t, 0.025, 0.16 * v, 'highpass', 2600, master);
}
/* a bang from a car's exhaust: the flame (exFx) is as big as the bang, however far away it is heard (vol) */
function carBang(car, power, vol) {
  car.bang = power;
  sfxBang(power * vol);
}
let scrO = null,
  scrF = null,
  scrG = null;
/* how wild each class sounds: the cheapest cars are already rally cars, the A class is a monster */
const AGG = [0.5, 0.68, 0.85, 1];
/* a sequential dog box: a hard mechanical clack on the upshift */
function sfxShift(v) {
  if (!AC || muted || v < 0.05) return;
  const t = AC.currentTime;
  nzb(t, 0.035, 0.09 * v, 'bandpass', 1900, master, 2.5);
  nzb(t + 0.01, 0.05, 0.07 * v, 'lowpass', 420, master);
  blip(2600 + Math.random() * 400, 0.03, 0.012 * v, 'square');
}
/* one stone off the tyres: a sharp ping on the floor or in the wheel arch, now and then a heavier clonk under the car */
function sfxStone(v, k) {
  if (!AC || muted || v < 0.02) return;
  const t = AC.currentTime + Math.random() * 0.014,
    soft = k == 'snow' || k == 'grass',
    o = AC.createOscillator(),
    gg = AC.createGain(),
    f = (soft ? 900 : 1700) + Math.random() * (soft ? 1200 : 3800),
    a = (soft ? 0.008 : 0.012 + Math.random() * 0.022) * Math.min(1.3, v);
  o.type = 'triangle';
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 0.78, t + 0.06);
  gg.gain.setValueAtTime(a, t);
  gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.025 + Math.random() * 0.05);
  o.connect(gg);
  gg.connect(master);
  o.start(t);
  o.stop(t + 0.1);
  nzb(t, 0.018, a * 1.6, 'highpass', soft ? 1800 : 3200, master);
  if (!soft && Math.random() < 0.1) nzb(t, 0.07, a * 3, 'lowpass', 380, master);
}
function audioUpdate() {
  if (!AC) return;
  const t = AC.currentTime;
  let eg = 0,
    ef = 40,
    sk = 0,
    hum = 0,
    scrch = 0,
    rasp = 0,
    raspHz = 40,
    raspBp = 1500,
    harsh = 0,
    whF = 400,
    whV = 0,
    tbF = 3000,
    tbV = 0,
    tbH = 0;
  /* the replay plays the same sounds from the recording, quieter when the TV camera stands far away */
  const rpl = scr == 'replay' && REPLAY && REPLAY.camP,
    RP = scr == 'race' && session ? session.player : rpl ? REPLAY.player : null,
    ph = scr == 'race' && session ? session.phase : 'go',
    vol = rpl ? replayVol() : 1;
  if (RP) {
    const p = RP,
      cnt = ph == 'count',
      lr = p.lrpm || 0,
      ratio = cnt ? lr * 0.85 : clamp(Math.abs(p.u) / p.vmax, 0, 1),
      gear = cnt ? 0 : Math.min(4, Math.floor(ratio * 5)),
      w = cnt ? lr : ratio * 5 - gear,
      cls = p.def.cls | 0,
      ag = AGG[cls] || 0.6,
      go = ph == 'go' && !p.wreck,
      live = ph != 'pause',
      tb = hasTurbo(p.def, p.pr);
    /* the pitch: a rally engine lives high up the rev range; the dearer the class, the higher it screams */
    ef = cnt
      ? 30 + lr * 92 + (p.thrOn ? 4 : 0) + (Math.random() - 0.5) * 2
      : 27 +
        w * 46 +
        gear * 6 +
        (p.thrOn ? 5 : 0) +
        (p.spin ? 14 : 0) +
        (p.thrOn && p.spd > 6
          ? clamp(Math.atan2(Math.abs(p.vlat), Math.abs(p.u) + 1) * 55, 0, 24)
          : 0); /* sliding on the throttle: the wheels spin up and the engine screams */
    eg = !live ? 0 : cnt ? (p.thrOn ? 0.13 : 0.08) : p.thrOn ? 0.11 : 0.07;
    /* the rev limiter bangs the revs down and up again, hardest on the start line */
    if (p.lim) {
      const cut = (fr >> 2) & 1;
      ef -= cut * (cnt ? 18 : 10);
      if (cut) eg *= 0.45;
      if (live && (fr & 15) == 4 && Math.random() < 0.55 * ag) carBang(p, 0.2 + 0.35 * ag, vol);
    }
    ef *= 1.3 + 0.09 * cls;
    engF.frequency.setTargetAtTime((520 + w * 1300 + (p.thrOn ? 520 : 0)) * (1 + 0.3 * ag), t, 0.05);
    if (gear != lastGear) {
      if (p.thrOn && gear > lastGear) {
        engCut = 6;
        /* the dog box clacks into the next gear */ if (go && cls) sfxShift(ag * vol);
      }
      lastGear = gear;
    }
    if (engCut > 0) {
      engCut--;
      eg *= 0.3;
    }
    eg *= [1, 1.12, 1.3, 1.5][cls] || 1;
    /* pops and crackles: lift off at high revs and the exhaust spits; the A class adds anti-lag bangs on every upshift */
    if (cnt) {
      if (bigOn && !p.thrOn && lr > 0.4) carBang(p, 0.3 + 0.5 * ag, vol);
      else if (!p.thrOn && lr > 0.25 && Math.random() < 0.09 * ag) carBang(p, (0.15 + 0.35 * Math.random()) * ag, vol);
    } else if (go) {
      if (cls == 3 && engCut == 5) carBang(p, 0.9, vol);
      if (bigOn && !p.thrOn && ratio > 0.3) carBang(p, cls == 3 ? 0.8 : 0.25 + 0.35 * ag, vol);
      else if (!p.thrOn && ratio > 0.35 && Math.random() < (cls == 3 ? 0.06 : 0.025 * ag) * ratio)
        carBang(p, (0.2 + 0.45 * Math.random()) * ag, vol);
    }
    bigOn = p.thrOn && (cnt ? lr > 0.5 : ratio > 0.25);
    sk = !live ? 0 : clamp(Math.abs(p.vlat) * 0.03 + (p.off ? p.spd * 0.004 : 0), 0, 0.22);
    /* the raspy exhaust and the buzzing top end, wilder on the gas */
    {
      const thr = p.thrOn ? 1 : 0.45,
        rv = cnt ? lr : w * 0.7 + ratio * 0.3;
      rasp = live ? (0.012 + 0.05 * rv) * ag * thr * (cnt ? 1.3 : 1) : 0;
      raspHz = ef;
      raspBp = 1100 + rv * 2000 + ag * 500;
      harsh = live ? eg * (0.22 + 0.55 * rv) * ag * (p.thrOn ? 1 : 0.5) : 0;
    }
    /* the straight-cut gears whine with the road speed, loudest when you lift */
    if (go && cls && !p.air) {
      whF = 240 + p.spd * 36;
      whV = 0.0035 * ag * clamp(p.spd / 22, 0, 1) * (p.thrOn ? 1 : 1.5);
    }
    /* a turbo car hisses when you lift off after building boost */
    {
      const on = cnt ? p.thrOn : go && p.thrOn,
        lv = cnt ? lr : ratio;
      if (on) turboB = Math.min(1, turboB + 0.025);
      else {
        if (turbo0 && turboB > 0.3 && lv > 0.3 && tb) sfxTurbo(turboB * (0.4 + 0.6 * lv) * vol, !!(p.pr && p.pr.tb2));
        turboB = Math.max(0, turboB - 0.1);
      }
      turbo0 = on;
      /* and it spools up as you hold the gas: a rising whistle and the rush of air */
      if (tb && live) {
        const big = p.pr && p.pr.tb2 ? 1.4 : p.pr && p.pr.tb1 ? 1.2 : 1;
        tbF = (2400 + turboB * 3600 + lv * 1400) / (big > 1.3 ? 1.15 : 1);
        tbV = 0.0065 * turboB * (on ? 1 : 0.3) * big * (0.6 + 0.4 * ag);
        tbH = 0.016 * turboB * (0.3 + 0.7 * lv) * (on ? 1 : 0.2) * big;
      }
    }
    /* stones and gravel rattling in the wheel arches and on the floor */
    if (go && !p.air && p.spd > 2) {
      const k = groundKind(p),
        gk = k == 'gravel' ? 1 : k == 'sand' ? 0.65 : k == 'snow' ? 0.22 : k == 'grass' ? 0.15 : 0;
      if (
        gk &&
        Math.random() <
          clamp(gk * (p.spd / 30) * (0.45 + (p.spin ? 0.6 : 0) + Math.abs(p.vlat) * 0.04 + (p.off ? 0.5 : 0)), 0, 0.75)
      )
        sfxStone(gk * vol, k);
    }
    /* on tarmac a slide is a tyre screech, not a gravel hiss */ if (groundKind(p) == 'tarmac') {
      scrch = ph == 'pause' ? 0 : clamp((Math.abs(p.vlat) - 1.2) * 0.012, 0, 0.05) + (p.spin && p.spd > 2 ? 0.02 : 0);
      sk *= 0.2;
    }
    eg *= vol;
    sk *= vol;
    scrch *= vol;
    rasp *= vol;
    harsh *= vol;
    whV *= vol;
    tbV *= vol;
    tbH *= vol;
  }
  const inG = [
    'garage',
    'depart',
    'tune',
    'parts',
    'paint',
    'dealer',
    'notebook',
    'mag',
    'data',
    'events',
    'results',
    'shelf',
    'stats',
    'finance',
    'records',
    'trophies',
    'sponsors',
    'world',
    'wrank',
    'lbname',
    'lbcode',
    'settings',
    'patch',
    'credits',
    'loading'
  ].includes(scr);
  if (inG) hum = 0.004;
  if (inG && driveIn < 1 && driveIn > 0.15 && driveIn < 0.85) {
    const q = clamp((driveIn - 0.2) / 0.58, 0, 1);
    eg = 0.12 * (1 - q * 0.6);
    ef = 52 - q * 26;
    engF.frequency.setTargetAtTime(760 - q * 400, t, 0.05);
  }
  if (garageRev(t)) {
    const r = GREV.rpm,
      d = curDef(),
      cls = d.cls | 0,
      ag = AGG[cls] || 0.6,
      on = GREV.thr0;
    eg = (0.04 + r * 0.08) * ([1, 1.1, 1.25, 1.4][cls] || 1);
    ef = (23 + r * 70 + (Math.random() - 0.5) * 1.2) * (1.3 + 0.09 * cls);
    engF.frequency.setTargetAtTime((400 + r * 1350) * (1 + 0.3 * ag), t, 0.04);
    rasp = (0.01 + 0.04 * r) * ag * (on ? 1 : 0.45);
    raspHz = ef;
    raspBp = 1100 + r * 2000 + ag * 500;
    harsh = eg * (0.2 + 0.5 * r) * ag * (on ? 1 : 0.5);
    if (hasTurbo(d, curOwn().parts)) {
      tbF = 2400 + GREV.boost * 3600 + r * 1400;
      tbV = 0.005 * GREV.boost * (on ? 1 : 0.3);
      tbH = 0.012 * GREV.boost * r * (on ? 1 : 0.2);
    }
  }
  {
    let tg = 0,
      tf = 60;
    if (scr == 'title' && !fade) {
      const x = titleCarX();
      if (x != null) {
        const d = (x - LW / 2) / (LW / 2 + 40);
        tg = 0.035 * Math.max(0, 1 - Math.abs(d)) ** 1.5;
        const ph = ((x + 40) / 70) % 1;
        tf = (70 + ph * 55) * (d < 0 ? 1.08 : 0.92);
      }
    }
    if (!tEng) {
      tEng = AC.createOscillator();
      tEng.type = 'sawtooth';
      const f = AC.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 700;
      tEngG = AC.createGain();
      tEngG.gain.value = 0;
      tEng.connect(f);
      f.connect(tEngG);
      tEngG.connect(master);
      tEng.start();
    }
    tEngG.gain.setTargetAtTime(tg, t, 0.12);
    tEng.frequency.setTargetAtTime(tf, t, 0.04);
  }
  if (scr == 'garage' && Math.random() < 0.002) buzz();
  musicTick();
  if (t > nextCrow) {
    if (nextCrow > 0) crow(inG ? 0.18 : scr == 'race' ? 0.3 : 0.45);
    nextCrow = t + 6 + Math.random() * 14;
  }
  callVoxTick();
  if (
    scr == 'garage' &&
    save &&
    save.callQ &&
    save.callQ.length &&
    !callOpen &&
    t > nextRing &&
    !(typeof fanUntil != 'undefined' && t < fanUntil)
  ) {
    nextRing = t + ring() + 1.4;
  }
  if (inG) garageAmb(t);
  if (ambGust > 0) ambGust--;
  if (RP) brakeSqueal(t, RP, ph, vol);
  else if (sqG) {
    sqG.gain.setTargetAtTime(0, t, 0.03);
    sqWas = false;
  }
  {
    if (!scrO) {
      scrO = AC.createOscillator();
      scrO.type = 'sawtooth';
      scrO.frequency.value = 1000;
      scrF = AC.createBiquadFilter();
      scrF.type = 'bandpass';
      scrF.frequency.value = 1150;
      scrF.Q.value = 5;
      scrG = AC.createGain();
      scrG.gain.value = 0;
      scrO.connect(scrF);
      scrF.connect(scrG);
      scrG.connect(master);
      scrO.start();
    }
    scrG.gain.setTargetAtTime(scrch, t, 0.05);
    if (scrch > 0) {
      scrO.frequency.setTargetAtTime(900 + Math.random() * 260, t, 0.02);
      scrF.frequency.setTargetAtTime(1050 + Math.random() * 250, t, 0.03);
    }
  }
  engG.gain.setTargetAtTime(eg, t, 0.08);
  eng.frequency.setTargetAtTime(ef, t, 0.05);
  eng2.frequency.setTargetAtTime(ef * 0.5, t, 0.05);
  eng3.frequency.setTargetAtTime(ef * 1.5, t, 0.05);
  skG.gain.setTargetAtTime(sk, t, 0.05);
  if (raspG) {
    raspG.gain.setTargetAtTime(rasp, t, 0.06);
    raspAM.gain.setTargetAtTime(rasp, t, 0.06);
    raspLfo.frequency.setTargetAtTime(raspHz, t, 0.04);
    raspF.frequency.setTargetAtTime(raspBp, t, 0.05);
    harshG.gain.setTargetAtTime(harsh, t, 0.06);
    whG.gain.setTargetAtTime(whV, t, 0.08);
    whO.frequency.setTargetAtTime(whF, t, 0.05);
    tbG.gain.setTargetAtTime(tbV, t, 0.07);
    tbO.frequency.setTargetAtTime(tbF, t, 0.06);
    tbHG.gain.setTargetAtTime(tbH, t, 0.07);
  }
  if (echoIn) echoIn.gain.setTargetAtTime(RP && isTunnelAt[RP.idx] ? 0.8 * vol : 0, t, 0.12);
  humG.gain.setTargetAtTime(hum, t, 0.2);
  const gust = 0.045 + 0.03 * Math.sin(fr * 0.004) + 0.02 * Math.sin(fr * 0.0173) + 0.012 * Math.sin(fr * 0.041);
  windG.gain.setTargetAtTime(
    inG
      ? ambGust > 0
        ? ambGustV * Math.sin((Math.PI * ambGust) / ambGustL)
        : 0
      : Math.max(0.01, gust) + (scr == 'race' && currentTrackIndex == 1 ? 0.03 : 0),
    t,
    0.3
  );
}

function step() {
  fr++;
  for (const f of FLAKES) {
    f.y += 0.12 + f.z * 0.33;
    f.x += Math.sin(fr * 0.01 + f.z * 10) * 0.1 - 0.08 * f.z;
    if (f.y > LH) {
      f.y = -2;
      f.x = Math.random() * LW;
    }
    if (f.x < -2) f.x = LW + 1;
  }
  /* the player's reset (R) starts here, before the fade moves on, exactly as the server's replay does it (worker/replay.js) */
  if (scr == 'race' && session && session.rq && session.phase != 'pause' && !fade) {
    session.rq = 0;
    if (session.phase == 'go' && session.player.fin == null) {
      session.rqNow = 1;
      fadeTo(plReset);
    }
  }
  if (fade) {
    fade.t++;
    if (fade.t == 20) fade.cb();
    if (fade.t >= 40) fade = null;
  }
  pollPad();
  touchPoll();
  if (scr == 'race' && session) stepRace();
  if (scr == 'replay') stepReplay();
  if (scr == 'depart') {
    if (leaveFn) {
      driveIn = Math.max(0.02, driveIn - 1 / 190);
      if (driveIn <= 0.02) {
        const f = leaveFn;
        leaveFn = null;
        f();
      }
    }
  } else if (driveIn < 1) driveIn = Math.min(1, driveIn + 1 / 230);
  audioUpdate();
  stepGarageExhaust();
}
function draw() {
  HOT = [];
  rawT();
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  uiT();
  SCREENS[scr].draw();
  if (fade) {
    uiT();
    const a = fade.t < 20 ? fade.t / 20 : (40 - fade.t) / 20;
    g.fillStyle = 'rgba(0,0,0,' + a.toFixed(3) + ')';
    g.fillRect(0, 0, LW, LH);
  }
  drawTouchUI();
  uiT();
  drawSaveNote();
  if (showFps) {
    /* small, in the bottom left corner, clear of the HUD */ uiT();
    const f = Math.round(FPS),
      t = f + ' FPS' + (DET < 0.99 ? ' D' + Math.round(DET * 100) : ''),
      lw = t.length * 3.05 + 3,
      yb = scr == 'race' && session && camMode != 2 && session.phase != 'done' ? LH - 16 : LH;
    g.fillStyle = 'rgba(4,6,12,.6)';
    g.fillRect(0, yb - 8, lw, 8);
    txt(t, 1.6, yb - 2, f < 30 ? '#ff6050' : f < 45 ? '#e8c040' : '#c8d0e0', 5, 'left', 0);
  }
  if (PERF.on) {
    /* ?perf: frame rate, detail level, average ms per drawn frame (world and all), ground quads and items */ uiT();
    const t =
        Math.round(FPS) +
        ' FPS D' +
        Math.round(DET * 100) +
        '  WORLD ' +
        PERF.sw.toFixed(1) +
        'MS  DRAW ' +
        PERF.sd.toFixed(1) +
        'MS  ' +
        PERF.q +
        ' Q ' +
        PERF.n +
        ' IT',
      lw = t.length * 3.05 + 3;
    g.fillStyle = 'rgba(4,6,12,.7)';
    g.fillRect(0, 0, lw, 8);
    txt(t, 1.6, 6, '#c8d0e0', 5, 'left', 0);
  }
}
let last = performance.now(),
  acc = 0,
  FPS = 60,
  fpsN = 0,
  fpsT = performance.now(),
  fpsGood = 0,
  DET = 1,
  showFps = (() => {
    try {
      return localStorage.getItem('sisurally_fps2') == '1';
    } catch (e) {
      return false;
    }
  })();
function fpsTick(now) {
  fpsN++;
  if (now - fpsT < 500) return;
  FPS = (fpsN * 1000) / (now - fpsT);
  fpsN = 0;
  fpsT = now;
  if (PERF.on) {
    PERF.sw = PERF.dr ? PERF.w / PERF.dr : 0;
    PERF.sd = PERF.dr ? PERF.d / PERF.dr : 0;
    PERF.w = PERF.d = PERF.dr = 0;
  }
  if (OPT.det) {
    DET = DETF[OPT.det];
    return;
  }
  if (scr != 'race') return;
  if (FPS < 34) {
    DET = Math.max(0.35, DET - (FPS < 25 ? 0.15 : 0.08));
    fpsGood = 0;
  } else if (FPS > 52) {
    if (++fpsGood >= 4 && DET < 1) {
      DET = Math.min(1, DET + 0.05);
      fpsGood = 2;
    }
  } else fpsGood = 0;
}
function loop(now) {
  acc += Math.min(100, now - last);
  last = now;
  fpsTick(now);
  let n = 0;
  const SD = 1000 / 60 / (scr == 'race' ? 1.15 : 1);
  while (acc >= SD && n < 5) {
    step();
    acc -= SD;
    n++;
  }
  if (n == 5) acc = 0;
  /* draw only when the game moved on: on a 120 or 144 Hz screen the same picture is not drawn two or three times over
    (the canvas keeps the last one); the very first frame always draws */
  if (n > 0 || !drawn0) {
    drawn0 = true;
    const t0 = PERF.on ? performance.now() : 0;
    try {
      draw();
    } catch (e) {
      console.error(e);
      rawT();
    }
    if (PERF.on) {
      PERF.d += performance.now() - t0;
      PERF.dr++;
    }
  }
  requestAnimationFrame(loop);
}
let drawn0 = false;
save = loadSave();
sel = 0;
c.focus();
requestAnimationFrame(loop);
/* start the music straight away: browsers that allow autoplay play it at once, the rest stay suspended
   until the very first key, click or touch anywhere on the page, not only a click on the title screen */
initAudio();
for (const ev of ['pointerdown', 'mousedown', 'keydown', 'touchstart', 'touchend'])
  document.addEventListener(
    ev,
    () => {
      initAudio();
    },
    { capture: true, passive: true }
  );
