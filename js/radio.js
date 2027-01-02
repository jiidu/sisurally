/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* The radio: its stations, the recordings, the DJ, the advertisements and which music plays when */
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
