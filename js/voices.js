/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Made-up voices: the co-driver on the intercom and the callers on the garage phone */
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
