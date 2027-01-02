/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* The audio graph, the basic tones and noises, the volume and mute settings */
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
