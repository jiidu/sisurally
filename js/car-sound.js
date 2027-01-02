/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* The cars' sounds: engine, turbo, brakes, tyres and the revving in the garage */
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
