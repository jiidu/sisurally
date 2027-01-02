/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Sound effects: the garage and its animals, telephones, the weather, crashes and the menus */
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
