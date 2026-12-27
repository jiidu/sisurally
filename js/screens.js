/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Screens: title, story, garage, events, tuning, parts, dealer, notebook, data, results, ending, HUD. */
let loadPick = 0,
  lokiLast = -1,
  scr = 'title',
  sel = 0,
  callOpen = null,
  evMode = 0,
  evSel = 0,
  tuneRet = null,
  pending = null,
  driveIn = 1,
  carRot = 0,
  gsel = 0,
  cameFromRace = false,
  RES = null,
  storyT = 0,
  tuneTrack = 0,
  tuneLast = null,
  nbPage = 0,
  evTrack = 0,
  wipeAsk = false,
  tipIdx = 0,
  msgBox = null,
  loadT = 0,
  camMode = (() => {
    try {
      const v = localStorage.getItem('sunrise_cam2');
      return v == null ? 2 : +v;
    } catch (e) {
      return 2;
    }
  })();
const FLAKES = [];
for (let i = 0; i < 520; i++) FLAKES.push({ x: Math.random() * LW, y: Math.random() * LH, z: Math.random() });

/* ---------- save ---------- */
let SLOT = (() => {
    try {
      return Math.min(2, Math.max(0, +localStorage.getItem('sisurally_slot') || 0));
    } catch (e) {
      return 0;
    }
  })(),
  tSlot = -1,
  SLOTC = null;
const slotKey = n => 'sunrise_rally_save_v1' + (n ? '_s' + (n + 1) : '');
function setSlot(n) {
  SLOT = n;
  PHOTOS = null;
  try {
    localStorage.setItem('sisurally_slot', n);
  } catch (e) {}
}
let save = null;
/* the garage's comments: a few to choose from, never the same one twice in a row */
const SAYL = {};
function sayOne(k, L) {
  let i;
  do {
    i = (Math.random() * L.length) | 0;
  } while (L.length > 1 && i === SAYL[k]);
  SAYL[k] = i;
  return L[i];
}
const SAY = {
  washed: [
    'Clean as new. Even the wheel arches. Loki slept through the whole thing.',
    'Shining like a new coin. It will last until the first puddle.',
    'All the mud is in the bucket now, and some of it on me.',
    'Washed and dried. You can see the paint again, rust and all.',
    'Squeaky clean. Loki opened one eye, saw the bucket and went back to sleep.'
  ],
  clean: [
    'Nothing to wash. The car is as clean as it will ever be.',
    'It is clean already. Washing it again only wears off the paint.',
    'Not a speck of dirt on it. Go and get it muddy first.'
  ],
  coffee: [
    'Ahh. Wide awake now, and the game is saved. Good thing coffee is still cheap these days, a lot cheaper than tires.',
    'Strong and black, the way Grandpa made it. Game saved.',
    'That hit the spot. My hands feel steady on the wheel already. Game saved.',
    'Fresh from the pot. The whole garage smells of coffee now. Game saved.'
  ],
  refill: [
    'Game saved. Already had my cup though, any more and my hands start shaking.',
    'Game saved. One cup is enough, a second one and I will be steering by the twitches.',
    'Game saved. The pot is still warm, but I will save the rest for after the stage.'
  ],
  nocall: [
    'Nobody is calling right now.',
    'The phone is quiet. Maybe they are all out driving.',
    'Not a ring. I checked the line: it works, nobody is calling.',
    'Silent. The sponsors must be having their lunch.'
  ],
  repair: [
    'Knocked the dents out. Repairs cost ',
    'A hammer, some filler and a long night. Repairs cost ',
    'Straightened the worst of it. Repairs cost '
  ],
  declined: [
    ' - said no. Brave... or stupid.',
    ' - turned them down. There will be other offers. Probably.',
    ' - not this time. Hope I do not regret it in the spring.'
  ]
};
/* every career starts in a rusty old BAAS 96 that has seen better winters */
function newSave() {
  const st = Object.assign(newOwn(), {
      look: Object.assign(defLook(carBy('sappo')), {
        rust: 1,
        stripes: 0,
        txt: '',
        number: 0,
        lights: 0,
        rim: 0,
        wheels: 0,
        flaps: 1,
        flapsV: 1,
        seed: 1 + ((Math.random() * 999) | 0)
      })
    }),
    s = {
      money: 2000,
      cls: 0,
      car: 'sappo',
      owned: { sappo: st },
      results: {},
      best: [],
      beat: [],
      raceN: 0,
      legend: false,
      ended: false,
      sponsors: [],
      callQ: [],
      called: [],
      numV: 1,
      diffV: 1
    };
  return s;
}
/* five deals at most: with five nobody new calls */
const SPON_MAX = 5;
const sponFull = () => (save.sponsors || []).length >= SPON_MAX;
function queueFirstOffers() {
  if (sponFull()) return;
  const early = SPONSORS.filter(
    q => q.cls == 0 && !save.sponsors.includes(q.id) && !save.called.includes(q.id) && !save.callQ.includes(q.id)
  ).sort(() => Math.random() - 0.5);
  if (early.length) save.callQ.push(early[0].id);
}
function queueCall() {
  save.callQ = save.callQ || [];
  save.called = save.called || [];
  save.sponsors = save.sponsors || [];
  if (sponFull()) return;
  const cc = save.cls,
    c = SPONSORS.filter(
      q =>
        q.cls <= cc &&
        q.cls >= cc - 1 &&
        !save.sponsors.includes(q.id) &&
        !save.called.includes(q.id) &&
        !save.callQ.includes(q.id)
    );
  if (c.length) save.callQ.push(c[(Math.random() * c.length) | 0].id);
}
function callOf(e) {
  return typeof e == 'string' ? { t: 'offer', id: e } : e;
}
function queueMisc() {
  save.callQ = save.callQ || [];
  let i;
  do {
    i = (Math.random() * MISC.length) | 0;
  } while (i == save.lastMisc && MISC.length > 1);
  save.lastMisc = i;
  save.callQ.push({ t: 'misc', i });
}
function sponsorMood(pos) {
  const ch = pos >= 4 ? 0.25 : pos == 3 ? 0.1 : pos == 2 ? 0.04 : 0;
  for (const id of (save.sponsors || []).slice())
    if (Math.random() < ch) {
      save.sponsors.splice(save.sponsors.indexOf(id), 1);
      save.called.push(id);
      save.callQ.push({ t: 'quit', id, why: 'lose' });
      return;
    }
}
function answerCall(yes) {
  const e = callOf(save.callQ.shift());
  callOpen = null;
  /* the new version call: restart now, or it waits for the next start */
  if (e.t == 'update') {
    if (yes) {
      sfxOk();
      writeSave();
      setTimeout(() => location.reload(), 150);
    } else {
      sfxSel();
      msgBox = 'The new version is waiting. It comes in the next time the game starts.';
    }
    return;
  }
  if (e.t == 'offer') {
    const sp = SPONSORS.find(q => q.id == e.id);
    save.called.push(e.id);
    /* an offer that was already waiting when the last free place was taken: there is no room left on the car */
    if (yes && sponFull()) {
      msgBox = 'No room left on the car: five sponsors is the most it takes. End a deal on the sponsors screen first.';
      save.called.pop();
      sfxNo();
      autoSave();
      return;
    }
    if (yes) {
      const rv = save.sponsors.filter(id => {
        const q = SPONSORS.find(z => z.id == id);
        return q && q.cat == sp.cat;
      });
      save.sponsors.push(e.id);
      msgBox = sp.n + ' is now on your car. They pay ' + mk(sp.per) + ' every race.';
      for (const r of rv)
        if (Math.random() < 0.6) {
          save.sponsors.splice(save.sponsors.indexOf(r), 1);
          save.callQ.push({ t: 'quit', id: r, why: 'rival', rival: e.id });
        }
      sfxCash();
    } else {
      msgBox = sp.n + sayOne('declined', SAY.declined);
      sfxSel();
    }
  } else if (e.t == 'quit') {
    const sp = SPONSORS.find(q => q.id == e.id);
    msgBox = (sp ? sp.n : 'They') + ' pulled out. The sticker comes off with a hair dryer. Others will call.';
    sfxSel();
  } else if (e.t == 'dirt') {
    msgBox = 'The bucket and the sponge are on the garage floor. Better wash the car before the next start.';
    sfxSel();
  } else {
    const m = MISC[e.i] || MISC[0];
    if (m.mk) {
      save.money = Math.max(0, save.money + m.mk);
      if (m.mk > 0) finAdd('other', m.mk);
      m.mk > 0 ? sfxCash() : sfxSel();
    } else sfxSel();
    msgBox = null;
  }
  autoSave();
}
function newOwn() {
  return { parts: {}, setups: {} };
}
/* ---------- the books: what was earned, what the repairs cost, and the tax on it ----------
   inc and rep run from one tax visit to the next; the rest are totals for the career. Saves from before 0.4.30 start from zero here */
const TAX_I = VISITORS.findIndex(v => v.t == 'tax'),
  BEAR_I = VISITORS.findIndex(v => v.t == 'bear');
function fin() {
  return (
    save.fin ||
    (save.fin = {
      from: save.raceN || 0,
      next: (save.raceN || 0) + TAX.every,
      inc: 0,
      rep: 0,
      debt: null,
      tot: { prize: 0, spon: 0, bonus: 0, other: 0, repair: 0, tax: 0, seized: 0 },
      log: []
    })
  );
}
function finLog(k, a) {
  const L = fin().log,
    r = save.raceN || 0,
    q = L[L.length - 1];
  if (q && q.k == k && q.r == r) q.a += a;
  else L.push({ r, k, a });
  while (L.length > 24) L.shift();
}
function finAdd(k, a) {
  if (!a) return;
  const F = fin();
  F.tot[k] = (F.tot[k] || 0) + a;
  if (k == 'prize' || k == 'spon' || k == 'bonus') F.inc += a;
  if (k == 'repair') F.rep += a;
  finLog(k, k == 'repair' || k == 'tax' || k == 'seized' || k == 'sabo' ? -a : a);
}
const taxDue = () => {
  const F = fin();
  return Math.max(0, Math.round(((F.inc - F.rep) * TAX.rate) / 50) * 50);
};
/* a bill the tax man has already written: waiting at the door, or a refused one on its way back */
function taxOpen() {
  const F = fin(),
    v = (save.visitQ || []).find(e => e.i == TAX_I || e.i == BEAR_I);
  return F.debt ? F.debt.amt : v ? v.amt : 0;
}
/* after every race: a refused bill comes back at once, a new one every few races */
function taxTick() {
  const F = fin(),
    n = save.raceN;
  save.visitQ = save.visitQ || [];
  if (F.debt) {
    if (n >= F.debt.at) {
      save.visitQ.push({ i: TAX_I, amt: F.debt.amt, again: 1 });
      F.debt = null;
    }
    return;
  }
  if (n < F.next || taxOpen()) return;
  const amt = taxDue();
  F.next = n + TAX.every;
  if (!amt) return;
  save.visitQ.push({ i: TAX_I, amt, inc: F.inc, rep: F.rep });
  F.inc = F.rep = 0;
}
function taxAnswer(yes, e) {
  const F = fin();
  if (yes && save.money >= e.amt) {
    save.money -= e.amt;
    finAdd('tax', e.amt);
    msgBox = 'Paid ' + mk(e.amt) + ' in tax. He counted it twice and left a receipt.';
    sfxSel();
    return;
  }
  if (e.again) {
    save.visitQ.unshift({ i: BEAR_I, amt: e.amt, again: 1 });
    msgBox = null;
    sfxNo();
    return;
  }
  const paid = yes ? save.money : 0;
  if (paid) {
    save.money -= paid;
    finAdd('tax', paid);
  }
  const amt = Math.ceil(((e.amt - paid) * TAX.late) / 50) * 50;
  F.debt = { amt, at: (save.raceN || 0) + 1 };
  msgBox =
    (paid ? 'The tax man took the last ' + mk(paid) + '. ' : 'The tax man left without his money. ') +
    'He is back after the next race, and the bill is ' +
    mk(amt) +
    ' then. Last chance.';
  sfxNo();
}
/* the tax bear takes the car worth closest to the debt, and gives no change. The last car is never taken: then cash and parts go */
const carWorth = id =>
  carBy(id).price + PARTS.reduce((a, p) => a + (save.owned[id].parts[p.id] ? partCost(p, carBy(id)) : 0), 0);
function bearPick(amt) {
  const L = Object.keys(save.owned).filter(id => carBy(id));
  if (L.length < 2) return null;
  const V = L.map(id => ({ id, v: carWorth(id) })).filter(q => q.v > 0);
  return V.length ? V.sort((a, b) => Math.abs(a.v - amt) - Math.abs(b.v - amt))[0].id : null;
}
let bearRide = null;
function bearTake(e) {
  const id = bearPick(e.amt);
  if (id) {
    const was = save.car,
      v = carWorth(id),
      nm = carBy(id).n;
    save.visitQ.unshift(e);
    save.car = id;
    bearRide = nm;
    departThen(() => {
      bearRide = null;
      save.visitQ.shift();
      delete save.owned[id];
      save.car =
        was != id
          ? was
          : Object.keys(save.owned)
              .filter(q => carBy(q))
              .sort((a, b) => carWorth(b) - carWorth(a))[0];
      finAdd('seized', v);
      go('garage');
      msgBox = 'The tax bear drove off in your ' + nm + '. The debt is settled. He gave no change.';
      autoSave();
    });
    return;
  }
  const own = curOwn(),
    cash = Math.min(save.money, e.amt),
    got = [];
  let left = e.amt - cash,
    v = 0;
  save.money -= cash;
  if (cash) finAdd('tax', cash);
  while (left > 0) {
    const P = PARTS.filter(p => own.parts[p.id] && !PARTS.some(q => q.req == p.id && own.parts[q.id])).sort(
      (a, b) => b.base - a.base
    );
    if (!P.length) break;
    const c = partCost(P[0], curDef());
    delete own.parts[P[0].id];
    got.push(P[0].n);
    left -= c;
    v += c;
  }
  if (v) finAdd('seized', v);
  msgBox =
    'The tax bear will not take your last car. ' +
    (cash ? 'He took ' + mk(cash) + (got.length ? ' and ' : '.') : 'He took ') +
    (got.length
      ? got.length > 2
        ? got.length + ' parts off it.'
        : got.join(' and ') + '.'
      : cash
        ? ''
        : 'one look at the garage and left, shaking his head.');
  sfxNo();
}
/* ---------- a dirty car at the start of a race: the sponsors pay less, ring, ring again, and then one of them leaves ---------- */
const DIRTY = 0.5,
  isDirty = () => {
    const d = curOwn().dirt;
    return !!d && d.v >= DIRTY;
  };
function dirtCheck(v) {
  const S = save.sponsors || [];
  if (v < DIRTY) {
    save.dirtN = 0;
    save.dirtId = null;
    return 0;
  }
  if (!S.length) return 0;
  const same = S.includes(save.dirtId);
  let n = same ? (save.dirtN || 0) + 1 : Math.max(1, Math.min(2, (save.dirtN || 0) + 1));
  if (!same) save.dirtId = S[(Math.random() * S.length) | 0];
  const id = save.dirtId,
    cut = n == 1 ? 0.25 : 0.5;
  save.callQ = save.callQ || [];
  if (n > 2) {
    S.splice(S.indexOf(id), 1);
    save.called.push(id);
    save.callQ.push({ t: 'quit', id, why: 'dirt' });
    /* the next one starts from the last warning */ n = 1;
    save.dirtId = null;
  } else save.callQ.push({ t: 'dirt', id, n });
  save.dirtN = n;
  return cut;
}
function hasSave(n) {
  try {
    return !!localStorage.getItem(slotKey(n == null ? SLOT : n));
  } catch (e) {
    return false;
  }
}
function loadSave(n) {
  try {
    const s = JSON.parse(localStorage.getItem(slotKey(n == null ? SLOT : n)));
    if (s && s.owned) {
      s.sponsors = s.sponsors || [];
      if (s.sponsors.length > SPON_MAX) {
        const per = id => {
          const q = SPONSORS.find(z => z.id == id);
          return q ? q.per : 0;
        };
        const keep = s.sponsors
          .slice()
          .sort((a, b) => per(b) - per(a))
          .slice(0, SPON_MAX);
        s.called = (s.called || []).concat(s.sponsors.filter(id => !keep.includes(id)));
        s.sponsors = s.sponsors.filter(id => keep.includes(id));
      }
      s.callQ = (s.callQ || []).filter(c => !(c && c.t == 'update'));
      s.called = s.called || [];
      s.visitQ = s.visitQ || [];
      if (!s.raceN) s.callQ = [];
      /* 0.3.4 added rally numbers: old saves stored the place in the shorter list */ if (!s.numV) {
        const OLD = ['', '1', '7', '11', '23', '37', '55', '69', '99'];
        for (const k in s.owned) {
          const L = s.owned[k] && s.owned[k].look;
          if (L && L.number) L.number = Math.max(0, KIT.number.o.indexOf(OLD[L.number] || ''));
        }
        s.numV = 1;
      }
      /* 0.4.39: every car has some diff lock as standard; the old default was an open diff (0%) */ if (!s.diffV) {
        for (const k in s.owned) {
          const S = s.owned[k] && s.owned[k].setups;
          if (S) for (const t in S) if (S[t] && !S[t].diff) S[t].diff = DEF_SETUP.diff;
        }
        s.diffV = 1;
      }
      return s;
    }
  } catch (e) {}
  return null;
}
function writeSave() {
  SLOTC = null;
  try {
    localStorage.setItem(slotKey(SLOT), JSON.stringify(save));
  } catch (e) {}
}
/* autosave at sensible moments (after a race, a purchase, a deal, leaving the tuning bench) with a small note in the corner */
let saveMsg = null;
function saveNote(t) {
  saveMsg = { t, f: 0 };
}
function autoSave() {
  writeSave();
  saveNote('AUTOSAVED');
}
function drawSaveNote() {
  if (!saveMsg) return;
  const m = saveMsg;
  m.f++;
  if (m.f > 150) {
    saveMsg = null;
    return;
  }
  const a = Math.min(1, m.f / 10, (150 - m.f) / 20),
    w = m.t.length * 4.2 + 20,
    x = scr == 'race' ? (LW - w) / 2 : LW - w - 4,
    y = scr == 'garage' ? 13 : scr == 'race' ? 14 : 4;
  g.globalAlpha = a;
  g.fillStyle = 'rgba(10,14,28,.92)';
  g.fillRect(x, y, w, 11);
  g.fillStyle = '#f0c840';
  g.fillRect(x, y, 2, 11);
  /* little spinning floppy */ g.fillStyle = '#5a7ab8';
  g.fillRect(x + 5, y + 2.5, 6, 6);
  g.fillStyle = '#e8ecf4';
  g.fillRect(x + 6.5, y + 2.5, 3, 2.2);
  g.fillStyle = '#1a2440';
  g.fillRect(x + 6.5, y + 6, 3, 2.5);
  txt(m.t, x + 14, y + 7.8, m.f < 40 && (m.f >> 2) & 1 ? '#ffffff' : '#f0c840', 5.5);
  g.globalAlpha = 1;
}
const curDef = () => carBy(save.car),
  curOwn = () => {
    const o = save.owned[save.car];
    if (!o.look) o.look = defLook(curDef());
    fixLook(o.look);
    return o;
  };
function getSetup(ti) {
  const o = curOwn();
  if (!o.setups[ti]) o.setups[ti] = Object.assign({}, DEF_SETUP);
  return o.setups[ti];
}

/* ---------- backgrounds ---------- */
const mStars = [],
  farT = [],
  nearT = [];
(() => {
  const r = rng(11);
  for (let i = 0; i < 80; i++)
    mStars.push({ x: (r() * LW) | 0, y: (r() * 100) | 0, p: (r() * 240) | 0, c: r() < 0.3 ? '#8f9cb8' : '#4a5674' });
  for (let x = 0; x < LW; x += 3 + r() * 4) farT.push({ x, h: 4 + r() * 7 });
  for (let i = 0; i < 8; i++) {
    nearT.push({ x: r() * 46, h: 34 + r() * 34, b: 168 + r() * 12 });
    nearT.push({ x: LW - r() * 46, h: 34 + r() * 34, b: 168 + r() * 12 });
  }
  nearT.sort((a, b) => a.b - b.b);
})();
const hillY = x => 104 + Math.sin(x * 0.021) * 7 + Math.sin(x * 0.053 + 1) * 4,
  groundY = x => 146 + Math.sin(x * 0.03 + 2) * 3;
function spruceSil(x, b, h, c1, c2) {
  c1 = c1 || '#22304a';
  c2 = c2 || '#e8d8d8';
  g.fillStyle = c1;
  g.fillRect(x - 1, b - h * 0.12, 2, h * 0.12);
  for (let k = 0; k < 4; k++) {
    const by = b - h * (0.08 + k * 0.21),
      ty = by - h * 0.32,
      w = h * (0.3 - k * 0.06);
    g.fillStyle = c1;
    tri(x, ty, x - w, by, x + w, by);
    g.fillStyle = c2;
    tri(x, ty, x - w * 0.8, by - h * 0.03, x - w * 0.1, by - h * 0.07);
  }
}
function drawNight(tl) {
  const gr = g.createLinearGradient(0, 0, 0, 118);
  gr.addColorStop(0, '#3e5a96');
  gr.addColorStop(0.45, '#9c8cbc');
  gr.addColorStop(0.8, '#f0aa8c');
  gr.addColorStop(1, '#ffd49a');
  g.fillStyle = gr;
  g.fillRect(0, 0, LW, 118);
  g.fillStyle = 'rgba(255,255,255,.04)';
  for (let y = 0; y < 118; y += 3) g.fillRect(0, y, LW, 1);
  for (const s of mStars)
    if (s.y < 26) {
      g.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.2 * Math.sin(fr * 0.02 + s.p)).toFixed(2) + ')';
      g.fillRect(s.x, s.y, 1, 1);
    }
  if (tl) aurora();
  const sx = 196,
    sy = 102 + Math.sin(fr * 0.002) * 1.5;
  for (const [r, a] of [
    [70, 0.08],
    [40, 0.14],
    [22, 0.3]
  ]) {
    g.fillStyle = 'rgba(255,214,150,' + a + ')';
    g.beginPath();
    g.arc(sx, sy, r, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#fff3d8';
  g.beginPath();
  g.arc(sx, sy, 11, 0, TAU);
  g.fill();
  g.fillStyle = '#8a80b0';
  g.beginPath();
  g.moveTo(0, LH);
  for (let x = 0; x <= LW; x += 4) g.lineTo(x, hillY(x));
  g.lineTo(LW, LH);
  g.fill();
  g.fillStyle = '#6e6a9c';
  for (const t of farT) {
    const y = hillY(t.x) + 1;
    tri(t.x, y - t.h, t.x - t.h * 0.3, y, t.x + t.h * 0.3, y);
  }
  if (tl) {
    titleCabin();
    titleElk();
  }
  g.fillStyle = '#dcd2e2';
  g.beginPath();
  g.moveTo(0, LH);
  for (let x = 0; x <= LW; x += 4) g.lineTo(x, groundY(x));
  g.lineTo(LW, LH);
  g.fill();
  g.fillStyle = '#fbe6d6';
  for (let x = 0; x < LW; x += 4) g.fillRect(x, groundY(x) | 0, 4, 1.2);
  if (tl) {
    g.fillStyle = 'rgba(150,140,190,.28)';
    for (let x = 0; x < LW; x += 2) {
      const y = groundY(x);
      g.fillRect(x, y + 2.2, 2, 0.8);
      g.fillRect(x, y + 6.4, 2, 1);
    }
    titleHare(0);
    titleCar();
    titleFox();
    titleHare(1);
  }
  g.fillStyle = 'rgba(120,110,170,.22)';
  for (const t of nearT) {
    const dir = t.x < LW / 2 ? -1 : 1;
    g.beginPath();
    g.moveTo(t.x - 3, t.b);
    g.lineTo(t.x + 3, t.b);
    g.lineTo(t.x + dir * t.h * 1.4, t.b + 6);
    g.lineTo(t.x + dir * t.h * 1.4 - 6 * dir, t.b + 8);
    g.fill();
  }
  for (const t of nearT) spruceSil(t.x, t.b, t.h);
  if (tl) titleOwl();
  for (let i = 0; i < (tl ? 150 : 40); i++) {
    const f = FLAKES[i];
    g.fillStyle = 'rgba(255,255,255,' + (0.4 + f.z * 0.5).toFixed(2) + ')';
    const s = f.z > 0.8 ? 1.4 : 0.8;
    g.fillRect(f.x, f.y, s, s);
  }
}
function aurora() {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let b = 0; b < 3; b++) {
    const y0 = 8 + b * 7,
      col = b == 1 ? [150, 110, 230] : [90, 240, 160];
    for (let x = 0; x < LW; x += 2) {
      const w = Math.sin(x * 0.018 + fr * 0.006 + b * 2) * 6 + Math.sin(x * 0.047 - fr * 0.009 + b) * 3,
        a = Math.max(0, Math.sin(x * 0.011 + fr * 0.004 + b * 1.7)) * 0.13 * (1 - b * 0.25),
        h = 14 + Math.sin(x * 0.03 + fr * 0.01 + b) * 6;
      if (a < 0.01) continue;
      const gr = g.createLinearGradient(0, y0 + w, 0, y0 + w + h);
      gr.addColorStop(0, 'rgba(' + col + ',0)');
      gr.addColorStop(0.7, 'rgba(' + col + ',' + a.toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = gr;
      g.fillRect(x, y0 + w, 2, h);
    }
  }
  g.restore();
}
function titleCabin() {
  const x = 62,
    y = hillY(62) + 1;
  g.fillStyle = '#4a4470';
  g.fillRect(x - 6, y - 6, 12, 6);
  g.beginPath();
  g.moveTo(x - 8, y - 6);
  g.lineTo(x, y - 11);
  g.lineTo(x + 8, y - 6);
  g.closePath();
  g.fill();
  g.fillStyle = '#f4f0fa';
  g.beginPath();
  g.moveTo(x - 8.5, y - 6);
  g.lineTo(x, y - 11.5);
  g.lineTo(x + 8.5, y - 6);
  g.lineTo(x + 7, y - 6.8);
  g.lineTo(x, y - 10.2);
  g.lineTo(x - 7, y - 6.8);
  g.closePath();
  g.fill();
  const fl = 0.75 + 0.25 * Math.sin(fr * 0.13) * Math.sin(fr * 0.071);
  g.fillStyle = 'rgba(255,190,90,' + (0.18 * fl).toFixed(3) + ')';
  g.beginPath();
  g.arc(x - 2, y - 3, 5, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,206,120,' + fl.toFixed(2) + ')';
  g.fillRect(x - 3.5, y - 4.5, 3, 2.5);
  g.fillStyle = '#3a3460';
  g.fillRect(x + 3, y - 12, 2, 4);
  for (let i = 0; i < 6; i++) {
    const t = (fr * 0.006 + i / 6) % 1,
      px = x + 4 + t * 14 + Math.sin(t * 6 + i) * 2,
      py = y - 13 - t * 22;
    g.fillStyle = 'rgba(230,226,240,' + (0.35 * (1 - t)).toFixed(3) + ')';
    g.beginPath();
    g.arc(px, py, 1 + t * 3, 0, TAU);
    g.fill();
  }
}
/* ---------- title screen: a pack of rally cars racing past at dusk ---------- */
const TC_SPD = 1.7,
  TC_LEN = 640;
const TPACK = [
  {
    d: 0,
    lane: 7,
    s: 1.12,
    ph: 0,
    id: 'fjord',
    look: { pi: 0, pi2: 11, pi3: 4, stripes: 2, number: 2, lights: 1, flaps: 1, rim: 4, wheels: 1, flag: 1, flagpos: 0 }
  },
  {
    d: -34,
    lane: 2.5,
    s: 1,
    ph: 2.1,
    id: 'minni',
    look: { pi: 4, pi2: 0, pi3: 0, stripes: 0, number: 5, lights: 2, bumper: 1, flaps: 2, rim: 4, wheels: 1 }
  },
  {
    d: -70,
    lane: -1.5,
    s: 0.9,
    ph: 4.2,
    id: 'audit',
    look: { pi: 12, pi2: 7, pi3: 7, stripes: 0, livery: 3, number: 1, spoiler: 3, lights: 3, rim: 5, wheels: 2 }
  }
];
const tcT = () => fr % TC_LEN;
function tcX(c) {
  const t = tcT();
  return -70 + t * TC_SPD + c.d + Math.sin(t * 0.021 + c.ph) * 12 + Math.sin(t * 0.047 + c.ph * 1.7) * 5;
}
/* lead car position (the hare listens for it) */
function titleCarX() {
  const x = Math.max(...TPACK.map(tcX));
  return x > LW + 90 ? null : x;
}
/* the moment in the loop when the last car has left the screen */
const TC_GONE = (() => {
  for (let t = 60; t < TC_LEN; t++) {
    const x = Math.max(
      ...TPACK.map(c => -70 + t * TC_SPD + c.d + Math.sin(t * 0.021 + c.ph) * 12 + Math.sin(t * 0.047 + c.ph * 1.7) * 5)
    );
    if (x > LW + 90) return t;
  }
  return TC_LEN;
})();
function titleCar() {
  /* once the pack is off the screen, a new one is on its way */ {
    const lp = Math.floor(fr / TC_LEN);
    if (tcT() >= TC_GONE && tcLoop != lp) {
      tcLoop = lp;
      shuffleTitleCars();
    }
  }
  if (titleCarX() == null) return;
  /* speed streaks over the snow */
  g.fillStyle = 'rgba(255,255,255,.35)';
  for (let i = 0; i < 14; i++) {
    const sp = 3 + ((i * 7) % 5),
      x = LW + 30 - ((fr * sp + i * 97) % (LW + 90)),
      y = groundY(x) + 3 + ((i * 5) % 13),
      l = 10 + ((i * 11) % 18);
    g.fillRect(x, y, l, 0.6);
  }
  [...TPACK].sort((a, b) => a.lane - b.lane).forEach(tcDraw);
}
function tcDraw(c) {
  const x = tcX(c);
  if (x < -60 || x > LW + 60) return;
  const s = c.s,
    y = groundY(x) + c.lane,
    a = Math.atan2(groundY(x + 8) - groundY(x - 8), 16),
    t = fr + c.ph * 40,
    bump = Math.sin(t * 0.53) * 0.45 + Math.sin(t * 0.21) * 0.3,
    pitch = Math.sin(t * 0.09) * 0.025;
  /* snow roost behind the rear wheels */
  for (let j = 0; j < 6; j++) {
    const cx = x - 16 * s - j * 8 * s + Math.sin(t * 0.05 + j) * 1.5,
      cy = y - 3 * s - j * 1.8 * s,
      r = (2.5 + j * 2) * s;
    g.fillStyle = 'rgba(248,244,252,' + (0.22 * (1 - j / 6)).toFixed(3) + ')';
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.fill();
  }
  for (let i = 0; i < 34; i++) {
    const sp = 0.8 + ((i * 13) % 7) / 7,
      k = ((t * 2.8 * sp + i * 29) % 100) / 100,
      lift = (4 + ((i * 7) % 5) * 1.8) * s,
      px = x - 13 * s - k * (34 + (i % 6) * 5) * s,
      py = y - 1 - Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.9) * lift + k * k * 3,
      sz = (1 + k * 1.6) * s;
    g.fillStyle = 'rgba(252,250,255,' + (0.8 * (1 - k)).toFixed(3) + ')';
    g.fillRect(px, py, sz, sz);
  }
  g.save();
  g.translate(x, y);
  g.rotate(a + pitch);
  g.scale(s, s);
  /* headlight + rally light beams */
  g.save();
  g.globalCompositeOperation = 'lighter';
  const lg = g.createLinearGradient(18, 0, 90, 0);
  lg.addColorStop(0, 'rgba(255,236,180,.5)');
  lg.addColorStop(1, 'rgba(255,236,180,0)');
  g.fillStyle = lg;
  g.beginPath();
  g.moveTo(18, -6.5);
  g.lineTo(90, -16);
  g.lineTo(90, 4);
  g.lineTo(18, -4);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,236,180,.16)';
  g.beginPath();
  g.ellipse(48, 1, 30, 3, 0, 0, TAU);
  g.fill();
  g.restore();
  /* ground shadow */
  g.fillStyle = 'rgba(60,50,110,.35)';
  g.beginPath();
  g.ellipse(0, 0.6, 21, 1.6, 0, 0, TAU);
  g.fill();
  g.translate(0, bump - 1);
  /* the car itself: a real game car with a livery you could build in the paint shop, wheels spinning */
  const P = tcParts(c),
    ph = (fr >> 1) % 8,
    gp = P.wheels ? P.wc[ph] || (P.wc[ph] = P.body.concat(...P.wheels.map(w => w.ph[ph]))) : P,
    sc = TC_SC,
    o = showPj(0, 0, sc)([0, 0, 0]);
  drawShowCar(-o[0], -o[1], sc, Math.PI, gp, 0.85, 0, 0, 0, null, 0);
  g.restore();
}
/* title cars: models and looks that can all be made in the game */
const TC_SC = 112;
let tcCache = {};
/* every visit to the title screen brings a different pack: three different cars, each in its own random paint and kit */
function shuffleTitleCars() {
  const R = rng((Math.random() * 1e9) | 0),
    ids = CARS.map(c => c.id).sort(() => R() - 0.5);
  const pk = a => a[(R() * a.length) | 0],
    flag = () => 1 + ((R() * (KIT.flag.o.length - 1)) | 0),
    /* everyday car colours: white, cream, silver, black, red, dark red, yellow, green, blue, navy, graphite, brown */ BASIC =
      [0, 1, 2, 3, 4, 5, 7, 9, 11, 12, 14, 13];
  TPACK.forEach((c, i) => {
    c.id = ids[i % ids.length];
    const d = carBy(c.id),
      r = R();
    let L;
    if (r < 0.45) {
      /* plain: one ordinary colour, hardly any kit */ L = Object.assign(defLook(d), {
        pi: pk(BASIC),
        stripes: 0,
        livery: 0,
        decal: 0,
        txt: '',
        spoiler: 0,
        bonnet: 0,
        lights: R() < 0.4 ? 1 + ((R() * 2) | 0) : 0,
        rim: (R() * 5) | 0,
        wheels: pk([0, 0, 1, 3]),
        number: R() < 0.4 ? 1 + ((R() * (KIT.number.o.length - 1)) | 0) : 0,
        flag: R() < 0.35 ? flag() : 0,
        flagpos: (R() * 4) | 0
      });
    } else if (r < 0.8) {
      /* two colours: a stripe, racing stripes, a two-tone or a side band */ const a = pk(BASIC);
      let b = pk(BASIC);
      if (b == a) b = a == 0 ? 3 : 0;
      L = Object.assign(defLook(d), {
        pi: a,
        pi2: b,
        pi3: b,
        stripes: pk([1, 2, 3, 6]),
        livery: 0,
        decal: 0,
        bonnet: R() < 0.2 ? 1 : 0,
        lights: (R() * 3) | 0,
        rim: (R() * 7) | 0,
        wheels: pk([0, 1, 3, 4]),
        number: R() < 0.6 ? 1 + ((R() * (KIT.number.o.length - 1)) | 0) : 0,
        flag: R() < 0.5 ? flag() : 0,
        flagpos: (R() * 5) | 0
      });
    } else {
      /* the odd one out: loud colours, flames, tigers, big wings */ L = aiLook(3, R, (R() * 1e6) | 0);
      L.pi = pk([6, 8, 16, 17, 18, 22, 10, 19]);
      L.pi2 = pk([3, 0, 7, 22, 8]);
      L.decal = 1 + ((R() * 6) | 0);
      L.flag = flag();
      L.flagpos = (R() * 5) | 0;
    }
    L.spon = [];
    c.look = L;
  });
  tcCache = {};
}
let tcLoop = -1;
shuffleTitleCars();
function tcParts(c) {
  if (!tcCache[c.id]) {
    const d = carBy(c.id),
      p = carParts(d, Object.assign(defLook(d), c.look, { spon: [] }), {});
    p.wc = {};
    tcCache[c.id] = p;
  }
  return tcCache[c.id];
}
/* ---------- forest animals on the title screen ---------- */
/* the elk walks in from the right when the title opens, grazes a long while, then wanders off and comes back later */
function titleElk() {
  const P = 3400,
    WK = 300,
    OUT = 2700,
    t = titleT % P,
    EX = 252,
    far = LW + 18;
  let ex = EX,
    dir = 1,
    walk = false;
  if (t < WK) {
    ex = far - ((far - EX) * t) / WK;
    dir = -1;
    walk = true;
  } else if (t >= OUT + WK) return;
  else if (t >= OUT) {
    ex = EX + ((far - EX) * (t - OUT)) / WK;
    walk = true;
  }
  g.save();
  g.translate(ex, hillY(ex) + 1);
  g.scale(1.35 * dir, 1.35);
  const x = 0,
    y = 0,
    gr = !walk && Math.sin(fr * 0.012) > -0.2,
    hb = gr ? Math.max(0, Math.sin(fr * 0.05)) * 1.2 : 0,
    c = '#3c3662',
    rim = '#d8c0d0';
  g.fillStyle = c;
  g.fillRect(x - 5, y - 9, 10, 4.5);
  g.fillRect(x - 4, y - 10, 5, 1.5);
  for (const lx of [-4.5, -3, 3, 4.2]) {
    const sw = walk ? Math.sin(t * 0.16 + lx * 1.3) * 0.9 : 0;
    g.fillRect(x + lx - 0.5 + sw, y - 5, 1, 5);
  }
  if (gr) {
    g.fillRect(x + 4, y - 8, 2, 2);
    g.fillRect(x + 5.5, y - 6.5 + hb, 2, 2);
    g.fillRect(x + 6.5, y - 4.8 + hb, 3, 2.2);
  } else {
    g.fillRect(x + 4, y - 11, 2, 4);
    g.fillRect(x + 5, y - 12.5, 4.2, 2.4);
    g.fillRect(x + 8, y - 11.6, 1.5, 1.4);
    g.fillRect(x + 4.5, y - 10.4, 1, 2.4);
    g.fillRect(x + 3.5, y - 15, 1, 2.6);
    g.fillRect(x + 2, y - 15.4, 3, 1);
    g.fillRect(x + 6, y - 15, 1, 2.6);
    g.fillRect(x + 5.6, y - 15.6, 3, 1);
  }
  g.fillStyle = rim;
  g.fillRect(x - 4, y - 10.4, 4.5, 0.6);
  g.fillRect(x - 5, y - 9.3, 1, 0.6);
  g.fillStyle = 'rgba(230,220,240,.5)';
  g.fillRect(x - 6, y - 0.2, 13, 0.8);
  g.restore();
}
function titleOwl() {
  const t = nearT.filter(q => q.x > LW / 2).sort((a, b) => b.h - a.h)[0];
  if (!t) return;
  const x = t.x + 1,
    y = t.b - t.h * 0.62,
    turn = Math.sin(fr * 0.004) > 0.6 ? 1 : 0,
    blink = fr % 260 < 6;
  g.fillStyle = '#4a3e48';
  g.beginPath();
  g.ellipse(x, y - 3, 2.6, 3.6, 0, 0, TAU);
  g.fill();
  g.fillRect(x - 2.4, y - 8, 4.8, 3.4);
  g.fillRect(x - 2.4, y - 9.2, 1, 1.4);
  g.fillRect(x + 1.4, y - 9.2, 1, 1.4);
  g.fillStyle = '#8a7468';
  g.fillRect(x - 1.4, y - 4, 2.8, 3.6);
  g.fillStyle = '#5a4a50';
  g.fillRect(x - 1, y - 3, 2, 0.5);
  g.fillRect(x - 1, y - 1.6, 2, 0.5);
  g.fillStyle = '#2a2030';
  g.fillRect(x - 3.4, y + 0.4, 6.8, 0.8);
  g.fillStyle = '#d8b060';
  g.fillRect(x - 0.8, y + 0.3, 0.6, 0.7);
  g.fillRect(x + 0.4, y + 0.3, 0.6, 0.7);
  if (!blink) {
    g.fillStyle = 'rgba(255,170,40,.25)';
    g.beginPath();
    g.arc(x + turn * 0.6, y - 6.4, 3, 0, TAU);
    g.fill();
    g.fillStyle = '#ffb02a';
    g.fillRect(x - 1.7 + turn * 0.6, y - 7, 1.3, 1.3);
    g.fillRect(x + 0.4 + turn * 0.6, y - 7, 1.3, 1.3);
    g.fillStyle = '#120c10';
    g.fillRect(x - 1.2 + turn * 0.8, y - 6.6, 0.5, 0.5);
    g.fillRect(x + 0.9 + turn * 0.8, y - 6.6, 0.5, 0.5);
  } else {
    g.fillStyle = '#2a2030';
    g.fillRect(x - 1.7, y - 6.4, 1.3, 0.4);
    g.fillRect(x + 0.4, y - 6.4, 1.3, 0.4);
  }
  g.fillStyle = '#e8a030';
  g.fillRect(x - 0.3, y - 5.6, 0.6, 0.8);
}
/* mountain hare: sits by the road, bolts when the car comes */
function titleHare(front) {
  const cx = titleCarX(),
    hx0 = 118,
    flee = cx != null && cx > hx0 - 70 ? (cx - (hx0 - 70)) / TC_SPD : 0,
    t = tcT();
  /* once the cars have gone it hops back in from the right to its spot */ const back =
      flee <= 0 && cx == null && t > TC_GONE ? (t - TC_GONE) * 1.3 : -1,
    coming = back >= 0 && back < LW + 14 - hx0;
  if (front != flee > 0) return;
  let x = hx0,
    y = groundY(hx0) + 11,
    hop = 0;
  if (flee > 0) {
    const d = Math.min(flee * 1.6, 260);
    x = hx0 + d;
    y = groundY(x) + 11 + d * 0.06;
    hop = Math.abs(Math.sin(flee * 0.22)) * 5;
    if (x > LW + 10) return;
  } else if (coming) {
    x = LW + 14 - back;
    const d = x - hx0;
    y = groundY(x) + 11 + d * 0.06;
    hop = Math.abs(Math.sin(back * 0.14)) * 4.5;
  }
  const ear = fr % 140 < 8 ? 1 : 0,
    sit = flee <= 0 && !coming;
  g.fillStyle = 'rgba(120,110,170,.3)';
  g.beginPath();
  g.ellipse(x, y + 0.5, 4, 1, 0, 0, TAU);
  g.fill();
  y -= hop;
  if (coming) {
    g.save();
    g.translate(x, 0);
    g.scale(-1, 1);
    g.translate(-x, 0);
  }
  g.fillStyle = '#f6f2fa';
  if (sit) {
    g.beginPath();
    g.ellipse(x, y - 2.4, 3.3, 2.6, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(x + 2.6, y - 4.6, 1.8, 1.6, 0, 0, TAU);
    g.fill();
    g.fillRect(x + 1.8 - ear * 0.6, y - 9, 0.9, 4.5);
    g.fillRect(x + 3, y - 9 + ear, 0.9, 4.5 - ear);
    g.fillStyle = '#2a2440';
    g.fillRect(x + 1.8 - ear * 0.6, y - 9, 0.9, 1);
    g.fillRect(x + 3, y - 9 + ear, 0.9, 1);
    g.fillRect(x + 3.4, y - 5, 0.6, 0.6);
  } else {
    g.beginPath();
    g.ellipse(x, y - 2.6, 4.2, 1.9, -0.15, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(x + 3.6, y - 3.8, 1.6, 1.3, 0, 0, TAU);
    g.fill();
    g.fillRect(x + 2.8, y - 7.6, 0.9, 4);
    g.fillRect(x + 3.6, y - 7.2, 0.9, 3.6);
    g.fillRect(x - 4.6, y - 2, 2.4, 0.8);
    g.fillRect(x + 2, y - 1.2, 1.6, 0.8);
    g.fillStyle = '#2a2440';
    g.fillRect(x + 2.8, y - 7.6, 0.9, 0.9);
    g.fillRect(x + 3.6, y - 7.2, 0.9, 0.9);
    g.fillRect(x + 4.2, y - 4.2, 0.6, 0.6);
  }
  if (coming) g.restore();
}
/* red fox trotting along the forest edge, stops to listen now and then */
function titleFox() {
  const P = 1500,
    t = fr % P,
    stop = t > 560 && t < 700,
    tt = t <= 560 ? t : t < 700 ? 560 : t - 140;
  const x = LW + 20 - tt * 0.32;
  if (x < -20) return;
  const y = groundY(x) + 15,
    st = stop ? 0 : Math.floor(fr * 0.18) % 4,
    leg = [0, 1, 0, -1][st];
  g.fillStyle = 'rgba(120,110,170,.3)';
  g.beginPath();
  g.ellipse(x, y + 0.5, 6, 1.1, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#2a1a18';
  g.fillRect(x - 3.5 + leg * 0.6, y - 3, 0.9, 3);
  g.fillRect(x - 2.4 - leg * 0.6, y - 3, 0.9, 3);
  g.fillRect(x + 1.8 - leg * 0.6, y - 3, 0.9, 3);
  g.fillRect(x + 2.9 + leg * 0.6, y - 3, 0.9, 3);
  g.fillStyle = '#d86a26';
  g.fillRect(x - 4, y - 6, 8, 3.4);
  g.fillRect(x - 5, y - 5.6, 1.4, 2);
  const tw = Math.sin(fr * 0.1) * 0.8;
  g.beginPath();
  g.moveTo(x + 3.8, y - 5.6);
  g.quadraticCurveTo(x + 8, y - 6 + tw, x + 10.5, y - 3.4 + tw);
  g.lineTo(x + 9, y - 2.4 + tw);
  g.quadraticCurveTo(x + 7, y - 3.6, x + 3.8, y - 3.6);
  g.fill();
  g.fillStyle = '#f4ece4';
  g.fillRect(x + 9.4, y - 3.4 + tw, 1.4, 1.2);
  g.fillRect(x - 3, y - 3.4, 4, 0.8);
  const hy = stop ? -1.2 : 0;
  g.fillStyle = '#d86a26';
  g.fillRect(x - 7, y - 7.6 + hy, 3.2, 2.8);
  g.fillRect(x - 8.8, y - 6.4 + hy, 2, 1.4);
  g.fillRect(x - 6.8, y - 9 + hy, 1, 1.6);
  g.fillRect(x - 5.2, y - 9 + hy, 1, 1.6);
  g.fillStyle = '#f4ece4';
  g.fillRect(x - 8.6, y - 5.2 + hy, 2.4, 0.8);
  g.fillStyle = '#1a1010';
  g.fillRect(x - 9, y - 6.4 + hy, 0.6, 0.6);
  g.fillRect(x - 6.6, y - 6.8 + hy, 0.5, 0.5);
}
let titleT = 0,
  tGo = 0;
const LOGO_F = 'italic 900 SZpx "Arial Black","Impact","Helvetica Neue",sans-serif';
function titleLogo() {
  titleT++;
  const T_ = 'SISU RALLY',
    sz = 33,
    y = 48,
    f = LOGO_F.replace('SZ', sz),
    SK = -0.24;
  g.save();
  g.font = f;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const ws = [...T_].map(ch => g.measureText(ch).width * 0.96),
    tw = ws.reduce((a, b) => a + b, 0),
    x0 = (LW - tw) / 2 + 5;
  /* racing stripes sweeping in under the logo */
  const sin_ = clamp((titleT - 30) / 30, 0, 1),
    se = 1 - Math.pow(1 - sin_, 3);
  if (se > 0) {
    [
      ['#e8402a', 0],
      ['#f08a2a', 3.4],
      ['#f0c840', 6.8]
    ].forEach(([c, o], i) => {
      const yy = y + 5 + o,
        len = (x0 + tw * 0.55) * se;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(-10, yy);
      g.lineTo(len - i * 6, yy);
      g.lineTo(len - i * 6 - 4, yy + 2.4);
      g.lineTo(-10, yy + 2.4);
      g.closePath();
      g.fill();
      const rx = LW + 10 - (LW - x0 - tw * 0.55) * se;
      g.beginPath();
      g.moveTo(LW + 10, yy);
      g.lineTo(rx + i * 6 + 4, yy);
      g.lineTo(rx + i * 6, yy + 2.4);
      g.lineTo(LW + 10, yy + 2.4);
      g.closePath();
      g.fill();
    });
  }
  const letters = [];
  let cx = x0;
  for (let i = 0; i < T_.length; i++) {
    const lt = titleT - i * 4;
    if (T_[i] != ' ' && lt > 0) {
      const q = Math.min(1, lt / 24),
        drop = q < 1 ? -80 * Math.pow(1 - q, 2.2) * Math.cos(q * 8.5) : 0,
        sl = q < 1 ? (1 - q) * 40 : 0;
      letters.push({
        ch: T_[i],
        x: cx + sl,
        y: y + drop + (q >= 1 ? Math.sin(fr * 0.03 + i * 0.5) * 1.2 : 0),
        a: Math.min(1, lt / 6)
      });
    }
    cx += ws[i];
  }
  const sk = (L, fn) => {
    g.save();
    g.globalAlpha = L.a;
    g.translate(L.x, L.y);
    g.transform(1, 0, SK, 1, 0, 0);
    fn();
    g.restore();
  };
  /* deep extruded shadow, thick outline, chrome-and-sunset fill */
  for (const L of letters)
    sk(L, () => {
      g.fillStyle = '#0a0c20';
      for (let d = 4; d > 0; d--) g.fillText(L.ch, d * 0.55, d * 0.7);
    });
  for (const L of letters)
    sk(L, () => {
      g.lineJoin = 'round';
      g.strokeStyle = '#0a0c20';
      g.lineWidth = 3.2;
      g.strokeText(L.ch, 0, 0);
      g.strokeStyle = '#5a6aa8';
      g.lineWidth = 1;
      g.strokeText(L.ch, 0, 0);
    });
  const cg = g.createLinearGradient(0, y - sz * 0.75, 0, y + 1);
  cg.addColorStop(0, '#ffffff');
  cg.addColorStop(0.38, '#dce8fa');
  cg.addColorStop(0.5, '#7a8cc0');
  cg.addColorStop(0.53, '#2a3466');
  cg.addColorStop(0.62, '#ff9a5a');
  cg.addColorStop(0.85, '#ffd49a');
  cg.addColorStop(1, '#fff2cc');
  for (const L of letters)
    sk(L, () => {
      g.fillStyle = cg;
      g.translate(0, 0);
      g.fillText(L.ch, 0, 0);
    });
  /* travelling shine band, clipped to the glyphs by drawing them with a gradient fill */
  const sp = ((titleT - 60) % 260) * 2.4 - 40;
  if (titleT > 60) {
    const sg = g.createLinearGradient(sp - 14, y - sz, sp + 14, y);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.45, 'rgba(255,255,255,.95)');
    sg.addColorStop(0.55, 'rgba(255,255,255,.95)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    for (const L of letters)
      sk(L, () => {
        g.fillStyle = sg;
        g.translate(-L.x, -L.y);
        g.fillText(L.ch, L.x, L.y);
      });
  }
  /* glints popping on the letter edges */
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < letters.length; i++) {
    const L = letters[i],
      gp = (fr + i * 53) % 170;
    if (gp > 22 || titleT < 70) continue;
    const k = Math.sin((gp / 22) * Math.PI),
      gx = L.x + ws[0] * 0.25 + ((i * 7) % 5),
      gy = L.y - sz * 0.7 + ((i * 3) % 4);
    g.fillStyle = 'rgba(255,255,255,' + (0.9 * k).toFixed(2) + ')';
    g.fillRect(gx - 5 * k, gy - 0.3, 10 * k, 0.6);
    g.fillRect(gx - 0.3, gy - 5 * k, 0.6, 10 * k);
    g.fillStyle = 'rgba(255,240,200,' + (0.5 * k).toFixed(2) + ')';
    g.beginPath();
    g.arc(gx, gy, 1.6 * k, 0, TAU);
    g.fill();
  }
  g.restore();
  const st = clamp((titleT - 60) / 40, 0, 1);
  if (st > 0) {
    g.save();
    g.globalAlpha = st;
    g.font = 'italic bold 7px "Arial Black","Impact",sans-serif';
    g.textAlign = 'center';
    const sy = y + 20;
    g.fillStyle = '#0a0c20';
    g.fillText('F I N L A N D   ·   1 9 9 6', LW / 2 + 0.8, sy + 0.8);
    g.fillStyle = '#fff0dc';
    g.fillText('F I N L A N D   ·   1 9 9 6', LW / 2, sy);
    g.fillStyle = 'rgba(255,240,220,.55)';
    g.fillRect(LW / 2 - 90, sy - 2.6, 26, 0.6);
    g.fillRect(LW / 2 + 64, sy - 2.6, 26, 0.6);
    g.restore();
  }
}
function waveTitle(t, y, sz, cw) {
  g.font = 'bold ' + sz + 'px monospace';
  g.textAlign = 'left';
  const x0 = (LW - t.length * cw) / 2;
  for (let i = 0; i < t.length; i++) {
    const yy = y + Math.sin(fr * 0.035 + i * 0.55) * 2.5,
      x = x0 + i * cw;
    g.fillStyle = '#03060c';
    g.fillText(t[i], x + 1.5, yy + 1.5);
    g.fillStyle = '#33456a';
    g.fillText(t[i], x + 0.8, yy + 0.8);
    g.fillStyle = '#e4eaf4';
    g.fillText(t[i], x, yy);
  }
}

/* ---------- garage scene ---------- */
const GRR = rng(99),
  KNOTS = [],
  OIL = [];
for (let i = 0; i < 34; i++) KNOTS.push([(GRR() * 320) | 0, (GRR() * 120) | 0]);
for (let i = 0; i < 9; i++) OIL.push([124 + GRR() * 180, 138 + GRR() * 52, 5 + GRR() * 14, 1.5 + GRR() * 3.5]);
function sign(x, y, w, h, bg, bd, lines, col, sz) {
  g.fillStyle = bd;
  g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = bg;
  g.fillRect(x, y, w, h);
  const lh = sz + 1.5,
    y0 = y + h / 2 - (lines.length * lh) / 2 + sz * 0.82;
  lines.forEach((l, i) => txt(l, x + w / 2, y0 + i * lh, col, sz, 'center', 0));
  g.fillStyle = '#8a8a86';
  g.fillRect(x + 1.5, y + 1.5, 1, 1);
  g.fillRect(x + w - 2.5, y + 1.5, 1, 1);
}
let garageParts = null,
  garageOpen = null,
  garageKey = '';
let garageWC = {},
  garageWRot = 0,
  garageTrav = 0;
/* the car drives in along a straight line from the left edge (world +x is screen left) and backs out the same way */
const GARAGE_IN = [8.5, 0.2],
  GARAGE_PARK = [1.05, 0.2];
/* ---- exhaust smoke and flames of the car in the garage, while its engine runs (GREV) ---- */
const garageFx = [];
function garagePipe() {
  const end = exhaustEnd(curDef()),
    th = Math.PI + carRot,
    co = Math.cos(th),
    si = Math.sin(th);
  return {
    co,
    si,
    x: GARAGE_PARK[0] - end.back * co - end.side * si,
    y: end.up,
    z: GARAGE_PARK[1] - end.back * si + end.side * co
  };
}
function stepGarageExhaust() {
  if (scr != 'garage') {
    garageFx.length = 0;
    return;
  }
  if (GREV.on) emitGarageExhaust();
  for (let k = garageFx.length - 1; k >= 0; k--) {
    const q = garageFx[k];
    q.x += q.vx;
    q.y += q.vy;
    q.z += q.vz;
    q.vx *= 0.96;
    q.vz *= 0.96;
    q.s += q.grow;
    if (--q.l <= 0) garageFx.splice(k, 1);
  }
}
function emitGarageExhaust() {
  const pipe = garagePipe(),
    revs = GREV.rpm,
    spread = () => (Math.random() - 0.5) * 0.006;
  if (Math.random() < 0.2 + 0.7 * revs) {
    const push = 0.008 + revs * 0.02;
    garageFx.push({
      x: pipe.x,
      y: pipe.y,
      z: pipe.z,
      vx: -pipe.co * push + spread(),
      vy: 0.002 + Math.random() * 0.003,
      vz: -pipe.si * push + spread(),
      l: 40 + Math.random() * 30 + revs * 20,
      s: 0.04 + Math.random() * 0.03 + revs * 0.04,
      grow: 0.002 + revs * 0.001,
      c: '168,170,178'
    });
  }
  if (GREV.bang) {
    for (let i = 0; i < 4 + GREV.bang * 6; i++) {
      const back = 0.03 + Math.random() * 0.25 * GREV.bang;
      garageFx.push({
        x: pipe.x - pipe.co * back,
        y: pipe.y + (Math.random() - 0.5) * 0.05,
        z: pipe.z - pipe.si * back,
        vx: -pipe.co * 0.02 * Math.random(),
        vy: 0.002,
        vz: -pipe.si * 0.02 * Math.random(),
        l: 4 + Math.random() * 6,
        s: 0.04 + Math.random() * 0.04 + GREV.bang * 0.05,
        grow: 0,
        c: FLAME_COLORS[i % FLAME_COLORS.length].join(),
        hot: true
      });
    }
    GREV.bang = 0;
  }
}
/* true when the tail of the car points away, so that the car hides the pipe */
function garageExhaustBehind(pj) {
  const pipe = garagePipe();
  return pj([pipe.x, pipe.y, pipe.z])[2] > pj([GARAGE_PARK[0], pipe.y, GARAGE_PARK[1]])[2];
}
function drawGarageExhaust(pj, scale) {
  for (const q of garageFx) {
    const [x, y, depth] = pj([q.x, q.y, q.z]),
      size = (q.s * scale) / depth;
    g.fillStyle = 'rgba(' + q.c + ',' + (q.hot ? 0.95 : Math.min(0.32, q.l / 90)).toFixed(2) + ')';
    g.fillRect(x - size / 2, y - size / 2, size, size);
  }
}
/* paint shop preview: the car floats in the air and slowly turns; drag to turn it by hand */
let paintRot = 2.6,
  paintHold = -999;
function drawPaintCar() {
  if (!mDrag && fr - paintHold > 120) paintRot += 0.012;
  const X = 240,
    Y = 104,
    sc = 240,
    bob = Math.sin(fr * 0.04) * 2.2,
    o = showPj(0, 0, sc)([0, 0, 0]);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gl = g.createRadialGradient(X, Y + 8, 2, X, Y + 8, 60);
  gl.addColorStop(0, 'rgba(255,220,160,.16)');
  gl.addColorStop(1, 'rgba(255,220,160,0)');
  g.fillStyle = gl;
  g.fillRect(X - 60, Y - 50, 120, 110);
  g.restore();
  drawShowCar(X - o[0], Y + bob - o[1], sc, paintRot, garageParts, 1, 0, 0, 0, null, 0);
} /* GARAGE_PARK: where the car stops, mid-garage */
function drawGarage(lookOv) {
  garLk = lookOv || null;
  const look = Object.assign({}, lookOv || curOwn().look, { spon: save.sponsors || [] });
  if (lookOv && look.rust && look.pi !== curOwn().look.pi) look.rust = 0;
  const od = curOwn().dirt,
    dl = od && od.v > 0.03 ? { v: Math.min(1, Math.ceil(od.v * 6) / 6), s: od.s } : null,
    key = save.car + JSON.stringify(curOwn().parts) + JSON.stringify(look) + JSON.stringify(dl);
  if (key != garageKey) {
    garageKey = key;
    garageWC = {};
    garageParts = carParts(curDef(), look, curOwn().parts, 0, dl);
    /* parked, the bonnet is up */ garageOpen = carParts(curDef(), look, curOwn().parts, 0, dl, 0, 1);
  }
  const flick = false;
  const GW = gc('gw'),
    GWd = rgbs(...GW.map(v => v * 0.78)),
    GWl = rgbs(...GW.map(v => v * 1.19));
  g.fillStyle = rgbs(...GW);
  g.fillRect(0, 0, LW, 126);
  for (let x = 0; x < LW; x += 13) {
    g.fillStyle = GWd;
    g.fillRect(x, 0, 1, 126);
    g.fillStyle = GWl;
    g.fillRect(x + 1, 0, 1, 126);
  }
  g.fillStyle = '#1d1814';
  for (const [x, y] of KNOTS) g.fillRect(x, y, 2, 1);
  g.fillStyle = 'rgba(255,236,210,.05)';
  tri(195, 14, 110, 126, 300, 126);
  g.fillStyle = '#17130f';
  g.fillRect(0, 122, LW, 5);
  {
    const F = gc('gf');
    for (let i = 0; i < 6; i++) {
      g.fillStyle = rgbs(F[0] - i * 4, F[1] - i * 4, F[2] - i * 4);
      g.fillRect(0, 127 + i * 13, LW, 13);
    }
  }
  g.strokeStyle = 'rgba(20,22,26,.55)';
  g.lineWidth = 0.5;
  for (let x = -240; x <= 560; x += 46) {
    g.beginPath();
    g.moveTo(200 + (x - 200) * 0.35, 127);
    g.lineTo(x, 200);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(0, 158);
  g.lineTo(LW, 158);
  g.stroke();
  for (const [x, y, rx, ry] of OIL) {
    g.fillStyle = 'rgba(8,8,10,.45)';
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fill();
  }
  /* floor drain: a square cast-iron grate seen at an angle, with a damp patch round it */ {
    const cx = 161,
      cy = 187;
    g.fillStyle = 'rgba(14,20,30,.22)';
    g.beginPath();
    g.ellipse(cx, cy + 0.5, 21, 6, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(14,20,30,.18)';
    g.beginPath();
    g.ellipse(cx + 3, cy + 1, 13, 3.6, 0, 0, TAU);
    g.fill();
    const q = (x0, x1, y0, y1, k) => {
      g.beginPath();
      g.moveTo(cx + x0 - k, y0);
      g.lineTo(cx + x1 + k, y0);
      g.lineTo(cx + x1 + k + 2, y1);
      g.lineTo(cx + x0 - k - 2, y1);
      g.closePath();
      g.fill();
    };
    g.fillStyle = '#7c8089';
    q(-11, 11, cy - 4, cy + 4, 0);
    g.fillStyle = '#55595f';
    q(-11, 11, cy + 2.6, cy + 4, 0);
    g.fillStyle = '#121418';
    q(-9, 9, cy - 2.6, cy + 2.4, 0);
    g.fillStyle = '#5c6068';
    for (let i = -7; i <= 7; i += 2.8) {
      g.beginPath();
      g.moveTo(cx + i - 0.45, cy - 2.6);
      g.lineTo(cx + i + 0.45, cy - 2.6);
      g.lineTo(cx + i * 1.1 + 0.5, cy + 2.4);
      g.lineTo(cx + i * 1.1 - 0.5, cy + 2.4);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(150,156,166,.55)';
    g.fillRect(cx - 9, cy - 2.6, 18, 0.5);
    g.fillStyle = '#a4a9b2';
    g.fillRect(cx - 11, cy - 4, 22, 0.6);
    g.fillStyle = 'rgba(190,205,225,.35)';
    g.fillRect(cx + 4, cy + 5, 5, 0.7);
    g.fillRect(cx - 14, cy + 3.5, 4, 0.6);
  }
  const wx = 254,
    wy = 22,
    ww = 56,
    wh = 42;
  g.fillStyle = '#46372a';
  g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
  g.save();
  g.beginPath();
  g.rect(wx, wy, ww, wh);
  g.clip();
  /* the day's weather outside: same as on the test area behind the door */
  {
    const dw = dayWx().wx,
      eve = dayWx().sky == 'sunset',
      SK = wxSky(dw, eve);
    SK.forEach((cl, i) => {
      g.fillStyle = cl;
      g.fillRect(wx, wy + i * 11, ww, 11);
    });
    let lf = 0;
    if (dw == 'thundersnow') {
      lf = ltnTick();
      if (lf > 0.02) {
        g.fillStyle = 'rgba(220,228,255,' + (lf * 0.7).toFixed(2) + ')';
        g.fillRect(wx, wy, ww, wh);
        if (lf > 0.55) drawBolt(wx + 8 + LTN.x * (ww - 16), wy, wy + 20 + LTN.d * 8, 0.7, Math.min(1, lf));
      }
    }
    if (dw == 'clear') {
      const sx = eve ? wx + 40 : wx + 18,
        sy = eve ? wy + 36 : wy + 34;
      g.fillStyle = eve ? 'rgba(255,150,90,.45)' : 'rgba(255,220,160,.4)';
      g.beginPath();
      g.arc(sx, sy, 9, 0, TAU);
      g.fill();
      g.fillStyle = eve ? '#ffd0a0' : '#fff3d8';
      g.beginPath();
      g.arc(sx, sy, 4.5, 0, TAU);
      g.fill();
    }
    g.fillStyle = wxTree(dw, lf);
    for (let i = 0; i < 7; i++) {
      const tx = wx + 4 + i * 9,
        th = 14 + ((i * 7) % 9);
      tri(tx, wy + wh - th, tx - 4, wy + wh, tx + 4, wy + wh);
    }
    g.fillStyle = dw == 'thundersnow' ? '#8c92a6' : '#f4e2da';
    g.fillRect(wx, wy + wh - 4, ww, 4);
    if (dw == 'fog') {
      g.fillStyle = 'rgba(214,216,222,.55)';
      g.fillRect(wx, wy, ww, wh);
    }
    const nF = dw == 'clear' ? 12 : dw == 'fog' ? 0 : 40;
    for (let i = 0; i < nF; i++) {
      const f = FLAKES[i];
      g.fillStyle = 'rgba(220,230,245,.85)';
      if (dw == 'blizzard') {
        /* driven sideways by the wind */ const x = ((f.x * ww) / LW + fr * (1.2 + (i % 3) * 0.4) + i * 7) % ww,
          y = ((f.y * wh) / LH + fr * 0.25 + i * 3) % wh;
        g.fillRect(wx + ww - x, wy + y, 1.8, 0.7);
      } else g.fillRect(wx + (f.x * ww) / LW, wy + (f.y * wh) / LH, 0.8, 0.8);
    }
  }
  drawBirds(wx, wy, ww, wh);
  drawPeek(wx, wy, ww, wh);
  g.restore();
  g.fillStyle = '#46372a';
  g.fillRect(wx + ww / 2 - 1, wy, 2, wh);
  g.fillRect(wx, wy + wh / 2 - 1, ww, 2);
  g.fillStyle = '#5a4632';
  g.fillRect(wx - 5, wy + wh + 3, ww + 10, 3);
  g.fillStyle = 'rgba(230,238,250,.55)';
  for (let i = 0; i < 10; i++) {
    g.fillRect(wx + ((i * 3) % 9), wy + wh - 2 - ((i * 5) % 8), 1, 1);
    g.fillRect(wx + ww - 1 - ((i * 3) % 9), wy + ((i * 5) % 8), 1, 1);
  }
  g.fillStyle = 'rgba(255,206,150,.13)';
  g.beginPath();
  g.moveTo(wx, wy + wh);
  g.lineTo(wx + ww, wy + wh);
  g.lineTo(wx - 40, 200);
  g.lineTo(wx - 150, 200);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,230,190,.5)';
  for (let i = 0; i < 14; i++) {
    const t = (fr * 0.002 + i * 0.37) % 1,
      mx = wx + 20 - t * 130 + Math.sin(fr * 0.01 + i) * 6,
      my = wy + wh + t * 120;
    g.fillRect(mx, my, 0.8, 0.8);
  }
  drawTyreClock(88, 28);
  /* the racing calendar: the biggest thing on the wall after the tyre clock, as it is where the racing starts */ g.save();
  g.translate(160, 43);
  g.rotate(0.035);
  g.scale(0.84, 0.84);
  g.translate(-188, -38);
  g.fillStyle = '#8a8a86';
  g.fillRect(205, 38, 2, 3);
  g.fillStyle = '#ece8dc';
  g.fillRect(188, 41, 36, 46);
  /* a chequered flag along the bottom */ for (let i = 0; i < 9; i++)
    for (let r = 0; r < 2; r++) {
      g.fillStyle = (i + r) % 2 ? '#f4f2ec' : '#1c1c20';
      g.fillRect(188 + i * 4, 82 + r * 2.5, 4, 2.5);
    }
  /* rally green, the circled day still red */ g.fillStyle = '#2e6b3c';
  g.fillRect(188, 41, 36, 15);
  txt('RACING', 206, 47, '#f6eee6', 5.4, 'center', 0);
  txt('1996', 206, 54, '#f6eee6', 7, 'center', 0);
  txt('JANUARY', 206, 61.5, '#3a3a3a', 4.6, 'center', 0);
  g.fillStyle = '#55555a';
  for (let r = 0; r < 4; r++) for (let cc = 0; cc < 7; cc++) g.fillRect(191.5 + cc * 4.4, 64.5 + r * 4.1, 2.4, 2.4);
  g.strokeStyle = '#c03028';
  g.lineWidth = 0.7;
  g.strokeRect(203.9, 67.6, 4.4, 4.4);
  g.restore();
  drawRecBoard();
  /* work table under the window: coffee maker, phone and radio */ g.save();
  g.translate(118, 0);
  g.fillStyle = '#5a4630';
  g.fillRect(118, 100, 72, 5);
  g.fillStyle = '#3a2c1e';
  g.fillRect(120, 105, 3, 18);
  g.fillRect(185, 105, 3, 18);
  g.fillRect(118, 114, 72, 2);

  g.save();
  g.translate(-4, 0);
  /* the coffee maker sits a little apart from the radio */ g.fillStyle = '#141416';
  g.fillRect(153, 98, 18, 2.5);
  g.fillStyle = '#1e1e22';
  g.fillRect(164, 80, 7, 19);
  g.fillStyle = '#2a2a30';
  g.fillRect(153, 79, 18, 6);
  g.fillStyle = '#3a3a42';
  g.fillRect(153, 79, 18, 1.2);
  g.fillStyle = 'rgba(150,170,190,.55)';
  g.fillRect(154.5, 88, 9, 10);
  g.fillStyle = '#3a1e0c';
  g.fillRect(155, 92 + Math.sin(fr * 0.01) * 0.4, 8, 5.6);
  g.fillStyle = '#5a3218';
  g.fillRect(155, 92, 8, 1);
  g.fillStyle = 'rgba(255,236,200,.7)';
  for (let i = 0; i < 3; i++) {
    const t = (fr * 0.03 + i * 0.33) % 1;
    g.fillRect(156 + ((i * 3 + fr * 0.01) % 6), 97 - t * 5, 0.8, 0.8);
  }
  g.fillStyle = '#1e1e22';
  g.fillRect(154, 86.5, 10, 1.5);
  g.fillRect(162.5, 89, 1.5, 6);
  g.fillStyle = (fr >> 5) & 1 ? '#ff3a2a' : '#c02818';
  g.fillRect(166.5, 95, 2, 1.6);
  for (let i = 0; i < 7; i++) {
    const t = (fr * 0.012 + i / 7) % 1,
      x = 158 + Math.sin(t * 7 + i * 1.7) * 3 * t + t * 2,
      y = 79 - t * 24,
      r = 0.8 + t * 2.4;
    g.fillStyle = 'rgba(235,238,242,' + (0.42 * (1 - t)).toFixed(3) + ')';
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  g.restore();
  drawRadio();
  g.restore();
  drawPhone();
  drawMagTop();
  drawRadioBoom();
  {
    const X = 198,
      Y = 83,
      Wd = 31,
      Hd = 44,
      sh = [Y + 14, Y + 28, Y + Hd - 2],
      RB = rng(77),
      BC = ['#a03028', '#2f5a8a', '#c8a040', '#3a6a3a', '#7a3a6a', '#d8d0b8', '#2a2a30', '#b86a30', '#4a8a8a'];
    g.fillStyle = 'rgba(10,8,6,.55)';
    g.fillRect(X + 1, Y + Hd - 1, Wd + 2, 3);
    g.fillStyle = '#4a3424';
    g.fillRect(X, Y, Wd, Hd);
    g.fillStyle = '#22170f';
    g.fillRect(X + 2, Y + 2, Wd - 4, Hd - 4);
    g.fillStyle = '#634832';
    g.fillRect(X - 1, Y - 1, Wd + 2, 2.5);
    for (const y of sh) g.fillRect(X + 1, y, Wd - 2, 2);
    for (let r = 0; r < 3; r++) {
      const yb = sh[r],
        top = r ? sh[r - 1] + 2 : Y + 2,
        lim = r == 0 ? X + 17 : r == 2 ? X + 15 : X + Wd - 3;
      let x = X + 2.5;
      while (x < lim) {
        const bw = 1.6 + RB() * 1.9,
          bh = Math.min(yb - top - 1, 7 + RB() * 5);
        g.fillStyle = BC[(RB() * BC.length) | 0];
        g.fillRect(x, yb - bh, bw, bh);
        g.fillStyle = 'rgba(255,255,255,.2)';
        g.fillRect(x, yb - bh + 1.5, bw, 0.6);
        x += bw + 0.3;
      }
      if (r == 1) {
        g.save();
        g.translate(X + Wd - 3, yb);
        g.rotate(-0.25);
        g.fillStyle = '#2f5a8a';
        g.fillRect(-2.2, -11, 2.2, 11);
        g.restore();
      }
    }
    g.fillStyle = '#e8e2ce';
    g.fillRect(X + 18, sh[0] - 5, 10.5, 5);
    g.fillStyle = '#2a2a30';
    g.fillRect(X + 18.6, sh[0] - 4.4, 9.3, 1.2);
    g.fillStyle = '#8a8a90';
    g.fillRect(X + 18.6, sh[0] - 2.6, 6, 0.5);
    g.fillRect(X + 18.6, sh[0] - 1.6, 8, 0.5);
    const MG = ['#c83030', '#e8c040', '#2f5a8a', '#e8e2ce', '#3a6a3a'];
    for (let i = 0; i < 5; i++) {
      g.fillStyle = MG[i];
      g.fillRect(X + 16 + (i % 2) * 0.8, sh[2] - 1.5 - i * 1.5, 11, 1.4);
    }
  }
  drawTrophyCab();

  g.fillStyle = '#3a3a3a';
  g.fillRect(150, 11, 90, 3);
  g.fillStyle = flick ? '#6a7268' : '#eef4e6';
  g.fillRect(152, 14, 86, 1.6);
  drawLeftWall();
  {
    const CX = 214,
      CY = 132,
      SC = 290,
      pj = showPj(CX, CY, SC),
      st_ = [GARAGE_IN[0] - GARAGE_PARK[0], GARAGE_IN[1] - GARAGE_PARK[1]],
      sx = st_[0],
      sz = st_[1],
      hm = Math.atan2(-sz, -sx),
      q = clamp((driveIn - 0.2) / 0.58, 0, 1),
      e = 1 - Math.pow(1 - q, 3);
    let th = Math.PI + carRot,
      ox = 0,
      oz = 0;
    if (driveIn < 1 && scr == 'depart') {
      /* leaving: first straighten up in place to whichever way out is closer (reverse or nose first), then roll out along that line - never sideways */
      const tg = Math.abs(wrapA(th - Math.PI)) <= Math.PI / 2 ? Math.PI : 0,
        rq = clamp((q - 0.8) / 0.2, 0, 1),
        mq = clamp(q / 0.8, 0, 1),
        me = 1 - Math.pow(1 - mq, 3);
      th = tg + wrapA(th - tg) * rq * rq * (3 - 2 * rq);
      ox = sx * (1 - me);
      oz = sz * (1 - me);
    } else if (driveIn < 1) {
      const b = clamp((q - 0.55) / 0.45, 0, 1),
        bb = b * b * (3 - 2 * b);
      ox = sx * (1 - e);
      oz = sz * (1 - e);
      th = hm + wrapA(th - hm) * bb;
    }
    /* wheels roll with the car: forward travel spins them forwards, reversing spins them backwards */
    {
      const pv = driveIn < 1 && Array.isArray(garageTrav) ? garageTrav : null;
      garageTrav = driveIn < 1 ? [ox, oz] : 0;
      if (pv) {
        const dx = ox - pv[0],
          dz = oz - pv[1];
        if (Math.hypot(dx, dz) < 1) garageWRot += clamp((dx * Math.cos(th) + dz * Math.sin(th)) / 0.16, -0.15, 0.15);
      }
    }
    let gp = garageParts;
    if (gp.wheels && driveIn < 1) {
      const phI = ((Math.floor(garageWRot / (Math.PI / 16)) % 8) + 8) % 8;
      gp = garageWC[phI] || (garageWC[phI] = gp.body.concat(...gp.wheels.map(w => w.ph[phI])));
    }
    const WA = gp.wheels ? Math.max(...garageParts.wheels.map(w => w.a)) : 0.64,
      WB = gp.wheels ? garageParts.wheels.reduce((s, w) => s + Math.abs(w.b), 0) / garageParts.wheels.length : 0.415;
    g.save();
    g.beginPath();
    g.moveTo(0, 142);
    g.lineTo(30, 127);
    g.lineTo(LW, 127);
    g.lineTo(LW, LH);
    g.lineTo(0, LH);
    g.closePath();
    g.clip();
    drawSnowTracks(v => pj([v[0] + GARAGE_PARK[0], v[1], v[2] + GARAGE_PARK[1]]), sx, sz, ox, oz, WA, WB);
    g.restore();
    ox += GARAGE_PARK[0];
    oz += GARAGE_PARK[1];
    if (driveIn < 1) {
      const w0 = floorAt(CX, CY, SC, 0, 142),
        w1 = floorAt(CX, CY, SC, 30, 127),
        side = (x, z) => (w1[0] - w0[0]) * (z - w0[1]) - (w1[1] - w0[1]) * (x - w0[0]),
        inS = Math.sign(side(0, 0));
      drawShowCar(CX, CY, SC, th, gp, 1, 0, ox, oz, {
        out: c => Math.sign(side(c[0], c[2])) != inS,
        clip: () => {
          g.beginPath();
          g.rect(30, 0, LW - 30, LH);
          g.moveTo(0, 17);
          g.lineTo(28, 26);
          g.lineTo(28, 128);
          g.lineTo(0, 142);
          g.closePath();
          g.moveTo(0, 142);
          g.lineTo(30, 127);
          g.lineTo(30, LH);
          g.lineTo(0, LH);
          g.closePath();
          g.clip('nonzero');
        }
      });
    } else if (scr != 'paint') {
      /* the engine running shakes the car a little */ const sk = typeof GREV != 'undefined' ? GREV.shake : 0,
        jt = () => (sk ? (Math.random() - 0.5) * 0.007 * sk : 0);
      const behind = garageExhaustBehind(pj);
      if (behind) drawGarageExhaust(pj, SC);
      drawShowCar(CX, CY, SC, th + jt(), garageOpen || gp, 1, 0, ox + jt(), oz + jt());
      if (!behind) drawGarageExhaust(pj, SC);
    }
  }
  /* the bucket stands in front of the car, on top of the snow tracks */ drawBucket();
  drawWash();
  drawDog();
  drawFlies();
  if (flick) {
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.fillRect(0, 0, LW, LH);
  }
}
/* the radio on the work table: an antenna, and when it plays it bounces to the beat */
function drawRadio() {
  const on = radioOn && musicOn && !muted && typeof AC != 'undefined' && AC && scr != 'race',
    bpm = on && typeof radioBpm == 'function' ? radioBpm() : 0,
    ph = bpm ? ((AC.currentTime * bpm) / 60) % 1 : 0,
    b = bpm ? Math.pow(1 - ph, 3) : 0,
    sx = 1 + b * 0.07,
    sy = 1 - b * 0.05,
    jy = -b * 1.1;
  g.save();
  g.translate(179, 100);
  g.scale(sx, sy);
  g.translate(0, jy);
  /* antenna: a thin rod from the back corner, swaying with the music */ const sw = bpm
      ? Math.sin(((AC.currentTime * bpm) / 60) * Math.PI) * 0.12
      : 0,
    ax = 4.6,
    ay = -6,
    an = -0.55 + sw;
  g.strokeStyle = '#b8bcc4';
  g.lineWidth = 0.45;
  g.beginPath();
  g.moveTo(ax, ay);
  g.lineTo(ax + Math.sin(an) * -9, ay - Math.cos(an) * 9);
  g.stroke();
  g.fillStyle = '#d8dce4';
  g.beginPath();
  g.arc(ax + Math.sin(an) * -9, ay - Math.cos(an) * 9, 0.5, 0, TAU);
  g.fill();
  g.fillStyle = '#2a2a30';
  g.fillRect(ax - 0.5, ay - 0.3, 1.2, 0.9);
  g.fillStyle = '#6a3a2a';
  g.fillRect(-7, -6, 14, 6);
  g.fillStyle = '#7c4a36';
  g.fillRect(-7, -6, 14, 0.8);
  /* speaker grille, the cone pumps on the beat */ g.fillStyle = '#2a1a14';
  g.beginPath();
  g.arc(-3.6, -3, 2.1 + b * 0.35, 0, TAU);
  g.fill();
  g.fillStyle = '#4a3024';
  g.beginPath();
  g.arc(-3.6, -3, 0.8 + b * 0.3, 0, TAU);
  g.fill();
  g.fillStyle = on ? '#e8d080' : '#c8b070';
  g.fillRect(-0.8, -4.6, 6, 2);
  g.fillStyle = '#3a2a1a';
  g.fillRect(on ? -0.8 + ((fr * 0.02) % 5) : 1.2, -4.6, 0.5, 2);
  g.fillStyle = '#222';
  g.fillRect(3, -2.2, 1.4, 1.4);
  g.fillRect(5, -2.2, 1.4, 1.4);
  if (on) {
    g.fillStyle = b > 0.5 ? '#ff4a2a' : '#8a2a1a';
    g.fillRect(5.6, -5.2, 0.8, 0.6);
  }
  g.restore();
  /* little notes drifting up while it plays */ if (bpm) {
    for (let i = 0; i < 2; i++) {
      const t = ((AC.currentTime * bpm) / 120 + i * 0.5) % 1,
        x = 176 + i * 5 + Math.sin(t * 6 + i) * 2,
        y = 93 - t * 14;
      g.globalAlpha = (1 - t) * 0.8;
      g.fillStyle = '#f0e0b0';
      g.fillRect(x, y, 1, 1);
      g.fillRect(x + 0.8, y - 2.2, 0.3, 2.4);
      g.globalAlpha = 1;
    }
  }
}
function drawPhone() {
  const rg = save && save.callQ && save.callQ.length && !callOpen,
    sh = rg ? ((fr >> 1) & 1 ? 0.7 : -0.7) : 0,
    x = 250 + sh,
    y = 85;
  g.fillStyle = '#2a2a30';
  g.fillRect(247, 97, 13, 3);
  g.fillStyle = '#44444c';
  g.fillRect(247, 97, 13, 0.8);
  g.fillStyle = rg ? '#ff5030' : '#40c050';
  g.fillRect(257.5, 98.2, 1.2, 0.9);
  g.fillStyle = '#24262c';
  g.fillRect(x, y, 7, 13);
  g.fillStyle = '#3c3f48';
  g.fillRect(x, y, 7, 1);
  g.fillRect(x, y, 1, 13);
  g.fillStyle = '#1a1a1e';
  g.fillRect(x + 5, y - 3.5, 1.4, 3.5);
  g.fillStyle = rg && (fr >> 3) & 1 ? '#c8f8a8' : '#7a9a6a';
  g.fillRect(x + 1.3, y + 1.6, 4.4, 3.4);
  g.fillStyle = '#4a5a40';
  g.fillRect(x + 1.8, y + 2.4, 2.6, 0.5);
  g.fillStyle = '#8a8e98';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) g.fillRect(x + 1.4 + c * 1.5, y + 6.4 + r * 1.9, 0.9, 1);
  if (rg) {
    g.strokeStyle = 'rgba(255,224,128,.8)';
    g.lineWidth = 0.5;
    for (const s of [1, 2]) {
      g.beginPath();
      g.arc(x + 3.5, y + 5, 4 + s * 2.2, -0.5, 0.5);
      g.stroke();
      g.beginPath();
      g.arc(x + 3.5, y + 5, 4 + s * 2.2, Math.PI - 0.5, Math.PI + 0.5);
      g.stroke();
    }
    txt('RING!', x + 3.5, y - 7, '#ffe080', 5.5, 'center', 0);
  }
}
/* birds: now and then a flock flies past the window, and a small bird lands on the snowy ledge outside, hops and pecks, then flies off.
   A great tit, a bullfinch or a sparrow, in turn */
function drawBirds(wx, wy, ww, wh) {
  if (driveIn < 1) return;
  const T = fr % 4200;
  if (T < 420) {
    const k = (fr / 4200) | 0,
      R = rng(k * 17 + 3),
      n = 3 + ((R() * 4) | 0),
      dir = R() < 0.5 ? 1 : -1,
      y0 = wy + 6 + R() * 12;
    g.strokeStyle = '#2a2a34';
    g.lineWidth = 0.6;
    for (let i = 0; i < n; i++) {
      const x = dir > 0 ? wx - 10 + T * 0.22 - i * 6 : wx + ww + 10 - T * 0.22 + i * 6,
        y = y0 + (i % 2 ? 2.4 : -1.6) * Math.ceil(i / 2) * 0.6 + Math.sin(T * 0.05 + i) * 0.8,
        f = Math.sin(T * 0.45 + i * 1.7) * 1.3;
      g.beginPath();
      g.moveTo(x - 2, y - f);
      g.lineTo(x, y);
      g.lineTo(x + 2, y - f);
      g.stroke();
    }
  }
  const Q = (fr + 2000) % 5400;
  if (Q > 960) return;
  const k = ((fr + 2000) / 5400) | 0,
    R = rng(k * 29 + 11),
    kind = ['tit', 'bullfinch', 'sparrow'][k % 3],
    sx = wx + 10 + R() * (ww - 20),
    ly = wy + wh - 4,
    dir = R() < 0.5 ? 1 : -1;
  let x = sx,
    y = ly,
    fly = 0,
    face = dir,
    peck = 0;
  if (Q < 90) {
    const u = Q / 90;
    x = sx - dir * (1 - u) * 50;
    y = ly - (1 - u) * (1 - u) * 28;
    fly = 1;
  } else if (Q > 870) {
    const u = (Q - 870) / 90;
    x = sx + dir * u * 50;
    y = ly - u * u * 28;
    fly = 1;
  } else {
    const q = Q - 90,
      h = (q / 160) | 0;
    x = sx + [0, 3, 3, -1, -1, 2][h % 6] * dir;
    const hp = q % 160;
    if (hp < 10) y = ly - Math.sin((hp / 10) * Math.PI) * 2;
    face = [1, 1, -1, -1, 1, -1][h % 6] * dir;
    peck = hp > 60 && hp < 90 && (hp >> 3) & 1;
  }
  const C = {
    tit: ['#3a5a7a', '#f0d040', '#141418', '#f4f4f0'],
    bullfinch: ['#6a6e7a', '#e05a44', '#141418', '#6a6e7a'],
    sparrow: ['#8a6a48', '#d8c8b0', '#5a4430', '#c8b8a0']
  }[kind];
  g.save();
  g.translate(x, y);
  g.scale(face, 1);
  /* tail, body, belly, head, cap, cheek, eye, beak, legs */
  g.fillStyle = C[0];
  g.fillRect(-4.5, -3, 2, 1.2);
  g.beginPath();
  g.ellipse(0, -2.4, 2.9, 2, 0, 0, TAU);
  g.fill();
  g.fillStyle = C[1];
  g.beginPath();
  g.ellipse(0.6, -1.8, 2, 1.4, 0, 0, TAU);
  g.fill();
  const hx = 2.3,
    hy = peck ? -2.4 : -4.4;
  g.fillStyle = C[0];
  g.beginPath();
  g.arc(hx, hy, 1.5, 0, TAU);
  g.fill();
  g.fillStyle = C[2];
  g.fillRect(hx - 1.3, hy - 1.5, 2.6, 1.1);
  g.fillStyle = C[3];
  g.fillRect(hx - 0.6, hy - 0.2, 1.2, 1);
  g.fillStyle = '#08080a';
  g.fillRect(hx + 0.4, hy - 0.6, 0.7, 0.7);
  g.fillStyle = kind == 'bullfinch' ? '#202024' : '#3a3020';
  g.fillRect(hx + 1.4, hy - 0.2, 1.1, 0.6);
  if (fly) {
    const f = Math.sin(fr * 0.9) * 2.2;
    g.fillStyle = C[0];
    g.beginPath();
    g.moveTo(-1.5, -2.6);
    g.lineTo(1.2, -2.6);
    g.lineTo(-0.6, -2.6 - f);
    g.closePath();
    g.fill();
  } else {
    g.fillStyle = '#3a3028';
    g.fillRect(-0.6, -0.5, 0.4, 0.8);
    g.fillRect(0.6, -0.5, 0.4, 0.8);
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.beginPath();
    g.moveTo(-1.6, -2.4);
    g.lineTo(1.4, -2.8);
    g.lineTo(-1.2, -1.4);
    g.closePath();
    g.fill();
  }
  g.restore();
}
/* now and then someone peeks in through the window: forest animals and the neighbours */
const PEEK = ['elk', 'neighbour', 'fox', 'auntie', 'hare', 'kid', 'owl'];
let peekT = 0;
function drawPeek(wx, wy, ww, wh) {
  /* nobody at the window while the car drives in; the first visitor after a minute parked, then about every 150 s */
  if (driveIn < 1 || scr == 'depart') {
    peekT = 0;
    return;
  }
  if (++peekT < 3600) return;
  const CY = 9000,
    q = peekT - 3600,
    p = q % CY,
    k = ((q / CY) | 0) + ((save && save.raceN) || 0),
    who = PEEK[k % PEEK.length];
  if (p > 420) return;
  const up = p < 50 ? p / 50 : p > 360 ? 1 - (p - 360) / 60 : 1,
    e = up * up * (3 - 2 * up),
    R = rng(k * 31 + 5),
    cx = wx + 12 + R() * (ww - 24),
    by = wy + wh + 2,
    look = Math.sin(p * 0.03) * 1.2,
    blink = p % 140 < 6;
  const eye = (x, y) => {
    g.fillStyle = '#14100c';
    if (blink) g.fillRect(x - 0.6, y, 1.4, 0.5);
    else g.fillRect(x - 0.6, y - 0.6, 1.3, 1.3);
  };
  g.save();
  g.translate(cx + look, by - e * (who == 'owl' ? 16 : 20));
  if (who == 'elk') {
    g.fillStyle = '#4a3422';
    g.fillRect(-5, 4, 10, 14);
    g.fillRect(-3, 0, 8, 8);
    g.fillRect(3, 4, 6, 6);
    g.fillStyle = '#2a1c12';
    g.fillRect(8, 7, 1.5, 1.5);
    g.fillStyle = '#6a5034';
    g.fillRect(-3, -1, 3, 2);
    g.fillStyle = '#c8b896';
    for (const s of [-1, 1]) {
      g.fillRect(-1 + s * 4, -5, 1.2, 5);
      g.fillRect(-1 + s * 4 - 2 * (s < 0), -6, 3, 1);
      g.fillRect(-1 + s * 6, -8, 1, 3);
    }
    eye(2, 3);
  } else if (who == 'fox') {
    g.fillStyle = '#d06a24';
    g.fillRect(-5, 2, 10, 16);
    g.fillStyle = '#e08a3c';
    tri(-5, 2, -3, -3, -1, 2);
    tri(1, 2, 3, -3, 5, 2);
    g.fillStyle = '#f6e8d8';
    g.fillRect(-4, 7, 8, 4);
    g.fillRect(-1, 10, 2, 2);
    g.fillStyle = '#2a1a10';
    g.fillRect(-0.6, 11, 1.2, 1);
    eye(-2, 5);
    eye(2, 5);
  } else if (who == 'hare') {
    g.fillStyle = '#e8eaf0';
    g.fillRect(-4, 4, 8, 14);
    g.fillRect(-3, -6, 2, 10);
    g.fillRect(1, -7, 2, 11);
    g.fillStyle = '#e8b0b8';
    g.fillRect(-2.6, -4, 1, 6);
    g.fillRect(1.4, -5, 1, 7);
    g.fillStyle = '#d08090';
    g.fillRect(-0.5, 9, 1, 0.8);
    eye(-2, 7);
    eye(2, 7);
  } else if (who == 'owl') {
    g.fillStyle = '#6a5a4a';
    g.fillRect(-5, 0, 10, 16);
    tri(-5, 0, -4, -3, -2, 0);
    tri(2, 0, 4, -3, 5, 0);
    g.fillStyle = '#e8dcc0';
    g.beginPath();
    g.arc(-2.2, 4, 2.2, 0, TAU);
    g.arc(2.2, 4, 2.2, 0, TAU);
    g.fill();
    g.fillStyle = '#e0a020';
    g.fillRect(-0.5, 5.5, 1, 1.5);
    g.fillStyle = '#14100c';
    if (blink) {
      g.fillRect(-3, 4, 1.8, 0.5);
      g.fillRect(1.4, 4, 1.8, 0.5);
    } else {
      g.fillRect(-2.8, 3.4, 1.3, 1.3);
      g.fillRect(1.6, 3.4, 1.3, 1.3);
    }
  } else {
    const kid = who == 'kid',
      skin = kid ? '#f0c8a8' : '#e8b898',
      w = kid ? 8 : 10;
    g.fillStyle = who == 'auntie' ? '#3a5a8a' : kid ? '#2a8a4a' : '#5a4a3a';
    g.fillRect(-w / 2 - 2, 10, w + 4, 10);
    g.fillStyle = skin;
    g.fillRect(-w / 2, 0, w, 11);
    if (who == 'neighbour') {
      g.fillStyle = '#4a4a52';
      g.fillRect(-w / 2 - 1, -2, w + 2, 3);
      g.fillRect(-w / 2, -3, w, 1.5);
      g.fillStyle = '#7a5a3a';
      g.fillRect(-3, 7, 6, 1.2);
    } else if (who == 'auntie') {
      g.fillStyle = '#c03838';
      g.fillRect(-w / 2 - 1, -2, w + 2, 4);
      g.fillRect(-w / 2 - 1, 1, 2, 8);
      g.fillRect(w / 2 - 1, 1, 2, 8);
      g.strokeStyle = '#2a2a30';
      g.lineWidth = 0.5;
      g.strokeRect(-3.6, 3.6, 2.6, 2);
      g.strokeRect(1, 3.6, 2.6, 2);
    } else {
      g.fillStyle = '#e8c040';
      g.fillRect(-w / 2, -2, w, 3);
      g.fillStyle = '#d04040';
      g.fillRect(-1, -4, 2, 2);
    }
    eye(-2.2, 4.6);
    eye(2.2, 4.6);
    g.fillStyle = '#a05a4a';
    g.fillRect(-1.2, 8.4, 2.4, 0.7);
    /* hands on the sill */ if (e > 0.9) {
      g.fillStyle = skin;
      g.fillRect(-w / 2 - 4, 18, 3, 2);
      g.fillRect(w / 2 + 1, 18, 3, 2);
    }
  }
  g.restore();
  /* breath fog on the glass */ if (who != 'owl' && e > 0.8) {
    g.fillStyle = 'rgba(235,240,248,' + (0.25 * Math.max(0, Math.sin(p * 0.05))).toFixed(3) + ')';
    g.beginPath();
    g.ellipse(cx + look, by - e * 20 + 12, 5, 3, 0, 0, TAU);
    g.fill();
  }
}
function floorAt(cx, cy, sc, x, y) {
  const a = (x - cx) / sc,
    b = -(y - cy) / sc,
    dir = [MF[0] + MR[0] * a + MU[0] * b, MF[1] + MR[1] * a + MU[1] * b, MF[2] + MR[2] * a + MU[2] * b],
    t = -ME[1] / dir[1];
  return [ME[0] + dir[0] * t, ME[2] + dir[2] * t];
}
/* the day's sky outside, shared by the window and the open door */
function wxSky(dw, eve) {
  return (
    {
      clear: eve ? ['#3c3c78', '#a06890', '#e8806a', '#ffb070'] : ['#6a86c0', '#b49cc0', '#f0b090', '#ffd8a0'],
      snow: ['#8a94a8', '#a2aabb', '#b8bfcc', '#c8ced8'],
      blizzard: ['#a8afbc', '#b8bec8', '#c6cbd3', '#d2d6dc'],
      fog: ['#c4c7cd', '#cacdd2', '#d0d2d6', '#d6d8dc'],
      thundersnow: ['#262a3a', '#323648', '#404456', '#4e5264']
    }[dw] || ['#6a86c0', '#b49cc0', '#f0b090', '#ffd8a0']
  );
}
function wxTree(dw, lf) {
  return (
    {
      clear: '#3e4c72',
      snow: '#5a667e',
      blizzard: '#8a93a4',
      fog: '#a8aeba',
      thundersnow: lf > 0.3 ? '#5a6278' : '#1c2130'
    }[dw] || '#3e4c72'
  );
}
function doorOpen() {
  const p = driveIn;
  if (p >= 1) return 0;
  return p < 0.18 ? p / 0.18 : p < 0.82 ? 1 : Math.max(0, 1 - (p - 0.82) / 0.14);
}
let trackSeed = 1,
  trackBorn = 0;
/* the snow off the tyres melts away on the warm floor in about two minutes */ const TRACK_MELT = 120000;
function drawSnowTracks(pj, sx, sz, ox, oz, wa, wb) {
  wa = wa || 0.64;
  wb = wb || 0.415;
  const L = Math.hypot(sx, sz) || 1,
    dx = -sx / L,
    dz = -sz / L,
    nx = -dz,
    nz = dx,
    R = rng(trackSeed),
    melt = scr == 'depart' ? 0 : clamp((performance.now() - trackBorn) / TRACK_MELT, 0, 1.2),
    done =
      (scr == 'depart' ? 1 : 1 - Math.hypot(ox, oz) / L) +
      (wa - 0.2) / L; /* driving out leaves the tracks on the floor */
  for (const side of [-1, 1])
    for (let t = 0; t < done - 0.04; t += 0.016) {
      const a = R() * 0.08,
        px = sx + -sx * t + nx * side * wb + (R() - 0.5) * 0.03,
        pz = sz + -sz * t + nz * side * wb + (R() - 0.5) * 0.03,
        mr = R(),
        /* each clump melts at its own pace, leaving a damp patch before it dries */ mk = clamp(
          melt * 1.6 - mr * 0.6,
          0,
          1
        ),
        al = 0.9 * (1 - t * 0.55) * (0.65 + R() * 0.35) * (1 - mk);
      if (al < 0.05 && mk < 0.4) continue;
      if (mk > 0) {
        const wv = 0.18 * Math.sin(Math.min(1, mk * 1.2) * Math.PI) * (1 - t * 0.5),
          ww = (0.1 + a * 0.4) * 1.15,
          lw = 0.26,
          cw = [
            [px - dx * lw - nx * ww, 0, pz - dz * lw - nz * ww],
            [px + dx * lw - nx * ww, 0, pz + dz * lw - nz * ww],
            [px + dx * lw + nx * ww, 0, pz + dz * lw + nz * ww],
            [px - dx * lw + nx * ww, 0, pz - dz * lw + nz * ww]
          ].map(pj);
        if (wv > 0.02) {
          g.fillStyle = 'rgba(30,36,48,' + wv.toFixed(2) + ')';
          g.beginPath();
          cw.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
          g.closePath();
          g.fill();
        }
        if (al < 0.05) continue;
      }
      const w = (0.1 + a * 0.4) * (1 - mk * 0.55),
        ln = 0.24 * (1 - mk * 0.4),
        c = [
          [px - dx * ln - nx * w, 0, pz - dz * ln - nz * w],
          [px + dx * ln - nx * w, 0, pz + dz * ln - nz * w],
          [px + dx * ln + nx * w, 0, pz + dz * ln + nz * w],
          [px - dx * ln + nx * w, 0, pz - dz * ln + nz * w]
        ].map(pj);
      g.fillStyle = 'rgba(244,247,252,' + al.toFixed(2) + ')';
      g.beginPath();
      c.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
      g.closePath();
      g.fill();
    }
}
const DOG_X = 268,
  DOG_Y = 146;
function drawDog() {
  const x = DOG_X,
    y = DOG_Y,
    b = 1 + 0.05 * Math.sin(fr * 0.045);
  g.fillStyle = '#4a5a7a';
  g.beginPath();
  g.ellipse(x, y + 3, 22, 6, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#5a6a8a';
  g.beginPath();
  g.ellipse(x, y + 2, 20, 4.5, 0, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(16,20,34,.38)';
  g.beginPath();
  g.ellipse(x + 3, y + 3.2, 17, 3.6, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(x + 17.5, y + 3.4, 4.2, 1.6, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#c86a24';
  g.beginPath();
  g.ellipse(x + 2, y - 3 * b, 13, 6 * b, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#e08a3c';
  g.beginPath();
  g.ellipse(x + 3, y - 4 * b, 11, 4.6 * b, 0, 0, TAU);
  g.fill();
  /* curly tail coiled up beside him */ g.strokeStyle = '#c86a24';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x + 13, y - 3 * b);
  g.arc(x + 17.5, y - 0.2, 3.2, Math.PI * 1.1, Math.PI * 1.1 + Math.PI * 1.85);
  g.stroke();
  g.strokeStyle = '#f6c890';
  g.lineWidth = 1.1;
  g.beginPath();
  g.arc(x + 17.5, y - 0.2, 3.2, Math.PI * 0.1, Math.PI * 0.85);
  g.stroke();
  g.fillStyle = '#f6e2c8';
  g.beginPath();
  g.ellipse(x - 7, y + 0.5, 4, 2.4, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#d47830';
  g.beginPath();
  g.ellipse(x - 10, y - 2, 6, 4.4, -0.2, 0, TAU);
  g.fill();
  g.fillStyle = '#f0b070';
  g.beginPath();
  g.ellipse(x - 15, y - 0.5, 3.2, 2.2, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#2a1a10';
  g.fillRect(x - 18, y - 1.2, 1.4, 1.2);
  g.fillStyle = '#9a4a18';
  tri(x - 11, y - 6, x - 6, y - 6.5, x - 7, y - 1.5);
  g.strokeStyle = '#2a1a10';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(x - 13, y - 3);
  g.lineTo(x - 11, y - 2.6);
  g.stroke();
  for (let i = 0; i < 3; i++) {
    const t = (fr * 0.006 + i / 3) % 1;
    g.globalAlpha = 1 - t;
    txt('z', x - 14 + t * 8 + i, y - 8 - t * 16, '#e8eef8', 4 + t * 3, 'center', 0);
    g.globalAlpha = 1;
  }
}
function drawFlies() {
  g.strokeStyle = '#4a4a4a';
  g.lineWidth = 0.4;
  const sw = Math.sin(fr * 0.012) * 1.2;
  g.beginPath();
  g.moveTo(246, 0);
  g.lineTo(246 + sw * 0.4, 10);
  g.stroke();
  g.save();
  g.translate(246 + sw * 0.4, 10);
  g.rotate(sw * 0.03);
  g.fillStyle = '#b8902c';
  g.fillRect(-1.6, 0, 3.2, 26);
  g.fillStyle = '#d8b048';
  g.fillRect(-1.6, 0, 1, 26);
  g.fillStyle = '#1a1a1a';
  for (const [fx_, fy_] of [
    [-0.6, 4],
    [0.7, 9],
    [-0.3, 15],
    [0.5, 19],
    [0, 23]
  ])
    g.fillRect(fx_ - 0.5, fy_, 1.1, 0.9);
  g.restore();
  for (let i = 0; i < 1; i++) {
    const s1 = 1 + i * 0.31,
      x = 170 + 70 * Math.sin(fr * 0.011 * s1 + i * 2.1) + 9 * Math.sin(fr * 0.13 * s1 + i),
      y = 58 + 26 * Math.sin(fr * 0.016 * s1 + i * 1.3) + 4 * Math.sin(fr * 0.17 + i * 3);
    g.fillStyle = 'rgba(220,225,235,.6)';
    g.fillRect(x - 1.2, y - 1.1 + ((fr >> 1) & 1) * 0.4, 1, 0.7);
    g.fillRect(x + 0.3, y - 1.1 + ((fr >> 1) & 1) * 0.4, 1, 0.7);
    g.fillStyle = '#111';
    g.fillRect(x - 0.6, y - 0.5, 1.3, 1);
  }
}
function drawLeftWall() {
  {
    const o = doorOpen(),
      D = gc('gd');
    g.fillStyle = rgbs(...gc('gw').map(v => v * 0.79));
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(30, 6);
    g.lineTo(30, 127);
    g.lineTo(0, 142);
    g.closePath();
    g.fill();
    const X0 = 0,
      X1 = 28,
      top = t => 17 + t * 9,
      bot = t => 142 - t * 14; /* wide door: the car's whole width fits through */
    g.save();
    g.beginPath();
    g.moveTo(X0, top(0));
    g.lineTo(X1, top(1));
    g.lineTo(X1, bot(1));
    g.lineTo(X0, bot(0));
    g.closePath();
    g.clip();
    {
      const DW = dayWx(),
        dw = DW.wx,
        eve = DW.sky == 'sunset',
        SK = wxSky(dw, eve),
        lf = dw == 'thundersnow' ? LTN.f : 0,
        sg = g.createLinearGradient(0, 20, 0, 92);
      SK.forEach((cl, i) => sg.addColorStop(i / 3, cl));
      g.fillStyle = sg;
      g.fillRect(0, 0, 30, 92);
      g.fillStyle = dw == 'thundersnow' ? '#8c92a6' : '#f2f0f6';
      g.fillRect(0, 92, 30, 50);
      g.fillStyle = 'rgba(0,0,0,.06)';
      g.fillRect(0, 110, 30, 32);
      if (dw == 'clear') {
        const sx = eve ? 22 : 9;
        g.fillStyle = eve ? 'rgba(255,150,90,.45)' : 'rgba(255,220,160,.4)';
        g.beginPath();
        g.arc(sx, 84, 6, 0, TAU);
        g.fill();
        g.fillStyle = eve ? '#ffd0a0' : '#fff3d8';
        g.beginPath();
        g.arc(sx, 84, 3, 0, TAU);
        g.fill();
      }
      g.fillStyle = wxTree(dw, lf);
      for (let i = 0; i < 4; i++) tri(6 + i * 6, 84 - i * 2, 2 + i * 6, 96, 10 + i * 6, 96);
      if (lf > 0.02) {
        g.fillStyle = 'rgba(220,228,255,' + (lf * 0.6).toFixed(2) + ')';
        g.fillRect(0, 0, 30, 142);
      }
      if (dw == 'fog') {
        g.fillStyle = 'rgba(214,216,222,.55)';
        g.fillRect(0, 0, 30, 142);
      }
      const nF = dw == 'clear' ? 4 : dw == 'fog' ? 0 : dw == 'blizzard' ? 26 : 14;
      for (let i = 0; i < nF; i++) {
        const f = FLAKES[i + 60];
        g.fillStyle = 'rgba(230,236,248,.85)';
        if (dw == 'blizzard') {
          const x = ((f.x * 30) / LW + fr * (1.2 + (i % 3) * 0.4) + i * 7) % 30,
            y = ((f.y * 142) / LH + fr * 0.25 + i * 9) % 142;
          g.fillRect(30 - x, y, 1.8, 0.7);
        } else
          g.fillRect(
            ((f.x * 30) / LW + Math.sin(fr * 0.02 + i) * 1.5 + 30) % 30,
            ((f.y * 142) / LH + fr * 0.3 + i * 11) % 142,
            0.9,
            0.9
          );
      }
    }
    const hh = 1 - o;
    for (let i = 0; i < 14; i++) {
      const f0 = i / 14,
        f1 = (i + 1) / 14;
      if (f0 >= hh) break;
      const yA = t => top(t) + (bot(t) - top(t)) * f0,
        yB = t => top(t) + (bot(t) - top(t)) * Math.min(f1, hh);
      g.fillStyle = i % 2 ? rgbs(D[0] - 10, D[1] - 10, D[2] - 10) : rgbs(...D);
      g.beginPath();
      g.moveTo(X0, yA(0));
      g.lineTo(X1, yA(1));
      g.lineTo(X1, yB(1));
      g.lineTo(X0, yB(0));
      g.closePath();
      g.fill();
    }
    g.restore();
    g.strokeStyle = '#1e1812';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(X0, top(0));
    g.lineTo(X1, top(1));
    g.lineTo(X1, bot(1));
    g.lineTo(X0, bot(0));
    g.stroke();
    if (o > 0) {
      g.fillStyle = 'rgba(255,236,210,' + (0.16 * o).toFixed(3) + ')';
      g.beginPath();
      g.moveTo(X1, bot(1));
      g.lineTo(X0, bot(0));
      g.lineTo(120, 200);
      g.lineTo(200, 200);
      g.closePath();
      g.fill();
    }
  }
  g.fillStyle = '#6a4a2a';
  g.fillRect(50, 46, 16, 22);
  g.fillStyle = '#f0ece0';
  g.fillRect(52, 50, 12, 16);
  g.fillStyle = '#8a8a90';
  g.fillRect(55, 44, 6, 4);
  g.fillStyle = '#7a7a84';
  for (let i = 0; i < 5; i++) g.fillRect(53.5, 53 + i * 2.6, 9 - (i % 2) * 3, 0.7);
  g.fillStyle = '#b04030';
  g.fillRect(53.5, 63.5, 5, 0.8);
  g.fillStyle = '#5a4632';
  g.fillRect(70, 62, 44, 3);
  g.fillStyle = '#3a2c1e';
  g.fillRect(73, 65, 2, 5);
  g.fillRect(109, 65, 2, 5);
  for (const [x, cl] of [
    [73, '#c03028'],
    [83, '#2c5aa8'],
    [93, '#e0b030'],
    [103, '#e8e8e4']
  ]) {
    g.fillStyle = '#8a8a90';
    g.fillRect(x, 52, 8, 10);
    g.fillStyle = cl;
    g.fillRect(x, 54, 8, 6);
    g.fillStyle = '#b0b0b6';
    g.fillRect(x, 51, 8, 1.5);
    g.fillStyle = cl;
    g.fillRect(x + 2, 60, 1, 3);
  }
  g.fillStyle = '#8a2420';
  g.fillRect(58, 88, 50, 38);
  g.fillStyle = '#a8302a';
  g.fillRect(58, 88, 50, 4);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = '#6a1a18';
    g.fillRect(60, 95 + i * 6, 46, 0.8);
    g.fillStyle = '#c8c8cc';
    g.fillRect(78, 97 + i * 6, 10, 1.2);
  }
  g.fillStyle = '#202022';
  g.fillRect(60, 126, 4, 3);
  g.fillRect(102, 126, 4, 3);
  g.fillStyle = '#b8b8c0';
  g.fillRect(55, 90, 2, 14);
  g.fillStyle = '#9aa0a8';
  g.fillRect(64, 85.5, 14, 1.6);
  g.fillStyle = '#d0a030';
  g.fillRect(84, 84.5, 4, 2.2);
  g.fillStyle = '#9aa0a8';
  g.fillRect(88, 85.2, 10, 1);
}
const GSPOTS = [
  { id: 'race', x: 158, y: 42, w: 34, h: 44, tip: 'GO RACING', act: () => go('events', evSel) },
  {
    id: 'tune',
    x: 56,
    y: 82,
    w: 54,
    h: 46,
    tip: 'TUNE THE CAR',
    act: () => {
      /* after a run the setup opens on the stage just driven; otherwise on the stage picked last time */ if (
        LAST &&
        LAST !== tuneLast
      ) {
        tuneLast = LAST;
        tuneTrack = LAST.ti;
      }
      go('tune');
    }
  },
  { id: 'records', x: 116, y: 42, w: 38, h: 33, tip: 'WORLD LEADERBOARD', act: () => go('records', evSel || 0) },
  /* a secret: a magazine lying on top of the trophy cabinet. Not in the keyboard order, it has to be found */
  {
    id: 'mag',
    x: 200,
    y: 36,
    w: 24,
    h: 9,
    tip: 'SOMETHING ON TOP OF THE CABINET...',
    act: () => {
      magPage = 0;
      magLoad();
      sfxPage();
      go('mag');
    }
  },
  { id: 'trophies', x: 196, y: 43, w: 35, h: 39, tip: 'TROPHY CABINET', act: () => go('trophies') },
  {
    id: 'shelf',
    x: 196,
    y: 82,
    w: 35,
    h: 46,
    tip: 'BOOKSHELF',
    act: () => {
      shelfRet = false;
      go('shelf');
    }
  },
  {
    id: 'paint',
    x: 68,
    y: 46,
    w: 48,
    h: 24,
    tip: 'PAINT & BODY SHOP',
    act: () => {
      draft = paintBase();
      go('paint');
    }
  },
  { id: 'data', x: 47, y: 42, w: 22, h: 28, tip: 'LAST RUN DATA', act: () => go('data') },
  {
    id: 'dog',
    x: DOG_X - 24,
    y: DOG_Y - 12,
    w: 48,
    h: 20,
    tip: 'SHH... LOKI IS SLEEPING',
    act: () => {
      let i;
      do {
        i = (Math.random() * LOKI.length) | 0;
      } while (i == lokiLast && LOKI.length > 1);
      lokiLast = i;
      msgBox = LOKI[i];
    }
  },
  {
    id: 'coffee',
    x: 266,
    y: 76,
    w: 20,
    h: 25,
    tip: 'DRINK COFFEE',
    act: () => {
      if (save.coffee) {
        writeSave();
        saveNote('GAME SAVED');
        msgBox = sayOne('refill', SAY.refill);
        return;
      }
      save.coffee = true;
      writeSave();
      saveNote('GAME SAVED');
      msgBox = sayOne('coffee', SAY.coffee);
      for (let i = 0; i < 8; i++) setTimeout(() => AC && bubble(0.035), i * 60);
    }
  },
  {
    id: 'phone',
    x: 244,
    y: 80,
    w: 22,
    h: 21,
    tip: 'TELEPHONE',
    act: () => {
      if (save.callQ && save.callQ.length) callOpen = save.callQ[0];
      else msgBox = sayOne('nocall', SAY.nocall);
    }
  },
  {
    id: 'sponsors',
    x: 232,
    y: 0,
    w: 88,
    h: 10,
    tip: 'YOUR SPONSORS - SEE OR END DEALS',
    act: () => {
      dropAsk = -1;
      go('sponsors');
    }
  },
  {
    id: 'radio',
    x: 289,
    y: 90,
    w: 18,
    h: 12,
    get tip() {
      return fr - radBoom < 600 ? 'THE RADIO IS SMOKING...' : radioOn ? radioNow() : 'RADIO OFF - CLICK TO TUNE IN';
    },
    act: () => {
      /* the radio only gets PASIRADIO: a click gives a burst of static and the next song */
      if (fr - radBoom < 600) return;
      radClk = radClk.filter(f => fr - f < 150);
      radClk.push(fr);
      /* eight clicks in under three seconds is too much for it */ if (radClk.length >= 8) {
        radClk = [];
        radBoom = fr;
        radioOn = false;
        prefSet('sisurally_radio', false);
        radioBoomSnd();
        return;
      }
      /* Pasi usually has something to say about it */ rTalk = radioOn && Math.random() < 0.75;
      radioOn = true;
      rCh = 0;
      rReset = true;
      prefSet('sisurally_radio', true);
      radioStatic();
    }
  },
  {
    id: 'bucket',
    x: 68,
    y: 142,
    w: 20,
    h: 18,
    get tip() {
      return curOwn().dirt ? 'WASH THE CAR - BUCKET AND SPONGE' : 'BUCKET AND SPONGE - THE CAR IS CLEAN';
    },
    act: washCar
  },
  { id: 'quit', x: 0, y: 8, w: 28, h: 128, tip: 'GARAGE DOOR - DRIVE TO THE TEST AREA', act: () => goTestArea() }
];
const GORDER = [
  'race',
  'tune',
  'shelf',
  'paint',
  'data',
  'records',
  'trophies',
  'phone',
  'sponsors',
  'coffee',
  'radio',
  'bucket',
  'quit'
];
/* the arrows move to the nearest thing in that direction on screen: first looking nearly straight that way (within about 27 degrees),
   then wider (45 degrees). Being off to the side costs twice as much as being far ahead. Nothing that way, and the choice stays put */
function gNav(k) {
  const ux = k == 'left' ? -1 : k == 'right' ? 1 : 0,
    uy = k == 'up' ? -1 : k == 'down' ? 1 : 0,
    cur = GSPOTS.find(q => q.id == GORDER[gsel % GORDER.length]),
    cx = cur.x + cur.w / 2,
    cy = cur.y + cur.h / 2;
  let best = -1,
    bs = 1e9;
  for (const cone of [0.5, 1]) {
    GORDER.forEach((id, i) => {
      if (i == gsel % GORDER.length) return;
      const q = GSPOTS.find(o => o.id == id),
        ahead = (q.x + q.w / 2 - cx) * ux + (q.y + q.h / 2 - cy) * uy;
      /* sideways distance to the nearest edge, so a tall door or a wide sign counts as level with you */ const side =
        ux ? Math.max(q.y - cy, 0, cy - (q.y + q.h)) : Math.max(q.x - cx, 0, cx - (q.x + q.w));
      if (ahead <= 2 || side > ahead * cone) return;
      const sc = ahead + side * 2;
      if (sc < bs) {
        bs = sc;
        best = i;
      }
    });
    if (best >= 0) break;
  }
  if (best >= 0) {
    gsel = best;
    sfxSel();
  }
}
/* the bucket on the garage floor: the only way to get the dirt and snow off the car */
let washT = 0;
function washCar() {
  if (washT) return;
  const o = curOwn();
  if (!o.dirt) {
    msgBox = sayOne('clean', SAY.clean);
    return;
  }
  msgBox = null;
  washT = 1;
}
function drawBucket() {
  const x = 78,
    y = 158,
    o = save && curOwn(),
    soap = washT > 0;
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.beginPath();
  g.ellipse(x, y, 8, 2.2, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#8a929c';
  g.beginPath();
  g.moveTo(x - 6, y - 11);
  g.lineTo(x + 6, y - 11);
  g.lineTo(x + 4.6, y);
  g.lineTo(x - 4.6, y);
  g.closePath();
  g.fill();
  g.fillStyle = '#a8b0ba';
  g.fillRect(x - 5.2, y - 9.5, 1.1, 8.5);
  g.fillStyle = '#6a727c';
  g.fillRect(x - 5.8, y - 7, 11.6, 0.7);
  g.fillRect(x - 5.2, y - 3.2, 10.4, 0.7);
  g.fillStyle = '#c0c8d2';
  g.beginPath();
  g.ellipse(x, y - 11, 6, 1.6, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#5a86b0';
  g.beginPath();
  g.ellipse(x, y - 10.8, 5, 1.1, 0, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(240,246,252,.9)';
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.arc(x - 3.6 + i * 1.8, y - 11 - (i % 2) * 0.4 + (soap ? Math.sin(fr * 0.3 + i) * 0.3 : 0), 0.7, 0, TAU);
    g.fill();
  }
  g.strokeStyle = '#5a626c';
  g.lineWidth = 0.6;
  g.beginPath();
  g.ellipse(x, y - 11, 6, 6.5, 0, Math.PI * 1.08, Math.PI * 1.92);
  g.stroke();
  if (!washT) {
    g.fillStyle = '#e8c840';
    g.fillRect(x + 1.8, y - 13.6, 4.2, 2.5);
    g.fillStyle = '#b89828';
    g.fillRect(x + 1.8, y - 11.6, 4.2, 0.6);
  }
}
/* washing, drawn over the car: the sponge goes round it, water runs off, and the dirt comes off a layer at a time */
function drawWash() {
  const o = save && curOwn();
  if (washT && o) {
    if (scr != 'garage' || driveIn < 1) {
      washT = 0;
      return;
    }
    washT++;
    const a = washT * 0.11,
      sx = 160 + Math.cos(a) * 40,
      sy = 124 + Math.sin(a * 1.7) * 9;
    g.fillStyle = 'rgba(150,190,230,.55)';
    for (let i = 0; i < 6; i++) {
      const k = (washT * 3 + i * 17) % 40;
      g.fillRect(sx - 8 + i * 3.2, sy + 4 + k * 0.6, 0.7, 1.6);
    }
    g.fillStyle = 'rgba(250,252,255,.85)';
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(sx - 3 + i * 2.2, sy - 2.6 + Math.sin(washT * 0.4 + i) * 0.6, 1, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#e8c840';
    g.fillRect(sx - 3, sy - 2, 6, 3.6);
    g.fillStyle = '#b89828';
    g.fillRect(sx - 3, sy + 1, 6, 0.6);
    if (washT % 22 == 0) {
      sfxSplash();
      if (o.dirt) {
        o.dirt.v = Math.round((o.dirt.v - 1 / 6) * 100) / 100;
        if (o.dirt.v <= 0.03) delete o.dirt;
      }
    }
    if (!o.dirt && washT % 22 == 21) {
      washT = 0;
      msgBox = sayOne('washed', SAY.washed);
      autoSave();
    }
  }
}
let shelfRet = false,
  picked = false;
/* the mirrors' own picture, as sharp as the game's */
const MC = document.createElement('canvas');
const MIR = { ok: 0 };
function fitMirror() {
  if (MC.width == c.width) return;
  MC.width = c.width;
  MC.height = c.height;
  MIR.ok = 0;
}
function back(si, gi) {
  if (shelfRet) go('shelf', si);
  else go('garage', gi);
}
function cashTag(x, y) {
  const s = 'CASH ' + mk(save.money),
    w = s.length * 3.95 + 9;
  g.fillStyle = 'rgba(6,10,20,.94)';
  g.fillRect(x - w, y, w, 11);
  g.strokeStyle = PAL.warm;
  g.lineWidth = 0.6;
  g.strokeRect(x - w + 0.3, y + 0.3, w - 0.6, 10.4);
  txt(s, x - 4.5, y + 7.8, PAL.warm, 6.5, 'right', 0);
}
function phc(c, bw) {
  if (!bw) return c;
  let r,
    gg,
    b,
    a = 1;
  if (c[0] == '#') {
    if (c.length == 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    r = parseInt(c.slice(1, 3), 16);
    gg = parseInt(c.slice(3, 5), 16);
    b = parseInt(c.slice(5, 7), 16);
  } else {
    const v = c.match(/[\d.]+/g).map(Number);
    r = v[0];
    gg = v[1];
    b = v[2];
    a = v[3] != null ? v[3] : 1;
  }
  const l = Math.round(r * 0.3 + gg * 0.59 + b * 0.11);
  return 'rgba(' + l + ',' + l + ',' + l + ',' + a + ')';
}
function drawJumpPhoto(x, y, w, h, bw, car) {
  car = car || makinenParts();
  g.save();
  g.translate(x, y);
  g.scale(w / 40, h / 32);
  g.beginPath();
  g.rect(0, 0, 40, 32);
  g.clip();
  const sk = g.createLinearGradient(0, 0, 0, 20);
  sk.addColorStop(0, phc('#aeb4ba', bw));
  sk.addColorStop(1, phc('#e2ded2', bw));
  g.fillStyle = sk;
  g.fillRect(0, 0, 40, 32);
  g.fillStyle = phc('#4e544a', bw);
  for (let i = 0; i < 15; i++) {
    const tx = i * 3 - 1,
      th = 3.5 + ((i * 37) % 5);
    tri(tx, 17.5 - th, tx - 1.9, 18.5, tx + 1.9, 18.5);
  }
  g.fillRect(0, 18, 40, 2);
  g.fillStyle = phc('#ecebe4', bw);
  g.beginPath();
  g.moveTo(0, 32);
  g.lineTo(0, 23.5);
  g.quadraticCurveTo(9, 19.5, 17, 24.8);
  g.lineTo(40, 26.5);
  g.lineTo(40, 32);
  g.closePath();
  g.fill();
  g.strokeStyle = phc('#cfccc2', bw);
  g.lineWidth = 0.5;
  g.beginPath();
  g.moveTo(0, 26);
  g.quadraticCurveTo(9, 22.6, 17, 26.2);
  g.lineTo(40, 28.4);
  g.stroke();
  g.fillStyle = phc('rgba(70,70,80,.28)', bw);
  g.beginPath();
  g.ellipse(25, 28.4, 6.5, 0.9, 0, 0, TAU);
  g.fill();
  for (let i = 0; i < 7; i++) {
    const sx = 29 + i * 1.6,
      sy = 25.9 + (i % 2) * 0.5;
    g.fillStyle = [phc('#33343a', bw), phc('#6a2a24', bw), phc('#2a3a5a', bw), phc('#4a4a3a', bw)][i % 4];
    g.fillRect(sx, sy - 2.6, 1.2, 2.6);
    g.fillStyle = phc('#d4c0a8', bw);
    g.fillRect(sx + 0.2, sy - 3.3, 0.8, 0.8);
  }
  g.fillStyle = phc('rgba(252,252,252,.9)', bw);
  for (let i = 0; i < 22; i++) {
    const px = 6 + ((i * 13) % 11) + i * 0.25,
      py = 17 + ((i * 7) % 7) - i * 0.1;
    g.fillRect(px, py, 0.6 + (i % 3) * 0.45, 0.6 + (i % 2) * 0.4);
  }
  if (car) {
    g.save();
    g.translate(21.5, 12.2);
    g.rotate(-0.12);
    drawShowCar(0, 0, 45, Math.PI - 0.32, car, 1.35, 0, 0, 0, null, 0);
    g.restore();
  } else {
    g.save();
    g.translate(21.5, 13.8);
    g.rotate(-0.15);
    g.scale(1.3, 1.3);
    g.fillStyle = phc('#121214', bw);
    g.beginPath();
    g.arc(-4.6, 2.5, 1.75, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(4.3, 2.7, 1.75, 0, TAU);
    g.fill();
    g.fillStyle = phc('#8a8a90', bw);
    g.fillRect(-5, 2.1, 0.8, 0.8);
    g.fillRect(3.9, 2.3, 0.8, 0.8);
    g.fillStyle = phc('#a42628', bw);
    g.fillRect(-7, -1.2, 14, 3.5);
    g.fillStyle = phc('#7a1a1c', bw);
    g.fillRect(-7, 1.6, 14, 0.7);
    g.fillStyle = phc('#a42628', bw);
    g.beginPath();
    g.moveTo(-6, -1.2);
    g.lineTo(-5.4, -4.6);
    g.lineTo(3.2, -4.6);
    g.lineTo(4.6, -1.2);
    g.closePath();
    g.fill();
    g.fillStyle = phc('#f2f0ea', bw);
    g.fillRect(-5.6, -5.3, 9, 0.9);
    g.fillStyle = phc('#2c323c', bw);
    g.beginPath();
    g.moveTo(-5.1, -1.6);
    g.lineTo(-4.7, -4.1);
    g.lineTo(-1, -4.1);
    g.lineTo(-1, -1.6);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(-0.4, -1.6);
    g.lineTo(-0.4, -4.1);
    g.lineTo(2.9, -4.1);
    g.lineTo(3.9, -1.6);
    g.closePath();
    g.fill();
    g.fillStyle = phc('#f2f0ea', bw);
    g.beginPath();
    g.arc(-2.6, 0.4, 1.3, 0, TAU);
    g.fill();
    g.fillStyle = phc('#222', bw);
    g.fillRect(-2.9, -0.2, 0.6, 1.2);
    g.fillStyle = phc('#f4ecbc', bw);
    g.fillRect(6.4, -0.9, 0.8, 1.2);
    g.fillStyle = phc('#f6f0c8', bw);
    g.beginPath();
    g.arc(7.4, 0.2, 0.7, 0, TAU);
    g.fill();
    g.fillStyle = phc('#222', bw);
    g.fillRect(-7.2, 1, 1.2, 0.6);
    g.restore();
  }
  for (let i = 0; i < 70; i++) {
    g.fillStyle = i % 2 ? phc('rgba(0,0,0,.09)', bw) : phc('rgba(255,255,255,.1)', bw);
    g.fillRect((i * 53) % 40, (i * 29 + i * 0.37) % 32, 0.5, 0.5);
  }
  const vg = g.createRadialGradient(20, 16, 9, 20, 16, 27);
  vg.addColorStop(0, phc('rgba(0,0,0,0)', bw));
  vg.addColorStop(1, phc('rgba(50,36,12,.38)', bw));
  g.fillStyle = vg;
  g.fillRect(0, 0, 40, 32);
  g.fillStyle = phc('rgba(190,150,80,.13)', bw);
  g.fillRect(0, 0, 40, 32);
  g.restore();
}
const REC_BOARD = { x: 119, y: 46, w: 32, h: 25 };
/* the framed black-and-white jump photo on the wall: Timo's MINI, or once you are the Flying Finn, your own car */
function drawRecBoard(r, finn) {
  r = r || REC_BOARD;
  if (finn == null) finn = !!(save && save.flyin) && scr != 'crown';
  const X = r.x,
    Y = r.y,
    Wd = r.w,
    Hd = r.h,
    k = Wd / 50;
  g.strokeStyle = '#1a1612';
  g.lineWidth = 0.5 * k;
  g.beginPath();
  g.moveTo(X + 10 * k, Y + 1 * k);
  g.lineTo(X + Wd / 2, Y - 4 * k);
  g.lineTo(X + Wd - 10 * k, Y + 1 * k);
  g.stroke();
  g.fillStyle = '#8a8a90';
  g.fillRect(X + Wd / 2 - 0.8 * k, Y - 5 * k, 1.6 * k, 1.6 * k);
  g.fillStyle = 'rgba(10,8,6,.5)';
  g.fillRect(X + 1.5 * k, Y + 1.5 * k, Wd, Hd);
  g.fillStyle = '#14100c';
  g.fillRect(X, Y, Wd, Hd);
  g.fillStyle = '#2e241a';
  g.fillRect(X + k, Y + k, Wd - 2 * k, Hd - 2 * k);
  g.fillStyle = '#ecebe6';
  g.fillRect(X + 3 * k, Y + 3 * k, Wd - 6 * k, Hd - 6 * k);
  drawJumpPhoto(X + 5.5 * k, Y + 5.5 * k, Wd - 11 * k, Hd - 11 * k, 1, finn ? finnParts() : null);
  if (finn) txt('FLYING FINN', X + Wd / 2, Y + Hd - 3.6 * k, '#4a4640', 2.6 * k, 'center', 0);
  {
    /* the gold trophy stands in the snow in the corner of the picture, under the same glass */ const px = X + 5.5 * k,
      py = Y + Hd - 5.5 * k;
    g.save();
    g.beginPath();
    g.rect(px, Y + 5.5 * k, Wd - 11 * k, Hd - 11 * k);
    g.clip();
    g.fillStyle = 'rgba(60,50,30,.25)';
    g.beginPath();
    g.ellipse(px + 5 * k, py - 0.8 * k, 4 * k, 0.9 * k, 0, 0, TAU);
    g.fill();
    drawCup(px + 5 * k, py - 0.9 * k, 1.45 * k, 1);
    g.fillStyle = 'rgba(190,150,80,.12)';
    g.fillRect(px + 1 * k, py - 9 * k, 8 * k, 9 * k);
    g.restore();
  }
  g.fillStyle = 'rgba(255,255,255,.07)';
  tri(X + 3 * k, Y + 3 * k, X + 22 * k, Y + 3 * k, X + 3 * k, Y + 22 * k);
}
function drawCup(x, y, s, pl) {
  const C =
    pl == 1
      ? ['#f0c840', '#a07a18', '#fff0a0']
      : pl == 2
        ? ['#d0d4dc', '#7a808a', '#ffffff']
        : ['#c8803c', '#7a4a1c', '#f0b070'];
  g.fillStyle = '#2a1e14';
  g.fillRect(x - 1.5 * s, y - s, 3 * s, s);
  g.fillStyle = C[1];
  g.fillRect(x - 0.35 * s, y - 2.1 * s, 0.7 * s, 1.2 * s);
  g.fillRect(x - s, y - 1.3 * s, 2 * s, 0.4 * s);
  g.fillStyle = C[0];
  g.beginPath();
  g.moveTo(x - 1.6 * s, y - 4.9 * s);
  g.lineTo(x + 1.6 * s, y - 4.9 * s);
  g.lineTo(x + 0.7 * s, y - 2.1 * s);
  g.lineTo(x - 0.7 * s, y - 2.1 * s);
  g.closePath();
  g.fill();
  g.strokeStyle = C[0];
  g.lineWidth = 0.35 * s;
  g.beginPath();
  g.arc(x - 1.45 * s, y - 3.9 * s, 0.65 * s, Math.PI * 0.5, Math.PI * 1.5);
  g.stroke();
  g.beginPath();
  g.arc(x + 1.45 * s, y - 3.9 * s, 0.65 * s, -Math.PI * 0.5, Math.PI * 0.5);
  g.stroke();
  g.fillStyle = C[2];
  g.fillRect(x - 1.1 * s, y - 4.6 * s, 0.4 * s, 1.6 * s);
}
function drawTrophyCab() {
  /* stands on top of the bookshelf */ const X = 198,
    Y = 46,
    Wd = 31,
    Hd = 36,
    ih = (Hd - 6) / 4;
  g.fillStyle = 'rgba(10,8,6,.55)';
  g.fillRect(X + 1, Y + Hd - 1, Wd + 2, 3);
  g.fillStyle = '#4a2e1a';
  g.fillRect(X, Y, Wd, Hd);
  g.fillStyle = '#6a4428';
  g.fillRect(X - 1, Y - 2, Wd + 2, 3);
  g.fillStyle = '#120e0a';
  g.fillRect(X + 2, Y + 3, Wd - 4, Hd - 6);
  for (let k = 0; k < 4; k++) {
    const ci = 3 - k,
      yb = Y + 3 + ih * (k + 1);
    g.fillStyle = '#6a4428';
    g.fillRect(X + 2, yb - 1.2, Wd - 4, 1.2);
    g.fillStyle = ci <= save.cls ? '#c8a048' : '#3a2e1c';
    g.fillRect(X + Wd / 2 - 2, yb - 1, 4, 0.8);
    /* cups in two staggered rows (back row raised) once there are more stages than fit side by side */
    const n = TRACKS.length,
      rows = n > 6 ? 2 : 1,
      per = Math.ceil(n / rows),
      slot = (Wd - 6) / per,
      sc = Math.min(0.95, slot / 4.4);
    for (let row = rows - 1; row >= 0; row--)
      for (let ti = row; ti < n; ti += rows) {
        const r = save.results[ti + '_' + ci];
        if (!r || r > 3) continue;
        const col = (ti - row) / rows;
        drawCup(X + 3 + slot * (col + 0.5) + (row ? slot * 0.35 : 0), yb - 1.2 - (row ? 1.8 : 0), sc, r);
      }
  }
  g.fillStyle = 'rgba(180,200,230,.06)';
  g.fillRect(X + 2, Y + 3, Wd - 4, Hd - 6);
  g.strokeStyle = 'rgba(220,235,255,.16)';
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(X + 5, Y + Hd - 4);
  g.lineTo(X + 18, Y + 4);
  g.moveTo(X + 11, Y + Hd - 4);
  g.lineTo(X + 24, Y + 4);
  g.stroke();
  g.fillStyle = '#c8a048';
  g.fillRect(X + Wd - 5, Y + Hd / 2 - 2, 1, 4);
}
const SHELF = [
  { n: "KAAPPINEN'S AUTOPARTS", d: 'PARTS AND TIRES CATALOGUE', c: '#e8c040', ic: 'parts', go: () => go('parts') },
  {
    n: 'AUTOJERMU',
    d: 'BUY AND CHANGE CARS',
    c: '#a03028',
    ic: 'car',
    go: () => {
      go('dealer');
      sel = Math.max(
        0,
        CARS.findIndex(x => x.id == save.car)
      );
    }
  },
  { n: 'CAREER STATS', d: 'RESULTS, BEST TIMES AND RECORDS', c: '#2f5a8a', ic: 'stats', go: () => go('stats') },
  { n: 'FINANCE BOOK', d: 'EARNINGS, REPAIRS AND TAXES', c: '#2a5a50', ic: 'fin', go: () => go('finance') },
  { n: 'MY NOTEBOOK', d: 'TIPS AND TRICKS', c: '#3a6a3a', ic: 'note', go: () => go('notebook') },
  {
    n: 'THE STORY SO FAR',
    d: 'HOW IT ALL STARTED',
    c: '#7a3a6a',
    ic: 'story',
    go: () => {
      storyT = 0;
      go('story');
    }
  },
  { n: 'SETTINGS', d: 'GRAPHICS, SOUND AND CAMERA', c: '#6a6e78', ic: 'gear', go: () => go('settings') },
  {
    n: 'PATCH NOTES',
    d: 'WHAT IS NEW IN EACH VERSION',
    c: '#3a5a7a',
    ic: 'patch',
    go: () => {
      save.seenV = VERSION;
      writeSave();
      patchY = 0;
      go('patch');
    }
  },
  {
    n: 'CREDITS & FEEDBACK',
    d: 'WHO MADE IT, AND WHERE TO SEND FEEDBACK',
    c: '#b8862a',
    ic: 'credits',
    go: () => go('credits')
  }
];
/* the first six are the garage books; settings, patch notes and credits stand a little apart at the end of the shelf */
const SHELF_SPLIT = 6,
  shelfY = i => 44 + i * 13.2 + (i >= SHELF_SPLIT ? 8 : 0),
  shelfIx = ic => SHELF.findIndex(o => o.ic == ic);
const FEEDBACK_MAIL = 'info@sisurally.net';
let patchY = 0;
/* little cover icons for the bookshelf, 12x12 at (x,y) */
function shelfIcon(o, x, y) {
  const c = o.c;
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.fillRect(x + 1, y + 1, 12, 12);
  if (o.ic == 'patch') {
    /* a printed sheet with a red NEW corner */ g.fillStyle = '#e8e4d8';
    g.fillRect(x + 1, y, 10, 12);
    g.fillStyle = '#6a6e78';
    for (let r = 0; r < 4; r++) g.fillRect(x + 2.5, y + 3.4 + r * 2.2, 7 - (r % 2) * 2, 0.8);
    g.fillStyle = '#d03a2a';
    g.fillRect(x + 6, y, 5, 2.6);
    return;
  }
  if (o.ic == 'credits') {
    /* a golden book with a letter on the cover */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#7a5418';
    g.fillRect(x, y, 1.2, 12);
    g.fillStyle = '#f4f0e6';
    g.fillRect(x + 2.6, y + 3.4, 8, 5.6);
    g.strokeStyle = '#8a7a5a';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(x + 2.6, y + 3.4);
    g.lineTo(x + 6.6, y + 6.6);
    g.lineTo(x + 10.6, y + 3.4);
    g.stroke();
    g.fillStyle = '#d03a2a';
    g.fillRect(x + 8.4, y + 6.8, 1.6, 1.6);
    return;
  }
  if (o.ic == 'parts') {
    /* yellow parts catalogue with a spanner */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#2a2a30';
    g.fillRect(x, y, 12, 2.4);
    txt('KA', x + 6, y + 2, '#e8c040', 2.6, 'center', 0);
    g.save();
    g.translate(x + 6, y + 7.4);
    g.rotate(-0.7);
    g.fillStyle = '#4a4e58';
    g.fillRect(-0.8, -3.6, 1.6, 7.2);
    g.beginPath();
    g.arc(0, -3.8, 1.9, 0, TAU);
    g.fill();
    g.fillStyle = c;
    g.fillRect(-0.6, -6, 1.2, 2.4);
    g.fillStyle = '#4a4e58';
    g.beginPath();
    g.arc(0, 3.8, 1.6, 0, TAU);
    g.fill();
    g.restore();
  } else if (o.ic == 'car') {
    /* glossy car magazine: red cover, white masthead, a car */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#f4f0e6';
    g.fillRect(x + 0.8, y + 0.8, 10.4, 2.6);
    g.fillStyle = c;
    g.fillRect(x + 1.6, y + 1.6, 8.8, 1);
    g.fillStyle = '#f0c040';
    g.fillRect(x + 1.5, y + 7, 9, 2.2);
    g.fillRect(x + 3.3, y + 5.3, 4.6, 1.9);
    g.fillStyle = '#3a3c66';
    g.fillRect(x + 4, y + 5.8, 3.2, 1.3);
    g.fillStyle = '#141418';
    g.beginPath();
    g.arc(x + 3.6, y + 9.4, 1.2, 0, TAU);
    g.arc(x + 8.4, y + 9.4, 1.2, 0, TAU);
    g.fill();
  } else if (o.ic == 'stats') {
    /* blue binder with a bar chart */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#e8ecf4';
    g.fillRect(x + 1.5, y + 1.5, 9, 9);
    g.fillStyle = '#d8a030';
    for (const [i, h] of [
      [0, 3],
      [1, 5.5],
      [2, 4],
      [3, 7]
    ])
      g.fillRect(x + 2.5 + i * 2, y + 9.5 - h, 1.4, h);
    g.fillStyle = '#2a2a30';
    g.fillRect(x + 2, y + 9.5, 8, 0.5);
  } else if (o.ic == 'fin') {
    /* dark green account book with a coin */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#c8a050';
    g.fillRect(x, y, 1.4, 12);
    g.fillStyle = '#f4f0e6';
    g.fillRect(x + 2.8, y + 1.6, 8, 3);
    g.fillStyle = '#e8b830';
    g.beginPath();
    g.arc(x + 6.8, y + 8.2, 2.7, 0, TAU);
    g.fill();
    txt('M', x + 6.8, y + 9.6, '#6a4a10', 3.8, 'center', 0);
  } else if (o.ic == 'note') {
    /* green spiral notebook */ g.fillStyle = c;
    g.fillRect(x + 1, y, 11, 12);
    g.fillStyle = '#f4eed8';
    g.fillRect(x + 3.5, y + 2.5, 6.5, 4);
    g.fillStyle = '#8a8a90';
    for (let i = 0; i < 5; i++) g.fillRect(x, y + 1 + i * 2.4, 2.4, 1);
    g.fillStyle = '#6a6a70';
    g.fillRect(x + 4.5, y + 3.8, 4.5, 0.5);
    g.fillRect(x + 4.5, y + 5, 3.5, 0.5);
  } else if (o.ic == 'story') {
    /* old purple photo album with a snapshot */ g.fillStyle = c;
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#c8a050';
    g.fillRect(x, y, 1.2, 12);
    g.fillStyle = '#f4f0e6';
    g.fillRect(x + 2.6, y + 2.4, 7.4, 7);
    g.fillStyle = '#8ab0d8';
    g.fillRect(x + 3.4, y + 3.2, 5.8, 3.2);
    g.fillStyle = '#e8eef6';
    g.fillRect(x + 3.4, y + 6.4, 5.8, 2.2);
    g.fillStyle = '#a03028';
    g.fillRect(x + 4.6, y + 5.4, 3, 1.4);
  } else {
    /* settings: a cog */ g.fillStyle = '#3a3c44';
    g.fillRect(x, y, 12, 12);
    g.fillStyle = '#c8ccd4';
    g.save();
    g.translate(x + 6, y + 6);
    for (let i = 0; i < 8; i++) {
      g.rotate(TAU / 8);
      g.fillRect(-0.9, -5, 1.8, 2.2);
    }
    g.beginPath();
    g.arc(0, 0, 3.4, 0, TAU);
    g.fill();
    g.fillStyle = '#3a3c44';
    g.beginPath();
    g.arc(0, 0, 1.4, 0, TAU);
    g.fill();
    g.restore();
  }
}
const CAMN = ['HELICOPTER', 'CHASE', 'COCKPIT'];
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
  if (t.open) L *= (PN - 114) / PN;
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
  const pa = k => (t.open ? t.path(k / (PN - 1)) : t.path((k / PN) * TAU)),
    P = [],
    hp = new Float32Array(PN),
    J = [];
  for (let k = 0; k < PN; k++) {
    const q = pa(k);
    hp[k] = t.h(q[0], q[1]);
    if (k % 4 == 0 || k == PN - 1) P.push([q[0], hp[k], q[1]]);
  }
  const S0 = t.open ? 24 : 0,
    F0 = t.open ? PN - 90 : PN - 1;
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
      base = lk ? [150, 178, 212] : (i + j) & 1 ? t.off : t.off2,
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
/* ---------- visitors: someone knocks on the garage door ---------- */
let visitOpen = false,
  visitT = 0,
  dropAsk = -1;
function visScale(a) {
  return Math.max(50, Math.round((a * CLASSES[save.cls].mult) / 50) * 50);
}
function queueVisit() {
  save.visitQ = save.visitQ || [];
  if (save.visitQ.length > 1) return;
  let i;
  do {
    i = (Math.random() * VISITORS.length) | 0;
  } while (i == save.lastVisit || i == TAX_I || i == BEAR_I);
  save.lastVisit = i;
  const v = VISITORS[i],
    e = { i };
  if (v.t == 'gift') {
    const own = curOwn(),
      ok = PARTS.filter(p => p.base <= 2800 && !own.parts[p.id] && (!p.req || own.parts[p.req]));
    if (!ok.length) {
      const pays = VISITORS.map((q, k) => k).filter(k => VISITORS[k].t == 'pay');
      e.i = pays[(Math.random() * pays.length) | 0];
    } else {
      e.part = ok[(Math.random() * ok.length) | 0].id;
      e.car = save.car;
    }
  }
  if (VISITORS[e.i].t != 'gift') e.amt = visScale(VISITORS[e.i].amt);
  save.visitQ.push(e);
}
function curVisit() {
  const e = save && save.visitQ && save.visitQ[0];
  if (!e) return null;
  const v = VISITORS[e.i];
  if (!v) {
    save.visitQ.shift();
    return null;
  }
  return { e, v };
}
function answerVisit(yes) {
  const cv = curVisit();
  visitOpen = false;
  visitT = 0;
  if (!cv) return;
  const { e, v } = cv;
  save.visitQ.shift();
  if (v.t == 'tax') {
    taxAnswer(yes, e);
    autoSave();
    return;
  }
  if (v.t == 'bear') {
    bearTake(e);
    if (!bearRide) autoSave();
    return;
  }
  if (v.t == 'gift') {
    if (yes) {
      const p = PARTS.find(q => q.id == e.part),
        own = save.owned[e.car] || curOwn();
      if (p) own.parts[p.id] = 1;
      msgBox =
        v.who +
        ' left ' +
        (p ? p.n : 'a box of bolts') +
        ' in the garage. Free! ' +
        (e.car != save.car ? 'It is on your ' + carBy(e.car).n + '.' : '');
      sfxCash();
    } else {
      msgBox = 'You sent ' + v.who + ' away with the gift. Polite, but a bit strange.';
      sfxSel();
    }
  } else if (v.t == 'pay') {
    save.money += e.amt;
    finAdd('other', e.amt);
    msgBox = v.who + ' paid you ' + mk(e.amt) + '. Nice.';
    sfxCash();
  } else if (v.t == 'sabo') {
    if (yes && save.money >= e.amt) {
      save.money -= e.amt;
      finAdd('sabo', e.amt);
      save.sabo = 1;
      msgBox =
        v.who +
        " took the money and went off into the dark. The rivals' cars will not be quite right in your next race.";
      sfxSel();
    } else {
      msgBox = v.who + ' shrugged and walked off. Your rivals will never know how lucky they were.';
      sfxSel();
    }
  } else {
    if (yes || e.again) {
      const paid = Math.min(save.money, e.amt);
      save.money -= paid;
      msgBox =
        paid < e.amt
          ? v.who + ' took the last ' + mk(paid) + ' you had. The rest is forgiven. For now.'
          : 'Paid ' + mk(paid) + ' to ' + v.who + '. The garage is quiet again.';
      sfxSel();
    } else {
      save.visitQ.push({ i: e.i, amt: Math.round((e.amt * 1.5) / 50) * 50, again: 1 });
      msgBox = v.who + ' left, grumbling. They will be back - with interest.';
      sfxNo();
    }
  }
  autoSave();
}
/* the tax bear: a real brown bear, shoulders hunched, snout out, teeth bared and claws showing - in a tie, with a briefcase */
function drawBear(x, y, L, walk) {
  const s = L.h || 1,
    ph = walk ? Math.sin(fr * 0.22) : 0,
    bob = walk ? Math.abs(Math.sin(fr * 0.22)) * 1.2 : 0,
    F = (c, a, b, w, h) => {
      g.fillStyle = c;
      g.fillRect(x + a * s, y + b * s, w * s, h * s);
    },
    O = (c, a, b, rx, ry) => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x + a * s, y + b * s, rx * s, ry * s, 0, 0, TAU);
      g.fill();
    },
    T = (c, P) => {
      g.fillStyle = c;
      g.beginPath();
      for (const [a, b] of P) g.lineTo(x + a * s, y + b * s);
      g.fill();
    },
    Ln = (c, w, P) => {
      g.strokeStyle = c;
      g.lineWidth = w * s;
      g.beginPath();
      P.forEach(([a, b], i) => (i ? g.lineTo(x + a * s, y + b * s) : g.moveTo(x + a * s, y + b * s)));
      g.stroke();
    },
    A = '#5a3a22',
    B = '#3c2414',
    C = '#8a6038',
    D = '#26160a',
    CL = '#e8e0c8';
  O('rgba(0,0,0,.3)', 0, 0, 10, 2.4);
  y -= bob;
  /* thick legs and big paws with claws */ F(B, -6.2 + ph, -10, 5.8, 10);
  F(B, 0.6 - ph, -10, 5.8, 10);
  F(D, -7 + ph, -1.8, 6.8, 1.8);
  F(D, 0 - ph, -1.8, 6.8, 1.8);
  for (let i = 0; i < 3; i++) {
    F(CL, -0.6 + ph - i * 1.8, -0.9, 0.8, 0.9);
    F(CL, 6.4 - ph - i * 1.8, -0.9, 0.8, 0.9);
  }
  /* the back arm, raised a little with the claws out */ O(B, -8.6, -21 - ph * 0.6, 2.9, 7.6);
  for (let i = 0; i < 3; i++)
    Ln(CL, 0.5, [
      [-10.2 + i * 1.3, -14.2 - ph * 0.6],
      [-10.6 + i * 1.3, -12.4 - ph * 0.6]
    ]);
  /* a heavy body with a grizzly's hump over the shoulders, and shaggy edges */ O(A, 0, -18, 9.4, 11.6);
  O(A, -2, -27.4, 7.6, 5.2);
  O('#734c2c', 0.8, -15, 5, 7.2);
  T(B, [
    [-9.4, -20],
    [-11, -17.4],
    [-9, -16.6]
  ]);
  T(B, [
    [-9, -13],
    [-10.4, -10.4],
    [-8.2, -10.6]
  ]);
  T(B, [
    [-6, -31.4],
    [-7.6, -33.6],
    [-4, -32]
  ]);
  T(B, [
    [8.8, -13],
    [10.2, -10.8],
    [8, -11]
  ]);
  /* white collar and a red tie */ F('#f0ece0', -2.6, -26.6, 6.4, 1.8);
  F('#b02a24', -0.2, -25.8, 1.8, 7);
  F('#8a1c18', -0.6, -19.2, 2.6, 1.6);
  /* the head low and forward: small round ears, a long snout */ O(A, -3.6, -36.4, 1.9, 1.9);
  O(A, 3, -37, 1.9, 1.9);
  O(D, -3.6, -36.4, 0.9, 0.9);
  O(D, 3, -37, 0.9, 0.9);
  O(A, 0.6, -31.6, 6.6, 5.8);
  O(C, 4, -29.6, 4.2, 2.8);
  O('#120a06', 7.4, -30.6, 1.6, 1.2);
  /* a snarl: the mouth open, the fangs out */ F('#4a0e0c', 2, -28.4, 5, 2.2);
  F(CL, 2.4, -28.4, 0.8, 1.1);
  F(CL, 5.6, -28.4, 0.8, 1.1);
  F(CL, 3.2, -26.9, 0.7, 0.8);
  F(CL, 4.6, -26.9, 0.7, 0.8);
  /* small yellow eyes under heavy, angry brows */ F('#e8c030', -2.2, -33.4, 1.6, 1.1);
  F('#e8c030', 2.4, -33.6, 1.6, 1.1);
  F('#120a06', -1.4, -33.4, 0.8, 1.1);
  F('#120a06', 3.2, -33.6, 0.8, 1.1);
  Ln(D, 1.2, [
    [-4, -35.8],
    [-0.6, -34.2]
  ]);
  Ln(D, 1.2, [
    [5, -36.2],
    [1.8, -34.4]
  ]);
  Ln(B, 0.6, [
    [0.4, -35.6],
    [0.8, -33.8]
  ]);
  /* the front arm with the briefcase */ O(A, 7.6, -18 + ph * 0.6, 2.7, 7.2);
  F(D, 6.4, -12.4 + ph * 0.6, 4.4, 1);
  F('#3a2618', 4.2, -11 + ph * 0.6, 10, 7);
  F('#54382a', 4.2, -11 + ph * 0.6, 10, 1.2);
  F('#d0a850', 8.4, -9.6 + ph * 0.6, 1.8, 1.4);
  for (let i = 0; i < 3; i++) F(CL, 5.2 + i * 1.3, -11.4 + ph * 0.6, 0.6, 0.9);
}
function drawPerson(x, y, L, walk) {
  if (L.bear) {
    drawBear(x, y, L, walk);
    return;
  }
  const s = L.h || 1,
    H = 38 * s,
    ph = walk ? Math.sin(fr * 0.3) : 0,
    bob = walk ? Math.abs(Math.sin(fr * 0.3)) * 1 : 0,
    sk = rgbs(...L.skin),
    co = rgbs(...L.coat),
    dk = rgbs(...L.coat.map(v => v * 0.7)),
    tr = '#2a2c34';
  y -= bob;
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.beginPath();
  g.ellipse(x, y + bob, 7 * s, 2 * s, 0, 0, TAU);
  g.fill();
  g.fillStyle = tr;
  g.fillRect(x - 3.4 * s + ph * 1.5, y - H * 0.42, 3 * s, H * 0.42);
  g.fillRect(x + 0.4 * s - ph * 1.5, y - H * 0.42, 3 * s, H * 0.42);
  g.fillStyle = '#16171b';
  g.fillRect(x - 4 * s + ph * 1.5, y - 1.6 * s, 4 * s, 1.6 * s);
  g.fillRect(x + 0.2 * s - ph * 1.5, y - 1.6 * s, 4 * s, 1.6 * s);
  g.fillStyle = co;
  g.fillRect(x - 5 * s, y - H * 0.78, 10 * s, H * 0.42);
  g.fillStyle = dk;
  g.fillRect(x - 0.4 * s, y - H * 0.78, 0.8 * s, H * 0.42);
  const it = L.item || 0;
  g.fillStyle = co;
  g.fillRect(x - 6.6 * s, y - H * 0.76 - ph * 0.8, 2.2 * s, H * 0.32);
  if (it == 1) {
    g.fillStyle = co;
    g.fillRect(x + 4.4 * s, y - H * 0.76, 2.2 * s, H * 0.2);
    g.fillStyle = '#b08850';
    g.fillRect(x + 1 * s, y - H * 0.6, 9 * s, 7 * s);
    g.fillStyle = '#8a6838';
    g.fillRect(x + 1 * s, y - H * 0.6 + 3 * s, 9 * s, 0.8 * s);
  } else {
    g.fillStyle = co;
    g.fillRect(x + 4.4 * s, y - H * 0.76 + ph * 0.8, 2.2 * s, H * 0.32);
    if (it == 2) {
      g.fillStyle = '#3a2618';
      g.fillRect(x + 4 * s, y - H * 0.42 + ph * 0.8, 7 * s, 5 * s);
      g.fillStyle = '#c8a050';
      g.fillRect(x + 6.6 * s, y - H * 0.42 + ph * 0.8 - 1, 1.8 * s, 1);
    }
  }
  g.fillStyle = sk;
  g.fillRect(x - 1.4 * s, y - H * 0.82, 2.8 * s, 2 * s);
  g.fillRect(x - 3.4 * s, y - H, 6.8 * s, H * 0.19);
  g.fillStyle = '#1a1a1e';
  g.fillRect(x + 0.6 * s, y - H * 0.93, 1 * s, 1 * s);
  const hr = rgbs(...L.hair);
  g.fillStyle = hr;
  g.fillRect(x - 3.6 * s, y - H * 0.97, 1.4 * s, H * 0.1);
  if (L.beard) {
    g.fillStyle = hr;
    g.fillRect(x - 2.4 * s, y - H * 0.86, 5.8 * s, L.beard == 2 ? H * 0.1 : H * 0.05);
  }
  const hc = L.hatC ? rgbs(...L.hatC) : hr,
    hat = L.hat || 0;
  g.fillStyle = hc;
  if (hat == 0) {
    g.fillStyle = hr;
    g.fillRect(x - 3.6 * s, y - H - 1.4 * s, 7.2 * s, 2.2 * s);
  } else if (hat == 1) {
    g.fillRect(x - 3.8 * s, y - H - 1.6 * s, 7.6 * s, 2.4 * s);
    g.fillRect(x + 2 * s, y - H - 0.2 * s, 3.4 * s, 1.2 * s);
  } else if (hat == 2) {
    g.fillRect(x - 3.8 * s, y - H - 2.6 * s, 7.6 * s, 3.6 * s);
    g.fillStyle = '#f4f4f0';
    g.fillRect(x - 3.8 * s, y - H + 0.2 * s, 7.6 * s, 1 * s);
    g.beginPath();
    g.arc(x, y - H - 3.4 * s, 1.6 * s, 0, TAU);
    g.fill();
  } else if (hat == 3) {
    g.fillRect(x - 4.4 * s, y - H - 3 * s, 8.8 * s, 4 * s);
    g.fillRect(x - 4.4 * s, y - H, 2 * s, 4 * s);
    g.fillRect(x + 2.4 * s, y - H, 2 * s, 4 * s);
  } else {
    g.fillRect(x - 5.4 * s, y - H - 0.2 * s, 10.8 * s, 1.2 * s);
    g.fillRect(x - 3.4 * s, y - H - 3.6 * s, 6.8 * s, 3.6 * s);
    g.fillStyle = '#8a2a2a';
    g.fillRect(x - 3.4 * s, y - H - 1.2 * s, 6.8 * s, 0.9 * s);
  }
}
const VIS_X0 = 12,
  VIS_X1 = 150,
  VIS_Y = 158;
function visitorX() {
  return VIS_X0 + (VIS_X1 - VIS_X0) * Math.min(1, visitT / 150);
}
function drawVisitor() {
  const cv = curVisit();
  if (!cv || driveIn < 1) return;
  if (!visitOpen && !callOpen) visitT++;
  const x = visitorX(),
    walk = visitT < 150;
  drawPerson(x, VIS_Y, cv.v.look, walk);
  if (!walk && !visitOpen && !callOpen) {
    if (visitT == 150) sfxOk();
    if ((fr >> 4) & 1) {
      g.fillStyle = '#fff0d0';
      g.fillRect(x - 3, VIS_Y - 58, 6, 8);
      txt('!', x, VIS_Y - 51.5, '#c83030', 8, 'center', 0);
    }
    if (visitT > 190) visitOpen = true;
  }
}
function drawVisit() {
  const cv = curVisit();
  if (!cv) {
    visitOpen = false;
    return;
  }
  const { e, v } = cv;
  g.fillStyle = 'rgba(2,4,8,.55)';
  g.fillRect(0, 0, LW, LH);
  panel(40, 30, 240, 140, 'A VISITOR AT THE GARAGE');
  g.save();
  g.beginPath();
  g.rect(46, 46, 40, 48);
  g.clip();
  g.fillStyle = '#2a3048';
  g.fillRect(46, 46, 40, 48);
  drawPerson(
    v.look.bear ? 64 : 66,
    v.look.bear ? 112 : 108,
    Object.assign({}, v.look, { h: (v.look.h || 1) * (v.t == 'bear' ? 1.15 : 1.5) }),
    false
  );
  g.restore();
  g.strokeStyle = PAL.bd;
  g.lineWidth = 0.8;
  g.strokeRect(46.5, 46.5, 39, 47);
  txt(v.who, 92, 56, PAL.warm, 8, 'left');
  let y = 68;
  const t =
    v.t == 'bear'
      ? v.text
      : v.t == 'tax' && e.again
        ? 'Good morning again. The bill has grown. If it is not paid today, I will not come back. My colleague will. He is a bear.'
        : e.again
          ? 'Me again. You did not pay last time. Now it costs more, and I am not leaving without it.'
          : v.text;
  y += para('"' + t + '"', 92, y, 182, PAL.txt, 8.4, 6.4) + 6;
  y = Math.max(y, 102);
  if (v.t == 'gift') {
    const p = PARTS.find(q => q.id == e.part);
    txt('A GIFT: ' + (p ? p.n : '?'), LW / 2, y, PAL.grn, 7, 'center');
    if (p)
      txt(
        'WORTH ' +
          mk(partCost(p, carBy(e.car) || curDef())) +
          (e.car != save.car ? ' - FOR YOUR ' + carBy(e.car).n : ''),
        LW / 2,
        y + 9,
        PAL.dim,
        6,
        'center'
      );
    btn('TAKE IT', 84, 152, 70, () => answerVisit(true));
    btn('NO THANKS', 166, 152, 70, () => answerVisit(false));
  } else if (v.t == 'pay') {
    txt('THEY PAY YOU ' + mk(e.amt), LW / 2, y, PAL.grn, 7.5, 'center');
    btn('THANK YOU', 125, 152, 70, () => answerVisit(true));
  } else if (v.t == 'tax') {
    const can = save.money >= e.amt;
    txt('TAX TO PAY ' + mk(e.amt), LW / 2, y, PAL.red, 7.5, 'center');
    if (e.inc != null)
      txt(
        Math.round(TAX.rate * 100) + '% OF INCOME ' + bigN(e.inc) + ' - REPAIRS ' + bigN(e.rep),
        LW / 2,
        y + 9,
        PAL.dim,
        6,
        'center'
      );
    if (!can) txt('YOU ONLY HAVE ' + mk(save.money), LW / 2, y + 18, PAL.warm, 6, 'center');
    if (e.again && !can) btn('I CANNOT PAY', 115, 152, 90, () => answerVisit(false));
    else {
      btn(can ? 'PAY' : 'PAY WHAT I HAVE', 84, 152, 70, () => answerVisit(true));
      btn(e.again ? 'REFUSE' : 'NOT TODAY', 166, 152, 70, () => answerVisit(false));
    }
  } else if (v.t == 'sabo') {
    const can = save.money >= e.amt;
    txt('HE WANTS ' + mk(e.amt), LW / 2, y, PAL.red, 7.5, 'center');
    txt(
      save.sabo
        ? 'THE RIVALS ARE ALREADY SEEN TO FOR THE NEXT RACE'
        : "THE RIVALS' CARS SMOKE OR BURN IN YOUR NEXT RACE",
      LW / 2,
      y + 9,
      PAL.dim,
      6,
      'center'
    );
    if (!can) txt('YOU ONLY HAVE ' + mk(save.money), LW / 2, y + 18, PAL.warm, 6, 'center');
    if (can && !save.sabo) btn('DO IT', 84, 152, 70, () => answerVisit(true));
    btn('NO', can && !save.sabo ? 166 : 125, 152, 70, () => answerVisit(false));
  } else if (v.t == 'bear') {
    const id = bearPick(e.amt);
    txt('TAX DEBT ' + mk(e.amt), LW / 2, y, PAL.red, 7.5, 'center');
    txt(
      id ? 'HE TAKES YOUR ' + carBy(id).n : 'ONE CAR LEFT: HE TAKES CASH AND PARTS INSTEAD',
      LW / 2,
      y + 10,
      PAL.warm,
      6.4,
      'center'
    );
    if (id) txt('WORTH ' + mk(carWorth(id)) + ' - NO CHANGE GIVEN', LW / 2, y + 19, PAL.dim, 6, 'center');
    btn(id ? 'HAND OVER THE KEYS' : 'LET HIM IN', 110, 152, 100, () => answerVisit(true));
  } else {
    txt('THEY WANT ' + mk(e.amt), LW / 2, y, PAL.red, 7.5, 'center');
    if (save.money < e.amt) txt('YOU ONLY HAVE ' + mk(save.money), LW / 2, y + 9, PAL.dim, 6, 'center');
    if (e.again) btn('PAY UP', 125, 152, 70, () => answerVisit(true));
    else {
      btn('PAY', 84, 152, 70, () => answerVisit(true));
      btn('NOT TODAY', 166, 152, 70, () => answerVisit(false));
    }
  }
}

/* ---------- sponsor list: see who is on the car, end a deal ---------- */
function drawSponsors() {
  drawGarage();
  dim();
  panel(8, 14, 304, 172, 'YOUR SPONSORS ' + (save.sponsors || []).length + '/' + SPON_MAX);
  cashTag(312, 1);
  const L = (save.sponsors || []).map(id => SPONSORS.find(q => q.id == id)).filter(Boolean);
  if (!L.length) {
    para(
      'Nobody is paying to be on your car yet. Win races and answer the phone in the garage - sponsors will call.',
      24,
      50,
      272,
      PAL.dim,
      9,
      7
    );
    backBtn();
    return;
  }
  if (sel >= L.length) sel = L.length - 1;
  const tot = L.reduce((a, q) => a + q.per, 0),
    totW = L.reduce((a, q) => a + q.win, 0);
  L.forEach((sp, i) => {
    const y = 38 + i * 13;
    selRow(12, y - 8.6, 150, 12.4, sel == i);
    hot(12, y - 8.6, 150, 12.4, { i, noEnter: 1 });
    g.fillStyle = rgbs(...sp.col);
    g.fillRect(16, y - 6.6, 8, 8);
    g.strokeStyle = '#000';
    g.lineWidth = 0.5;
    g.strokeRect(16, y - 6.6, 8, 8);
    txt(sp.n, 28, y, sel == i ? PAL.txt : PAL.dim, 5.8);
    txt('+' + mk(sp.per), 158, y, PAL.grn, 5.6, 'right');
  });
  const sp = L[sel];
  panel(168, 30, 138, 140, null);
  let y = 42;
  txt(sp.n, 237, y, PAL.warm, 6.4, 'center');
  sponPlate(sp, 237, y + 5);
  y += 28;
  txt('EVERY RACE', 176, y, PAL.lab, 6);
  txt(mk(sp.per), 298, y, PAL.grn, 6.4, 'right');
  y += 10;
  txt('WIN BONUS', 176, y, PAL.lab, 6);
  txt(mk(sp.win), 298, y, PAL.grn, 6.4, 'right');
  y += 10;
  txt('BUSINESS', 176, y, PAL.lab, 6);
  txt(sp.cat.toUpperCase(), 298, y, PAL.txt, 6, 'right');
  y += 14;
  y +=
    para('Ending a deal is for good: they will not call again. Rivals of theirs might.', 176, y, 124, PAL.dim, 7.5, 6) +
    4;
  btn(
    dropAsk == sel ? 'SURE? CLICK AGAIN' : 'END THIS DEAL',
    180,
    152,
    114,
    () => SCREENS.sponsors.key('enter'),
    dropAsk == sel
  );
  txt('ALL SPONSORS: ' + mk(tot) + ' PER RACE, +' + mk(totW) + ' PER WIN', LW / 2 - 24, 182, PAL.lab, 5.6, 'center');
  backBtn();
}
function openNextPatch() {
  sfxOk();
  try {
    window.open('next-patch.html', '_blank', 'noopener');
  } catch (e) {}
}
function dropSponsor(id) {
  const sp = SPONSORS.find(q => q.id == id);
  save.sponsors.splice(save.sponsors.indexOf(id), 1);
  if (!save.called.includes(id)) save.called.push(id);
  const rv = SPONSORS.filter(
    q =>
      q.cat == sp.cat &&
      q.id != id &&
      Math.abs(q.cls - save.cls) <= 1 &&
      !save.sponsors.includes(q.id) &&
      !save.callQ.some(c => callOf(c).id == q.id)
  );
  save.called = save.called.filter(c => !rv.some(q => q.id == c));
  msgBox = 'You ended the deal with ' + sp.n + '. The sticker comes off with a hair dryer.';
  autoSave();
  sfxNo();
}
function drawCall() {
  const e = callOf(save.callQ[0] || '');
  g.fillStyle = 'rgba(2,4,8,.55)';
  g.fillRect(0, 0, LW, LH);
  panel(40, 30, 240, 140, 'INCOMING CALL');
  let y;
  if (e.t == 'offer') {
    const sp = SPONSORS.find(q => q.id == e.id);
    if (!sp) {
      save.callQ.shift();
      callOpen = null;
      return;
    }
    txt(sp.n, LW / 2, 52, PAL.warm, 9, 'center');
    sponPlate(sp, LW / 2, 56);
    y = 78;
    y += para('"' + sp.text + '"', 52, y, 216, PAL.txt, 9, 6.8) + 5;
    txt('OFFER: ' + mk(sp.per) + ' PER RACE + ' + mk(sp.win) + ' PER WIN', LW / 2, y, PAL.grn, 6.8, 'center');
    y += 9;
    const n = (save.sponsors || []).length,
      rv = (save.sponsors || []).map(id => SPONSORS.find(q => q.id == id)).filter(q => q && q.cat == sp.cat);
    txt('ON YOUR CAR: ' + (n ? n + ' SPONSOR' + (n > 1 ? 'S' : '') : 'NOBODY YET'), LW / 2, y, PAL.lab, 5.8, 'center');
    y += 8;
    if (rv.length)
      txt('RIVAL OF ' + rv.map(q => q.n).join(', ') + ' - THEY MAY QUIT!', LW / 2, y, PAL.red, 5.6, 'center');
    btn('ACCEPT', 84, 152, 70, () => answerCall(true));
    btn('DECLINE', 166, 152, 70, () => answerCall(false));
  } else if (e.t == 'dirt') {
    const sp = SPONSORS.find(q => q.id == e.id) || SPONSORS[0];
    txt(sp.n, LW / 2, 52, PAL.warm, 9, 'center');
    sponPlate(sp, LW / 2, 56);
    y = 78;
    y += para('"' + DIRT_CALL[e.n - 1].replace('{N}', sp.n) + '"', 52, y, 216, PAL.txt, 9, 6.8) + 6;
    txt(
      e.n > 1 ? 'LAST WARNING: WASH THE CAR' : 'DIRTY CAR: SPONSORS PAY LESS',
      LW / 2,
      y,
      e.n > 1 ? PAL.red : PAL.warm,
      7,
      'center'
    );
    btn('HANG UP', 125, 152, 70, () => answerCall(true));
  } else if (e.t == 'quit') {
    const sp = SPONSORS.find(q => q.id == e.id) || SPONSORS[0],
      rv = e.rival ? SPONSORS.find(q => q.id == e.rival) : null;
    txt(sp.n, LW / 2, 52, PAL.red, 9, 'center');
    sponPlate(sp, LW / 2, 56);
    y = 78;
    const t = (
      e.why == 'dirt' ? QUIT_DIRT : e.why == 'rival' && rv ? QUIT_RIVAL : QUIT_LOSE[sp.id.length % QUIT_LOSE.length]
    )
      .replace('{N}', sp.n)
      .replace('{R}', rv ? rv.n : '');
    y += para('"' + t + '"', 52, y, 216, PAL.txt, 9, 6.8) + 6;
    txt('SPONSOR DEAL ENDED', LW / 2, y, PAL.red, 7, 'center');
    btn('HANG UP', 125, 152, 70, () => answerCall(true));
  } else if (e.t == 'update') {
    txt('THE SISU RALLY WORKSHOP', LW / 2, 54, PAL.warm, 9, 'center');
    y = 70;
    y +=
      para(
        '"Hello! A new version of Sisu Rally is ready. It comes in when the game starts again. Your garage, cars and times stay just as they are."',
        52,
        y,
        216,
        PAL.txt,
        9,
        6.8
      ) + 6;
    txt('VERSION ' + VERSION + '  >  ' + e.v, LW / 2, y, PAL.grn, 7.5, 'center');
    btn('RESTART NOW', 84, 152, 70, () => answerCall(true));
    btn('LATER', 166, 152, 70, () => answerCall(false));
  } else {
    const m = MISC[e.i] || MISC[0];
    txt(m.who, LW / 2, 54, PAL.warm, 9, 'center');
    y = 70;
    y += para('"' + m.text + '"', 52, y, 216, PAL.txt, 9, 6.8) + 6;
    if (m.mk) txt(m.mk > 0 ? '+' + mk(m.mk) : '-' + mk(-m.mk), LW / 2, y, m.mk > 0 ? PAL.grn : PAL.red, 7.5, 'center');
    btn('HANG UP', 125, 152, 70, () => answerCall(true));
  }
}
function noteIcon(cx, cy, n, col, sc) {
  sc = sc || 1;
  g.save();
  g.translate(cx, cy);
  g.scale(sc, sc);
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = 2;
  g.lineCap = 'round';
  if (n.type == 'jump') {
    g.beginPath();
    g.moveTo(-9, 6);
    g.lineTo(-3, 6);
    g.quadraticCurveTo(0, -1, 3, 6);
    g.lineTo(9, 6);
    g.stroke();
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-5, -1);
    g.quadraticCurveTo(0, -9, 5, -3);
    g.stroke();
    g.beginPath();
    g.moveTo(7, -1);
    g.lineTo(5.5, -5.5);
    g.lineTo(2.5, -2);
    g.closePath();
    g.fill();
    g.restore();
    return;
  }
  const ang = { EASY: 0.55, MEDIUM: 1.1, SHARP: 1.75, HAIRPIN: 2.9 }[n.sev] || 1,
    d = n.dir > 0 ? 1 : -1,
    r = n.sev == 'HAIRPIN' ? 4.5 : 6,
    x0 = -d * (n.sev == 'HAIRPIN' ? 4.5 : 4),
    oy = 1;
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(x0, 10);
  g.lineTo(x0, oy);
  const ox = x0 + d * r,
    a0 = d > 0 ? Math.PI : 0,
    a1 = a0 - d * ang;
  for (let i = 1; i <= 10; i++) {
    const a = a0 + ((a1 - a0) * i) / 10;
    g.lineTo(ox + Math.cos(a) * r, oy - Math.sin(a) * r);
  }
  g.stroke();
  const ex = ox + Math.cos(a1) * r,
    ey = oy - Math.sin(a1) * r,
    ta = Math.atan2(d * Math.cos(a1), d * Math.sin(a1));
  g.beginPath();
  g.moveTo(ex + Math.cos(ta) * 4.5, ey + Math.sin(ta) * 4.5);
  g.lineTo(ex + Math.cos(ta + 2.3) * 4, ey + Math.sin(ta + 2.3) * 4);
  g.lineTo(ex + Math.cos(ta - 2.3) * 4, ey + Math.sin(ta - 2.3) * 4);
  g.closePath();
  g.fill();
  g.restore();
}
const noteName = n => (n.type == 'jump' ? 'JUMP' : n.sev + ' ' + (n.dir > 0 ? 'RIGHT' : 'LEFT'));
function noteSign(R, p) {
  const n = R.note;
  if (!n || R.phase != 'go' || p.fin != null || p.idx > n.e + 2 || R.noteT > 420) return;
  const sl = Math.min(1, R.noteT / 8),
    x = 4 - (1 - sl) * 60,
    y = 26,
    dm = Math.max(0, CUM[n.s] - CUM[p.idx]),
    w = 58;
  g.fillStyle = 'rgba(4,7,14,.72)';
  g.fillRect(x, y, w, 47);
  g.fillStyle = '#f0c838';
  g.fillRect(x + 3, y + 3, 26, 26);
  g.strokeStyle = '#111';
  g.lineWidth = 1;
  g.strokeRect(x + 4.5, y + 4.5, 23, 23);
  noteIcon(x + 16, y + 14, n, '#111', 0.95);
  if (R.noteInto) {
    txt('INTO', x + 43, y + 9, PAL.lab, 4.6, 'center', 0);
    g.fillStyle = '#d8b030';
    g.fillRect(x + 32, y + 11, 22, 18);
    noteIcon(x + 43, y + 19, R.noteInto, '#111', 0.62);
  }
  const nm = noteName(n).split(' ');
  txt(nm[0], x + 4, y + 37, '#fff0c8', 6, 'left');
  if (nm[1]) txt(nm[1], x + 4, y + 44.5, '#fff0c8', 6, 'left');
  txt(
    dm < 12 ? 'NOW' : Math.round(dm / 10) * 10 + ' M',
    x + w - 3,
    y + 44.5,
    dm < 12 ? PAL.warm : PAL.dim,
    5.4,
    'right',
    0
  );
  if (R.noteT < 50 && (R.noteT >> 2) & 1) {
    g.fillStyle = '#ff5030';
    g.beginPath();
    g.arc(x + w - 5, y + 5, 1.6, 0, TAU);
    g.fill();
  }
}
function topBar() {
  g.fillStyle = 'rgba(4,6,12,.9)';
  g.fillRect(0, 0, LW, 10);
  const d = curDef();
  txt(mk(save.money), 4, 7.5, PAL.warm, 7);
  if (scr != 'garage') txt(clsN(save.cls) + '  ·  ' + d.n, LW / 2, 7.5, PAL.txt, 7, 'center');
  else if (typeof lbStats == 'function') {
    const st = lbStats();
    if (st) {
      const on = Math.max(1, st.online);
      g.fillStyle = (fr >> 5) & 1 ? '#5ee08a' : '#3aa860';
      g.beginPath();
      g.arc(LW / 2 - 30, 4.6, 2, 0, TAU);
      g.fill();
      txt(on + ' ONLINE NOW', LW / 2 - 25, 7.5, PAL.grn, 6.5);
    }
  }
  txt('SPONSORS: ' + (save.sponsors || []).length, LW - 4, 7.5, PAL.dim, 7, 'right');
}
function penaTip() {
  if (save.callQ && save.callQ.length) return 'The phone is ringing. Better answer it.';
  if (!LAST && save.raceN == 0) return '';
  if (!save.coffee && tipIdx % 3 == 0) return 'No coffee yet. My eyes feel heavy.';
  return '';
}
/* hints about the game, shown in the garage when nobody has anything else to say: one now and then, for a short while */
const HINT_EVERY = 60 * 90,
  HINT_SHOWN = 60 * 12;
const hintStart = (Math.random() * HINTS.length) | 0;
function garageHint() {
  if (!OPT.hint || fr % HINT_EVERY >= HINT_SHOWN) return '';
  /* on a touch screen the hints about keys are of no use */
  const list = touchUI ? HINTS : HINTS.concat(KEY_HINTS),
    i = hintStart + Math.floor(fr / HINT_EVERY);
  return 'HINT: ' + list[i % list.length];
}
function penaBox(s) {
  g.fillStyle = 'rgba(6,8,14,.9)';
  g.fillRect(6, 172, 262, 25);
  g.strokeStyle = '#4a3c2a';
  g.lineWidth = 0.8;
  g.strokeRect(6.5, 172.5, 261, 24);
  para(s, 12, 181, 250, '#d6dde9', 8, 7);
}
/* a tyre made into a wall clock, the brand on the sidewall in yellow */
function drawTyreClock(cx, cy) {
  g.fillStyle = 'rgba(10,8,6,.35)';
  g.beginPath();
  g.arc(cx + 1.2, cy + 1.4, 13.2, 0, TAU);
  g.fill();
  g.fillStyle = '#141416';
  g.beginPath();
  g.arc(cx, cy, 13, 0, TAU);
  g.fill();
  g.fillStyle = '#2a2a2e';
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    g.save();
    g.translate(cx + Math.cos(a) * 12.3, cy + Math.sin(a) * 12.3);
    g.rotate(a);
    g.fillRect(-0.7, -1, 1.4, 2);
    g.restore();
  }
  g.fillStyle = '#1d1d21';
  g.beginPath();
  g.arc(cx, cy, 11.4, 0, TAU);
  g.fill();
  g.fillStyle = '#a4a8b0';
  g.beginPath();
  g.arc(cx, cy, 7.9, 0, TAU);
  g.fill();
  g.fillStyle = '#ece6d6';
  g.beginPath();
  g.arc(cx, cy, 7.1, 0, TAU);
  g.fill();
  g.fillStyle = '#3a3a3a';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU,
      r = i % 3 ? 6.2 : 5.7;
    g.fillRect(cx + Math.cos(a) * r - 0.3, cy + Math.sin(a) * r - 0.3, 0.6, 0.6);
  }
  /* NICE YEAR round the top of the sidewall */ g.save();
  g.fillStyle = '#f6c81e';
  g.font = 'bold 3.3px "Arial Black",Impact,sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const T_ = 'NICE YEAR';
  for (let i = 0; i < T_.length; i++) {
    const a = -Math.PI / 2 + (i - (T_.length - 1) / 2) * 0.27;
    g.save();
    g.translate(cx + Math.cos(a) * 9.65, cy + Math.sin(a) * 9.65);
    g.rotate(a + Math.PI / 2);
    g.fillText(T_[i], 0, 0);
    g.restore();
  }
  g.fillStyle = 'rgba(246,200,30,.55)';
  for (const a of [-0.28, 0.28]) g.fillRect(cx + Math.sin(a) * 9.6 - 1.6, cy + Math.cos(a) * 9.6 - 0.25, 3.2, 0.5);
  g.restore();
  g.strokeStyle = '#222';
  g.lineWidth = 0.8;
  {
    const mn = 20 + (((fr / 600) | 0) % 40),
      ha = ((7 + mn / 60) / 12) * TAU - Math.PI / 2,
      ma = (mn / 60) * TAU - Math.PI / 2;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(ha) * 3.6, cy + Math.sin(ha) * 3.6);
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(ma) * 5.4, cy + Math.sin(ma) * 5.4);
    g.stroke();
  }
  g.fillStyle = '#a03028';
  g.beginPath();
  g.arc(cx, cy, 0.8, 0, TAU);
  g.fill();
}
function dim() {
  g.fillStyle = 'rgba(2,4,8,.6)';
  g.fillRect(0, 0, LW, LH);
}

/* ---------- screens ---------- */
const GMENU = [
  'RACE EVENTS',
  'TUNE CAR',
  'BUY PARTS',
  'PAINT & BODY',
  'AUTOJERMU',
  'NOTEBOOK',
  'LAST RUN DATA',
  'SAVE & QUIT'
];
function slotInfo(n) {
  if (!SLOTC)
    SLOTC = [0, 1, 2].map(i => {
      const s = loadSave(i);
      return s
        ? {
            info: (s.flyin ? 'FLYING FINN  ' : '') + (s.raceN || 0) + ' STAGES  ' + mk(s.money),
            name: s.lbName || 'DRIVER ' + (i + 1)
          }
        : null;
    });
  return SLOTC[n] && SLOTC[n].info;
}
/* a profile is known by its driver's name */
function slotName(n) {
  slotInfo(n);
  return SLOTC[n] ? SLOTC[n].name : 'NEW DRIVER';
}
let profOpen = false,
  profFoc = 0,
  profDel = -1,
  delSel = 1;
/* a profile is deleted for good: its save and its photos */
function deleteProfile(n) {
  try {
    localStorage.removeItem(slotKey(n));
    localStorage.removeItem('sisurally_photos' + (n ? '_' + (n + 1) : ''));
  } catch (e) {}
  SLOTC = null;
  if (n == SLOT) PHOTOS = null;
}
function drawTrash(x, y, on) {
  const c = on ? '#ff7060' : '#9a9ab8';
  g.fillStyle = c;
  g.fillRect(x + 1, y + 1.6, 7, 1);
  g.fillRect(x + 3, y + 0.6, 3, 1);
  g.beginPath();
  g.moveTo(x + 1.6, y + 3);
  g.lineTo(x + 7.4, y + 3);
  g.lineTo(x + 6.8, y + 9);
  g.lineTo(x + 2.2, y + 9);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(14,18,40,.9)';
  for (let i = 0; i < 3; i++) g.fillRect(x + 2.9 + i * 1.3, y + 4, 0.55, 4);
}
function startCareer(n) {
  setSlot(n);
  save = newSave();
  /* a new career starts with the chase camera */ camMode = 1;
  try {
    localStorage.setItem('sunrise_cam2', 1);
  } catch (e) {}
  writeSave();
  try {
    localStorage.removeItem(photoKey());
  } catch (e) {}
  PHOTOS = null;
  wipeAsk = false;
  tSlot = -1;
  storyT = 0;
  storyNew = true;
  go('story');
}
/* a new career asks the driver's name right after the story (it goes on the world leaderboard); Esc leaves it for later, and offline there is nothing to ask */
let storyNew = false;
function afterStory() {
  storyNew = false;
  if (typeof LB != 'undefined' && !LB.off && !save.lbName) {
    LBN.mode = 'name';
    LBN.txt = '';
    LBN.msg = '';
    LBN.busy = false;
    LBN.ret = 'garage';
    LBN.first = true;
    go('lbname', 0);
  } else go('garage', 0);
}

const SCREENS = {
  title: {
    draw() {
      drawNight(1);
      titleLogo();
      const has = hasSave(SLOT),
        inf = slotInfo(SLOT);
      if (sel > 1) sel = 0;
      /* START with a chequered flag */
      /* once pressed, the whole button drives off over the right edge, leaving a puff of exhaust */
      {
        const q = tGo ? Math.max(0, tGo - 6) / 48 : 0,
          dx = tGo ? q * q * 230 - (tGo < 7 ? tGo * 0.35 : 2.1 * (1 - q)) : 0,
          x = LW / 2 - 30 + dx,
          y = 82,
          w = 60,
          h = 15,
          ov =
            !profOpen &&
            !tGo &&
            hot(x, y, w, h, {
              click: () => {
                sel = 0;
                SCREENS.title.key('enter');
              }
            }),
          on = !profOpen && (sel == 0 || ov),
          pl = 0.5 + 0.5 * Math.sin(fr * 0.12);
        if (tGo) {
          for (let i = 0; i < 4; i++) {
            const a = tGo - i * 5;
            if (a <= 0) continue;
            const pq = Math.max(0, a - 6) / 48,
              px = LW / 2 - 30 + pq * pq * 230 - 4 - i * 3 - (tGo - a) * 0.4,
              al = Math.max(0, 0.35 - (tGo - a) * 0.02 - i * 0.05);
            g.fillStyle = 'rgba(180,184,196,' + al.toFixed(3) + ')';
            g.beginPath();
            g.arc(px, y + h - 2 - (tGo - a) * 0.15, 2 + (tGo - a) * 0.25, 0, TAU);
            g.fill();
          }
          if (tGo > 3 && tGo < 30) {
            g.fillStyle = 'rgba(240,190,60,.25)';
            for (let i = 1; i <= 3; i++) g.fillRect(x - 4 - i * 5, y + 3 + i * 3, 6 - i, 0.8);
          }
        }
        g.fillStyle = 'rgba(10,12,26,.82)';
        g.fillRect(x, y, w, h);
        g.fillStyle = on ? 'rgba(240,190,60,' + (0.18 + 0.14 * pl).toFixed(2) + ')' : 'rgba(240,190,60,.08)';
        g.fillRect(x, y, w, h);
        g.strokeStyle = on ? '#f6d050' : '#8a6a20';
        g.lineWidth = 0.8;
        g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        /* the flag waves on its pole */ {
          const fx = x + 7,
            fy = y + 3.5;
          g.fillStyle = '#c8c8cc';
          g.fillRect(fx - 1, fy - 0.8, 0.8, 10);
          for (let c = 0; c < 5; c++)
            for (let r = 0; r < 4; r++) {
              const wv = Math.sin(fr * 0.16 - c * 0.9) * 0.7;
              g.fillStyle = (c + r) & 1 ? '#16161a' : '#f4f4f0';
              g.fillRect(fx + c * 1.6, fy + r * 1.5 + wv, 1.6, 1.5);
            }
        }
        txt('START', x + w / 2 + 6, y + 10.6, on ? '#fff6c0' : '#f6d050', 8, 'center', 0);
      }
      /* a small link-like button to switch profile */
      {
        const x = LW / 2 - 24,
          y = 102,
          w = 48,
          h = 8,
          ov =
            !profOpen &&
            hot(x, y, w, h, {
              click: () => {
                sel = 1;
                SCREENS.title.key('enter');
              }
            }),
          on = !profOpen && (sel == 1 || ov);
        g.fillStyle = on ? 'rgba(60,70,110,.9)' : 'rgba(10,12,26,.7)';
        g.fillRect(x, y, w, h);
        g.strokeStyle = on ? '#c8cce8' : '#4a5078';
        g.lineWidth = 0.5;
        g.strokeRect(x + 0.25, y + 0.25, w - 0.5, h - 0.5);
        txt('CHANGE PROFILE', LW / 2, y + 5.7, on ? PAL.txt : '#a8acc8', 4.4, 'center', 0);
      }
      /* the profile picker: three drivers, each with their own career */
      if (profOpen) {
        g.fillStyle = 'rgba(4,6,16,.6)';
        g.fillRect(0, 0, LW, LH);
        const X = 78,
          Y = 70,
          Wd = 164;
        g.fillStyle = 'rgba(14,18,40,.95)';
        g.fillRect(X, Y, Wd, 72);
        g.strokeStyle = '#4a5078';
        g.lineWidth = 0.6;
        g.strokeRect(X + 0.3, Y + 0.3, Wd - 0.6, 71.4);
        txt('CHOOSE PROFILE', LW / 2, Y + 9, PAL.warm, 6.5, 'center', 0);
        for (let n = 0; n < 3; n++) {
          const y = Y + 14 + n * 15,
            on = sel == n,
            inf = slotInfo(n),
            cur = n == SLOT;
          selRow(X + 4, y, Wd - 8, 13, on);
          if (profDel < 0)
            hot(X + 4, y, Wd - 8, 13, {
              click: () => {
                sel = n;
                profFoc = 0;
                SCREENS.title.key('enter');
              }
            });
          if (cur) {
            g.fillStyle = '#f6d050';
            tri(X + 7, y + 3.5, X + 7, y + 9.5, X + 10, y + 6.5);
          }
          txt(slotName(n), X + 13, y + 9, inf ? (on ? PAL.txt : '#c8cce0') : '#7a7aa6', 7, 'left', 0);
          txt(
            inf || 'START A NEW CAREER',
            inf ? X + Wd - 18 : X + Wd - 8,
            y + 8.6,
            inf ? (on ? PAL.warm : '#a8acc8') : '#6a6a96',
            4.6,
            'right',
            0
          );
          if (inf) {
            const tx = X + Wd - 15,
              ty = y + 1.8,
              to =
                (profDel < 0 &&
                  hot(tx - 1, ty - 1, 11, 11, {
                    click: () => {
                      sel = n;
                      profDel = n;
                      delSel = 1;
                      sfxNo();
                    }
                  })) ||
                (on && profFoc == 1) ||
                profDel == n;
            if (to) {
              g.fillStyle = 'rgba(255,90,70,.18)';
              g.fillRect(tx - 1, ty - 1, 11, 11);
            }
            drawTrash(tx, ty, to);
          }
        }
        {
          const bo = profDel < 0 && hot(LW / 2 - 14, Y + 63, 28, 7, { click: () => SCREENS.title.key('esc') });
          txt('BACK', LW / 2, Y + 68, bo ? PAL.txt : '#8a8ab6', 4.6, 'center', 0);
        }
        /* are you sure? */
        if (profDel >= 0) {
          hot(0, 0, LW, LH, { click: () => {} });
          g.fillStyle = 'rgba(4,6,16,.55)';
          g.fillRect(0, 0, LW, LH);
          const bx = 66,
            by = 82,
            bw = 188,
            bh = 56;
          g.fillStyle = '#1a1020';
          g.fillRect(bx, by, bw, bh);
          g.strokeStyle = '#c04030';
          g.lineWidth = 0.8;
          g.strokeRect(bx + 0.4, by + 0.4, bw - 0.8, bh - 0.8);
          txt('DELETE ' + slotName(profDel) + '?', LW / 2, by + 11, '#ff8070', 7, 'center', 0);
          txt('THE WHOLE CAREER IS LOST FOR GOOD.', LW / 2, by + 20, '#c8cce0', 5, 'center', 0);
          txt('WORLD RECORDS STAY: YOUR RECOVERY CODE BRINGS THEM BACK.', LW / 2, by + 28, '#8a90b0', 4.4, 'center', 0);
          [
            ['DELETE', 0],
            ['CANCEL', 1]
          ].forEach(([l, i]) => {
            const x = LW / 2 - 44 + i * 48,
              y = by + 36,
              ov = hot(x, y, 40, 12, {
                click: () => {
                  delSel = i;
                  SCREENS.title.key('enter');
                }
              }),
              on = delSel == i || ov;
            g.fillStyle = on ? (i ? 'rgba(60,70,110,.95)' : 'rgba(170,40,30,.95)') : 'rgba(10,12,26,.9)';
            g.fillRect(x, y, 40, 12);
            g.strokeStyle = i ? '#6a70a0' : '#d05040';
            g.lineWidth = 0.6;
            g.strokeRect(x + 0.3, y + 0.3, 39.4, 11.4);
            txt(l, x + 20, y + 8.5, on ? '#fff' : '#c8cce0', 6, 'center', 0);
          });
        }
      }
      /* after the engine note, off to the garage (or the story, for a new profile); a click skips the wait */
      if (tGo)
        hot(0, 0, LW, LH, {
          click: () => {
            tGo = Math.max(tGo, 55);
          }
        });
      /* the button stays off screen (tGo 900) until the fade has taken us away */
      if (tGo && tGo < 900 && ++tGo > 55 && !fade) {
        tGo = 900;
        const k = SLOT;
        if (hasSave(k)) {
          setSlot(k);
          fadeTo(() => {
            tGo = 0;
            save = loadSave() || newSave();
            go('garage');
          });
        } else
          fadeTo(() => {
            tGo = 0;
            startCareer(k);
          });
      }
      txt('(C) 2026 JP HAKOLUOTO', LW / 2, 170, '#5a5a86', 6, 'center', 0);
      nowPlaying(4, LH - (showFps ? 11 : 5));
      txt('V' + VERSION, LW - 4, LH - 4, '#5a5a86', 6, 'right', 0);
    },
    key(k) {
      if (tGo) {
        if (k == 'enter') tGo = Math.max(tGo, 55);
        return;
      }
      if (profDel >= 0) {
        if (k == 'left' || k == 'right') {
          delSel ^= 1;
          sfxSel();
        } else if (k == 'esc') {
          profDel = -1;
          profFoc = 0;
          sfxSel();
        } else if (k == 'enter') {
          if (delSel == 0) {
            deleteProfile(profDel);
            sfxOk();
          } else sfxSel();
          profDel = -1;
          profFoc = 0;
        }
        return;
      }
      if (profOpen) {
        if (k == 'up' || k == 'down') {
          sel = (sel + (k == 'up' ? 2 : 1)) % 3;
          profFoc = 0;
          sfxSel();
        } else if ((k == 'left' || k == 'right') && hasSave(sel)) {
          profFoc ^= 1;
          sfxSel();
        } else if (k == 'esc') {
          profOpen = false;
          sel = 1;
          sfxSel();
        } else if (k == 'enter') {
          if (profFoc == 1 && hasSave(sel)) {
            profDel = sel;
            delSel = 1;
            sfxNo();
          } else {
            setSlot(sel);
            profOpen = false;
            sel = 0;
            sfxOk();
          }
        }
        return;
      }
      if (k == 'up' || k == 'down') {
        sel = sel ? 0 : 1;
        sfxSel();
      } else if (k == 'enter') {
        if (sel == 0) {
          tGo = 1;
          if (typeof sfxRev == 'function') sfxRev();
        } else {
          profOpen = true;
          sel = SLOT;
          sfxSel();
        }
      }
    }
  },
  story: {
    draw() {
      hot(0, 0, LW, LH, { click: () => SCREENS.story.key('enter') });
      drawNight();
      dim();
      panel(22, 12, 276, 176, null);
      storyT += 1.2;
      const s = STORY.slice(0, storyT | 0);
      para(s, 32, 28, 258, '#d6dde9', 8.6, 6.8);
      if (storyT >= STORY.length && (fr >> 4) & 1) txt('PRESS ENTER', LW / 2, 180, PAL.warm, 7, 'center');
    },
    key(k) {
      if (k == 'enter' || k == 'esc') {
        if (storyT < STORY.length) storyT = STORY.length;
        else if (storyNew && !shelfRet) afterStory();
        else back(shelfIx('story'), 0);
      }
    }
  },
  crown: {
    draw() {
      drawCrown();
    },
    key(k) {
      if (k == 'enter' || k == 'esc') {
        if (crownT < RECAP_L) {
          crownT = RECAP_L;
          return;
        }
        if (crownT < RECAP_L + 385) {
          crownT = RECAP_L + 385;
          CONF = [];
          return;
        }
        crownDone();
      }
    }
  },
  ending: {
    draw() {
      hot(0, 0, LW, LH, { click: () => SCREENS.ending.key('enter') });
      drawNight();
      dim();
      panel(22, 12, 276, 176, null);
      storyT += 1;
      para(ENDING.slice(0, storyT | 0), 32, 34, 258, '#e4eaf4', 9, 7);
      if (storyT >= ENDING.length && (fr >> 4) & 1) txt('PRESS ENTER', LW / 2, 180, PAL.warm, 7, 'center');
    },
    key(k) {
      if (k == 'enter') {
        if (storyT < ENDING.length) storyT = ENDING.length;
        else {
          save.ended = true;
          writeSave();
          go('garage');
        }
      }
    }
  },
  garage: {
    draw() {
      drawGarage();
      if (LTN.f > 0.05 && save.day && save.day.wx == 'thundersnow') {
        g.fillStyle = 'rgba(210,220,255,' + (LTN.f * 0.12).toFixed(3) + ')';
        g.fillRect(0, 0, LW, LH);
      }
      drawVisitor();
      if (!callOpen && !visitOpen) {
        garageSpots();
        const cv = curVisit();
        if (cv && visitT >= 150 && driveIn >= 1) {
          const x = visitorX();
          hot(x - 9, VIS_Y - 46, 18, 48, {
            click: () => {
              visitOpen = true;
              sfxSel();
            }
          });
        }
      }
      topBar();
      /* the version, small in the bottom left corner (above the FPS meter when it is on) */ txt(
        'V' + VERSION,
        2,
        LH - 2.5 - (typeof showFps != 'undefined' && showFps ? 9 : 0),
        'rgba(200,208,224,.6)',
        4.6,
        'left',
        0
      );
      {
        const quiet = !callOpen && !visitOpen && driveIn >= 1,
          pt = msgBox || penaTip() || (quiet && garageHint());
        if (pt) penaBox(pt);
      }
      if (!callOpen && !visitOpen && driveIn >= 1) {
        /* a small, quiet exit in the corner */ const x = 276,
          y = 187,
          w = 41,
          h = 10,
          on = hot(x, y, w, h, {
            click: () => {
              writeSave();
              go('title');
            }
          });
        g.fillStyle = on ? PAL.sel : 'rgba(6,10,20,.75)';
        g.fillRect(x, y, w, h);
        g.strokeStyle = on ? pulseCol() : '#3a4060';
        g.lineWidth = 0.5;
        g.strokeRect(x + 0.25, y + 0.25, w - 0.5, h - 0.5);
        txt('EXIT GAME', x + w / 2, y + 7.2, on ? PAL.txt : '#c8cce0', 5.6, 'center', 0);
      }
      if (callOpen) drawCall();
      else if (visitOpen) drawVisit();
      /* the drive in can be skipped with a click */ if (driveIn < 1)
        hot(0, 0, LW, LH, {
          click: () => {
            driveIn = 1;
          }
        });
    },
    key(k) {
      if (driveIn < 1) {
        if (k == 'enter' || k == 'esc') driveIn = 1;
        return;
      }
      if (callOpen) {
        if (k == 'enter') answerCall(true);
        else if (k == 'esc') answerCall(false);
        return;
      }
      if (visitOpen) {
        const cv = curVisit();
        if (k == 'enter') answerVisit(true);
        else if (k == 'esc') answerVisit(!cv || cv.v.t == 'pay' || !!cv.e.again);
        return;
      }
      if (k == 'left' || k == 'up' || k == 'right' || k == 'down') gNav(k);
      else if (k == 'enter') {
        const sp = GSPOTS.find(q => q.id == GORDER[gsel]);
        sfxOk();
        if (sp.id != 'coffee') msgBox = null;
        sp.act();
      } else if (k == 'esc') {
        writeSave();
        go('title');
      }
    }
  },
  events: {
    draw() {
      drawGarage();
      dim();
      const d = curDef(),
        C = CLASSES[save.cls];
      panel(8, 14, 304, 172, 'CHOOSE A STAGE  -  ' + clsFull(save.cls));
      TRACKS.forEach((tr, i) => {
        const y = 37 + i * 11.6;
        selRow(12, y - 8.3, 152, 11, sel == i);
        hot(12, y - 8.3, 152, 11, touchUI ? { i, noHover: 1 } : { i, act: 1 });
        g.fillStyle =
          tr.surf == 'tarmac'
            ? '#70747e'
            : tr.surf == 'gravel'
              ? '#b08a5a'
              : tr.surf == 'ice'
                ? '#7a9ac8'
                : tr.surf == 'packed'
                  ? '#c8d0dc'
                  : '#ffffff';
        g.fillRect(16, y - 6, 4, 4);
        txt(tr.n, 24, y, sel == i ? PAL.txt : PAL.dim, 7);
        const res = save.results[i + '_' + save.cls];
        txt(res ? ['1ST', '2ND', '3RD', '4TH'][res - 1] : '', 160, y, res == 1 ? PAL.grn : PAL.dim, 6, 'right');
      });
      {
        const wins = TRACKS.filter((t, i) => save.results[i + '_' + save.cls] == 1).length;
        let yy = Math.max(114, 37 + TRACKS.length * 11.6 + 4);
        txt(clsN(save.cls) + ' WINS: ' + wins + ' / ' + TRACKS.length, 16, yy, PAL.warm, 7);
        yy += 10;
        yy +=
          para(
            save.cls < 3
              ? 'WIN EVERY STAGE TO MOVE UP TO THE ' + clsFull(save.cls + 1) + '.'
              : 'TOP CLASS. WIN EVERY STAGE TO BECOME THE FLYING FINN.',
            16,
            yy,
            148,
            PAL.dim,
            7.5,
            6
          ) + 4;
        if (d.cls < save.cls)
          para('YOUR ' + d.n + ' IS ONLY A ' + clsN(d.cls) + ' CAR. TOUGH FIGHT AHEAD.', 16, yy, 148, PAL.red, 7.5, 6);
      }
      evSel = sel;
      const tr = TRACKS[sel];
      panel(168, 30, 140, 150, null);
      stageMap(sel, 173, 35, 130, 56);
      let y = 100;
      txt(tr.n, 174, y, PAL.txt, 8);
      y += 9;
      txt(surfName(tr) + ' · ' + tr.bumpTxt, 174, y, PAL.warm, 6);
      y += 8;
      txt(stageKm(sel) + ' KM · ' + (tr.open ? 'POINT TO POINT' : 'CIRCUIT'), 174, y, PAL.dim, 6);
      y += 8;
      y += para(tr.ch, 174, y, 130, PAL.dim, 7, 6) + 1;
      lbLoad(sel);
      {
        const tp = lbTop1(sel),
          me = lbMine(sel);
        txt('WORLD #1 ' + (tp ? fmt(tp.t) + '  ' + tp.name : '-'), 174, 145, PAL.warm, 6);
        txt(
          'YOUR BEST ' + (myBest(sel) ? fmt(myBest(sel)) : '-') + (me ? '  WORLD #' + me.rank : ''),
          174,
          152,
          me && me.rank == 1 ? PAL.grn : PAL.dim,
          6
        );
      }
      /* on a phone a tap only picks the stage, to read about it first: DRIVE goes to the start (a mouse shows the same on hover) */
      txt(
        'PRIZES ' +
          C.prize
            .slice(0, 3)
            .map(q => q / 1000 + 'K')
            .join(' / ') +
          ' MK',
        238,
        touchUI ? 161 : 170,
        PAL.lab,
        5.5,
        'center'
      );
      if (touchUI) btn('DRIVE', 198, 165, 80, () => SCREENS.events.key('enter'), true);
      txt(
        touchUI ? 'TAP A STAGE TO READ ABOUT IT, THEN DRIVE' : 'CLICK A STAGE TO GO TO THE START',
        LW / 2,
        195,
        PAL.lab,
        5.5,
        'center'
      );
      backBtn();
    },
    key(k) {
      if (k == 'up') {
        sel = (sel + TRACKS.length - 1) % TRACKS.length;
        sfxSel();
      } else if (k == 'down') {
        sel = (sel + 1) % TRACKS.length;
        sfxSel();
      } else if (k == 'esc') {
        go('garage', 0);
      } else if (k == 'enter') {
        sfxOk();
        evSel = sel;
        const cd = pickCond(TRACKS[sel]);
        pending = { mode: 'race', ti: sel, cls: save.cls, slot: 0, wx: cd.wx, night: cd.night, sky: cd.sky };
        loadT = 0;
        loadPick = 0;
        fadeTo(() => go('loading'));
      }
    }
  },
  loading: {
    draw() {
      loadT++;
      const P = pending,
        tr = TRACKS[P.ti],
        wx = WXS[P.wx] || WXS.clear,
        ready = loadT >= 110;
      drawNight();
      dim();
      panel(10, 10, 300, 186, 'NEXT STAGE  -  ' + tr.n);
      stageMap(P.ti, 160, 24, 144, 76);
      let y = 32;
      txt(surfName(tr) + ' · ' + tr.bumpTxt, 16, y, PAL.txt, 6.5);
      y += 9;
      txt(stageKm(P.ti) + ' KM · ' + tr.w, 16, y, PAL.dim, 6);
      y += 11;
      {
        const dt = isDirty(),
          sp = (save.sponsors || []).length;
        txt('CAR', 16, y, PAL.lab, 6);
        txt(
          dt ? (sp ? 'DIRTY: SPONSORS PAY LESS' : 'DIRTY') : 'CLEAN ENOUGH',
          54,
          y,
          dt && sp ? PAL.red : dt ? PAL.dim : PAL.grn,
          6
        );
        y += 10;
      }
      txt('RACE', 16, y, PAL.lab, 6);
      txt(wx.n + (P.night ? ' · NIGHT' : ''), 54, y, wx.k == 'clear' && !P.night ? PAL.grn : PAL.warm, 7);
      y += 8;
      txt('SOLO', 16, y, PAL.lab, 6);
      txt('CLEAR · DAY', 54, y, PAL.grn, 6.5);
      y += 9;
      y +=
        para(
          P.night
            ? 'Night stage. You see only as far as your headlights reach. Rally lights help.'
            : WXTIP[wx.id || wx.k],
          16,
          y,
          132,
          PAL.dim,
          7,
          6
        ) + 5;
      /* records strip */
      {
        const by = 106;
        g.fillStyle = 'rgba(22,32,58,.7)';
        g.fillRect(16, by, 288, 15);
        g.strokeStyle = PAL.bd;
        g.lineWidth = 0.6;
        g.strokeRect(16.5, by + 0.5, 287, 14);
        lbLoad(P.ti);
        const tp = lbTop1(P.ti),
          me = lbMine(P.ti);
        txt('WORLD #1', 22, by + 10, PAL.lab, 5.5);
        txt(tp ? fmt(tp.t) + '  ' + tp.name : '-', 154, by + 10, PAL.warm, 6.5, 'right');
        g.fillStyle = PAL.bd;
        g.fillRect(160, by + 3, 0.6, 9);
        txt('YOUR BEST', 166, by + 10, PAL.lab, 5.5);
        txt(
          save.best[P.ti] ? fmt(save.best[P.ti]) + (me ? '  #' + me.rank : '') : '-',
          298,
          by + 10,
          me && me.rank == 1 ? PAL.grn : PAL.txt,
          6.5,
          'right'
        );
      }
      /* controls */
      {
        const by = 126;
        g.fillStyle = 'rgba(22,32,58,.7)';
        g.fillRect(16, by, 288, 28);
        g.strokeStyle = PAL.bd;
        g.lineWidth = 0.6;
        g.strokeRect(16.5, by + 0.5, 287, 27);
        txt('CONTROLS', 22, by + 8, PAL.lab, 5.2);
        txt('PAD: RT GAS · LT BRAKE · A HANDBRAKE', 298, by + 8, PAL.lab, 4.6, 'right');
        [
          ['↑ W', 'GAS'],
          ['↓ S', 'BRAKE'],
          ['← →', 'STEER'],
          ['SPACE', 'HANDBRAKE'],
          ['E', 'WIPERS'],
          ['C', 'CAMERA'],
          ['R', 'RESET'],
          ['ESC', 'PAUSE']
        ].forEach(([k_, l_], i) => {
          const xx = 22 + (i & 3) * 71,
            yy = by + 17 + (i >> 2) * 7.5;
          txt(k_, xx, yy, PAL.warm, 5);
          txt(l_, xx + 24, yy, PAL.dim, 5);
        });
      }
      if (!ready) {
        hot(0, 0, LW, LH, {
          click: () => {
            loadT = 110;
          }
        });
        const pr = loadT / 110;
        g.fillStyle = '#1c2640';
        g.fillRect(LW / 2 - 64, 165, 128, 6);
        g.fillStyle = PAL.warm;
        g.fillRect(LW / 2 - 64, 165, 128 * pr, 6);
        txt('LOADING...', LW / 2, 184, PAL.lab, 6.5, 'center');
      } else {
        btn(
          'START RACE',
          94,
          161,
          96,
          () => {
            loadPick = 0;
            SCREENS.loading.key('enter');
          },
          loadPick == 0
        );
        btn(
          'START SOLO',
          196,
          161,
          96,
          () => {
            loadPick = 1;
            SCREENS.loading.key('enter');
          },
          loadPick == 1
        );
        txt(
          loadPick ? 'ALONE, CLEAR WEATHER: A RUN AT THE WORLD RECORD' : '4 CARS, PRIZE MONEY AND TROPHIES',
          193,
          186,
          (fr >> 4) & 1 ? PAL.warm : PAL.lab,
          5.8,
          'center'
        );
      }
      /* back to the stage list, with this stage still picked */ btn('BACK', 28, 161, 60, () => {
        if (fade) return;
        sfxSel();
        const ti = P.ti;
        fadeTo(() => {
          pending = null;
          go('events', ti);
        });
      });
      backBtn();
    },
    key(k) {
      if (k == 'left' || k == 'right') {
        loadPick = loadPick ? 0 : 1;
        sfxSel();
      } else if (k == 'enter') {
        if (loadT >= 110 && !fade) {
          const Q = pending;
          if (loadPick) Object.assign(Q, { mode: 'attack', wx: 'clear', night: false, sky: null });
          else Q.mode = 'race';
          sfxOk();
          /* the car drives out of the garage only now */ departThen(() => {
            WX = WXS[Q.wx] || WXS.clear;
            NIGHT = !!Q.night;
            DAWN = Q.sky || false;
            startSession(Q.mode, Q.ti, Q.cls, Q.slot);
          });
        }
      } else if (k == 'esc' && !fade) {
        fadeTo(() => {
          pending = null;
          go('garage', 0);
        });
      }
    }
  },
  tune: {
    draw() {
      drawGarage();
      dim();
      const d = curDef(),
        own = curOwn(),
        su = getSetup(tuneTrack),
        tr = TRACKS[tuneTrack];
      panel(8, 14, 304, 172, 'TUNE - ' + d.n);
      const rows = tuneRows();
      rows.forEach((r, i) => {
        const y = 39 + i * 12.5;
        selRow(12, y - 8.5, 160, 11.5, sel == i);
        hot(12, y - 8.5, 160, 11.5, { i, lr: 112, noEnter: 1 });
        const ar = sel == i && r.k != 'track';
        if (ar) {
          txt('<', 114, y, PAL.lab, 7, 'left', 0);
          txt('>', 169, y, PAL.lab, 7, 'right', 0);
        }
        if (r.k == 'track') {
          txt('SETUP FOR', 16, y, sel == i ? PAL.txt : PAL.dim, 7);
          txt('< ' + tr.n + ' >', 168, y, PAL.warm, 7, 'right');
          return;
        }
        const locked = r.req && !own.parts[r.req];
        txt(r.n, 16, y, locked ? '#4a5470' : sel == i ? PAL.txt : PAL.dim, 7);
        txt(locked ? 'LOCKED' : r.f(su[r.k]), ar ? 162 : 168, y, locked ? '#4a5470' : PAL.txt, 7, 'right');
      });
      const r = rows[sel];
      panel(176, 30, 132, 140, null);
      let y = 42;
      if (r.k == 'track') {
        txt('TRACK NOTES', 182, y, PAL.warm, 7);
        y += 10;
        txt(surfName(tr), 182, y, PAL.txt, 7);
        y += 9;
        txt(tr.bumpTxt, 182, y, PAL.txt, 7);
        y += 10;
        y += para(tr.ch, 182, y, 120, PAL.dim, 8, 6.5) + 6;
        y +=
          para('Each track keeps its own setup. Pick a track, then work down the list.', 182, y, 120, PAL.dim, 7.4, 6) +
          4;
      } else {
        txt(r.n, 182, y, PAL.warm, 7);
        y += 11;
        y += para(r.info, 182, y, 120, PAL.txt, 8, 6.5) + 6;
        if (r.req && !own.parts[r.req]) {
          y += para('NEEDS: ' + PARTS.find(p => p.id == r.req).n + ' (BUY PARTS)', 182, y, 120, PAL.red, 8, 6.5) + 4;
        }
      }
      txt(d.drive + ' · ' + Math.round(d.wf * 100) + '% WEIGHT ON FRONT', 242, 162, PAL.lab, 6, 'center');
      btn(allT > fr ? 'ADDED TO EVERY TRACK' : 'ADD TO ALL', 12, 168, 160, () => SCREENS.tune.key('t'));
      txt(
        'CLICK LEFT/RIGHT OF A VALUE TO CHANGE IT   R: RESET   T: ADD TO ALL',
        LW / 2 - 20,
        195,
        PAL.lab,
        6,
        'center'
      );
      backBtn();
    },
    key(k) {
      const rows = tuneRows(),
        r = rows[sel],
        own = curOwn(),
        su = getSetup(tuneTrack);
      if (k == 'up') {
        sel = (sel + rows.length - 1) % rows.length;
        sfxSel();
      } else if (k == 'down') {
        sel = (sel + 1) % rows.length;
        sfxSel();
      } else if (k == 'esc') {
        autoSave();
        if (tuneRet) {
          const r = tuneRet;
          tuneRet = null;
          go(r);
        } else go('garage', 1);
      } else if (k == 'r') {
        own.setups[tuneTrack] = Object.assign({}, DEF_SETUP);
        sfxOk();
      }
      /* this track's setup goes to every stage and the test area, for this car */ else if (k == 't') {
        for (const ti of [...unlockedStages(), -1]) own.setups[ti] = Object.assign({}, su);
        allT = fr + 120;
        autoSave();
        sfxOk();
      } else if (k == 'left' || k == 'right') {
        const dir = k == 'left' ? -1 : 1;
        if (r.k == 'track') {
          /* the open stages and the test area behind the garage */ const UL = [...unlockedStages(), -1],
            i = Math.max(0, UL.indexOf(tuneTrack));
          tuneTrack = UL[(i + dir + UL.length) % UL.length];
          sfxSel();
          return;
        }
        if (r.req && !own.parts[r.req]) {
          sfxNo();
          return;
        }
        su[r.k] = Math.round(clamp(su[r.k] + dir * r.st, r.min, r.max) * 100) / 100;
        sfxSel();
      }
    }
  },
  parts: {
    draw() {
      drawGarage();
      dim();
      const d = curDef(),
        own = curOwn();
      panel(8, 14, 304, 172, "KAAPPINEN'S AUTOPARTS - PARTS, TIRES & TURBOS");
      cashTag(312, 1);
      const RS_ = PARTS.length > 13 ? 10 : 11;
      PARTS.forEach((p, i) => {
        const y = 37 + i * RS_,
          st = partState(p);
        selRow(12, y - 8, 170, RS_ - 0.5, sel == i);
        hot(12, y - 8, 170, RS_ - 0.5, { i, noEnter: 1, noHover: 1, dbl: 1 });
        txt(p.n, 16, y, st == 'own' ? PAL.lab : sel == i ? PAL.txt : PAL.dim, 6.8);
        txt(
          st == 'own'
            ? 'OWNED'
            : st == 'req'
              ? 'NEEDS ' +
                PARTS.find(q => q.id == p.req)
                  .n.replace('WEIGHT REDUCTION', 'WT')
                  .replace('ENGINE STAGE', 'STAGE')
                  .replace(' SPORT TIRES', '')
              : mk(partCost(p, d)),
          178,
          y,
          st == 'own' ? PAL.grn : st == 'req' ? '#4a5470' : save.money >= partCost(p, d) ? PAL.warm : PAL.red,
          6.5,
          'right'
        );
      });
      const p = PARTS[sel],
        st = partState(p);
      panel(186, 28, 122, 156, null);
      drawPartModel(p, 190, 31, 114, 43);
      txt(p.n, 192, 80, PAL.warm, 6);
      para(p.d, 192, 89, 112, PAL.txt, 7, 5.6);
      {
        const pr2 = Object.assign({}, own.parts, { [p.id]: 1 }),
          cur = carStats(d, own.parts),
          nw = st == 'own' ? null : carStats(d, pr2);
        txt(st == 'own' ? 'YOUR ' + d.n : 'YOUR ' + d.n + ' WITH IT', 192, 119, PAL.lab, 4.8);
        statBars(192, 128, 110, cur, nw, 7.2);
      }
      if (st == 'buy') btn('BUY ' + mk(partCost(p, d)), 192, 167, 110, () => SCREENS.parts.key('enter'), picked);
      else
        txt(
          st == 'own' ? 'OWNED' : 'NEEDS ANOTHER PART FIRST',
          247,
          175,
          st == 'own' ? PAL.grn : PAL.red,
          6.5,
          'center'
        );
      txt('CLICK A PART, THEN BUY  -  OR DOUBLE-CLICK IT', LW / 2 - 20, 195, PAL.lab, 6, 'center');
      backBtn();
    },
    key(k) {
      if (k == 'up') {
        sel = (sel + PARTS.length - 1) % PARTS.length;
        picked = true;
        sfxSel();
      } else if (k == 'down') {
        sel = (sel + 1) % PARTS.length;
        picked = true;
        sfxSel();
      } else if (k == 'esc') back(0, 2);
      else if (k == 'enter') {
        const p = PARTS[sel],
          d = curDef(),
          own = curOwn(),
          cost = partCost(p, d),
          st = partState(p);
        if (st != 'buy' || save.money < cost) {
          sfxNo();
          return;
        }
        save.money -= cost;
        own.parts[p.id] = 1;
        autoSave();
        sfxCash();
      }
    }
  },
  paint: {
    draw() {
      hot(160, 24, 160, 108, { drag: 1, tip: 'DRAG TO TURN THE CAR' });
      drawGarage(draft);
      drawPaintCar();
      const RH = 10.2,
        Y0 = 52;
      panel(6, 16, 150, 170, 'PAINT & BODY');
      cashTag(312, 1);
      const own = curOwn(),
        base = paintBase(),
        tab = BODYROWS[sel].tab;
      /* tabs: the selected row decides which one is open */
      BODYTABS.forEach((tn, ti) => {
        const x = 10 + ti * 28.4,
          w = 27.6,
          on = ti == tab,
          ch = BODYROWS.some(r => r.tab == ti && (draft[r.k] || 0) != (base[r.k] || 0));
        g.fillStyle = on ? '#2a3658' : 'rgba(10,14,28,.8)';
        g.fillRect(x, 28, w, 12);
        g.fillStyle = on ? PAL.warm : '#2a3450';
        g.fillRect(x, on ? 28 : 39, w, on ? 1.2 : 1);
        hot(x, 28, w, 12, {
          click: () => {
            sel = BODYROWS.findIndex(r => r.tab == ti);
            textEdit = false;
            sfxSel();
          }
        });
        txt(tn, x + w / 2, 36.4, on ? PAL.txt : PAL.dim, 4.6, 'center');
        if (ch) {
          g.fillStyle = PAL.warm;
          g.fillRect(x + w - 3.5, 30, 2, 2);
        }
      });
      BODYROWS.forEach((r, i) => {
        if (r.tab != tab) return;
        const j = i - BODYROWS.findIndex(q => q.tab == tab),
          y = Y0 + j * RH,
          on = sel == i;
        selRow(10, y - 7.2, 142, RH - 0.6, on);
        if (r.k == 'txt')
          hot(10, y - 7.2, 142, RH - 0.6, {
            i,
            click: () => {
              sel = i;
              if (touchUI) {
                touchText();
                return;
              }
              textEdit = true;
              sfxSel();
            }
          });
        else
          /* the value's half starts left of the < arrow at x 72, so clicking it steps back */ hot(
            10,
            y - 7.2,
            142,
            RH - 0.6,
            { i, lr: 68, noEnter: 1, lab: 1 }
          );
        txt(r.n, 14, y, on ? PAL.txt : PAL.dim, 5.8);
        const v = draft[r.k],
          ov = base[r.k],
          ar = on && r.k != 'txt';
        if (ar) {
          txt('<', 72, y, PAL.warm, 6);
          txt('>', 148, y, PAL.warm, 6, 'right');
        }
        const vx = ar ? 143 : 148;
        if (r.k == 'txt') {
          const cur = textEdit && fr % 40 < 20 ? '_' : '';
          txt(
            (v || (textEdit ? '' : '(NONE)')) + cur,
            148,
            y,
            textEdit || (v || '') != (ov || '') ? PAL.warm : PAL.txt,
            6,
            'right'
          );
        } else if (GAR[r.k]) {
          const o = GAR[r.k].o[v || 0];
          g.fillStyle = rgbs(...o[1]);
          g.fillRect(vx - 9, y - 5.6, 9, 6);
          g.strokeStyle = '#000';
          g.lineWidth = 0.5;
          g.strokeRect(vx - 9, y - 5.6, 9, 6);
          txt(o[0], vx - 12, y, (v || 0) != (ov || 0) ? PAL.warm : PAL.txt, 6, 'right');
        } else if (PAINTKEYS.includes(r.k)) {
          g.fillStyle = rgbs(...PAINTS[v || 0][1]);
          g.fillRect(vx - 9, y - 5.6, 9, 6);
          g.strokeStyle = '#000';
          g.lineWidth = 0.5;
          g.strokeRect(vx - 9, y - 5.6, 9, 6);
          txt(PAINTS[v || 0][0], vx - 12, y, (v || 0) != (ov || 0) ? PAL.warm : PAL.txt, 6, 'right');
        } else txt(KIT[r.k].o[v || 0], vx, y, (v || 0) != (ov || 0) ? PAL.warm : PAL.txt, 6, 'right');
      });
      const r = BODYROWS[sel],
        price = rowPrice(r.k, draft[r.k]),
        yb = 146,
        cost = bodyCost(base, draft);
      g.fillStyle = PAL.bd;
      g.fillRect(12, yb - 9, 138, 0.6);
      txt(
        textEdit ? 'TYPE, ENTER = DONE' : 'THIS ITEM: ' + (price ? mk(price) : 'FREE'),
        14,
        yb,
        textEdit ? PAL.warm : PAL.dim,
        5.6
      );
      txt('TOTAL: ' + mk(cost), 14, yb + 11, cost > save.money ? PAL.red : PAL.warm, 7);
      txt('CASH ' + mk(save.money), 14, yb + 21, PAL.lab, 5.6);
      btn('PAY & APPLY', 86, yb + 2, 64, () => payBody());
      btn('CLOSE', 86, yb + 16, 64, () => SCREENS.paint.key('esc'));
      txt(
        r.k == 'txt'
          ? 'CLICK THE ROW OR PRESS ENTER TO TYPE - MAX 10 LETTERS'
          : 'TABS AT THE TOP · CLICK A NAME OR LEFT/RIGHT OF A VALUE TO CHANGE IT',
        LW / 2,
        195,
        PAL.lab,
        5.6,
        'center'
      );
    },
    key(k) {
      const r = BODYROWS[sel];
      textEdit = false;
      if (k == 'up') {
        sel = (sel + BODYROWS.length - 1) % BODYROWS.length;
        sfxSel();
      } else if (k == 'down') {
        sel = (sel + 1) % BODYROWS.length;
        sfxSel();
      } else if (k == 'left' || k == 'right') {
        if (r.k == 'txt') return;
        const n = GAR[r.k] ? GAR[r.k].o.length : PAINTKEYS.includes(r.k) ? PAINTS.length : KIT[r.k].o.length,
          d = k == 'left' ? -1 : 1;
        draft[r.k] = ((draft[r.k] || 0) + d + n) % n;
        sfxSel();
      } else if (k == 'enter') {
        if (r.k == 'txt') {
          if (touchUI) {
            touchText();
            return;
          }
          textEdit = true;
          sfxSel();
          return;
        }
        payBody();
      } else if (k == 'esc') {
        draft = null;
        go('garage', 3);
      }
    }
  },
  sponsors: {
    draw() {
      drawSponsors();
    },
    key(k) {
      const n = (save.sponsors || []).length;
      if (k == 'up' && n) {
        sel = (sel + n - 1) % n;
        dropAsk = -1;
        sfxSel();
      } else if (k == 'down' && n) {
        sel = (sel + 1) % n;
        dropAsk = -1;
        sfxSel();
      } else if (k == 'enter' && n) {
        if (dropAsk == sel) {
          dropSponsor(save.sponsors[sel]);
          dropAsk = -1;
          sel = Math.max(0, Math.min(sel, save.sponsors.length - 1));
        } else {
          dropAsk = sel;
          sfxSel();
        }
      } else if (k == 'esc') {
        dropAsk = -1;
        go('garage', 8);
      }
    }
  },
  dealer: {
    draw() {
      drawGarage();
      dim();
      panel(8, 14, 304, 172, 'AUTOJERMU - USED & NEW CARS');
      cashTag(312, 1);
      CARS.forEach((d, i) => {
        const y = 32 + i * 7.9,
          lock = d.cls > save.cls && !save.owned[d.id],
          own = !!save.owned[d.id];
        selRow(12, y - 6.4, 150, 7.8, sel == i);
        hot(12, y - 6.4, 150, 7.8, { i, noEnter: 1, noHover: 1, dbl: 1 });
        txt(clsN(d.cls), 16, y, lock ? '#4a5470' : PAL.lab, 5);
        txt(d.n, 42, y, lock ? '#4a5470' : sel == i ? PAL.txt : PAL.dim, 6);
        txt(
          save.car == d.id ? 'DRIVING' : own ? 'OWNED' : lock ? 'LOCKED' : mk(d.price),
          158,
          y,
          save.car == d.id ? PAL.grn : own ? PAL.txt : lock ? '#4a5470' : save.money >= d.price ? PAL.warm : PAL.red,
          6,
          'right'
        );
      });
      const d = CARS[sel];
      g.save();
      g.beginPath();
      g.rect(166, 30, 142, 56);
      g.clip();
      g.fillStyle = '#10182a';
      g.fillRect(166, 30, 142, 56);
      drawShowCar(237, 63, 150, fr * 0.012, dealerParts(d), 1);
      g.restore();
      txt(clsFull(d.cls), 304, 38, PAL.warm, 5.4, 'right');
      txt(d.n, 170, 94, PAL.warm, 6.5);
      txt(Math.round(d.kw * 1.36) + ' HP · ' + d.kg + ' KG · ' + d.drive + ' · ' + clsN(d.cls), 170, 102, PAL.txt, 5.4);
      {
        const o = save.owned[d.id],
          mine = carStats(curDef(), curOwn().parts),
          it = carStats(d, o ? o.parts : {});
        statBars(170, 111, 134, save.car == d.id ? it : mine, save.car == d.id ? null : it, 7);
      }
      if (save.car != d.id) txt('COMPARED WITH YOUR ' + curDef().n, 170, 146, PAL.lab, 4.4);
      para(d.desc, 170, save.car != d.id ? 154 : 150, 136, PAL.dim, 7, 5.4);
      {
        const d = CARS[sel];
        if (d.cls > save.cls && !save.owned[d.id])
          txt('WIN ' + clsN(d.cls - 1) + ' TO UNLOCK', 272, 172, PAL.red, 6, 'center');
        else
          btn(
            save.owned[d.id] ? (save.car == d.id ? 'DRIVING' : 'DRIVE THIS') : 'BUY ' + mk(d.price),
            226,
            164,
            78,
            () => SCREENS.dealer.key('enter'),
            picked && save.car != d.id
          );
      }
      txt('CLICK A CAR, THEN BUY  -  OR DOUBLE-CLICK IT', LW / 2 - 20, 195, PAL.lab, 6, 'center');
      backBtn();
    },
    key(k) {
      if (k == 'up') {
        sel = (sel + CARS.length - 1) % CARS.length;
        picked = true;
        sfxSel();
      } else if (k == 'down') {
        sel = (sel + 1) % CARS.length;
        picked = true;
        sfxSel();
      } else if (k == 'esc') back(1, 2);
      else if (k == 'enter') {
        const d = CARS[sel];
        if (save.owned[d.id]) {
          save.car = d.id;
          writeSave();
          sfxOk();
          return;
        }
        if (d.cls > save.cls || save.money < d.price) {
          sfxNo();
          return;
        }
        save.money -= d.price;
        save.owned[d.id] = newOwn();
        save.car = d.id;
        if (save.raceN) queueCall();
        autoSave();
        sfxCash();
      }
    }
  },
  mag: {
    draw() {
      drawGarage();
      dim();
      magLoad();
      drawMag();
      hot(14, 26, 146, 164, { click: () => SCREENS.mag.key('left') });
      hot(160, 26, 146, 164, { click: () => SCREENS.mag.key('right') });
      backBtn();
    },
    key(k) {
      if (k == 'left') magTurn(-1);
      else if (k == 'right') magTurn(1);
      else if (k == 'esc' || k == 'enter') go('garage', 2);
    }
  },
  notebook: {
    draw() {
      drawGarage();
      dim();
      drawNotebook();
      hot(14, 12, 146, 170, { click: () => SCREENS.notebook.key('left') });
      hot(160, 12, 146, 170, { click: () => SCREENS.notebook.key('right') });
      backBtn();
    },
    key(k) {
      if (k == 'left') {
        nbPage = (nbPage + NOTEBOOK.length - 1) % NOTEBOOK.length;
        sfxPage();
      } else if (k == 'right') {
        nbPage = (nbPage + 1) % NOTEBOOK.length;
        sfxPage();
      } else if (k == 'esc' || k == 'enter') back(4, 2);
    }
  },
  depart: {
    draw() {
      drawGarage();
      if (bearRide) {
        panel(60, 14, 200, 26, null);
        txt('THE TAX BEAR TAKES YOUR CAR', LW / 2, 25, PAL.red, 7.5, 'center');
        txt(bearRide, LW / 2, 34, PAL.txt, 6.5, 'center');
      }
      hot(0, 0, LW, LH, { click: () => SCREENS.depart.key('enter') });
      txt('CLICK OR ENTER: SKIP', LW - 4, LH - 4, PAL.lab, 5, 'right');
    },
    key(k) {
      if ((k == 'enter' || k == 'esc') && leaveFn) {
        driveIn = 0.03;
      }
    }
  },
  data: {
    draw() {
      drawGarage();
      dim();
      drawData();
      backBtn();
    },
    key(k) {
      if (k == 'esc' || k == 'enter') back(3, 4);
    }
  },
  finance: {
    draw() {
      drawGarage();
      dim();
      drawFinance();
      backBtn();
    },
    key(k) {
      if (k == 'esc' || k == 'enter') back(shelfIx('fin'), 2);
    }
  },
  stats: {
    draw() {
      drawGarage();
      dim();
      drawStats();
      backBtn();
    },
    key(k) {
      if (k == 'esc' || k == 'enter') back(2, 2);
    }
  },
  settings: {
    draw() {
      drawGarage();
      dim();
      panel(52, 12, 216, 180, 'SETTINGS');
      const rows = setRows(),
        n = rows.length + 3;
      if (sel >= n) sel = n - 1;
      SET_TABS.forEach((t, i) => {
        const x = 58 + i * 69,
          on = hot(x, 30, 66, 11, {
            click: () => {
              if (setTab != i) {
                setTab = i;
                sel = 0;
                sfxSel();
              }
            }
          });
        g.fillStyle = setTab == i ? PAL.sel : on ? 'rgba(60,70,100,.6)' : 'rgba(6,10,20,.9)';
        g.fillRect(x, 30, 66, 11);
        g.strokeStyle = setTab == i && sel == 0 ? pulseCol() : PAL.bd;
        g.lineWidth = 0.8;
        g.strokeRect(x + 0.5, 30.5, 65, 10);
        txt(t, x + 33, 38, setTab == i ? PAL.txt : PAL.dim, 6.5, 'center', 0);
      });
      rows.forEach((o, i) => {
        const y = 56 + i * 13,
          on = sel == i + 1;
        selRow(58, y - 9.5, 204, 12, on);
        hot(58, y - 9.5, 204, 12, { i: i + 1, lab: 1, lr: 194 });
        txt(o.l, 64, y, on ? PAL.txt : PAL.dim, 6.5);
        if (on) {
          txt('<', 199, y, PAL.warm, 6.5, 'center', 0);
          txt('>', 257, y, PAL.warm, 6.5, 'center', 0);
        }
        if (o.vol) {
          const v = OPT[o.vol];
          for (let b = 0; b < 10; b++) {
            g.fillStyle = b < v ? (on ? PAL.warm : '#a8b0c4') : '#26304a';
            g.fillRect(205 + b * 4.7, y - 5.5, 3.6, 5.5);
          }
        } else txt(o.v, 228, y, on ? PAL.txt : PAL.dim, 6.5, 'center', 0);
      });
      const rs = fr - setRst < 240,
        yr = 160;
      selRow(58, yr - 9.5, 204, 12, sel == n - 2);
      hot(58, yr - 9.5, 204, 12, { i: n - 2, act: 1 });
      txt(
        rs ? 'PRESS AGAIN TO RESET' : 'RESET TO DEFAULTS',
        LW / 2,
        yr,
        rs ? PAL.warm : sel == n - 2 ? PAL.txt : PAL.dim,
        6.5,
        'center'
      );
      selRow(58, yr + 3.5, 204, 12, sel == n - 1);
      hot(58, yr + 3.5, 204, 12, { i: n - 1, act: 1 });
      txt('BACK', LW / 2, yr + 13, sel == n - 1 ? PAL.txt : PAL.dim, 6.5, 'center');
      txt('LEFT AND RIGHT CHANGE  ·  M = SOUND  ·  C = CAMERA WHILE DRIVING', LW / 2, 188, PAL.lab, 4.4, 'center');
    },
    key(k) {
      setKey(k);
    }
  },
  shelf: {
    draw() {
      drawGarage();
      dim();
      panel(70, 18, 180, 162, 'THE BOOKSHELF');
      cashTag(312, 1);
      {
        const yd = shelfY(SHELF_SPLIT) - 13;
        g.fillStyle = '#3a4a6a';
        g.fillRect(84, yd, 152, 0.6);
      }
      SHELF.forEach((o, i) => {
        const y = shelfY(i);
        selRow(78, y - 9.2, 164, 13.4, sel == i);
        hot(78, y - 9.2, 164, 13.2, { i, act: 1 });
        shelfIcon(o, 81, y - 8.5);
        txt(o.n, 98, y - 2.6, sel == i ? PAL.txt : PAL.dim, 7);
        txt(o.d, 98, y + 3.2, PAL.lab, 5);
        if (o.ic == 'patch' && save.seenV != VERSION)
          txt('NEW', 238, y - 1.5, (fr >> 4) & 1 ? '#ff6040' : '#ffb040', 6, 'right');
      });
      txt('PICK SOMETHING TO READ', LW / 2, 172, PAL.lab, 6, 'center');
      backBtn();
    },
    key(k) {
      if (k == 'up') {
        sel = (sel + SHELF.length - 1) % SHELF.length;
        sfxSel();
      } else if (k == 'down') {
        sel = (sel + 1) % SHELF.length;
        sfxSel();
      } else if (k == 'esc') {
        shelfRet = false;
        go('garage', 2);
      } else if (k == 'enter') {
        sfxOk();
        shelfRet = true;
        SHELF[sel].go();
      }
    }
  },
  patch: {
    draw() {
      drawGarage();
      dim();
      panel(14, 12, 292, 176, 'PATCH NOTES');
      g.save();
      g.beginPath();
      g.rect(16, 29, 288, 143);
      g.clip();
      let y = 38 - patchY;
      for (const P of PATCH) {
        txt('VERSION ' + P.v + (P.v == VERSION ? '  - THIS VERSION' : ''), 24, y, PAL.warm, 7);
        if (P.date) {
          const [yy, mm, dd] = P.date.split('-');
          txt(
            +dd +
              ' ' +
              ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][mm - 1] +
              ' ' +
              yy,
            280,
            y,
            PAL.dim,
            6,
            'right'
          );
        }
        y += 8;
        for (const l of P.d) y += para('- ' + l, 26, y, 258, '#d6dde9', 6.4, 5.6) + 1.5;
        y += 6;
      }
      g.restore();
      const max = Math.max(0, y + patchY - 38 - 130);
      patchY = clamp(patchY, 0, max);
      if (max > 0) {
        const up = hot(286, 29, 16, 12, { click: () => SCREENS.patch.key('up') }),
          dn = hot(286, 158, 16, 12, { click: () => SCREENS.patch.key('down') });
        g.fillStyle = patchY > 0 ? (up ? PAL.warm : PAL.txt) : PAL.lab;
        tri(294, 31, 289, 38, 299, 38);
        g.fillStyle = patchY < max ? (dn ? PAL.warm : PAL.txt) : PAL.lab;
        tri(294, 168, 289, 161, 299, 161);
      }
      /* what is being worked on for the next version: its own page, in a new tab */
      btn('COMING IN THE NEXT PATCH >', LW / 2 - 62, 175, 124, openNextPatch);
      backBtn();
    },
    key(k) {
      if (k == 'up') {
        patchY = Math.max(0, patchY - 24);
        sfxSel();
      } else if (k == 'down') {
        patchY += 24;
        sfxSel();
      } else if (k == 'esc' || k == 'enter') back(shelfIx('patch'), 2);
    }
  },
  credits: {
    draw() {
      drawGarage();
      dim();
      panel(40, 18, 240, 164, 'CREDITS & FEEDBACK');
      let y = 42;
      txt('SISU RALLY', LW / 2, y, PAL.warm, 11, 'center');
      y += 8;
      txt('VERSION ' + VERSION + '  -  BUILT ON SISUENGINE', LW / 2, y, PAL.lab, 5.5, 'center');
      y += 10;
      txt('A GAME BY', LW / 2, y, PAL.lab, 5.5, 'center');
      y += 12;
      /* the maker's name rides a wave: each letter rises and falls in turn, and the colour runs from gold to pale with it */
      {
        const s = 'JP HAKOLUOTO',
          sz = 11;
        g.font = 'bold ' + sz + 'px monospace';
        const cw = g.measureText('M').width,
          x0 = LW / 2 - (cw * s.length) / 2;
        for (let i = 0; i < s.length; i++) {
          if (s[i] == ' ') continue;
          const ph = fr * 0.07 - i * 0.55,
            k = 0.5 + 0.5 * Math.sin(ph + 1.2);
          txt(
            s[i],
            x0 + cw * (i + 0.5),
            y + Math.sin(ph) * 2.4,
            rgbs(240 + 15 * k, 190 + 60 * k, 70 + 130 * k),
            sz,
            'center'
          );
        }
      }
      y += 13;
      txt('TESTING & IDEAS: JOONA "MUNANKEITIN" HAKOLUOTO', LW / 2, y, PAL.txt, 6.2, 'center');
      y += 8;
      txt('SOME SONGS MADE WITH LYREBIRD: GITHUB.COM/JIIDU/LYREBIRD', LW / 2, y, PAL.txt, 5.4, 'center');
      y += 11;
      /* the games and films that made this one */
      txt('INSPIRED BY', LW / 2, y, PAL.lab, 5.5, 'center');
      y += 8;
      for (const n of ['RALLYSPORT (DOS, 1996)', 'DEATH RALLY (DOS, 1996)', 'GENERALLY (WINDOWS, 2002)']) {
        txt(n, LW / 2, y, PAL.warm, 6.2, 'center');
        y += 7;
      }
      txt("AND TIMO MÄKINEN'S WILD MINI RALLY FILMS", LW / 2, y, PAL.warm, 6.2, 'center');
      y += 11;
      txt('FOUND A BUG OR HAVE AN IDEA? EVERY MESSAGE IS READ.', LW / 2, y, PAL.txt, 5.4, 'center');
      y += 12;
      {
        const w = 120,
          x = LW / 2 - w / 2,
          on = hot(x, y - 8, w, 12, { act: 1, i: 0, click: () => SCREENS.credits.key('enter') }) || lastInput == 'key';
        g.fillStyle = on ? PAL.sel : 'rgba(6,10,20,.75)';
        g.fillRect(x, y - 8, w, 12);
        g.strokeStyle = on ? pulseCol() : '#3a4060';
        g.lineWidth = 0.6;
        g.strokeRect(x + 0.3, y - 7.7, w - 0.6, 11.4);
        txt(FEEDBACK_MAIL.toUpperCase(), LW / 2, y, on ? PAL.txt : PAL.warm, 7, 'center', 0);
      }
      y += 11;
      txt('CLICK THE ADDRESS TO WRITE AN EMAIL', LW / 2, y, PAL.lab, 4.8, 'center');
      txt('(C) 2026 JP HAKOLUOTO. FREE SOFTWARE UNDER THE GNU GPL V3.', LW / 2, 172, PAL.lab, 4.8, 'center');
      txt('SOURCE: GITHUB.COM/JIIDU/SISURALLY', LW / 2, 178, PAL.lab, 4.8, 'center');
      backBtn();
    },
    key(k) {
      if (k == 'enter') {
        sfxOk();
        try {
          location.href =
            'mailto:' + FEEDBACK_MAIL + '?subject=' + encodeURIComponent('Sisu Rally ' + VERSION + ' feedback');
        } catch (e) {}
      } else if (k == 'esc') back(shelfIx('credits'), 2);
    }
  },
  records: {
    draw() {
      drawGarage();
      dim();
      panel(8, 14, 304, 172, null);
      goldBar(11, 17, 298, 'WORLD LEADERBOARD');
      if (save.flyin) {
        const on = hot(14, 34, 128, 100, {
          click: () => {
            sfxOk();
            startCrown(false, true);
          },
          tip: 'WATCH THE CROWNING AGAIN'
        });
        g.fillStyle = on ? '#fff6d8' : '#f0ead8';
        g.fillRect(14, 34, 128, 100);
        drawJumpPhoto(17, 37, 122, 93.6, 1, finnParts());
        txt('FLYING FINN', 78, 130, '#4a4640', 5, 'center', 0);
        para(
          'YOUR OWN POSTER: THE FLYING FINN. CLICK IT TO WATCH THE CROWNING AGAIN.',
          16,
          143,
          124,
          on ? PAL.warm : PAL.dim,
          7.5,
          6
        );
      } else {
        g.fillStyle = '#f0ead8';
        g.fillRect(14, 34, 128, 100);
        drawJumpPhoto(17, 37, 122, 93.6, 1);
        para(
          "GRANDPA'S OLD POSTER: TIMO MÄKINEN IN THE AIR, 1965. THEY SAY NOBODY HAS DRIVEN THESE ROADS FASTER.",
          16,
          143,
          124,
          PAL.dim,
          7.5,
          6
        );
      }
      /* every stage and the test area: the world record, your own best and your place */
      const L = lbIds(),
        UL = unlockedStages();
      let y = 39,
        off = false,
        held = 0;
      txt('STAGE', 150, y, PAL.lab, 5.5);
      txt('WORLD RECORD', 252, y, PAL.lab, 5.5, 'right');
      txt('YOU', 304, y, PAL.lab, 5.5, 'right');
      y += 3;
      g.fillStyle = '#8a6a20';
      g.fillRect(148, y, 158, 0.6);
      y += 10;
      const rh = Math.min(13, (158 - y) / L.length);
      L.forEach(ti => {
        const un = ti == LB_TEST || UL.includes(ti),
          c = LB.cache[ti] || {},
          tp = lbTop1(ti),
          me = lbMine(ti),
          b = myBest(ti),
          on = sel == ti;
        if (un) lbLoad(ti);
        if (c.err) off = true;
        if (tp && tp.me) held++;
        if (tp && tp.me) {
          g.fillStyle = 'rgba(240,190,60,.18)';
          g.fillRect(148, y - 7.5, 158, rh - 0.6);
        }
        if (un) {
          selRow(148, y - 7.5, 158, rh - 0.6, on);
          hot(148, y - 7.5, 158, rh - 0.6, { i: ti, act: 1 });
        }
        txt(un ? lbName(ti) : '? ? ?', 150, y, un ? (on ? PAL.txt : '#c8cce0') : '#4a5470', 6.2);
        if (tp) drawCup(214, y + 1.5, 1.2, 1);
        txt(tp ? fmt(tp.t) : '-', 252, y, '#f6d050', 6.2, 'right');
        txt(b ? fmt(b) : '-', 304, y, tp && tp.me ? '#f6d050' : PAL.txt, 6.2, 'right');
        if (me) txt('#' + me.rank, 264, y, me.rank <= 3 ? '#f6d050' : PAL.dim, 4.8);
        y += rh;
      });
      g.fillStyle = '#8a6a20';
      g.fillRect(148, 162, 158, 0.6);
      lbRankLoad();
      const rm = lbRankMe();
      if (rm) {
        txt('WORLD RANKING #' + rm.rank, 150, 171, rm.rank <= 3 ? '#f6d050' : PAL.grn, 6.5);
        txt(
          rm.pts + ' POINTS' + (held ? '  -  ' + held + ' WORLD RECORD' + (held > 1 ? 'S' : '') : ''),
          150,
          179,
          PAL.dim,
          5.5
        );
      }
      /* wrapped to stay clear of the RANKING button */ else
        para(
          off
            ? 'THE WORLD LEADERBOARD IS OFFLINE.'
            : save.lbName
              ? 'DRIVE A STAGE TO GET A WORLD RANKING.'
              : 'SET A NAME TO JOIN THE WORLD RANKING.',
          150,
          170,
          106,
          off ? PAL.dim : PAL.warm,
          7,
          5.6
        );
      btn('RANKING', 262, 166, 44, () => {
        sfxOk();
        go('wrank');
      });
      acctBtn(16, 172, 112);
      backBtn();
    },
    key(k) {
      const L = lbIds(),
        i = Math.max(0, L.indexOf(sel));
      if (k == 'up') {
        sel = L[(i + L.length - 1) % L.length];
        sfxSel();
      } else if (k == 'down') {
        sel = L[(i + 1) % L.length];
        sfxSel();
      } else if (k == 'right') {
        sfxOk();
        go('wrank');
      } else if (k == 'enter') {
        if (sel == LB_TEST || unlockedStages().includes(sel)) {
          sfxOk();
          LBW = sel;
          lbOpen();
        }
      } else if (k == 'esc') go('garage', 5);
    }
  },
  trophies: {
    draw() {
      drawGarage();
      dim();
      panel(4, 14, 312, 172, 'TROPHY CABINET');
      const UL = unlockedStages(),
        cnt = [0, 0, 0],
        CX0 = 74,
        CW = (310 - CX0) / TRACKS.length,
        cX = ti => CX0 + CW * (ti + 0.5);
      TRACKS.forEach((tr, ti) =>
        txt(tr.n, cX(ti), ti & 1 ? 36.5 : 31, UL.includes(ti) ? PAL.lab : '#4a5470', 4.4, 'center')
      );
      CLASSES.forEach((c, ci) => {
        const y = 40 + ci * 30,
          lock = ci > save.cls;
        g.fillStyle = 'rgba(22,32,58,.6)';
        g.fillRect(8, y, 304, 27);
        txt(clsN(ci), 16, y + 11, lock ? '#4a5470' : PAL.warm, 7);
        txt(lock ? 'LOCKED' : c.n, 16, y + 20, lock ? '#4a5470' : PAL.dim, 5.2);
        g.fillStyle = lock ? '#2a2218' : '#5a3a22';
        g.fillRect(CX0, y + 22, 310 - CX0, 2);
        TRACKS.forEach((tr, ti) => {
          const r = save.results[ti + '_' + ci],
            x = cX(ti);
          if (r && r <= 3) {
            cnt[r - 1]++;
            const cs = Math.min(r == 1 ? 3.3 : 2.8, CW / (r == 1 ? 11 : 13));
            drawCup(x - CW * 0.14, y + 22, cs, r);
            txt(['1ST', '2ND', '3RD'][r - 1], x + CW * 0.1, y + 21, r == 1 ? PAL.warm : PAL.txt, 4.6);
          } else if (!lock) txt(r ? r + 'TH' : '-', x, y + 16, '#4a5470', 6, 'center');
        });
      });
      const y = 40 + 4 * 30 + 8;
      txt('GOLD ' + cnt[0] + '    SILVER ' + cnt[1] + '    BRONZE ' + cnt[2], LW / 2, y, PAL.warm, 7, 'center');
      txt('ONE TROPHY FOR YOUR BEST PODIUM ON EACH STAGE, IN EVERY CLASS', LW / 2, y + 10, PAL.lab, 5.5, 'center');
      backBtn();
    },
    key(k) {
      if (k == 'esc' || k == 'enter') go('garage', 6);
    }
  },
  results: {
    draw() {
      drawGarage();
      dim();
      drawResults();
      const o = resOpts(),
        top = o[0].id == 'r' ? 1 : 0,
        row = o.length - top,
        x0 = LW / 2 - (row * 70 - 6) / 2;
      sel = clamp(sel, 0, o.length - 1);
      /* the chosen button glows when steering with keys or a pad; the mouse lights whatever it is over */
      o.forEach((q, i) => {
        const lit = lastInput != 'mouse' && sel == i,
          cb = () => {
            sel = i;
            SCREENS.results.key(q.id);
          };
        if (top && i == 0) btn(q.n, LW / 2 - 34, 150, 68, cb, lit);
        else btn(q.n, x0 + (i - top) * 70, 172, 64, cb, lit);
      });
    },
    key(k) {
      const o = resOpts(),
        top = o[0].id == 'r' ? 1 : 0;
      if (k == 'left' || k == 'right' || k == 'up' || k == 'down') {
        const s0 = sel;
        if (k == 'up') {
          if (top) sel = 0;
        } else if (k == 'down') {
          if (top && sel == 0) sel = 1;
        } else if (top && sel == 0) sel = 1;
        else sel = top + ((sel - top + (k == 'right' ? 1 : -1) + o.length - top) % (o.length - top));
        if (sel != s0) sfxSel();
        return;
      }
      if (k == 'enter') {
        SCREENS.results.key(o[clamp(sel, 0, o.length - 1)].id);
        return;
      }
      if (k == 'esc') {
        if (RES && save.legend && !save.flyin) startCrown(false);
        else if (RES && save.legend && !save.ended) {
          storyT = 0;
          go('ending');
        } else go('garage', 0);
      } else if (k == 'd') go('data');
      else if (k == 'p' && REPLAY) startReplay('results');
      else if (k == 'r' && RES && RES.mode == 'attack' && pending && pending.mode == 'attack') {
        const Q = pending;
        sfxOk();
        fadeTo(() => {
          WX = WXS.clear;
          NIGHT = false;
          DAWN = false;
          startSession('attack', Q.ti, Q.cls, 0);
        });
      }
    }
  },
  replay: {
    draw() {
      drawReplay();
    },
    key(k) {
      if (k == 'esc' || k == 'enter') {
        fadeTo(() => {
          scr = REPLAY.ret || 'results';
          sel = 0;
        });
      } else if (k == 'c') {
        REPLAY.cam = (REPLAY.cam + 1) % 3;
        REPLAY.camP = null;
        sfxSel();
      } else if (k == 'left') {
        REPLAY.spd = Math.max(0.25, REPLAY.spd / 2);
        sfxSel();
      } else if (k == 'right') {
        REPLAY.spd = Math.min(4, REPLAY.spd * 2);
        sfxSel();
      } else if (k == 'up' || k == 'down') {
        REPLAY.f = 0;
        sfxSel();
      }
    }
  },
  race: {
    draw() {
      const R = RS,
        cp = camMode == 2 && R.phase != 'done';
      HIDECAR = cp ? R.player : null;
      fitMirror();
      if (cp && OPT.mir && R.rearP && (fr % (DET < 0.6 ? 8 : 4) == 0 || !MIR.ok)) {
        const g0 = g;
        g = MC.getContext('2d');
        FOGOV = [Math.min(7, T.fogD[0]), Math.min(22, T.fogD[1])];
        VIEW = { rad: 20, cull: [104, 112, 376, 219] };
        try {
          renderWorld(R.rearP, R.rearT, R.cars, R.player, 0, []);
        } finally {
          g = g0;
          VIEW = null;
        }
        MIR.ok = 1;
      } else if (!cp || !OPT.mir) MIR.ok = 0;
      /* helicopter camera sits ~7 units further back than the chase camera: push the fog out by that much so the car and the road ahead stay as visible as in chase view */
      FOGOV = cp
        ? [Math.min(12, T.fogD[0]), Math.min(34, T.fogD[1])]
        : camMode == 0
          ? [T.fogD[0] + 7, T.fogD[1] + 9]
          : null;
      renderWorld(R.camP || [0, 9, 0], R.camT || [0, 0, 1], R.cars, R.player, R.shake, FLAKES);
      if (WX.th) wxFlash(R.phase != 'pause');
      if (PHOTO_REQ) {
        takePhoto(PHOTO_REQ);
        PHOTO_REQ = null;
      }
      uiT();
      hud();
      if (R.phase == 'pause') pauseMenu();
    },
    key(k) {
      const R = RS;
      if (R.phase == 'pause') {
        const o = pauseOpts();
        if (k == 'up') {
          sel = (sel + o.length - 1) % o.length;
          sfxSel();
        } else if (k == 'down') {
          sel = (sel + 1) % o.length;
          sfxSel();
        } else if (k == 'esc') {
          R.phase = R.prevPhase;
        } else if (k == 'enter') {
          const s = o[sel];
          if (s.startsWith('SOUND')) {
            muted = !muted;
            applyMute();
            sfxSel();
          } else if (s == 'RESUME') R.phase = R.prevPhase;
          else if (s == 'RESTART') {
            const m = R.mode,
              t = R.ti,
              cl = R.cls;
            fadeTo(() => startSession(m, t, cl, R.slot));
          } else if (s == 'END SESSION' || s == 'BACK TO GARAGE') {
            fadeTo(() => finishSession(false));
          } else fadeTo(() => finishSession(true));
        }
        return;
      }
      if (R.phase == 'done' && (k == 'enter' || k == 'esc')) {
        skipFinish();
        return;
      }
      if (k == 'esc') {
        R.prevPhase = R.phase;
        R.phase = 'pause';
        sel = 0;
        sfxSel();
      } else if (k == 'c') {
        camMode = (camMode + 1) % 3;
        R.camP = null;
        try {
          localStorage.setItem('sunrise_cam2', camMode);
        } catch (e) {}
      } else if (k == 'e') {
        WS.on = !WS.on;
        R.msg = WS.on ? 'WIPERS ON' : 'WIPERS OFF';
        R.msg2 = '';
        R.msgT = 60;
        sfxSel();
      } else if (k == 'r' && R.phase == 'go' && R.player.fin == null) {
        /* done by the main loop at the start of the next tick, so the recorded run has it */ R.rq = 1;
      }
    }
  }
};
function go(s, sl) {
  picked = false;
  if (s == 'title') {
    titleT = 0;
    tGo = 0;
    shuffleTitleCars();
    profOpen = false;
    profDel = -1;
    profFoc = 0;
    SLOTC = null;
    tSlot = -1;
    wipeAsk = false;
    if (sl == null) sl = 0;
  }
  if (s == 'garage') shelfRet = false;
  if (s == 'garage' && (['title', 'story', 'ending', 'results'].includes(scr) || cameFromRace)) {
    driveIn = 0;
    carRot = 0;
    trackSeed = (Math.random() * 1e6) | 0;
    trackBorn = performance.now();
    cameFromRace = false;
    msgBox = null;
  }
  scr = s;
  sel = sl || 0;
  if (s == 'garage') tipIdx++;
}
function evRows() {
  const d = curDef(),
    C = CLASSES[d.cls],
    rows = [],
    UL = unlockedStages();
  if (!UL.includes(evTrack)) evTrack = UL[0];
  C.stages.forEach((st, t) => {
    const res = save.results[d.cls * 3 + t];
    rows.push({
      type: 'race',
      ti: st,
      slot: t,
      label: 'RACE ' + (t + 1) + '  ' + TRACKS[st].n,
      right: res ? ['1ST', '2ND', '3RD', '4TH'][res - 1] : '-',
      rc: res == 1 ? PAL.grn : PAL.dim
    });
  });
  rows.push({ type: 'prac', ti: evTrack, label: 'PRACTICE  < ' + TRACKS[evTrack].n + ' >' });
  rows.push({ type: 'rec', ti: evTrack, label: 'RECORD  < ' + TRACKS[evTrack].n + ' >' });
  return rows;
}
let allT = 0;
const TUNE = [
  {
    k: 'p',
    n: 'TIRE PRESSURE',
    min: 1,
    max: 2.8,
    st: 0.1,
    f: v => v.toFixed(1) + ' BAR',
    info: 'Lower pressure gives a bigger, softer footprint. Higher pressure gives a narrow, sharp one. Every surface has its own sweet spot.'
  },
  {
    k: 'fd',
    n: 'FINAL DRIVE',
    min: 3,
    max: 6,
    st: 0.1,
    f: v => v.toFixed(1),
    req: 'gear',
    info: 'Higher number = shorter gearing: harder acceleration, lower top speed. Lower number = longer gearing.'
  },
  {
    k: 'spring',
    n: 'SPRINGS',
    min: 1,
    max: 10,
    st: 1,
    f: v => v + '/10',
    req: 'coil',
    info: '1 is soft, 10 is stiff. Soft springs keep the wheels on bumpy ground. Stiff springs react faster on smooth surfaces.'
  },
  {
    k: 'height',
    n: 'RIDE HEIGHT',
    min: 1,
    max: 10,
    st: 1,
    f: v => v + '/10',
    req: 'coil',
    info: '1 is low, 10 is high. Low is planted and stable. High clears bumps and ploughs through deep snow.'
  },
  {
    k: 'arbF',
    n: 'FRONT ANTI-ROLL BAR',
    min: 1,
    max: 10,
    st: 1,
    f: v => v + '/10',
    req: 'arb',
    info: 'A stiffer bar moves load across that axle in corners, so that end of the car grips a little less.'
  },
  {
    k: 'arbR',
    n: 'REAR ANTI-ROLL BAR',
    min: 1,
    max: 10,
    st: 1,
    f: v => v + '/10',
    req: 'arb',
    info: 'A stiffer bar moves load across that axle in corners, so that end of the car grips a little less.'
  },
  {
    k: 'diff',
    n: 'DIFF LOCK',
    min: 0,
    max: 100,
    st: 10,
    f: v => v + '%',
    req: 'lsd',
    info: 'More lock puts power down better out of tight corners, but the car resists turning in.'
  },
  {
    k: 'split',
    n: 'TORQUE TO REAR',
    min: 20,
    max: 80,
    st: 5,
    f: v => v + '%',
    req: 'lsd',
    awd: 1,
    info: '4WD only. More torque to the rear lets the car rotate. More to the front pulls it straight.'
  },
  {
    k: 'bias',
    n: 'BRAKE BIAS (FRONT)',
    min: 45,
    max: 80,
    st: 1,
    f: v => v + '%',
    req: 'bias',
    info: 'More front bias is stable on the brakes. More rear bias helps the car rotate, but the rear wheels lock sooner.'
  }
];
function tuneRows() {
  const d = curDef();
  return [{ k: 'track' }].concat(TUNE.filter(r => !r.awd || d.drive == 'AWD'));
}
/* stat bars: label, bar with the value, and a green gain (or red loss) when previewing a change */
function statBars(x, y, w, cur, nw, rowH) {
  rowH = rowH || 7.4;
  const bx = x + 46,
    bw = w - 46 - 16;
  STAT_N.forEach((n, i) => {
    const yy = y + i * rowH,
      a = cur[i],
      b = nw ? nw[i] : a;
    txt(n, x, yy, PAL.lab, 4.8);
    g.fillStyle = '#141c30';
    g.fillRect(bx, yy - 4, bw, 3.6);
    g.fillStyle = '#c8a040';
    g.fillRect(bx, yy - 4, (bw * Math.min(a, b)) / 100, 3.6);
    if (b > a) {
      g.fillStyle = (fr >> 3) & 1 ? '#5ae07a' : '#3ab05a';
      g.fillRect(bx + (bw * a) / 100, yy - 4, (bw * (b - a)) / 100, 3.6);
    } else if (b < a) {
      g.fillStyle = '#c84030';
      g.fillRect(bx + (bw * b) / 100, yy - 4, (bw * (a - b)) / 100, 3.6);
    }
    g.fillStyle = 'rgba(255,255,255,.12)';
    for (let k = 1; k < 10; k++) g.fillRect(bx + (bw * k) / 10, yy - 4, 0.4, 3.6);
    txt(String(b), x + w - 1, yy, b > a ? PAL.grn : b < a ? PAL.red : PAL.txt, 5.2, 'right');
    if (b != a)
      txt((b > a ? '+' : '') + (b - a), bx + (bw * Math.max(a, b)) / 100 + 2, yy - 0.2, b > a ? PAL.grn : PAL.red, 4.2);
  });
}
/* ---------- little 3D models of the shop parts, built from the same boxes as the cars ---------- */
const PMODEL = {};
function partModel(p) {
  const k = p.id;
  if (PMODEL[k]) return PMODEL[k];
  const P = [],
    B = (a0, a1, b0, b1, h0, h1, c, fin) => P.push([a0, a1, b0, b1, h0, h1, c, 0, 0, null, 0, 0, null, fin || 0]);
  /* ring of boxes standing in the a-h plane, centred on (ca,ch) */
  const ring = (ca, ch, r, t, b0, b1, c, n) => {
    for (let i = 0; i < n; i++) {
      const an = (i / n) * TAU,
        s = ((TAU * r) / n) * 0.62;
      B(
        ca + Math.cos(an) * r - s,
        ca + Math.cos(an) * r + s,
        b0,
        b1,
        ch + Math.sin(an) * r - s,
        ch + Math.sin(an) * r + s,
        c
      );
    }
  };
  const ST = [200, 202, 210],
    RUB = [34, 34, 38],
    RIM = [170, 172, 180],
    RED = [200, 40, 32],
    GOLD = [200, 160, 60],
    DK = [60, 62, 70],
    AL = [180, 184, 192];
  if (p.tyre) {
    ring(0, 0.5, 0.4, 0.1, -0.14, 0.14, RUB, 20);
    ring(0, 0.5, 0.3, 0.1, -0.15, 0.15, RUB, 16);
    ring(0, 0.5, 0.19, 0.1, -0.1, 0.1, p.tyre == 'winter' ? [230, 230, 226] : RIM, 12);
    B(-0.06, 0.06, -0.11, 0.11, 0.44, 0.56, DK);
    if (p.tyre != 'winter')
      for (let i = 0; i < 24; i++) {
        const an = (i / 24) * TAU,
          r = 0.47,
          l = p.tyre == 'spikes' ? 0.06 : 0.025;
        B(
          Math.cos(an) * r - 0.012,
          Math.cos(an) * r + 0.012,
          -0.1 + (i % 3) * 0.09,
          -0.08 + (i % 3) * 0.09,
          0.5 + Math.sin(an) * r - 0.012,
          0.5 + Math.sin(an) * r + 0.012 + (Math.sin(an) > 0 ? l : 0),
          ST,
          3
        );
      }
    else
      for (let i = 0; i < 20; i++) {
        const an = (i / 20) * TAU;
        B(
          Math.cos(an) * 0.4 - 0.015,
          Math.cos(an) * 0.4 + 0.015,
          -0.15,
          0.15,
          0.5 + Math.sin(an) * 0.4 - 0.015,
          0.5 + Math.sin(an) * 0.4 + 0.015,
          [52, 52, 58]
        );
      }
  } else if (p.tq) {
    const BR = p.tq == 2 ? [230, 190, 40] : [60, 120, 220];
    ring(0, 0.5, 0.4, 0.1, -0.14, 0.14, RUB, 20);
    ring(0, 0.5, 0.3, 0.1, -0.15, 0.15, RUB, 16);
    ring(0, 0.5, 0.19, 0.1, -0.1, 0.1, RIM, 12);
    B(-0.06, 0.06, -0.11, 0.11, 0.44, 0.56, DK);
    for (let i = 0; i < 10; i++) {
      const an = (i / 10) * TAU;
      B(
        Math.cos(an) * 0.35 - 0.03,
        Math.cos(an) * 0.35 + 0.03,
        -0.155,
        -0.15,
        0.5 + Math.sin(an) * 0.35 - 0.03,
        0.5 + Math.sin(an) * 0.35 + 0.03,
        BR
      );
    }
  } else if (p.id == 'tb1' || p.id == 'tb2') {
    const k = p.id == 'tb2' ? 1.25 : 1,
      HOT = [196, 132, 70];
    ring(0, 0.5, 0.22 * k, 0.1, -0.12 * k, 0.12 * k, AL, 14);
    B(-0.12 * k, 0.12 * k, -0.13 * k, 0.13 * k, 0.38, 0.62, [150, 152, 160], 3);
    ring(0, 0.5, 0.12 * k, 0.1, 0.12 * k, 0.2 * k, HOT, 10);
    B(0.18 * k, 0.5, -0.06, 0.06, 0.6, 0.72, AL, 3);
    B(0.46, 0.52, -0.09, 0.09, 0.58, 0.74, DK);
    B(-0.06, 0.06, -0.2 * k, -0.13 * k, 0.1, 0.38, HOT);
    B(-0.1, 0.1, -0.24 * k, -0.16 * k, 0.06, 0.12, DK);
  } else if (p.id == 'bias') {
    B(-0.25, 0.25, -0.1, 0.1, 0.3, 0.5, GOLD, 3);
    B(-0.32, -0.25, -0.06, 0.06, 0.36, 0.44, AL, 3);
    B(0.25, 0.32, -0.06, 0.06, 0.36, 0.44, AL, 3);
    B(-0.06, 0.06, -0.06, 0.06, 0.5, 0.62, DK);
    B(-0.03, 0.03, -0.03, 0.03, 0.62, 0.9, DK);
    B(-0.07, 0.07, -0.07, 0.07, 0.88, 0.96, RED, 1);
  } else if (p.id == 'gear') {
    for (let i = 0; i < 16; i++) {
      const an = (i / 16) * TAU;
      B(
        Math.cos(an) * 0.4 - 0.05,
        Math.cos(an) * 0.4 + 0.05,
        -0.06,
        0.06,
        0.5 + Math.sin(an) * 0.4 - 0.05,
        0.5 + Math.sin(an) * 0.4 + 0.05,
        AL,
        3
      );
    }
    ring(0, 0.5, 0.32, 0.1, -0.07, 0.07, AL, 16);
    ring(0, 0.5, 0.12, 0.1, -0.08, 0.08, DK, 8);
    B(-0.04, 0.04, -0.25, 0.25, 0.46, 0.54, DK);
  } else if (p.id == 'coil') {
    B(-0.07, 0.07, -0.07, 0.07, 0.08, 0.62, [220, 190, 40], 3);
    B(-0.04, 0.04, -0.04, 0.04, 0.62, 0.95, AL, 3);
    for (let i = 0; i < 7; i++) {
      const h = 0.18 + i * 0.1,
        o = (i % 2 ? 1 : -1) * 0.03;
      B(-0.17, 0.17, -0.17 + o, -0.13 + o, h, h + 0.035, RED, 1);
      B(-0.17, 0.17, 0.13 + o, 0.17 + o, h, h + 0.035, RED, 1);
      B(-0.17 + o, -0.13 + o, -0.17, 0.17, h + 0.03, h + 0.065, RED, 1);
      B(0.13 + o, 0.17 + o, -0.17, 0.17, h + 0.03, h + 0.065, RED, 1);
    }
    B(-0.2, 0.2, -0.2, 0.2, 0.12, 0.16, DK);
    B(-0.2, 0.2, -0.2, 0.2, 0.84, 0.88, DK);
  } else if (p.id == 'arb') {
    B(-0.05, 0.05, -0.5, 0.5, 0.4, 0.48, [230, 200, 40], 1);
    for (const s of [-1, 1]) {
      B(-0.4, 0, s * 0.5 - 0.05, s * 0.5 + 0.05, 0.4, 0.48, [230, 200, 40], 1);
      B(-0.46, -0.38, s * 0.5 - 0.06, s * 0.5 + 0.06, 0.36, 0.52, DK);
      B(-0.06, 0.06, s * 0.3 - 0.06, s * 0.3 + 0.06, 0.36, 0.56, RED);
    }
  } else if (p.id == 'lsd') {
    B(-0.3, 0.3, -0.25, 0.25, 0.25, 0.75, [90, 92, 100], 3);
    ring(0.3, 0.5, 0.2, 0.1, -0.2, 0.2, AL, 14);
    B(0.3, 0.36, -0.14, 0.14, 0.36, 0.64, AL, 3);
    for (let i = 0; i < 8; i++) {
      const an = (i / 8) * TAU;
      B(
        0.36,
        0.4,
        Math.cos(an) * 0.17 - 0.02,
        Math.cos(an) * 0.17 + 0.02,
        0.5 + Math.sin(an) * 0.17 - 0.02,
        0.5 + Math.sin(an) * 0.17 + 0.02,
        GOLD
      );
    }
    for (const s of [-1, 1]) B(-0.06, 0.06, s * 0.25, s * 0.55, 0.44, 0.56, DK);
  } else if (p.id == 'wt1') {
    B(-0.3, 0.3, -0.3, 0.3, 0.1, 0.18, DK);
    B(-0.3, 0.25, -0.32, -0.22, 0.18, 0.4, [40, 40, 46]);
    B(-0.3, 0.25, 0.22, 0.32, 0.18, 0.4, [40, 40, 46]);
    B(-0.3, -0.18, -0.3, 0.3, 0.18, 0.95, [40, 40, 46]);
    B(-0.32, -0.28, -0.08, 0.08, 0.7, 0.9, RED);
    B(-0.3, 0.2, -0.22, 0.22, 0.18, 0.24, [24, 24, 28]);
    B(-0.34, -0.3, -0.25, 0.25, 0.9, 0.96, AL);
  } else if (p.id == 'wt2') {
    B(-0.45, 0.45, -0.04, 0.04, 0.1, 0.9, [70, 72, 80], 3);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++)
        B(
          -0.3 + i * 0.3 - 0.07,
          -0.3 + i * 0.3 + 0.07,
          0.04,
          0.05,
          0.2 + j * 0.2 - 0.06,
          0.2 + j * 0.2 + 0.06,
          [10, 10, 14]
        );
    B(-0.45, 0.45, -0.05, 0.05, 0.88, 0.92, GOLD);
  } else if (p.id == 'eng1') {
    B(-0.5, 0.1, -0.05, 0.05, 0.45, 0.55, AL, 3);
    B(0.1, 0.55, -0.15, 0.15, 0.35, 0.65, [150, 152, 160], 3);
    B(0.55, 0.8, -0.07, 0.07, 0.44, 0.56, AL, 3);
    B(0.78, 0.84, -0.09, 0.09, 0.42, 0.58, [30, 30, 34]);
    B(-0.55, -0.45, -0.1, 0.1, 0.4, 0.6, DK);
  } else if (p.id == 'eng2') {
    B(-0.45, 0.45, -0.2, 0.2, 0.2, 0.45, [150, 40, 34], 3);
    B(-0.5, 0.5, -0.05, 0.05, 0.5, 0.58, AL, 3);
    for (let i = 0; i < 4; i++) {
      B(-0.35 + i * 0.23 - 0.05, -0.35 + i * 0.23 + 0.05, -0.18, -0.08, 0.45, 0.54, DK);
      B(-0.35 + i * 0.23 - 0.07, -0.35 + i * 0.23 + 0.07, -0.07, 0.07, 0.48, 0.6, GOLD);
    }
    B(0.45, 0.52, -0.12, 0.12, 0.3, 0.6, [30, 30, 34]);
  } else {
    B(-0.18, 0.18, -0.18, 0.18, 0.6, 0.92, AL, 3);
    for (let i = 0; i < 3; i++) B(-0.19, 0.19, -0.19, 0.19, 0.84 - i * 0.06, 0.86 - i * 0.06, DK);
    B(-0.05, 0.05, -0.08, 0.08, 0.2, 0.6, [150, 152, 160], 3);
    ring(0, 0.18, 0.12, 0.1, -0.09, 0.09, [150, 152, 160], 10);
    B(-0.2, 0.2, -0.2, 0.2, 0.92, 0.95, GOLD, 4);
  }
  return (PMODEL[k] = P);
}
function drawPartModel(p, x, y, w, h) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#1a2440');
  gr.addColorStop(1, '#0a0e1a');
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.04)';
  for (let k = 0; k < h; k += 3) g.fillRect(x, y + k, w, 1);
  drawShowCar(x + w / 2, y + h * 0.66, h * 3.8, fr * 0.02, partModel(p), 1.1, 0, 0, 0, null, 0);
  g.restore();
  g.strokeStyle = PAL.bd;
  g.lineWidth = 0.6;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
/* leaving the garage: the car drives out through the door, then fn runs */
let leaveFn = null;
function departThen(fn) {
  fadeTo(() => {
    msgBox = null;
    driveIn = 1;
    garageTrav = 0;
    leaveFn = () => fadeTo(fn);
    scr = 'depart';
    sel = 0;
  });
}
function goTestArea() {
  if (typeof lbLoad == 'function') lbLoad(LB_TEST, true);
  departThen(() => {
    const d = dayWx();
    WX = WXS[d.wx] || WXS.clear;
    NIGHT = false;
    DAWN = d.wx == 'clear' ? d.sky || 'sunrise' : false;
    startSession('test', -1, save.cls);
  });
}
function partState(p) {
  const own = curOwn();
  if (own.parts[p.id]) return 'own';
  if (p.req && !own.parts[p.req]) return 'req';
  return 'buy';
}
const dealerCache = {};
function dealerParts(d) {
  if (!dealerCache[d.id]) dealerCache[d.id] = carParts(d, defLook(d), {});
  return dealerCache[d.id];
}
let draft = null;
const PAINTKEYS = ['pi', 'pi2', 'pi3', 'pt'];
let textEdit = false;
const BODYTABS = ['COLOURS', 'GRAPHICS', 'BODY', 'WHEELS', 'GARAGE'],
  BODYROWS = [
    [0, ['pi', 'PAINT'], ['pi2', 'SECOND COLOUR'], ['pi3', 'ACCENT COLOUR'], 'finish', 'bonnet', 'tint'],
    [
      1,
      'stripes',
      'decal',
      'livery',
      'number',
      'flag',
      'flagpos',
      'banner',
      ['txt', 'CAR TEXT'],
      ['pt', 'TEXT COLOUR']
    ],
    [2, 'bumper', 'spoiler', 'lights', 'roof', 'flaps'],
    [3, 'rim', 'wheels', 'tyrewall'],
    [4, ['gw', 'WALLS'], ['gf', 'FLOOR'], ['gd', 'DOOR']]
  ].flatMap(([tab, ...ks]) => ks.map(k => (Array.isArray(k) ? { k: k[0], n: k[1], tab } : { k, n: KIT[k].n, tab })));
function rowPrice(k, v) {
  return GAR[k]
    ? GAR[k].p
    : k == 'pi'
      ? PAINT_COST
      : k == 'pi2'
        ? PAINT2_COST
        : k == 'pi3'
          ? PAINT3_COST
          : k == 'pt'
            ? TEXTC_COST
            : k == 'txt'
              ? v
                ? TEXT_COST
                : 0
              : KIT[k].p[v || 0];
}
/* phones have no keyboard on the canvas: ask for the text with the browser's own prompt */
function touchText() {
  let t = null;
  try {
    t = prompt('TEXT ON THE CAR (MAX 10 LETTERS)', draft.txt || '');
  } catch (e) {}
  if (t == null) return;
  let o = '';
  for (let ch of t.toUpperCase()) {
    ch = { 'Ä': 'A', 'Å': 'A', 'Ö': 'O', 'Ü': 'U' }[ch] || ch;
    if (FONT[ch] && o.length < 10) o += ch;
  }
  draft.txt = o;
  sfxOk();
}
function payBody() {
  const own = curOwn(),
    cost = bodyCost(paintBase(), draft);
  textEdit = false;
  if (cost > save.money) {
    sfxNo();
    return;
  }
  save.money -= cost;
  const lk = Object.assign({}, draft);
  /* new paint gets rid of the rust */ if (lk.rust && lk.pi !== own.look.pi) delete lk.rust;
  save.garage = {};
  for (const k in GAR) {
    save.garage[k] = lk[k] || 0;
    delete lk[k];
  }
  own.look = lk;
  cost ? autoSave() : writeSave();
  cost ? sfxCash() : sfxOk();
}
function bodyCost(a, b) {
  let c = 0;
  if (a.pi != b.pi) c += PAINT_COST;
  if (a.pi2 != b.pi2) c += PAINT2_COST;
  if ((a.pi3 || 0) != (b.pi3 || 0)) c += PAINT3_COST;
  if ((a.pt || 0) != (b.pt || 0)) c += TEXTC_COST;
  if ((a.txt || '') != (b.txt || '')) c += TEXT_COST;
  for (const k in KIT) if ((a[k] || 0) != (b[k] || 0)) c += KIT[k].p[b[k] || 0];
  for (const k in GAR) if ((a[k] || 0) != (b[k] || 0)) c += GAR[k].p;
  return c;
}
/* the garage itself: walls, floor and door colours, kept in save.garage (index 0 = as it was) */
const GAR = {
  gw: {
    p: 400,
    o: [
      ['WOOD', [74, 60, 48]],
      ['RED BARN', [120, 44, 36]],
      ['WHITE', [196, 192, 182]],
      ['PALE BLUE', [104, 128, 150]],
      ['GREEN', [70, 98, 70]],
      ['MUSTARD', [176, 146, 70]],
      ['GREY', [96, 98, 104]],
      ['BLACK', [34, 34, 38]]
    ]
  },
  gf: {
    p: 300,
    o: [
      ['CONCRETE', [102, 106, 114]],
      ['DARK', [62, 64, 70]],
      ['RED', [132, 58, 50]],
      ['BLUE', [70, 92, 128]],
      ['GREEN', [72, 104, 80]],
      ['SAND', [150, 138, 112]]
    ]
  },
  gd: {
    p: 200,
    o: [
      ['OLIVE', [132, 140, 122]],
      ['RED', [176, 46, 38]],
      ['BLUE', [50, 84, 150]],
      ['WHITE', [222, 222, 214]],
      ['YELLOW', [212, 170, 40]],
      ['BLACK', [44, 44, 48]]
    ]
  }
};
let garLk = null;
function garSaved() {
  const s = (save && save.garage) || {},
    o = {};
  for (const k in GAR) o[k] = s[k] || 0;
  return o;
}
function gc(k) {
  const v = (garLk && garLk[k] != null ? garLk[k] : garSaved()[k]) || 0;
  return (GAR[k].o[v] || GAR[k].o[0])[1];
}
function paintBase() {
  return Object.assign({}, curOwn().look, garSaved());
}

/* ---------- THE FLYING FINN: crowned when every gold trophy is in the cabinet ---------- */
let crownT = 0,
  crownPrev = false,
  crownRet = 'garage',
  CONF = [],
  finnKey = '',
  finnP = null;
/* the player's car in black and white for the photo on the wall */
function greyParts(P) {
  const gy = c => {
      if (!Array.isArray(c)) return c;
      const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
      return [l, l, l];
    },
    fc = o => {
      if (!o || typeof o != 'object' || Array.isArray(o)) return o;
      const r = {};
      for (const k in o) r[k] = gy(o[k]);
      return r;
    };
  return P.map(p => {
    if (Array.isArray(p)) {
      const q = p.slice();
      q[6] = gy(q[6]);
      q[7] = fc(q[7]);
      return q;
    }
    return Object.assign({}, p, { c: gy(p.c) });
  });
}
function finnParts() {
  if (!garageParts) return null;
  if (finnKey !== garageKey) {
    finnKey = garageKey;
    finnP = greyParts(garageParts);
  }
  return finnP;
}
/* Timo's car in the old photo: the game's own MINI, the JOHN KOOPA S, red with the white roof, built like any car in the game */
let makP = null;
function makinenParts() {
  if (!makP) {
    try {
      const d = carBy('minni');
      makP = greyParts(carParts(d, defLook(d), {}, 0, null));
    } catch (e) {
      makP = [];
    }
  }
  return makP.length ? makP : null;
}
let fanBus = null,
  fanUntil = 0; /* the music pauses while a fanfare plays */
/* one fanfare at a time: a second one asked for while the first is still playing (a world record on the results
   screen, the crown going up) is left out, so two never play on top of each other */
function sfxFanfare() {
  if (!AC || AC.currentTime < fanUntil) return;
  if (!fanBus) {
    fanBus = AC.createBiquadFilter();
    fanBus.type = 'lowpass';
    fanBus.frequency.value = 2800;
    const o = AC.createGain();
    o.gain.value = 0.9;
    fanBus.connect(o);
    o.connect(master);
  }
  const t0 = AC.currentTime + 0.05;
  fanUntil = t0 + 5.3;
  /* the music waits until the last crash has died away */ const br = (m, s, d, v) => {
      for (const dt of [-8, 8]) nt(mF(m), t0 + s, d, v || 0.034, 'sawtooth', fanBus, 0.025, dt);
    },
    bs = (m, s, d) => nt(mF(m), t0 + s, d, 0.11, 'triangle', master, 0.01),
    tim = (s, v) => {
      kick(t0 + s, v, master);
      nzb(t0 + s, 0.18, v * 0.12, 'lowpass', 300, master);
    };
  /* ta-ta-ta TAAA, a rising call, a held dominant, a timpani roll and the big C major landing with a crash */
  br(67, 0, 0.11);
  br(67, 0.13, 0.11);
  br(67, 0.26, 0.11);
  br(72, 0.4, 0.5);
  bs(48, 0.4, 0.5);
  tim(0.4, 0.6);
  br(76, 0.95, 0.21);
  bs(45, 0.95, 0.42);
  br(74, 1.18, 0.21);
  br(72, 1.41, 0.19);
  bs(41, 1.41, 0.42);
  br(76, 1.62, 0.2);
  br(79, 1.85, 1);
  for (const m of [55, 59, 62]) br(m, 1.85, 1, 0.022);
  bs(43, 1.85, 1);
  tim(1.85, 0.6);
  for (let s = 2.5; s < 2.98; s += 0.055) tim(s, 0.18 + (s - 2.5) * 0.9);
  br(84, 3, 1.9, 0.04);
  for (const m of [60, 64, 67, 72]) br(m, 3, 1.9, 0.024);
  bs(36, 3, 1.9);
  bs(48, 3, 1.9);
  tim(3, 0.85);
  nzb(t0 + 3, 2.4, 0.26, 'highpass', 5000, master);
  nzb(t0 + 3, 0.5, 0.14, 'bandpass', 2500, master);
}
function drawCrownIcon(cx, by, w) {
  const s = w / 14;
  g.fillStyle = '#f0c440';
  g.beginPath();
  g.moveTo(cx - 6.5 * s, by);
  g.lineTo(cx - 7 * s, by - 7 * s);
  g.lineTo(cx - 3.6 * s, by - 3.6 * s);
  g.lineTo(cx, by - 9 * s);
  g.lineTo(cx + 3.6 * s, by - 3.6 * s);
  g.lineTo(cx + 7 * s, by - 7 * s);
  g.lineTo(cx + 6.5 * s, by);
  g.closePath();
  g.fill();
  g.fillStyle = '#a87a18';
  g.fillRect(cx - 6.5 * s, by - 1.4 * s, 13 * s, 1.4 * s);
  g.fillStyle = '#d83040';
  g.fillRect(cx - 0.7 * s, by - 3 * s, 1.4 * s, 1.4 * s);
  g.fillStyle = '#3a6ad8';
  g.fillRect(cx - 4.6 * s, by - 2 * s, 1 * s, 1 * s);
  g.fillRect(cx + 3.6 * s, by - 2 * s, 1 * s, 1 * s);
  g.fillStyle = '#fff6c0';
  g.fillRect(cx - 0.4 * s, by - 8.4 * s, 0.8 * s, 0.8 * s);
}
let crownAgain = false;
const RECAP_L = 600;
function startCrown(preview, again) {
  crownPrev = !!preview;
  crownAgain = !!again;
  crownRet = scr;
  crownT = 0;
  CONF = [];
  msgBox = null;
  PHOTOS = null;
  go('crown');
}
function crownDone() {
  CONF = [];
  if (crownPrev || crownAgain) {
    go(crownRet == 'crown' ? 'garage' : crownRet);
    return;
  }
  save.flyin = true;
  writeSave();
  if (!save.ended) {
    storyT = 0;
    go('ending');
  } else go('garage');
}
/* "what it took": the career in numbers, and the photos taken along the way dropping onto a pile */
function recapCards() {
  if (!PHOTOS) {
    PHOTOS = loadPhotos()
      .slice(-8)
      .map(p => {
        const im = new Image();
        im.src = p.d;
        return { img: im, c: p.c };
      });
    /* not enough snapshots: press photos of the stages won, imagined from the stage itself */
    const won = TRACKS.map((tr, i) => i).filter(i => CLASSES.some((c, ci) => save.results[i + '_' + ci] == 1));
    won.sort((a, b) => ((a * 5) % 11) - ((b * 5) % 11));
    for (let n = 0; PHOTOS.length < 6 && n < won.length; n++) {
      const i = won[n],
        ci = [3, 2, 1, 0].find(c => save.results[i + '_' + c] == 1);
      if (PHOTOS.some(q => q.ti == i)) continue;
      PHOTOS.push({ c: TRACKS[i].n + ' - ' + (CLASSES[ci] ? CLASSES[ci].n : '') + ' WIN', ti: i, v: n });
    }
  }
  return PHOTOS;
}
/* an imagined press photo of a stage: the scenery of the stage, your car sideways in it, the crowd and the spray */
function drawRallyPhoto(ti, v) {
  const tr = TRACKS[ti] || TRACKS[0],
    sf = tr.surf,
    R = rng(ti * 13 + v * 7 + 5),
    grey = tr.wx == 'fog' || tr.wx == 'blizzard' || tr.wx == 'storm';
  g.save();
  g.translate(-28, -20);
  g.scale(1.4, 1.4);
  g.beginPath();
  g.rect(0, 0, 40, 25);
  g.clip();
  const summer = sf == 'gravel' || sf == 'tarmac',
    sk = g.createLinearGradient(0, 0, 0, 12);
  sk.addColorStop(0, grey ? '#8e96a0' : sf == 'tarmac' ? '#3c86c8' : summer ? '#6aa6d8' : '#7c9cc8');
  sk.addColorStop(1, grey ? '#c8ccd0' : sf == 'tarmac' ? '#bfe0f0' : summer ? '#d4ecf4' : '#f0d4c0');
  g.fillStyle = sk;
  g.fillRect(0, 0, 40, 25);
  if (sf == 'tarmac') {
    g.fillStyle = '#1e5c96';
    g.fillRect(0, 9.5, 40, 3);
    g.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 6; i++) g.fillRect(R() * 38, 10 + R() * 2, 1.6, 0.25);
    for (let i = 0; i < 7; i++) {
      const hx = i * 6 - 1 + R() * 2,
        hh = 3 + R() * 3;
      g.fillStyle = ['#e8c890', '#d88a6a', '#f0e0c0', '#c8a070'][i % 4];
      g.fillRect(hx, 12.5 - hh, 5, hh);
      g.fillStyle = '#a04a30';
      g.fillRect(hx - 0.3, 12.5 - hh - 0.8, 5.6, 0.8);
      g.fillStyle = '#3a3a44';
      for (let w = 0; w < 2; w++) g.fillRect(hx + 1 + w * 2.2, 12.5 - hh + 1, 0.9, 1);
    }
    g.fillStyle = '#8a8a90';
    g.fillRect(0, 12.5, 40, 12.5);
  } else if (sf == 'ice') {
    g.fillStyle = grey ? '#5a6058' : '#3a4a44';
    for (let i = 0; i < 20; i++) {
      const tx = i * 2.1,
        th = 1.5 + R() * 1.6;
      tri(tx, 9 - th, tx - 1, 9.4, tx + 1, 9.4);
    }
    g.fillStyle = '#dfe8ee';
    g.fillRect(0, 9.3, 40, 1);
    const ic = g.createLinearGradient(0, 10, 0, 25);
    ic.addColorStop(0, '#b4cce0');
    ic.addColorStop(1, '#e4eef6');
    g.fillStyle = ic;
    g.fillRect(0, 10.2, 40, 15);
    g.strokeStyle = 'rgba(255,255,255,.6)';
    g.lineWidth = 0.25;
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.moveTo(R() * 40, 11 + R() * 13);
      g.lineTo(R() * 40, 11 + R() * 13);
      g.stroke();
    }
  } else {
    const tc = summer ? (grey ? '#3e5034' : '#2e5a2a') : grey ? '#4e5650' : '#2a3830';
    g.fillStyle = tc;
    for (let i = 0; i < 18; i++) {
      const tx = i * 2.4 - 1 + R(),
        th = 3 + R() * 4;
      tri(tx, 12 - th, tx - 1.4, 12.5, tx + 1.4, 12.5);
    }
    if (summer) {
      g.fillStyle = '#4a7a34';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.ellipse(R() * 40, 10.5, 1.6, 2.2, 0, 0, TAU);
        g.fill();
      }
    } else {
      g.fillStyle = 'rgba(240,244,248,.8)';
      for (let i = 0; i < 18; i++) {
        const tx = i * 2.4 - 1;
        g.fillRect(tx - 0.6, 9 + R() * 2, 1.2, 0.4);
      }
    }
    g.fillStyle = summer ? '#6a8c3c' : '#eef0f2';
    g.fillRect(0, 12.3, 40, 13);
  }
  /* the road sweeping through the picture */
  g.fillStyle =
    sf == 'tarmac' ? '#5a5c62' : sf == 'gravel' ? '#a8865a' : sf == 'ice' ? 'rgba(150,176,200,.55)' : '#d8d4cc';
  g.beginPath();
  g.moveTo(-2, 25);
  g.quadraticCurveTo(14, 15, 42, 15.5);
  g.lineTo(42, 19.5);
  g.quadraticCurveTo(18, 19, 8, 25);
  g.closePath();
  g.fill();
  if (sf == 'tarmac') {
    g.strokeStyle = '#f0f0f0';
    g.lineWidth = 0.3;
    g.setLineDash([1.2, 1]);
    g.beginPath();
    g.moveTo(3, 25);
    g.quadraticCurveTo(16, 17.2, 42, 17.5);
    g.stroke();
    g.setLineDash([]);
    for (let i = 0; i < 14; i++) {
      g.fillStyle = i % 2 ? '#e8e8e8' : '#c82a2a';
      g.fillRect(i * 3, 14.2, 3, 0.8);
    }
  }
  /* the crowd on the bank */
  for (let i = 0; i < 9; i++) {
    const sx = 24 + i * 1.7 + R() * 0.6,
      sy = 14.4 + R() * 0.6;
    g.fillStyle = ['#2a2e3a', '#8a2a24', '#2a4a7a', '#c8a030', '#3a3a2a'][i % 5];
    g.fillRect(sx, sy - 2.2, 1.1, 2.2);
    g.fillStyle = '#e0c4a8';
    g.fillRect(sx + 0.2, sy - 2.9, 0.7, 0.7);
    if (i % 3 == 0) {
      g.fillStyle = '#2a2a2a';
      g.fillRect(sx + 0.1, sy - 3.1, 0.9, 0.3);
    }
  }
  /* the spray thrown up by the car */
  const cx = 17 + (v % 3) * 2,
    cy = 19.2,
    spr = sf == 'gravel' ? 'rgba(150,120,80,' : sf == 'tarmac' ? 'rgba(200,200,205,' : 'rgba(250,252,255,';
  for (let i = 0; i < 26; i++) {
    const a = R(),
      d = R();
    g.fillStyle = spr + (0.25 + 0.5 * (1 - a)) + ')';
    const px = cx - 6 - a * 12,
      py = cy - 1 - d * 4.5 + a * 1.5,
      r = 0.4 + a * 1.6;
    g.beginPath();
    g.arc(px, py, r, 0, TAU);
    g.fill();
  }
  g.fillStyle = 'rgba(30,30,40,.3)';
  g.beginPath();
  g.ellipse(cx, cy + 1.3, 5, 0.8, 0, 0, TAU);
  g.fill();
  if (garageParts) {
    g.save();
    g.translate(cx, cy - 1.6);
    g.rotate(-0.06);
    drawShowCar(0, 0, 40, [0.45, -0.4, 0.9, 2.6][v % 4], garageParts, 1.2, 0, 0, 0, null, 0);
    g.restore();
  } else {
    g.fillStyle = '#c42a2a';
    g.fillRect(cx - 5, cy - 2.5, 10, 2.5);
    g.fillRect(cx - 3.5, cy - 4.5, 6, 2);
    g.fillStyle = '#121214';
    g.beginPath();
    g.arc(cx - 3, cy, 1.2, 0, TAU);
    g.arc(cx + 3, cy, 1.2, 0, TAU);
    g.fill();
  }
  if ((sf != 'tarmac' && sf != 'gravel') || tr.wx == 'snow' || tr.wx == 'blizzard') {
    g.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 14; i++) g.fillRect(R() * 40, R() * 25, 0.4, 0.4);
  }
  /* the print: grain, warm tint, vignette */
  for (let i = 0; i < 40; i++) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.09)';
    g.fillRect(R() * 40, R() * 25, 0.4, 0.4);
  }
  g.fillStyle = 'rgba(200,160,90,.1)';
  g.fillRect(0, 0, 40, 25);
  const vg = g.createRadialGradient(20, 12.5, 8, 20, 12.5, 24);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(40,28,10,.4)');
  g.fillStyle = vg;
  g.fillRect(0, 0, 40, 25);
  g.restore();
}
function drawRecap(t) {
  drawGarage();
  g.fillStyle = 'rgba(4,6,12,.86)';
  g.fillRect(0, 0, LW, LH);
  const a = q => clamp(q, 0, 1),
    fade = 1 - a((t - RECAP_L + 30) / 30);
  g.globalAlpha = fade;
  g.globalAlpha = fade * a((t - 5) / 25);
  txt('WHAT IT TOOK', LW / 2, 22, '#f0c440', 11, 'center');
  g.globalAlpha = fade;
  const wins = Object.values(save.results || {}).filter(v => v == 1).length,
    ST = [
      ['STAGES DRIVEN', save.raceN || 0],
      ['STAGE WINS', wins],
      ['CARS OWNED', Object.keys(save.owned || {}).length],
      [
        'BEST WORLD RANK',
        (() => {
          const r = TRACKS.map((t, i) => lbMine(i))
            .filter(Boolean)
            .map(m => m.rank);
          return r.length ? '#' + Math.min(...r) : '-';
        })()
      ]
    ];
  ST.forEach(([k, v], i) => {
    const t0 = 40 + i * 45;
    if (t < t0) return;
    g.globalAlpha = fade * a((t - t0) / 20);
    const y = 56 + i * 26;
    txt(k, 18, y, PAL.lab, 6);
    const num = typeof v == 'number' ? Math.round(v * a((t - t0) / 50)) : v;
    txt('' + num, 18, y + 12, i == 3 ? PAL.grn : PAL.txt, 11);
  });
  g.globalAlpha = fade;
  const C = recapCards(),
    slots = [
      [150, 58],
      [214, 50],
      [278, 60],
      [166, 116],
      [232, 112],
      [290, 122],
      [198, 84],
      [258, 92]
    ];
  C.forEach((p, i) => {
    const t0 = 60 + i * 55;
    if (t < t0) return;
    const R = rng(i * 31 + 7),
      dr = 1 - Math.pow(1 - a((t - t0) / 26), 3),
      [sx, sy] = slots[i % slots.length],
      x = sx,
      y = sy - (1 - dr) * 60,
      rot = (R() - 0.5) * 0.36;
    g.save();
    g.translate(x, y);
    g.rotate(rot * dr + (1 - dr) * 0.6);
    g.globalAlpha = fade * a((t - t0) / 10);
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fillRect(-29, -21, 62, 50);
    g.fillStyle = '#f2efe6';
    g.fillRect(-31, -23, 62, 50);
    if (p.img && p.img.complete && p.img.naturalWidth) g.drawImage(p.img, -28, -20, 56, 35);
    else if (p.ti != null) drawRallyPhoto(p.ti, p.v);
    else {
      g.fillStyle = '#3a4050';
      g.fillRect(-28, -20, 56, 35);
    }
    const cp = p.c.split(' - ');
    txt(cp[0], 0, 20, '#2a2a34', 4.4, 'center', 0);
    if (cp[1]) txt(cp[1], 0, 25, '#7a4030', 3.8, 'center', 0);
    g.restore();
  });
  g.globalAlpha = 1;
  if (t > RECAP_L - 120 && (fr >> 4) & 1) txt('PRESS ENTER', LW / 2, 192, PAL.lab, 5.5, 'center');
  hot(0, 0, LW, LH, { click: () => SCREENS.crown.key('enter') });
}
function drawCrown() {
  if (++crownT <= RECAP_L) {
    drawRecap(crownT);
    return;
  }
  const t = crownT - RECAP_L,
    ez = q => {
      q = clamp(q, 0, 1);
      return q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
    },
    big = { x: 85, y: 30, w: 150, h: 117 },
    wall = REC_BOARD;
  drawGarage();
  const mv = ez((t - 300) / 80),
    dk = Math.min(1, t / 30) * (1 - mv) * 0.82;
  g.fillStyle = 'rgba(4,6,12,' + dk.toFixed(3) + ')';
  g.fillRect(0, 0, LW, LH);
  if (t > 30 && mv < 1) {
    g.fillStyle = 'rgba(255,226,160,' + (0.1 * Math.min(1, (t - 30) / 30) * (1 - mv)).toFixed(3) + ')';
    g.beginPath();
    g.moveTo(140, 0);
    g.lineTo(180, 0);
    g.lineTo(250, 170);
    g.lineTo(70, 170);
    g.closePath();
    g.fill();
  }
  const r = {
    x: big.x + (wall.x - big.x) * mv,
    y: big.y + (wall.y - big.y) * mv,
    w: big.w + (wall.w - big.w) * mv,
    h: big.h + (wall.h - big.h) * mv
  };
  if (t > 30) {
    g.globalAlpha = Math.min(1, (t - 30) / 30);
    drawRecBoard(r, true);
    g.globalAlpha = 1;
  }
  /* the crown drops onto the frame, then fades as the photo goes up on the wall */
  if (t > 60) {
    const land = ez((t - 60) / 80),
      ca = 1 - ez((t - 300) / 30);
    if (ca > 0) {
      g.globalAlpha = ca;
      drawCrownIcon(r.x + r.w / 2, r.y + 2 - (1 - land) * 70, r.w * 0.24);
      g.globalAlpha = 1;
    }
  }
  if (t == 140) {
    sfxFanfare();
    const R = rng(7);
    for (let i = 0; i < 140; i++)
      CONF.push({
        x: R() * LW,
        y: -R() * 80,
        vx: (R() - 0.5) * 0.6,
        vy: 0.5 + R() * 0.9,
        a: R() * 6,
        c: ['#f0c440', '#e04040', '#ffffff', '#3a7ad8', '#50b050'][(R() * 5) | 0]
      });
  }
  if (t >= 140 && t < 150) {
    g.fillStyle = 'rgba(255,240,200,' + (((150 - t) / 10) * 0.5).toFixed(2) + ')';
    g.fillRect(0, 0, LW, LH);
  }
  for (const p of CONF) {
    p.x += p.vx + Math.sin(fr * 0.05 + p.a) * 0.3;
    p.y += p.vy;
    p.a += 0.15;
    g.fillStyle = p.c;
    g.fillRect(p.x, p.y, 1.6, Math.abs(Math.sin(p.a)) * 1.6 + 0.4);
  }
  CONF = CONF.filter(p => p.y < LH + 4);
  const ta = 1 - ez((t - 300) / 30);
  if (t > 140 && ta > 0) {
    g.globalAlpha = ta;
    const T_ = 'THE FLYING FINN',
      n = Math.min(T_.length, Math.floor((t - 140) / 5));
    txt(T_.slice(0, n), LW / 2, 168, '#f0c440', 14, 'center');
    if (t > 230) txt('EVERY GOLD TROPHY IN THE CABINET', LW / 2, 181, '#e4eaf4', 6.5, 'center');
    g.globalAlpha = 1;
  }
  if (t > 385) {
    panel(60, 150, 200, 30, null);
    txt(
      crownPrev
        ? 'PREVIEW - THE TITLE IS EARNED ON THE ROAD'
        : crownAgain
          ? 'THE DAY YOU BECAME THE FLYING FINN'
          : 'YOUR OWN POSTER IS ON THE GARAGE WALL',
      LW / 2,
      162,
      PAL.warm,
      6.5,
      'center'
    );
    if ((fr >> 4) & 1) txt('PRESS ENTER', LW / 2, 174, PAL.lab, 6, 'center');
  }
  hot(0, 0, LW, LH, { click: () => SCREENS.crown.key('enter') });
}

/* ---------- notebook ---------- */
/* ---------- HOT STUFF: a computer magazine on top of the trophy cabinet that takes the game apart ---------- */
let magPage = 0;
const MAG = { files: null },
  MAG_N = 5;
/* the game's own files, counted when this version was made (refresh with the line counter before a release): [name, lines, bytes] */
const MAG_FILES = [
  /*MAGSTATS*/ ['index.html', 236, 20807],
  ['core.js', 191, 6508],
  ['data.js', 2467, 82848],
  ['world.js', 5018, 166042],
  ['physics.js', 2666, 96088],
  ['screens.js', 10592, 331694],
  ['online.js', 1128, 34494],
  ['main.js', 5839, 152943],
  ['favicon.svg', 24, 1171]
];
function magLoad() {
  if (!MAG.files) MAG.files = MAG_FILES.map(([n, l, b]) => ({ n, l, b }));
  if (typeof lbStats == 'function') lbStats();
}
const kb = b => (b / 1024).toFixed(0) + ' KB',
  INKM = '#24242c',
  GREYM = '#6a6458',
  REDM = '#c01810';
/* an open magazine: two printed pages side by side, the fold down the middle, the other pages' edges at the sides */
function magSpread() {
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(16, 190, 292, 3);
  g.fillRect(306, 15, 3, 176);
  g.fillStyle = '#e4ddca';
  g.fillRect(12, 13, 2, 177);
  g.fillRect(306, 13, 2, 177);
  g.fillStyle = '#f5f1e6';
  g.fillRect(14, 12, 292, 178);
  g.fillStyle = 'rgba(60,40,10,.05)';
  for (let i = 0; i < 260; i++) g.fillRect(14 + ((i * 97) % 292), 12 + ((i * 61) % 178), 1, 1);
  /* the fold: the paper curves down into the binding */ const gr = g.createLinearGradient(142, 0, 178, 0);
  gr.addColorStop(0, 'rgba(60,40,10,0)');
  gr.addColorStop(0.42, 'rgba(60,40,10,.1)');
  gr.addColorStop(0.5, 'rgba(30,20,5,.34)');
  gr.addColorStop(0.58, 'rgba(60,40,10,.1)');
  gr.addColorStop(1, 'rgba(60,40,10,0)');
  g.fillStyle = gr;
  g.fillRect(142, 12, 36, 178);
  g.fillStyle = 'rgba(30,20,5,.4)';
  g.fillRect(159.7, 12, 0.6, 178);
}
/* a spread's running heads and page numbers, and the headline on the left-hand page */
function magTop(sec, head, by, n) {
  txt('HOT STUFF  12/96', 24, 20, REDM, 5, 'left', 0);
  const w = sec.length * 3 + 8;
  g.fillStyle = REDM;
  g.fillRect(286 - w, 14, w, 8);
  txt(sec, 282, 20.5, '#fff', 5, 'right', 0);
  g.fillStyle = INKM;
  g.fillRect(24, 24, 126, 0.6);
  g.fillRect(172, 24, 126, 0.6);
  txt(head, 24, 36, INKM, 9, 'left', 0);
  txt(by, 24, 43, GREYM, 4.6, 'left', 0);
  g.fillStyle = REDM;
  g.fillRect(24, 46, 36, 1.2);
  g.fillStyle = INKM;
  g.fillRect(24, 180, 126, 0.4);
  g.fillRect(172, 180, 126, 0.4);
  txt('' + n, 24, 186.5, INKM, 5, 'left', 0);
  txt('' + (n + 1), 298, 186.5, INKM, 5, 'right', 0);
  txt('HOT STUFF', 150, 186.5, GREYM, 4.2, 'right', 0);
  txt('THE COMPUTER MAGAZINE', 172, 186.5, GREYM, 4.2, 'left', 0);
}
/* body text with a big red first letter */
function magDrop(s, x, y, w) {
  txt(s[0], x, y + 8, REDM, 13, 'left', 0);
  return para(s.slice(1), x + 10, y, w - 10, INKM, 5.4, 4.6);
}
function magSub(t, x, y) {
  txt(t, x, y, REDM, 6.2, 'left', 0);
}
function magCap(t, x, y, w) {
  return para(t, x, y, w, GREYM, 5, 4.2);
}
/* a small advert in a box */
function magAd(x, y, w, h, L, col) {
  g.fillStyle = col || '#fff6d0';
  g.fillRect(x, y, w, h);
  g.strokeStyle = INKM;
  g.lineWidth = 0.6;
  g.setLineDash([2, 1.5]);
  g.strokeRect(x + 0.3, y + 0.3, w - 0.6, h - 0.6);
  g.setLineDash([]);
  L.forEach(([t, sz, c], i) =>
    txt(t, x + w / 2, y + 8 + L.slice(0, i).reduce((a, q) => a + q[1] + 2.5, 0), c || INKM, sz, 'center', 0)
  );
  txt('ADVERTISEMENT', x + w - 2, y + h - 2, GREYM, 3.6, 'right', 0);
}
function box(x, y, w, h, t, col) {
  g.fillStyle = col || '#ffe9a0';
  g.fillRect(x, y, w, h);
  g.strokeStyle = INKM;
  g.lineWidth = 0.8;
  g.strokeRect(x + 0.4, y + 0.4, w - 0.8, h - 0.8);
  const L = t.split('|');
  L.forEach((s, i) => txt(s, x + w / 2, y + h / 2 + 2.2 + (i - (L.length - 1) / 2) * 6.4, INKM, 5.2, 'center', 0));
}
function arrow(x0, y0, x1, y1, col) {
  g.strokeStyle = col || REDM;
  g.fillStyle = col || REDM;
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - 4 * Math.cos(a - 0.45), y1 - 4 * Math.sin(a - 0.45));
  g.lineTo(x1 - 4 * Math.cos(a + 0.45), y1 - 4 * Math.sin(a + 0.45));
  g.closePath();
  g.fill();
}
function axesM(x, y, w, h) {
  g.strokeStyle = '#5a5a64';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y + h);
  g.lineTo(x + w, y + h);
  g.stroke();
}
/* a 3.5" and a 5.25" floppy disk */
function floppy35(x, y, s) {
  g.fillStyle = '#2a2a34';
  g.fillRect(x, y, s, s);
  g.fillStyle = '#b8bcc8';
  g.fillRect(x + s * 0.25, y, s * 0.5, s * 0.32);
  g.fillStyle = '#2a2a34';
  g.fillRect(x + s * 0.52, y + s * 0.05, s * 0.12, s * 0.22);
  g.fillStyle = '#f4f0e0';
  g.fillRect(x + s * 0.15, y + s * 0.45, s * 0.7, s * 0.5);
  g.fillStyle = REDM;
  g.fillRect(x + s * 0.15, y + s * 0.45, s * 0.7, s * 0.1);
}
function floppy525(x, y, s) {
  g.fillStyle = '#18181e';
  g.fillRect(x, y, s, s);
  g.fillStyle = '#f4f0e0';
  g.beginPath();
  g.arc(x + s / 2, y + s / 2, s * 0.16, 0, TAU);
  g.fill();
  g.fillStyle = '#18181e';
  g.beginPath();
  g.arc(x + s / 2, y + s / 2, s * 0.08, 0, TAU);
  g.fill();
  g.fillStyle = '#6a6a70';
  g.fillRect(x + s * 0.44, y + s * 0.66, s * 0.12, s * 0.3);
  g.fillStyle = '#f4f0e0';
  g.fillRect(x + s * 0.1, y + s * 0.06, s * 0.5, s * 0.16);
}
/* the front cover, a single page */
function magCover() {
  const X = 86,
    W = 148;
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(X + 2, 190, W, 3);
  g.fillRect(X + W, 14, 3, 177);
  const gr = g.createLinearGradient(0, 12, 0, 190);
  gr.addColorStop(0, '#d83020');
  gr.addColorStop(1, '#701008');
  g.fillStyle = gr;
  g.fillRect(X, 12, W, 178);
  g.fillStyle = 'rgba(0,0,0,.18)';
  g.fillRect(X, 12, 2, 178);
  txt('ISSUE 12 / DEC 1996 - 29 MK', X + 6, 20, '#ffe0a0', 4.6, 'left', 0);
  txt('HOT STUFF', 161, 44, '#400800', 22, 'center', 0);
  txt('HOT STUFF', 160, 43, '#ffd020', 22, 'center', 0);
  txt('THE COMPUTER MAGAZINE FOR THE REST OF US', 160, 51, '#ffe0a0', 3.9, 'center', 0);
  /* the cover picture: a pair of glasses built out of bits, ones and zeros along the frames, a few loose bits still flying in */ magBitGlasses();
  g.save();
  g.translate(X + 6, 60);
  g.rotate(-0.08);
  g.fillStyle = '#ffd020';
  g.fillRect(0, 0, 66, 26);
  txt('EXCLUSIVE!', 33, 9, REDM, 6, 'center', 0);
  txt('SISU RALLY', 33, 17, INKM, 6, 'center', 0);
  txt('TAKEN APART', 33, 24, INKM, 5, 'center', 0);
  g.restore();
  /* a starburst */ g.fillStyle = '#ffe040';
  g.beginPath();
  for (let i = 0; i < 24; i++) {
    const r = i % 2 ? 13 : 18,
      a = (i / 24) * TAU + 0.1;
    g.lineTo(212 + Math.cos(a) * r, 74 + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  txt('FITS ON', 212, 73, REDM, 4.6, 'center', 0);
  txt('A FLOPPY?', 212, 79, REDM, 4.6, 'center', 0);
  for (const [i, t] of [
    'HOW BIG IS IT? WE COUNTED!',
    'HOW 3D WORKS ON 320 X 200',
    PD.length + ' SONGS AND ONLY TWO MP3S',
    'BIG AIR: HOW JUMPS WORK'
  ].entries())
    txt('> ' + t, X + 6, 146 + i * 7.5, '#fff', 4.6, 'left', 0);
  /* the barcode */ g.fillStyle = '#fff';
  g.fillRect(X + W - 30, 168, 24, 17);
  g.fillStyle = '#000';
  for (let i = 0; i < 20; i++) if ((i * 7) % 5 < 3) g.fillRect(X + W - 28 + i, 170, i % 3 ? 0.6 : 1.2, 10);
  txt('6 418 1996', X + W - 18, 183.5, '#000', 3, 'center', 0);
}
function magBitGlasses() {
  const R = rng(1996),
    bit = (x, y, a, c) => {
      g.globalAlpha = a;
      txt(R() < 0.5 ? '1' : '0', x, y + 1.3, c, 3.6, 'center', 0);
      g.globalAlpha = 1;
    };
  /* a rounded lens frame traced with bits */ const lens = (cx, cy, w, h, r) => {
    const P = [];
    const L = 2 * (w + h - 4 * r) + TAU * r;
    for (let d = 0; d < L; d += 3.4) {
      let t = d,
        x,
        y;
      const sw = w - 2 * r,
        sh = h - 2 * r;
      if (t < sw) {
        x = cx - sw / 2 + t;
        y = cy - h / 2;
      } else if ((t -= sw) < (Math.PI * r) / 2) {
        const a = -Math.PI / 2 + t / r;
        x = cx + sw / 2 + Math.cos(a) * r;
        y = cy - sh / 2 + Math.sin(a) * r;
      } else if ((t -= (Math.PI * r) / 2) < sh) {
        x = cx + w / 2;
        y = cy - sh / 2 + t;
      } else if ((t -= sh) < (Math.PI * r) / 2) {
        const a = t / r;
        x = cx + sw / 2 + Math.cos(a) * r;
        y = cy + sh / 2 + Math.sin(a) * r;
      } else if ((t -= (Math.PI * r) / 2) < sw) {
        x = cx + sw / 2 - t;
        y = cy + h / 2;
      } else if ((t -= sw) < (Math.PI * r) / 2) {
        const a = Math.PI / 2 + t / r;
        x = cx - sw / 2 + Math.cos(a) * r;
        y = cy + sh / 2 + Math.sin(a) * r;
      } else if ((t -= (Math.PI * r) / 2) < sh) {
        x = cx - w / 2;
        y = cy + sh / 2 - t;
      } else {
        t -= sh;
        const a = Math.PI + t / r;
        x = cx - sw / 2 + Math.cos(a) * r;
        y = cy - sh / 2 + Math.sin(a) * r;
      }
      P.push([x, y]);
    }
    return P;
  };
  const LY = 114;
  for (const cx of [136, 184]) {
    g.fillStyle = 'rgba(140,210,255,.16)';
    g.beginPath();
    g.ellipse(cx, LY, 19, 12, 0, 0, TAU);
    g.fill();
    /* the glass: faint bits inside, a glint */ for (let y = LY - 9; y <= LY + 9; y += 4.2)
      for (let x = cx - 16; x <= cx + 16; x += 4.2)
        if (((x - cx) / 18) ** 2 + ((y - LY) / 12) ** 2 < 0.8 && R() < 0.55) bit(x, y, 0.3, '#bfe8ff');
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx - 12, LY - 5);
    g.lineTo(cx - 6, LY - 9);
    g.stroke();
    for (const [x, y] of lens(cx, LY, 44, 30, 9)) bit(x, y, 1, '#ffd020');
  }
  /* the bridge and the arms */ for (let a = 0; a <= 1; a += 0.25)
    bit(156 + a * 8, LY - 9 - Math.sin(a * Math.PI) * 3, 1, '#ffd020');
  for (let i = 0; i < 5; i++) {
    bit(113 - i * 3.4, LY - 12 - i * 1.6, 1, '#ffd020');
    bit(207 + i * 3.4, LY - 12 - i * 1.6, 1, '#ffd020');
  }
  /* loose bits flying in from the right, still being put together */ for (let i = 0; i < 14; i++) {
    const k = i / 14;
    bit(216 - k * 30 + R() * 24, 96 + R() * 44, 0.25 + 0.6 * (1 - k), '#ffe890');
  }
}
/* pages 2-3: how big the game is, and who plays it */
function magNumbers() {
  magSpread();
  magTop('BY THE NUMBERS', 'HOW BIG IS SISU RALLY?', 'WE TOOK A RULER TO IT. BY TIMO TEKNO', 2);
  const F = MAG.files || [],
    st = typeof lbStats == 'function' ? lbStats() : null,
    L = F.reduce((a, f) => a + f.l, 0),
    Bt = F.reduce((a, f) => a + f.b, 0),
    fl = 1474560,
    le = 368640;
  magDrop(
    'ROADS, CARS, WEATHER AND THE SYNTH MUSIC LOAD IN ONE GO. LEAVE OUT THE TWO RECORDED SONGS: HOW MUCH IS THERE?',
    24,
    54,
    126
  );
  /* two big numbers */ for (const [i, [v, l]] of [
    [bigN(L), 'LINES OF CODE'],
    [kb(Bt), 'WITHOUT RECORDINGS']
  ].entries()) {
    const x = 24 + i * 66;
    g.fillStyle = '#fff';
    g.fillRect(x, 76, 60, 28);
    g.strokeStyle = INKM;
    g.lineWidth = 0.6;
    g.strokeRect(x + 0.3, 76.3, 59.4, 27.4);
    txt(v, x + 30, 92, REDM, 11, 'center', 0);
    txt(l, x + 30, 100, GREYM, 4.4, 'center', 0);
  }
  /* the disks */ floppy35(24, 112, 20);
  txt('3.5" FLOPPY, 1.44 MB', 50, 119, INKM, 5.2, 'left', 0);
  txt(
    Bt <= fl ? 'FITS ON ONE! ' + Math.round((Bt / fl) * 100) + '% FULL' : Math.ceil(Bt / fl) + ' DISKS',
    50,
    126,
    Bt <= fl ? '#2a8a3a' : REDM,
    5.2,
    'left',
    0
  );
  const n5 = Math.ceil(Bt / le);
  for (let i = 0; i < Math.min(n5, 4); i++) floppy525(24 + i * 6, 138 + i * 2, 18);
  txt('5.25" FLOPPY, 360 KB', 58, 145, INKM, 5.2, 'left', 0);
  txt(n5 + (n5 == 1 ? ' DISK' : ' DISKS'), 58, 152, REDM, 5.2, 'left', 0);
  txt('28.8K MODEM: ' + Math.ceil((Bt * 10) / 28800 / 60) + ' MIN TO DOWNLOAD', 24, 168, INKM, 4.8, 'left', 0);
  txt('C-CASSETTE: ' + Math.ceil((Bt * 10) / 1200 / 60) + ' MIN TO LOAD', 24, 175, INKM, 4.8, 'left', 0);
  /* the right-hand page: the drivers */ g.fillStyle = '#e8e0cc';
  g.fillRect(172, 32, 126, 64);
  magSub('THE DRIVERS', 176, 40);
  let y = 50;
  const row = (k, v, c) => {
    txt(k, 176, y, GREYM, 5, 'left', 0);
    txt(v, 294, y, c || INKM, 6, 'right', 0);
    y += 10;
  };
  if (st) {
    row('PLAYERS EVER', bigN(st.players));
    row('MOST ONLINE AT ONCE', bigN(Math.max(st.peak || 0, st.online)));
    row('ONLINE RIGHT NOW', bigN(Math.max(1, st.online)), '#2a8a3a');
    row('RUNS DRIVEN', bigN(st.runs));
  } else row(LB.off ? 'THE LEADERBOARD IS OFFLINE' : 'ASKING THE SERVER...', '');
  /* a pull quote */ txt('"', 174, 118, REDM, 16, 'left', 0);
  para('FASTER THAN A 486 HAS ANY RIGHT TO BE.', 186, 110, 108, REDM, 6.6, 6.2);
  magAd(172, 140, 126, 36, [
    ["KAAPPINEN'S AUTOPARTS", 6, REDM],
    ['WINTER TYRES FROM 199 MK!', 5],
    ['CALL 9-876 543 - OPEN SATURDAYS', 4.4, GREYM]
  ]);
}
/* pages 4-5: how a picture gets onto the screen */
function magFrame() {
  magSpread();
  magTop('HOW IT WORKS', 'HOW A FRAME IS DRAWN', '60 TIMES A SECOND. BY PIRKKO PIKSELI', 4);
  const S = [
    ['WORLD', '#cfe6c0'],
    ['CAMERA', '#ffe9a0'],
    ['SORT', '#ffd0b0'],
    ['PAINT', '#c8d8ff'],
    ['HUD', '#e8c8f0']
  ];
  S.forEach(([t, c], i) => {
    const x = 24 + (i % 3) * 45,
      y = 54 + ((i / 3) | 0) * 20;
    box(x, y, 36, 14, t, c);
    if (i % 3 < 2 && i < 4) arrow(x + 36, y + 7, x + 44, y + 7);
  });
  arrow(114, 68, 72, 74);
  /* perspective: an eye, a screen and a tree; far things come out small */
  magSub('PERSPECTIVE', 24, 104);
  const ex = 30,
    ey = 140;
  g.fillStyle = INKM;
  g.beginPath();
  g.ellipse(ex, ey, 5, 3, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(ex + 1.5, ey, 1.3, 0, TAU);
  g.fill();
  g.strokeStyle = '#2a6ab0';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(60, 110);
  g.lineTo(60, 146);
  g.stroke();
  txt('SCREEN', 60, 108, '#2a6ab0', 4.4, 'center', 0);
  const tree = (x, h) => {
    g.fillStyle = '#6a4a2a';
    g.fillRect(x - 1, ey - 2, 2, 6);
    g.fillStyle = '#2a7a3a';
    g.beginPath();
    g.moveTo(x, ey - h);
    g.lineTo(x - h * 0.35, ey);
    g.lineTo(x + h * 0.35, ey);
    g.closePath();
    g.fill();
  };
  tree(92, 24);
  tree(136, 24);
  g.strokeStyle = 'rgba(192,24,16,.6)';
  g.lineWidth = 0.6;
  g.setLineDash([2, 2]);
  for (const x of [92, 136]) {
    g.beginPath();
    g.moveTo(ex + 4, ey);
    g.lineTo(x, ey - 24);
    g.stroke();
  }
  g.setLineDash([]);
  const s1 = ((60 - ex) / (92 - ex)) * 24,
    s2 = ((60 - ex) / (136 - ex)) * 24;
  g.fillStyle = REDM;
  g.fillRect(58, ey - s1, 4, s1);
  g.fillStyle = '#e08020';
  g.fillRect(62, ey - s2, 4, s2);
  magCap(
    'PICTURE 1. TWO TREES OF THE SAME SIZE. THE FAR ONE COMES OUT SMALLER: SIZE X FOCUS / DISTANCE.',
    24,
    156,
    126
  );
  /* the right-hand page: the painter's algorithm */
  magSub("THE PAINTER'S TRICK", 172, 36);
  const P = [
    ['#9ab0d0', '1. SKY AND HILLS', 174, 42, 122, 28],
    ['#6a9a5a', '2. FAR FIELD', 184, 60, 102, 22],
    ['#c8a060', '3. ROAD', 200, 74, 70, 22],
    ['#d83020', '4. YOUR CAR', 216, 88, 38, 12]
  ];
  P.forEach(([c, t, x, y, w, h]) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
    g.strokeStyle = INKM;
    g.lineWidth = 0.5;
    g.strokeRect(x + 0.25, y + 0.25, w - 0.5, h - 0.5);
    txt(t, x + 2, y + 6, '#1a1a20', 4.4, 'left', 0);
  });
  magCap(
    'PICTURE 2. FAR THINGS ARE PAINTED FIRST AND NEAR ONES ON TOP OF THEM, SO NO Z-BUFFER IS NEEDED.',
    172,
    110,
    126
  );
  magAd(
    172,
    140,
    126,
    36,
    [
      ['PIKSELI COMPUTERS', 6, '#2a4ab0'],
      ['486 DX2 66 MHZ - 8 MB RAM', 5],
      ['NOW WITH A CD-ROM DRIVE!', 4.4, GREYM]
    ],
    '#e8f0ff'
  );
}
/* pages 6-7: the physics and the radio */
function magGuts() {
  magSpread();
  magTop('UNDER THE BONNET', 'WHY YOUR CAR SLIDES', 'AND A RADIO WITH TWO RECORDS. BY VEIKKO VOIMA', 6);
  /* the grip circle: a tyre can brake, accelerate or corner, but the total stays inside the circle */
  magSub('THE GRIP CIRCLE', 24, 56);
  const cx = 60,
    cy = 96;
  g.strokeStyle = INKM;
  g.lineWidth = 1;
  g.beginPath();
  g.arc(cx, cy, 24, 0, TAU);
  g.stroke();
  g.strokeStyle = '#c8c0b0';
  g.lineWidth = 0.5;
  g.beginPath();
  g.moveTo(cx - 28, cy);
  g.lineTo(cx + 28, cy);
  g.moveTo(cx, cy - 28);
  g.lineTo(cx, cy + 28);
  g.stroke();
  arrow(cx, cy, cx + Math.cos(-0.9) * 22, cy + Math.sin(-0.9) * 22);
  txt('GAS', cx, cy - 30, GREYM, 4.4, 'center', 0);
  txt('BRAKE', cx, cy + 34, GREYM, 4.4, 'center', 0);
  txt('TURN', cx + 30, cy + 1.5, GREYM, 4.4, 'left', 0);
  magCap('BRAKE HARD AND THERE IS NO GRIP LEFT FOR TURNING. THAT IS WHY YOU SLIDE STRAIGHT ON.', 24, 138, 126);
  /* big air */ magSub('BIG AIR', 24, 158);
  para(
    'OFF A REAL JUMP THE CAR LEAVES AT THE ANGLE OF THE RAMP AND FLIES. A POTHOLE NEVER THROWS IT.',
    24,
    164,
    126,
    INKM,
    4.8,
    4.2
  );
  /* the right-hand page: a car from above with the forces on it */
  magSub('FORCES ON THE CAR', 172, 36);
  g.save();
  g.translate(206, 70);
  g.rotate(-0.35);
  g.fillStyle = '#2a6ab0';
  g.fillRect(-10, -20, 20, 40);
  g.fillStyle = '#9ac0ff';
  g.fillRect(-7, -12, 14, 7);
  g.fillStyle = '#101018';
  for (const [x, y] of [
    [-12, -14],
    [10, -14],
    [-12, 9],
    [10, 9]
  ])
    g.fillRect(x, y, 3, 7);
  arrow(-11, -10, -26, -10, REDM);
  arrow(-11, 13, -24, 13, REDM);
  arrow(0, -22, 0, -36, '#2a8a3a');
  g.restore();
  txt('TYRES PUSH', 172, 98, REDM, 4.4, 'left', 0);
  txt('ENGINE', 214, 44, '#2a8a3a', 4.4, 'left', 0);
  magCap('THE TYRES HOLD THE CAR IN THE CORNER. ASK TOO MUCH AND THEY LET GO.', 236, 60, 62);
  /* the radio: made by the computer as you play */
  g.fillStyle = '#e8e0cc';
  g.fillRect(172, 106, 126, 70);
  magSub('TWO MP3S!', 176, 114);
  /* a little keyboard */ for (let i = 0; i < 8; i++) {
    g.fillStyle = '#fff';
    g.fillRect(238 + i * 7, 108, 6.4, 14);
  }
  g.fillStyle = INKM;
  for (const i of [0, 1, 3, 4, 5]) g.fillRect(242.5 + i * 7, 108, 3.8, 8);
  para(
    'THE TWO LYREBIRD SONGS ARE RECORDINGS. THE OTHER ' +
      PD.filter(S => S.own != 'track').length +
      ' SONGS ON PASIRADIO ARE PLAYED NOTE BY NOTE AS YOU LISTEN: OSCILLATORS, FILTERS AND NOISE. EVEN PASI IS A SYNTH. THE TUNES ARE OLD ENOUGH TO BE FREE: BACH, MOZART, GRIEG AND FRIENDS.',
    176,
    128,
    118,
    INKM,
    5.2,
    4.4
  );
  /* little waveform */ g.strokeStyle = '#2a6ab0';
  g.lineWidth = 0.8;
  g.beginPath();
  for (let i = 0; i < 60; i++) {
    const x = 236 + i,
      y = 168 + Math.sin(i * 0.5) * 4 * Math.sin(i * 0.06);
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
}
/* pages 8-9: how the game keeps its frame rate */
function magFast() {
  magSpread();
  magTop('TIPS', 'HOW IT STAYS FAST', '3 TRICKS FOR MORE FPS. BY TIMO TEKNO', 8);
  /* level of detail: small squares near the car, 2x2 blocks far away */
  magSub('1. BIG BLOCKS FAR AWAY', 24, 56);
  for (let r = 0; r < 6; r++) {
    const near = r >= 3,
      y = 60 + r * 8,
      sz = near ? 4 : 8;
    for (let c = 0; c < (near ? 28 : 14); c++) {
      g.fillStyle = (r + c) % 2 ? '#7aa86a' : '#5a8a4a';
      g.fillRect(24 + c * sz, y, sz, near ? 4 : 8);
      if (near) {
        g.fillStyle = (r + c + 1) % 2 ? '#7aa86a' : '#5a8a4a';
        g.fillRect(24 + c * sz, y + 4, sz, 4);
      }
    }
  }
  g.fillStyle = '#d83020';
  g.fillRect(76, 102, 8, 6);
  magCap(
    'FAR GROUND IS DRAWN IN BLOCKS FOUR TIMES BIGGER: A QUARTER OF THE WORK WHERE IT IS SMALL ON THE SCREEN ANYWAY.',
    24,
    116,
    126
  );
  /* the automatic detail: frame rate and detail on one chart */
  txt('PICTURE 2. FRAME RATE AND DETAIL', 24, 140, GREYM, 4.4, 'left', 0);
  axesM(24, 144, 100, 30);
  g.lineWidth = 1;
  g.strokeStyle = '#2a6ab0';
  g.beginPath();
  for (let i = 0; i <= 50; i++) {
    const x = 24 + i * 2,
      f = i < 16 ? 60 : i < 22 ? 60 - (i - 16) * 5 : i < 34 ? 30 + (i - 22) * 2.5 : 60,
      y = 174 - f * 0.45;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
  g.strokeStyle = REDM;
  g.beginPath();
  for (let i = 0; i <= 50; i++) {
    const x = 24 + i * 2,
      d = i < 18 ? 1 : i < 26 ? 1 - (i - 18) * 0.06 : i < 40 ? 0.52 + (i - 26) * 0.034 : 1,
      y = 174 - d * 27;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
  txt('FPS', 128, 152, '#2a6ab0', 4.4, 'left', 0);
  txt('DETAIL', 128, 160, REDM, 4.4, 'left', 0);
  /* the right-hand page */
  magSub('2. AUTOMATIC DETAIL', 172, 36);
  para(
    'WHEN THE FRAME RATE DROPS, THE GAME QUIETLY PULLS THE DETAIL IN, AND LETS IT OUT AGAIN WHEN THERE IS TIME TO SPARE. YOU KEEP DRIVING SMOOTHLY.',
    172,
    43,
    126,
    INKM,
    5.4,
    4.6
  );
  magSub('3. FEW PIXELS', 172, 80);
  g.strokeStyle = INKM;
  g.lineWidth = 0.6;
  g.strokeRect(172.3, 84.3, 64, 36);
  g.fillStyle = REDM;
  g.fillRect(172, 109, 11, 11);
  txt('320X200', 177.5, 116, '#fff', 2.6, 'center', 0);
  txt('FULL HD', 204, 100, GREYM, 4.4, 'center', 0);
  para('320 X 200 IS 64 000 PIXELS. FULL HD HAS 32 TIMES MORE TO PAINT, EVERY FRAME.', 242, 88, 56, INKM, 5.2, 4.4);
  magAd(
    172,
    140,
    126,
    36,
    [
      ['ROUTA WINTER TYRES', 6, '#2a4ab0'],
      ['GRIP WHEN IT MATTERS.', 5],
      ['AT ALL GOOD GARAGES', 4.4, GREYM]
    ],
    '#e8f0ff'
  );
}
/* the magazine on top of the trophy cabinet: only its red edge and a dog-eared corner show */
/* the radio blowing up: a flash, sparks, soot and smoke that rises for ten seconds */
let radBoom = -9999,
  radClk = [];
function drawRadioBoom() {
  const a = fr - radBoom;
  if (a > 600) return;
  const x = 298,
    y = 96;
  g.fillStyle = 'rgba(16,12,10,' + (0.6 * (1 - a / 600)).toFixed(3) + ')';
  g.fillRect(289, 90, 18, 12);
  if (a < 14) {
    const k = 1 - a / 14;
    g.fillStyle = 'rgba(255,200,90,' + k.toFixed(3) + ')';
    g.beginPath();
    g.arc(x, y, 4 + a * 1.6, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,255,220,' + k.toFixed(3) + ')';
    g.beginPath();
    g.arc(x, y, 2 + a * 0.6, 0, TAU);
    g.fill();
  }
  if (a < 50) {
    const R = rng(radBoom | 0);
    for (let i = 0; i < 16; i++) {
      const an = -Math.PI * R(),
        sp = 0.8 + R() * 1.6,
        px = x + Math.cos(an) * sp * a,
        py = y + Math.sin(an) * sp * a + 0.02 * a * a;
      g.fillStyle = i % 3 ? '#ffd060' : '#ff7030';
      g.fillRect(px, py, 0.9, 0.9);
    }
  }
  for (let i = 0; i < 7; i++) {
    const ph = (a * 0.5 + i * 13) % 90,
      al = (1 - ph / 90) * Math.min(1, (600 - a) / 120) * 0.5;
    if (al <= 0) continue;
    g.fillStyle = 'rgba(70,70,76,' + al.toFixed(3) + ')';
    g.beginPath();
    g.arc(x - 3 + (i % 3) * 3 + Math.sin(ph * 0.1 + i) * 2, y - 4 - ph * 0.6, 2 + ph * 0.07, 0, TAU);
    g.fill();
  }
}
function drawMagTop() {
  g.fillStyle = '#8a1208';
  g.fillRect(203, 42.2, 17, 1.9);
  g.fillStyle = '#d83020';
  g.fillRect(203, 41.6, 17, 1);
  g.fillStyle = '#ffd020';
  g.fillRect(205, 41.6, 5, 0.7);
  g.fillStyle = '#f4f0e0';
  g.fillRect(203.5, 43.4, 15.5, 0.5);
  g.fillStyle = '#d83020';
  g.beginPath();
  g.moveTo(219, 41.6);
  g.lineTo(221.5, 43.6);
  g.lineTo(219, 44.1);
  g.closePath();
  g.fill();
}
function drawMag() {
  [magCover, magNumbers, magFrame, magGuts, magFast][magPage]();
  BIGP = magPage ? { f: fr, x: 14, y: 12, w: 292, h: 178 } : { f: fr, x: 86, y: 12, w: 148, h: 178 };
}
/* turning pages: the magazine does not wrap round from the back cover to the front */
function magTurn(d) {
  const p = Math.max(0, Math.min(MAG_N - 1, magPage + d));
  if (p != magPage) {
    magPage = p;
    sfxPage();
  }
}
function paperBg() {
  g.fillStyle = '#d9d1b9';
  g.fillRect(14, 12, 292, 178);
  g.fillStyle = '#c6bda3';
  for (let y = 32; y < 188; y += 9) g.fillRect(14, y, 292, 0.6);
  g.fillStyle = '#c07060';
  g.fillRect(34, 12, 0.8, 178);
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(306, 14, 3, 178);
  g.fillRect(16, 190, 292, 3);
}
const INK = '#2a2a34',
  INK2 = '#5a5a64',
  RED = '#a04030';
function ntxt(s, x, y, col, sz, al) {
  txt(s, x, y, col || INK, sz || 7, al, 0);
}
function npara(s, x, y, w, col, sz) {
  return para(s, x, y, w, col || INK, 9, sz || 6.5);
}
function drawNotebook() {
  paperBg();
  const pg = NOTEBOOK[nbPage],
    ok = save.cls >= pg.cls;
  ntxt('MY NOTEBOOK  -  PAGE ' + (nbPage + 1) + '/' + NOTEBOOK.length, 40, 24, INK2, 6.5);
  ntxt(ok ? pg.t : '???', 290, 24, RED, 7, 'right');
  if (!ok) {
    npara(
      'I have not figured this page out yet. I will write it down once I reach the ' + clsN(pg.cls) + '.',
      44,
      70,
      240,
      INK,
      7
    );
    return endNb();
  }
  [nbTyres, nbPressure, nbBalance, nbCoffee, nbGearing, nbSprings, nbDiff, nbMakinen][nbPage]();
  endNb();
}
function endNb() {
  ntxt('LEFT/RIGHT: TURN PAGE   ESC: CLOSE', 160, 186, INK2, 6, 'center');
}
function axes(x0, y0, x1, y1) {
  g.strokeStyle = INK;
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(x0, y1);
  g.lineTo(x0, y0);
  g.lineTo(x1, y0);
  g.stroke();
}
/* the coffee page: mostly a big stain, and a secret scribbled next to it */
function nbCoffee() {
  const ring = (x, y, r, a) => {
    g.strokeStyle = 'rgba(120,70,30,' + a + ')';
    g.lineWidth = 2.2;
    g.beginPath();
    g.arc(x, y, r, 0.2, TAU - 0.4);
    g.stroke();
    g.lineWidth = 0.8;
    g.strokeStyle = 'rgba(120,70,30,' + a * 0.6 + ')';
    g.beginPath();
    g.arc(x + 0.6, y - 0.4, r - 2.4, 0, TAU);
    g.stroke();
    g.fillStyle = 'rgba(150,95,45,' + a * 0.18 + ')';
    g.beginPath();
    g.arc(x, y, r - 1, 0, TAU);
    g.fill();
  };
  ring(104, 104, 30, 0.55);
  ring(132, 122, 29, 0.3);
  g.fillStyle = 'rgba(120,70,30,.35)';
  for (const [x, y, r] of [
    [142, 78, 2.2],
    [150, 84, 1.2],
    [80, 138, 1.6],
    [160, 96, 0.9]
  ]) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  npara('Sorry about the stain.', 178, 62, 110, INK2, 6);
  npara(
    'Strange thing though: every time I have a cup of coffee in the garage before a race, the car seems to hold the road a little better. Just a touch. Maybe it is the car, maybe it is my hands.',
    178,
    80,
    112,
    INK,
    6
  );
  npara('Only one cup! The second one does nothing but shake.', 178, 150, 112, RED, 6);
  ntxt('(KEEP THIS TO YOURSELF)', 104, 176, INK2, 5.5, 'center');
}
function nbTyres() {
  ntxt('GRIP OF EACH BRAND, STOCK = 100', 44, 38, INK, 6.5);
  [
    ['DING DONG', 'STOCK', 100, '#7a7060'],
    ['KUMI-KUSTI', 'SPORT', 105, '#3a4a6a'],
    ['NICE YEAR', 'RALLY', 110, '#a04030']
  ].forEach(([n, d, v, c], i) => {
    const y = 52 + i * 20;
    ntxt(n, 44, y + 5, INK, 6.5);
    ntxt(d, 44, y + 11.5, INK2, 5);
    g.fillStyle = c;
    g.fillRect(104, y - 1, (v - 90) * 7.5, 10);
    ntxt('' + v, 110 + (v - 90) * 7.5, y + 7, INK, 7);
  });
  npara(
    'I fit the right tires for every stage myself: studs for the ice, friction tires for the snow, gravel tires for the summer. What you can do is buy a better brand. It grips more everywhere.',
    44,
    122,
    250,
    INK,
    6.2
  );
  ntxt('Note to self: beside the road the snow is deep. No tire helps there.', 44, 172, RED, 5.8);
}
function nbPressure() {
  ntxt('GRIP AGAINST TIRE PRESSURE', 44, 38, INK, 6.5);
  axes(56, 150, 290, 52);
  const X = p => 56 + ((p - 1) / 1.8) * 230,
    Y = v => 150 - ((v - 0.7) / 0.32) * 92;
  for (let p = 1; p <= 2.81; p += 0.3) {
    ntxt(p.toFixed(1), X(p), 158, INK2, 5.5, 'center');
    g.fillStyle = INK;
    g.fillRect(X(p), 150, 0.8, 2);
  }
  ntxt('BAR', 292, 158, INK2, 5.5);
  ntxt('GRIP', 40, 56, INK2, 5.5);
  const cols = { snow: '#3a4a6a', packed: INK, ice: RED, gravel: '#7a5a30' };
  for (const s in SURF) {
    g.strokeStyle = cols[s];
    g.lineWidth = 1.1;
    g.beginPath();
    for (let p = 1; p <= 2.8; p += 0.05) {
      const v = Math.max(0.7, 1 - 0.12 * (p - SURF[s].pOpt) ** 2);
      p < 1.02 ? g.moveTo(X(p), Y(v)) : g.lineTo(X(p), Y(v));
    }
    g.stroke();
    ntxt(SURF[s].n, X(SURF[s].pOpt), Y(1) - 4, cols[s], 5.5, 'center');
  }
  npara(
    'Loose snow wants a soft, wide footprint. Ice wants a hard, narrow tire so the studs bite.',
    44,
    170,
    250,
    INK,
    6
  );
}
function nbBalance() {
  ntxt('UNDERSTEER', 90, 40, INK, 7, 'center');
  ntxt('OVERSTEER', 230, 40, RED, 7, 'center');
  for (const [cx, os] of [
    [90, 0],
    [230, 1]
  ]) {
    g.strokeStyle = INK2;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(cx - 40, 112, 50, -Math.PI / 2, 0);
    g.stroke();
    g.lineWidth = 0.8;
    g.setLineDash([2, 2]);
    g.strokeStyle = INK;
    g.beginPath();
    g.arc(cx - 40, 112, 50, -Math.PI / 2, 0);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = os ? RED : INK;
    g.lineWidth = 1;
    g.beginPath();
    if (!os) {
      g.moveTo(cx - 40, 62);
      g.quadraticCurveTo(cx + 10, 62, cx + 28, 98);
    } else {
      g.moveTo(cx - 40, 62);
      g.quadraticCurveTo(cx - 6, 64, cx + 4, 82);
    }
    g.stroke();
    g.save();
    g.translate(os ? cx + 4 : cx + 28, os ? 82 : 98);
    g.rotate(os ? 0.2 : 1.1);
    g.fillStyle = os ? RED : INK;
    g.fillRect(-4, -2, 8, 4);
    g.restore();
  }
  ntxt('FRONT SLIDES, CAR RUNS WIDE', 90, 124, INK, 5.5, 'center');
  ntxt('REAR SLIDES, TAIL SWINGS OUT', 230, 124, RED, 5.5, 'center');
  const a = [
      '- softer FRONT bar',
      '- stiffer REAR bar',
      '- brake bias to the REAR',
      '- less DIFF LOCK',
      '- lift off to tuck the nose'
    ],
    b = [
      '- stiffer FRONT bar',
      '- softer REAR bar',
      '- brake bias to the FRONT',
      '- more DIFF LOCK',
      '- smoother on the throttle'
    ];
  a.forEach((s, i) => ntxt(s, 48, 136 + i * 8, INK, 5.8));
  b.forEach((s, i) => ntxt(s, 186, 136 + i * 8, RED, 5.8));
}
function nbGearing() {
  ntxt('FINAL DRIVE: TOP SPEED AGAINST PULL', 44, 38, INK, 6.5);
  axes(56, 140, 290, 52);
  const X = f => 56 + ((f - 3) / 3) * 230;
  g.strokeStyle = INK;
  g.lineWidth = 1.1;
  g.beginPath();
  for (let f = 3; f <= 6; f += 0.1) {
    const y = 140 - (((200 / f) * 3.6 - 110) / 150) * 84;
    f < 3.05 ? g.moveTo(X(f), y) : g.lineTo(X(f), y);
  }
  g.stroke();
  g.strokeStyle = RED;
  g.beginPath();
  for (let f = 3; f <= 6; f += 0.1) {
    const y = 140 - ((f - 2.6) / 3.6) * 84;
    f < 3.05 ? g.moveTo(X(f), y) : g.lineTo(X(f), y);
  }
  g.stroke();
  ntxt('TOP SPEED', X(3.2), 62, INK, 5.8);
  ntxt('PULL', X(5.6), 70, RED, 5.8, 'right');
  for (let f = 3; f <= 6.01; f += 0.5) ntxt(f.toFixed(1), X(f), 148, INK2, 5.5, 'center');
  npara(
    'Bouncing off the rev limiter before the braking point? Lower the number. Never reaching the limiter at all? Raise it. Tight forest roads love short gears. Fast fells want them long.',
    44,
    158,
    250,
    INK,
    6
  );
}
function nbSprings() {
  ntxt('SPRINGS & RIDE HEIGHT', 44, 38, INK, 6.5);
  g.strokeStyle = INK;
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 44; x < 160; x += 2)
    x == 44 ? g.moveTo(x, 110 + Math.sin(x * 0.25) * 5) : g.lineTo(x, 110 + Math.sin(x * 0.25) * 5);
  g.stroke();
  g.fillStyle = INK;
  g.fillRect(78, 78, 46, 12);
  g.strokeStyle = INK2;
  g.beginPath();
  for (const wx of [84, 116]) {
    for (let i = 0; i < 5; i++) {
      g.moveTo(wx - 2, 90 + i * 3);
      g.lineTo(wx + 2, 91.5 + i * 3);
    }
  }
  g.stroke();
  g.beginPath();
  g.arc(84, 106, 4, 0, TAU);
  g.arc(116, 106, 4, 0, TAU);
  g.stroke();
  ntxt('BUMPY: SOFT + HIGH', 102, 128, INK, 6, 'center');
  g.beginPath();
  g.moveTo(180, 110);
  g.lineTo(296, 110);
  g.stroke();
  g.fillStyle = RED;
  g.fillRect(214, 94, 46, 10);
  g.strokeStyle = RED;
  g.beginPath();
  g.arc(220, 106, 4, 0, TAU);
  g.arc(254, 106, 4, 0, TAU);
  g.stroke();
  ntxt('SMOOTH: STIFF + LOW', 238, 128, RED, 6, 'center');
  npara(
    'Too low and too soft on a bumpy road and the sump hits the ground. Deep snow drags a low car to a stop. On glassy ice, stiff and low feels sharp and keeps the car flat.',
    44,
    142,
    250,
    INK,
    6
  );
}
function nbDiff() {
  ntxt('DIFFERENTIAL, TORQUE SPLIT AND BRAKES', 44, 38, INK, 6.5);
  axes(56, 110, 170, 52);
  g.strokeStyle = INK;
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(56, 104);
  g.lineTo(168, 58);
  g.stroke();
  g.strokeStyle = RED;
  g.beginPath();
  g.moveTo(56, 58);
  g.lineTo(168, 104);
  g.stroke();
  ntxt('TRACTION', 160, 56, INK, 5.5, 'right');
  ntxt('TURN-IN', 160, 100, RED, 5.5, 'right');
  ntxt('0%', 56, 118, INK2, 5.5, 'center');
  ntxt('DIFF LOCK 100%', 168, 118, INK2, 5.5, 'right');
  npara(
    'Open diff: the inside wheel spins away power in tight corners. Locked: power goes down but the car wants to go straight.',
    184,
    58,
    112,
    INK,
    6
  );
  npara(
    '4WD: more torque to the rear makes the car rotate on the throttle. More to the front pulls it straight but pushes wide.\nBRAKES: more front bias is stable. More rear bias rotates the car into corners, but lock the rears and you are a passenger.',
    44,
    132,
    250,
    INK,
    6
  );
}
function nbMakinen() {
  g.fillStyle = '#e8dfc0';
  g.fillRect(46, 36, 110, 74);
  g.fillStyle = '#bdb293';
  for (let y = 58; y < 106; y += 4) g.fillRect(50, y, 102, 1);
  ntxt('TIMO MÄKINEN', 101, 46, INK, 7, 'center');
  ntxt('A VILLAGE LEGEND', 101, 54, INK, 5, 'center');
  npara(
    'Everyone in the village tells it a bit differently. One winter in the sixties Timo Mäkinen drove these roads in a MINI faster than anyone before or since. Nobody wrote the times down. Grandpa swore he saw it.',
    166,
    40,
    130,
    INK,
    6
  );
  npara(
    'My list for the fastest time in the world:\n- an A class car with every part fitted\n- the best brand of tires\n- pressure right for every surface\n- gearing right for every track\n- springs and height to suit the bumps\n- and you need to be brave on the lake.',
    46,
    118,
    250,
    RED,
    6
  );
}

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
  return RS.test
    ? ['RESUME', 'BACK TO GARAGE', 'RESTART', snd]
    : RS.mode == 'practice'
      ? ['RESUME', 'END SESSION', 'RESTART', snd]
      : ['RESUME', 'RESTART', 'RETIRE TO GARAGE', snd];
}
/* ---------- replay: the whole stage again, from TV cameras by the road ---------- */
let REPLAY = null;
function startReplay(ret) {
  const Rp = REPLAY;
  Rp.ret = ret;
  Rp.f = 0;
  Rp.lf = null;
  Rp.spd = 1;
  Rp.cam = 0;
  Rp.camP = null;
  Rp.tv = null;
  fx.length = 0;
  fadeTo(() => {
    scr = 'replay';
    sel = 0;
  });
}
function replayApply(Rp, fi) {
  const F = Rp.rec.frames[fi];
  Rp.cars.forEach((c, i) => {
    const a = F.c[i];
    c.x = a[0];
    c.z = a[1];
    c.h = a[2];
    c.air = a[3] > -998;
    c.yc = c.air ? a[3] : null;
    c.bounce = a[4];
    c.vlat = a[5];
    c.r = a[6];
    c.u = a[7];
    c.delta = a[8];
    c.ax = a[9];
    c.spd = a[10];
    c.slipAmt = a[11];
    c.off = !!a[12];
    c.spin = !!a[13];
    c.brkOn = !!a[14];
    c.revOn = !!a[15];
    c.idx = a[17] | 0;
    c.thrOn = !!a[18];
    c.lim = !!a[19];
    c.cel = false;
    const pl = Rp.rec.parts[i];
    let pp = pl[0][1];
    for (const q of pl) if (q[0] <= fi) pp = q[1];
    c.parts = pp;
  });
}
function stepReplay() {
  const Rp = REPLAY;
  if (!Rp) return;
  const n = Rp.rec.frames.length;
  Rp.f += Rp.spd;
  if (Rp.f >= n - 1) {
    Rp.f = 0;
    Rp.camP = null;
    Rp.tv = null;
    fx.length = 0;
  }
  const fi = Math.floor(Rp.f);
  replayApply(Rp, fi);
  /* the bumps and crashes heard in the race, at the frames they happened on */ if (Rp.lf == null || fi < Rp.lf)
    Rp.lf = -1;
  if (Rp.rec.ev && Rp.camP) {
    const v = replayVol();
    for (const e of Rp.rec.ev)
      if (e[0] > Rp.lf && e[0] <= fi) {
        if (e[1]) sfxCrash(e[2] * v, e[3]);
        else sfxThump((e[2] || 0.08) * v);
      }
  }
  Rp.lf = fi;
  if (Rp.spd <= 1 || fr & 1)
    for (const c of Rp.cars) {
      spawnSnow(c);
      exFx(c, { phase: 'go', player: Rp.player });
    }
  for (let k = fx.length - 1; k >= 0; k--) {
    const q = fx[k];
    q.x += q.vx;
    q.y += q.vy;
    q.z += q.vz;
    q.vy -= q.smoke == 2 ? -0.00008 : q.smoke ? -0.0004 : 0.005;
    if (q.grow) q.s += q.grow;
    q.vx *= 0.97;
    q.vz *= 0.97;
    const gh = hAt(q.x, q.z);
    if (q.y < gh) {
      q.y = gh + 0.01;
      q.vx = q.vy = q.vz = 0;
      q.l -= 2;
    }
    if (--q.l <= 0) killFx(k);
  }
  const p = Rp.player,
    py = carY(p);
  let want,
    wantT = [p.x, py + 0.5, p.z],
    lp = 0.12;
  if (Rp.cam == 0) {
    let tv = Rp.tv;
    const ahead = k => {
      const a = pi(k);
      return (p.x - PX[a]) * TX[a] + (p.z - PZ[a]) * TZ[a];
    };
    if (!tv || ahead(tv.k) > 9 || Math.hypot(p.x - tv.x, p.z - tv.z) > 60) {
      const k = pi(p.idx + 38),
        sd = Math.floor(k / 38) & 1 ? 1 : -1,
        L = T.city ? 4.4 : 3.3,
        x = PX[k] - TZ[k] * sd * L,
        z = PZ[k] + TX[k] * sd * L;
      tv = Rp.tv = { k, x, z, y: hAt(x, z) + 2.2 + Math.random() * 1.5 };
      Rp.camP = null;
    }
    want = [tv.x, tv.y, tv.z];
    lp = 1;
  } else if (Rp.cam == 1) {
    const a = p.h + Math.PI;
    want = [p.x + Math.cos(a) * 5.5, py + 2.6, p.z + Math.sin(a) * 5.5];
    lp = 0.15;
  } else {
    const a = p.h + Math.PI + 0.6 + Math.sin(fr * 0.004) * 0.5;
    want = [p.x + Math.cos(a) * 10, py + 8.5, p.z + Math.sin(a) * 10];
    lp = 0.06;
  }
  if (!Rp.camP) {
    Rp.camP = want.slice();
    Rp.camT = wantT.slice();
  }
  for (let k = 0; k < 3; k++) {
    Rp.camP[k] += (want[k] - Rp.camP[k]) * lp;
    Rp.camT[k] += (wantT[k] - Rp.camT[k]) * 0.3;
  }
  Rp.camP[1] = Math.max(Rp.camP[1], hAt(Rp.camP[0], Rp.camP[2]) + 0.8);
}
/* how loud the car sounds in the replay: full from the chase camera, quieter from a TV camera far down the road */
function replayVol() {
  const Rp = REPLAY,
    p = Rp.player,
    c = Rp.camP;
  return clamp(1.25 - Math.hypot(c[0] - p.x, c[1] - carY(p), c[2] - p.z) / 45, 0.3, 1);
}
function drawReplay() {
  const Rp = REPLAY;
  if (!Rp || !Rp.camP) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, LW, LH);
    return;
  }
  HIDECAR = null;
  FOGOV = null;
  renderWorld(Rp.camP, Rp.camT, Rp.cars, Rp.player, 0, FLAKES);
  if (WX.th) wxFlash(true);
  uiT();
  g.fillStyle = 'rgba(4,7,14,.6)';
  g.fillRect(0, 0, LW, 11);
  g.fillRect(0, LH - 11, LW, 11);
  if ((fr >> 5) & 1) {
    g.fillStyle = '#ff3020';
    g.beginPath();
    g.arc(7, 5.5, 2.6, 0, TAU);
    g.fill();
  }
  txt('REPLAY', 13, 8, PAL.txt, 7);
  const F = Rp.rec.frames[Math.floor(Rp.f)];
  if (F) txt(fmt(F.t), LW / 2, 8, '#eef2f8', 8, 'center');
  txt(
    ['TV CAMERAS', 'CHASE', 'HELICOPTER'][Rp.cam] + (Rp.spd != 1 ? '  x' + Rp.spd : ''),
    LW - 4,
    8,
    PAL.warm,
    6.5,
    'right'
  );
  txt('ENTER EXIT · C CAMERA · ← → SPEED · ↑ RESTART', LW / 2, LH - 3.5, PAL.lab, 5.5, 'center');
  hot(0, 0, LW, LH, { click: () => SCREENS.replay.key('esc') });
}
function pauseMenu() {
  g.fillStyle = 'rgba(2,4,8,.6)';
  g.fillRect(0, 0, LW, LH);
  panel(110, 64, 100, 82, 'PAUSED');
  pauseOpts().forEach((s, i) => {
    const y = 90 + i * 13;
    selRow(116, y - 9, 88, 12, sel == i);
    hot(116, y - 9, 88, 12, { i, act: 1 });
    txt(s, LW / 2, y, sel == i ? PAL.txt : PAL.dim, 7, 'center');
  });
}
function drawWS() {
  if (WS.cr && WS.cr.length) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const c of WS.cr) {
      g.strokeStyle = 'rgba(10,14,24,.35)';
      g.lineWidth = 0.9;
      for (const pl of c.L) {
        g.beginPath();
        pl.forEach((q, i) => (i ? g.lineTo(q[0] + 0.4, q[1] + 0.4) : g.moveTo(q[0] + 0.4, q[1] + 0.4)));
        g.stroke();
      }
      g.strokeStyle = 'rgba(236,242,252,.62)';
      g.lineWidth = 0.45;
      for (const pl of c.L) {
        g.beginPath();
        pl.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
        g.stroke();
      }
      if (c.long) continue;
      g.fillStyle = 'rgba(236,242,252,.35)';
      g.beginPath();
      g.arc(c.x, c.y, 2.4, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.fillRect(c.x - 0.7, c.y - 0.7, 1.4, 1.4);
    }
    g.restore();
  }
  for (const q of WS.d) {
    if (q.k == 0) {
      g.fillStyle = 'rgba(190,206,228,.32)';
      g.beginPath();
      g.arc(q.x, q.y, q.s, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.fillRect(q.x - q.s * 0.45, q.y - q.s * 0.55, 0.8, 0.8);
    } else if (q.k == 1) {
      g.fillStyle = 'rgba(246,249,255,' + (0.85 * q.a).toFixed(2) + ')';
      g.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s);
    } else {
      g.fillStyle = 'rgba(' + q.c[0] + ',' + q.c[1] + ',' + q.c[2] + ',' + q.a.toFixed(2) + ')';
      g.beginPath();
      g.arc(q.x, q.y, q.s, 0, TAU);
      g.fill();
    }
  }
  const a = WS.wa;
  g.strokeStyle = '#0b0b0d';
  g.lineCap = 'round';
  for (const [px, py] of WP) {
    const ex = px + Math.cos(a) * WL,
      ey = py - Math.sin(a) * WL;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(px + Math.cos(a) * WL * 0.18, py - Math.sin(a) * WL * 0.18);
    g.lineTo(ex, ey);
    g.stroke();
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + Math.cos(a) * WL * 0.6, py - Math.sin(a) * WL * 0.6 + 2.5);
    g.stroke();
  }
  g.lineCap = 'butt';
}
function drawMirror(x, y, w, h, sx, sy, sw, sh, side) {
  g.fillStyle = '#0c0d10';
  g.beginPath();
  if (g.roundRect) g.roundRect(x - 1.8, y - 1.8, w + 3.6, h + 3.6, side ? 4 : 2.5);
  else g.rect(x - 1.8, y - 1.8, w + 3.6, h + 3.6);
  g.fill();
  if (side) {
    g.fillStyle = '#0c0d10';
    g.fillRect(side == 1 ? x + w - 1 : x - 5, y + h * 0.45, 6, 4);
  }
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  if (MIR.ok) {
    g.translate(x + w, y);
    g.scale(-1, 1);
    g.drawImage(MC, sx * pxScale, sy * pxScale, sw * pxScale, sh * pxScale, 0, 0, w, h);
    uiT();
  } else {
    g.fillStyle = rgbs(...T.fog);
    g.fillRect(x, y, w, h);
  }
  if (side) {
    g.fillStyle = '#24262c';
    g.fillRect(side == 1 ? x + w - 3.2 : x, y, 3.2, h);
  }
  g.fillStyle = 'rgba(210,225,255,.10)';
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w * 0.55, y);
  g.lineTo(x + w * 0.3, y + h);
  g.lineTo(x, y + h);
  g.closePath();
  g.fill();
  g.restore();
  g.strokeStyle = '#2a2c34';
  g.lineWidth = 0.8;
  g.strokeRect(x - 0.4, y - 0.4, w + 0.8, h + 0.8);
}
/* cockpit dashboards, each loosely modelled on the real car's instruments */
const DASH_DEF = {
  t: 'twin',
  panel: '#202127',
  hood: '#18191e',
  face: '#14161b',
  tick: '#d8dce4',
  ndl: '#ff8a30',
  lab: '#8a90a0',
  spd: 200,
  wheel: { n: 3, rim: '#101114', sp: '#16171b', hub: '#22232a', mark: '#d8b030' }
};
const DASH = {
  ladja: {
    t: 'twin',
    panel: '#5a4630',
    hood: '#3e3022',
    trim: '#8a7656',
    face: '#0e0e0d',
    tick: '#ece6d4',
    ndl: '#f4f0e6',
    lab: '#9a9484',
    spd: 180,
    wheel: { n: 2, rim: '#151413', sp: '#1b1a18', hub: '#262422', w: 5 }
  },
  skodja: {
    t: 'rect',
    panel: '#24201c',
    trim: 'wood',
    hood: '#1a1714',
    face: '#12100e',
    tick: '#eadcb4',
    ndl: '#ff9020',
    lab: '#9a8c70',
    spd: 160,
    wheel: { n: 2, rim: '#181614', sp: '#1e1b18', hub: '#2a2622', w: 5 }
  },
  moskvits: {
    t: 'ribbon',
    panel: '#5a2620',
    hood: '#3a1814',
    trim: '#b8b0a0',
    face: '#0f0e0c',
    tick: '#e8e2cc',
    ndl: '#ff6a20',
    lab: '#9a9070',
    spd: 160,
    wheel: { n: 2, rim: '#1a1816', sp: '#221f1b', hub: '#3a352e', w: 5 }
  },
  sappo: {
    t: 'twin',
    panel: '#2a3a30',
    hood: '#1c2820',
    trim: '#5a6a58',
    face: '#0b0f0c',
    tick: '#9ee09a',
    ndl: '#ff8a30',
    lab: '#5e8a5c',
    spd: 180,
    wheel: { n: 2, rim: '#0f0f10', sp: '#161617', hub: '#202022', w: 4 }
  },
  nivva: {
    t: 'rect',
    panel: '#1e1f21',
    hood: '#151618',
    face: '#0d0e10',
    tick: '#e4e8ee',
    ndl: '#ff7a28',
    lab: '#8a90a0',
    spd: 160,
    aux: 2,
    wheel: { n: 2, rim: '#141516', sp: '#1a1b1d', hub: '#27282c', w: 6 }
  },
  minni: {
    t: 'center',
    panel: '#2c3038',
    trim: 'wood',
    hood: '#22252c',
    face: '#0c0c0c',
    tick: '#f0f0f0',
    ndl: '#f0f0f0',
    lab: '#9aa0aa',
    spd: 200,
    wheel: { n: 3, rim: '#6a3e1e', sp: '#c8ccd4', hub: '#1a1a1a', w: 4 }
  },
  opal: {
    t: 'twin',
    panel: '#1a1a1c',
    hood: '#121214',
    face: '#0c0c0e',
    tick: '#f2f2f2',
    ndl: '#ff8a30',
    lab: '#8a8f9a',
    spd: 220,
    aux: 3,
    wheel: { n: 4, rim: '#111', sp: '#1a1a1c', hub: '#2a2a2e' }
  },
  fjord: {
    t: 'twin',
    panel: '#19191b',
    hood: '#111113',
    face: '#0c0c0d',
    tick: '#eef0f4',
    ndl: '#ff6a20',
    lab: '#8a8f9a',
    spd: 200,
    aux: 2,
    wheel: { n: 3, rim: '#121214', sp: '#1a1a1c', hub: '#26262a' }
  },
  volva: {
    t: 'rect',
    panel: '#3a2c22',
    hood: '#2a2018',
    trim: 'wood',
    face: '#101114',
    tick: '#f0f2f6',
    ndl: '#ff8a30',
    lab: '#8a90a0',
    spd: 200,
    aux: 1,
    boost: 1,
    wheel: { n: 4, rim: '#16171a', sp: '#1e1f22', hub: '#2c2d31' }
  },
  bmv: {
    t: 'twin',
    panel: '#1a1a1c',
    hood: '#121214',
    face: '#0c0c0e',
    tick: '#f2f2f2',
    ndl: '#ff5a20',
    lab: '#c04030',
    spd: 220,
    aux: 1,
    boost: 1,
    wheel: { n: 3, rim: '#141416', sp: '#1c1c1f', hub: '#2a2a2e', mark: '#c04030' }
  },
  alfa: {
    t: 'tachC',
    panel: '#1a1918',
    trim: 'wood',
    hood: '#121110',
    face: '#0c0c0c',
    tick: '#f2f0ea',
    ndl: '#ff7a20',
    lab: '#8a8a86',
    spd: 240,
    aux: 3,
    wheel: { n: 3, rim: '#3a2a1e', sp: '#9aa0aa', hub: '#1a1a1a' }
  },
  subaroo: {
    t: 'digital',
    panel: '#1c1d22',
    hood: '#141519',
    led: '#ffa030',
    lab: '#9a7a50',
    spd: 200,
    wheel: { n: 4, rim: '#141519', sp: '#1c1d22', hub: '#2a2b31' }
  },
  saap: {
    t: 'twin',
    panel: '#141516',
    trim: '#2a3a5a',
    hood: '#0d0e0f',
    face: '#080b09',
    tick: '#8ee08a',
    ndl: '#ff8a30',
    lab: '#4e7a4c',
    spd: 220,
    aux: 1,
    boost: 1,
    wheel: { n: 4, rim: '#0e0e0f', sp: '#151516', hub: '#1f1f21' }
  },
  toyoda: {
    t: 'twin',
    panel: '#1d1e22',
    trim: '#8a1a1a',
    hood: '#15161a',
    face: '#e6e4dc',
    tick: '#16171a',
    ndl: '#e03020',
    lab: '#55565c',
    spd: 240,
    aux: 2,
    wheel: { n: 3, rim: '#121316', sp: '#1c1d21', hub: '#2a2b30' }
  },
  mitsu: {
    t: 'tachC',
    panel: '#1b1c20',
    hood: '#131418',
    face: '#eeeeea',
    tick: '#141416',
    ndl: '#d82020',
    lab: '#55565c',
    spd: 260,
    aux: 2,
    wheel: { n: 3, rim: '#0f0f11', sp: '#18181b', hub: '#24242a', mark: '#d82020' }
  },
  nissen: {
    t: 'tachC',
    panel: '#1c1c1e',
    hood: '#141416',
    face: '#0d0d0f',
    tick: '#f2f2f2',
    ndl: '#ff8a30',
    lab: '#8a8f9a',
    spd: 220,
    aux: 2,
    wheel: { n: 3, rim: '#111113', sp: '#1a1a1c', hub: '#28282c' }
  },
  audit: {
    t: 'digital',
    panel: '#1a1b1e',
    hood: '#121316',
    led: '#4af06a',
    lab: '#4a8a5a',
    spd: 260,
    wheel: { n: 4, rim: '#111215', sp: '#1a1b1e', hub: '#2a2b30' }
  },
  peugoat: {
    t: 'race',
    panel: '#2e3036',
    hood: '#24262b',
    face: '#f2f2ee',
    tick: '#141416',
    ndl: '#e02020',
    lab: '#55565c',
    wheel: { n: 3, rim: '#101012', sp: '#1c1c20', hub: '#2a2a30', mark: '#f0c020' }
  },
  lancha: {
    t: 'race',
    panel: '#1a1b1f',
    hood: '#111216',
    face: '#0c0c0e',
    tick: '#f0c020',
    ndl: '#ff4020',
    lab: '#9a8a50',
    wheel: { n: 3, rim: '#0f0f11', sp: '#1a1a1d', hub: '#25252a', mark: '#f0c020' }
  },
  fort: {
    t: 'race',
    panel: '#202226',
    hood: '#17181c',
    face: '#f4f4f0',
    tick: '#141416',
    ndl: '#1a4ad8',
    lab: '#55565c',
    wheel: { n: 4, rim: '#101012', sp: '#1a1a1e', hub: '#2a2a30', mark: '#e8e8e8' }
  }
};
function dialG(cx, cy, r, v, max, lab, D, o) {
  o = o || {};
  g.fillStyle = '#08090b';
  g.beginPath();
  g.arc(cx, cy, r + 1.4, 0, TAU);
  g.fill();
  g.fillStyle = D.face;
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
  const A = f => Math.PI * 0.75 + f * Math.PI * 1.5;
  if (o.band) {
    g.strokeStyle = 'rgba(70,210,90,.85)';
    g.lineWidth = r * 0.16;
    g.beginPath();
    g.arc(cx, cy, r * 0.84, A(o.band[0]), A(o.band[1]));
    g.stroke();
  }
  if (o.red) {
    g.strokeStyle = '#c83224';
    g.lineWidth = r * 0.1;
    g.beginPath();
    g.arc(cx, cy, r * 0.88, A(o.red), A(1));
    g.stroke();
  }
  const nt = o.nt || 10;
  for (let i = 0; i <= nt; i++) {
    const a = A(i / nt);
    g.strokeStyle = D.tick;
    g.lineWidth = i % 2 ? 0.45 : 0.9;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74);
    g.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    g.stroke();
  }
  if (r >= 15 && o.nums)
    for (let i = 0; i <= o.nums.length - 1; i++) {
      const a = A(i / (o.nums.length - 1));
      txt(o.nums[i], cx + Math.cos(a) * r * 0.56, cy + Math.sin(a) * r * 0.56 + 1.3, D.tick, 3.6, 'center', 0);
    }
  const a = A(clamp(v / max, 0, 1));
  g.strokeStyle = D.ndl;
  g.lineWidth = r > 12 ? 1.2 : 0.8;
  g.beginPath();
  g.moveTo(cx - Math.cos(a) * r * 0.15, cy - Math.sin(a) * r * 0.15);
  g.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
  g.stroke();
  g.fillStyle = '#2a2a2e';
  g.beginPath();
  g.arc(cx, cy, Math.max(1.2, r * 0.1), 0, TAU);
  g.fill();
  if (lab) txt(lab, cx, cy + r * 0.5, D.lab, r > 12 ? 4.2 : 3.2, 'center', 0);
}
function auxRow(x, y, n, D, p, boost) {
  const vals = [0.55 + 0.05 * Math.sin(fr * 0.01), 0.62, 0.48];
  for (let i = 0; i < n; i++) {
    const isB = boost && i == 0,
      v = isB ? clamp(p.thrOn ? (p.u / p.vmax) * 1.2 : 0.1, 0, 1) : vals[i % 3];
    dialG(x + i * 15, y, 6, v, 1, isB ? 'BAR' : ['OIL', 'TEMP', 'FUEL'][i % 3], D, { nt: 4 });
  }
}
function cockpit(p) {
  drawWS();
  if (!WS.on) txt('WIPERS OFF', LW - 34, LH - 6, '#c86a50', 5, 'center', 0);
  const D = Object.assign({}, DASH_DEF, DASH[p.def.id] || {});
  /* in mph the dials end at the same top speed, in round tens */ if (OPT.mph)
    D.spd = Math.round((D.spd * 0.6214) / 10) * 10;
  const W = D.wheel,
    cnt = RS && RS.phase == 'count',
    ratio = clamp(p.u / p.vmax, 0, 1),
    gear = Math.min(5, 1 + Math.floor(ratio * 5)),
    rpm = cnt ? 1 + (p.lrpm || 0) * 7 : ratio >= 0.999 ? 7.2 : ((ratio * 5) % 1) * 5 + 2,
    kmh = p.spd * SPK(),
    bo = p.bounce * 40,
    st = p.delta / 0.55,
    band = cnt ? [(1 + 0.5 * 7) / 8, (1 + 0.82 * 7) / 8] : null,
    red = 0.9,
    shift = rpm > 7 || p.lim;
  g.fillStyle = '#16171c';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(LW, 0);
  g.lineTo(LW, 14);
  g.quadraticCurveTo(LW / 2, 6, 0, 14);
  g.closePath();
  g.fill();
  drawMirror(128, 15, 64, 13, 110, 146, 260, 53, 0);
  g.fillStyle = '#1b1c22';
  g.beginPath();
  g.moveTo(0, 8);
  g.lineTo(26, 8);
  g.lineTo(6, 150);
  g.lineTo(0, 150);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(LW, 8);
  g.lineTo(LW - 26, 8);
  g.lineTo(LW - 6, 150);
  g.lineTo(LW, 150);
  g.closePath();
  g.fill();
  /* side mirrors look back along the car's flank: about 2-24 degrees off straight behind, centred on the horizon so the road and the cars behind are in view */
  drawMirror(3, 98, 25, 15, 248, 118, 112, 67, 1);
  drawMirror(292, 98, 25, 15, 120, 118, 112, 67, 2);
  g.save();
  g.translate(0, bo);
  g.fillStyle = D.panel;
  g.beginPath();
  g.moveTo(0, 148);
  g.quadraticCurveTo(LW / 2, 128, LW, 148);
  g.lineTo(LW, LH + 10);
  g.lineTo(0, LH + 10);
  g.closePath();
  g.fill();
  if (D.trim) {
    /* fascia strip across the dash: wood veneer or a coloured trim */ const fas = () => {
      g.beginPath();
      g.moveTo(0, 148);
      g.quadraticCurveTo(LW / 2, 128, LW, 148);
      g.lineTo(LW, 159);
      g.quadraticCurveTo(LW / 2, 139, 0, 159);
      g.closePath();
    };
    if (D.trim == 'wood') {
      const wg = g.createLinearGradient(0, 130, 0, 159);
      wg.addColorStop(0, '#8a5630');
      wg.addColorStop(0.5, '#6e4022');
      wg.addColorStop(1, '#4e2c16');
      g.fillStyle = wg;
      fas();
      g.fill();
      g.save();
      fas();
      g.clip();
      g.lineWidth = 0.5;
      for (let i = 0; i < 9; i++) {
        g.strokeStyle = i % 3 ? 'rgba(40,20,8,.35)' : 'rgba(190,130,80,.25)';
        const o = i * 1.3,
          wv = Math.sin(i * 2.1) * 3;
        g.beginPath();
        g.moveTo(0, 147 + o);
        g.bezierCurveTo(90, 133 + o + wv, 230, 133 + o - wv, LW, 147 + o);
        g.stroke();
      }
      g.strokeStyle = 'rgba(40,20,8,.4)';
      for (const kx of [70, 236]) {
        g.beginPath();
        g.ellipse(kx, 145 - Math.abs(kx - 160) * 0.05, 6, 1.4, 0, 0, TAU);
        g.stroke();
      }
      g.restore();
    } else {
      g.fillStyle = D.trim;
      fas();
      g.fill();
    }
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(0, 159);
    g.quadraticCurveTo(LW / 2, 139, LW, 159);
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,.08)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(0, 148);
  g.quadraticCurveTo(LW / 2, 128, LW, 148);
  g.stroke();
  const hood = (x0, x1, y0) => {
    g.fillStyle = D.hood;
    g.beginPath();
    g.moveTo(x0 - 4, y0 + 30);
    g.lineTo(x0, y0 + 2);
    g.quadraticCurveTo((x0 + x1) / 2, y0 - 6, x1, y0 + 2);
    g.lineTo(x1 + 4, y0 + 30);
    g.closePath();
    g.fill();
  };
  const tachO = { band, red, nums: ['0', '1', '2', '3', '4', '5', '6', '7', '8'], nt: 16 },
    spdO = { nums: null, nt: 10 };
  if (D.t == 'twin') {
    hood(112, 208, 138);
    dialG(134, 160, 17, kmh, D.spd, SPL(), D, spdO);
    dialG(186, 160, 17, rpm, 8, 'RPM', D, tachO);
    g.fillStyle = '#0b0c0f';
    g.fillRect(153, 166, 14, 10);
    txt(String(gear), 160, 174, '#ffb050', 8, 'center', 0);
    txt(String(Math.round(kmh)), 160, 152, '#ffb050', 6, 'center', 0);
    if (D.aux) auxRow(222, 160, D.aux, D, p, D.boost);
  } else if (D.t == 'tachC') {
    hood(116, 204, 136);
    dialG(160, 156, 21, rpm, 8, 'RPM', D, tachO);
    dialG(128, 166, 12, kmh, D.spd, SPL(), D, spdO);
    g.fillStyle = '#0b0c0f';
    g.fillRect(184, 160, 14, 10);
    txt(String(gear), 191, 168, '#ffb050', 7, 'center', 0);
    if (D.aux) auxRow(222, 160, D.aux, D, p, D.boost);
  } else if (D.t == 'race') {
    hood(124, 196, 136);
    g.fillStyle = shift && (fr >> 1) & 1 ? '#ff3020' : '#3a1210';
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(148 + i * 6, 134, 1.6, 0, TAU);
      g.fill();
    }
    dialG(160, 156, 21, rpm, 8, 'RPM', D, tachO);
    g.fillStyle = '#0a0b0d';
    g.fillRect(126, 160, 18, 10);
    txt(String(Math.round(kmh)), 135, 168, '#ff5030', 6, 'center', 0);
    g.fillStyle = '#0a0b0d';
    g.fillRect(176, 160, 12, 10);
    txt(String(gear), 182, 168, '#ff5030', 7, 'center', 0);
    g.fillStyle = '#3a3d44';
    g.fillRect(212, 150, 54, 24);
    g.strokeStyle = '#55585f';
    g.lineWidth = 0.6;
    g.strokeRect(212.5, 150.5, 53, 23);
    for (let i = 0; i < 6; i++) {
      const x = 218 + (i % 3) * 16,
        y = 156 + ((i / 3) | 0) * 10;
      g.fillStyle = '#16171a';
      g.fillRect(x, y, 8, 5);
      g.fillStyle = i == 0 ? '#d02020' : '#c8ccd4';
      g.fillRect(x + 2 + (i % 2 ? 3 : 0), y + 1, 2, 3);
    }
  } else if (D.t == 'center') {
    g.fillStyle = D.hood;
    g.beginPath();
    g.ellipse(214, 158, 24, 22, 0, 0, TAU);
    g.fill();
    dialG(214, 158, 19, kmh, D.spd, SPL(), D, { nt: 10 });
    dialG(244, 164, 8, rpm, 8, 'RPM', D, { band, red, nt: 8 });
    dialG(184, 166, 8, rpm, 8, '', D, { nt: 4 });
    g.fillStyle = '#0b0c0f';
    g.fillRect(207, 166, 14, 8);
    txt(String(gear), 214, 173, '#ffb050', 6.5, 'center', 0);
  } else if (D.t == 'rect') {
    hood(110, 210, 140);
    g.fillStyle = '#0a0b0d';
    g.fillRect(114, 145, 92, 30);
    g.fillStyle = D.face;
    g.fillRect(116, 147, 88, 26);
    dialG(136, 160, 12, kmh, D.spd, SPL(), D, spdO);
    dialG(184, 160, 12, rpm, 8, 'RPM', D, { band, red, nt: 8 });
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#2a6a2a', '#6a5a1a', '#6a2a1a', '#1a3a6a'][i];
      g.fillRect(152 + i * 4.5, 149, 3, 2);
    }
    g.fillStyle = '#0b0c0f';
    g.fillRect(153, 160, 14, 10);
    txt(String(gear), 160, 168, '#ffb050', 7, 'center', 0);
    if (D.aux) auxRow(224, 160, D.aux, D, p, D.boost);
  } else if (D.t == 'ribbon') {
    hood(108, 212, 140);
    g.fillStyle = '#0a0b0d';
    g.fillRect(112, 146, 96, 26);
    g.fillStyle = D.face;
    g.fillRect(114, 148, 92, 10);
    for (let i = 0; i <= 8; i++) {
      const x = 116 + i * 11;
      g.fillStyle = D.tick;
      g.fillRect(x, 148, 0.6, i % 2 ? 2 : 3);
      if (i % 2 == 0) txt(String(Math.round(i * (OPT.mph ? 12.5 : 20))), x, 157, D.lab, 3.4, 'center', 0);
    }
    g.fillStyle = D.ndl;
    g.fillRect(116, 151, clamp(kmh / (OPT.mph ? 100 : 160), 0, 1) * 88, 3);
    dialG(186, 166, 9, rpm, 8, 'RPM', D, { band, red, nt: 8 });
    g.fillStyle = '#0b0c0f';
    g.fillRect(128, 160, 14, 10);
    txt(String(gear), 135, 168, '#ffb050', 7, 'center', 0);
  } else if (D.t == 'digital') {
    hood(110, 210, 138);
    g.fillStyle = '#050607';
    g.fillRect(114, 143, 92, 32);
    g.strokeStyle = '#2a2c32';
    g.lineWidth = 0.6;
    g.strokeRect(114.5, 143.5, 91, 31);
    const n = 28;
    for (let i = 0; i < n; i++) {
      const f = i / n,
        on = f < rpm / 8,
        isB = band && f >= band[0] && f < band[1],
        isR = f >= red;
      g.fillStyle = on
        ? isR
          ? '#ff3a2a'
          : isB
            ? '#7aff8a'
            : D.led
        : isB
          ? 'rgba(90,220,110,.18)'
          : 'rgba(255,255,255,.05)';
      g.fillRect(117 + i * 3.1, 146 + (1 - f) * 3, 2.2, 5 + f * 3);
    }
    txt(String(Math.round(kmh)).padStart(3, ' '), 150, 170, D.led, 10, 'right', 0);
    txt(SPL(), 152, 170, D.lab, 4, 'left', 0);
    txt(String(gear), 196, 170, D.led, 10, 'center', 0);
    txt('RPM', 118, 163, D.lab, 3.6, 'left', 0);
  }
  if (p.lim && (fr >> 2) & 1) {
    g.fillStyle = '#ff4030';
    g.beginPath();
    g.arc(160, 140, 2, 0, TAU);
    g.fill();
  }
  const cx = 160,
    cy = 200,
    ns = W.n || 3;
  g.save();
  g.translate(cx, cy);
  g.rotate(st * 1.9);
  g.strokeStyle = W.rim;
  g.lineWidth = W.w || 7;
  g.beginPath();
  g.arc(0, 0, 44, 0, TAU);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.08)';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(0, 0, 46.5, 0, TAU);
  g.stroke();
  if (W.mark) {
    g.strokeStyle = W.mark;
    g.lineWidth = (W.w || 7) + 0.2;
    g.beginPath();
    g.arc(0, 0, 44, -Math.PI / 2 - 0.06, -Math.PI / 2 + 0.06);
    g.stroke();
  }
  g.fillStyle = W.sp;
  const spoke = a => {
    g.save();
    g.rotate(a);
    g.fillRect(-2.6, 0, 5.2, 44);
    g.restore();
  };
  const SA =
    ns == 2
      ? [Math.PI / 2 - 0.3, -Math.PI / 2 + 0.3]
      : ns == 3
        ? [Math.PI / 2, -Math.PI / 2, 0]
        : [Math.PI / 2 - 0.45, Math.PI / 2 + 0.45, -Math.PI / 2 + 0.45, -Math.PI / 2 - 0.45];
  for (const a of SA) spoke(a);
  g.fillStyle = W.hub;
  g.beginPath();
  g.arc(0, 0, 11, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.12)';
  g.beginPath();
  g.arc(0, 0, 4, 0, TAU);
  g.fill();
  g.restore();
  g.restore();
}
/* PS1-style 'now playing' tag, slides in for a few seconds when a song starts */
function nowPlaying(x, y) {
  if (!psNow || !musicOn || (mGenre != 'ps1' && mGenre != 'theme')) return;
  const a = fr - psNow.f;
  if (a > 330) return;
  const k = Math.min(1, a / 20, (330 - a) / 30),
    w = 50 + psNow.n.length * 3.7;
  g.save();
  g.globalAlpha = k;
  g.translate(-(1 - Math.min(1, a / 20)) * 40, 0);
  g.fillStyle = 'rgba(8,10,24,.75)';
  g.beginPath();
  g.moveTo(x, y - 8);
  g.lineTo(x + w, y - 8);
  g.lineTo(x + w - 5, y + 2);
  g.lineTo(x, y + 2);
  g.closePath();
  g.fill();
  g.fillStyle = '#e8402a';
  g.fillRect(x, y - 8, 2, 10);
  g.fillStyle = '#f0c840';
  g.fillRect(x + 2.5, y - 8, 1, 10);
  txt('NOW PLAYING', x + 6, y - 1.5, PAL.lab, 4.4);
  txt(psNow.n, x + 40, y - 1.2, '#fff0dc', 5.6);
  g.restore();
}
function hud() {
  const R = RS,
    p = R.player,
    cp = camMode == 2 && R.phase != 'done';
  if (cp) cockpit(p);
  g.fillStyle = 'rgba(4,7,14,.6)';
  g.fillRect(0, 0, LW, 11);
  if (!cp) g.fillRect(0, LH - 16, LW, 16);
  const lapN = Math.min(R.laps, Math.max(1, p.laps + 1));
  if (OPEN) {
    const pc = clamp(p.prog / R.finP, 0, 1);
    txt((R.mode == 'practice' ? 'PRACTICE  ' : '') + 'STAGE ' + Math.round(pc * 100) + '%', 4, 8, PAL.txt, 7);
    g.fillStyle = '#1c2640';
    g.fillRect(4, 12.5, 84, 2.5);
    g.fillStyle = PAL.warm;
    g.fillRect(4, 12.5, 84 * pc, 2.5);
  } else
    txt(
      R.test
        ? 'TEST AREA · LAP ' + (p.laps + 1)
        : R.mode == 'practice'
          ? 'PRACTICE · LAP ' + lapN
          : 'LAP ' + lapN + '/' + R.laps,
      4,
      8,
      PAL.txt,
      7
    );
  nowPlaying(4, 36);
  txt(
    fmt(p.fin != null ? p.fin : R.test ? (R.runup ? 0 : R.time - (p.lapStart || 0)) : R.time),
    LW / 2,
    8,
    p.fin != null && (fr >> 4) & 1 ? PAL.warm : '#eef2f8',
    8,
    'center'
  );
  /* top right: the place in a race, the world record on every stage and the test area, then your laps */
  {
    let ry = 8;
    const tp = R.test || R.ti >= 0 ? lbTop1(R.test ? LB_TEST : R.ti) : null;
    if (R.mode == 'race') {
      const ord = raceOrd(R.cars);
      txt('POS ' + (ord.indexOf(p) + 1) + '/' + R.cars.length, LW - 4, ry, PAL.txt, 7, 'right');
      ry += 11;
    }
    if (tp) {
      txt('WORLD #1 ' + fmt(tp.t), LW - 4, ry, PAL.warm, 7, 'right');
      ry += 11;
    }
    if (R.test && p.lapT.length) {
      txt('LAST ' + fmt(p.lapT[p.lapT.length - 1]), LW - 4, ry, PAL.txt, 6.5, 'right');
      ry += 9;
    }
    if (p.lapT.length) {
      const b = Math.min(...p.lapT);
      txt('BEST ' + fmt(b), LW - 4, ry, tp && b < tp.t ? PAL.grn : PAL.dim, 6.5, 'right');
      ry += 9;
    }
    R.hudY = ry;
  }
  const kmh = Math.round(p.spd * SPK()),
    ratio = clamp(p.u / p.vmax, 0, 1),
    gear = Math.min(5, 1 + Math.floor(ratio * 5)),
    cnt = R.phase == 'count',
    rev = cnt ? 0.15 + (p.lrpm || 0) * 0.85 : ratio >= 0.999 ? 1 : ((ratio * 5) % 1) * 0.85 + 0.15;
  if (!cp) {
    txt(String(kmh), 36, LH - 4, '#eef2f8', 11, 'right');
    txt(SPL(), 39, LH - 4, PAL.lab, 6);
    txt(String(gear), 72, LH - 4, PAL.warm, 10);
    for (let i = 0; i < 16; i++) {
      const on = i / 16 < rev,
        f = i / 16,
        band = cnt && f >= 0.56 && f < 0.84,
        red = cnt ? f >= 0.9 : i >= 13;
      g.fillStyle = on
        ? red
          ? p.lim && (fr >> 2) & 1
            ? '#ff6050'
            : PAL.red
          : band
            ? '#5ae06a'
            : '#c8d2e4'
        : band
          ? '#1d4a2a'
          : '#1c2640';
      g.fillRect(84 + i * 5, LH - 11, 4, 7);
    }
    if (p.lim) txt('LIMITER', 170, LH - 4, PAL.red, 6);
    txt(['CAM: HELICOPTER', 'CAM: CHASE', 'CAM: COCKPIT'][camMode], LW - 4, LH - 4, PAL.lab, 6, 'right');
  }
  if (p.stuckT > 150 && (fr >> 4) & 1)
    txt('STUCK? PRESS R TO GET BACK ON THE ROAD', LW / 2, 84, '#fff0d0', 8, 'center');
  {
    const [nr, gr] = R.test ? [0, 0] : startLights();
    if (nr || gr) {
      const x0 = LW / 2 - 34,
        y0 = 58;
      g.fillStyle = '#101114';
      g.fillRect(x0, y0, 68, 24);
      g.strokeStyle = '#3a3c44';
      g.lineWidth = 1;
      g.strokeRect(x0 + 0.5, y0 + 0.5, 67, 23);
      for (let i = 0; i < 3; i++) {
        const on = gr || i < nr,
          cx = x0 + 12 + i * 22,
          cy = y0 + 12;
        if (on) {
          g.fillStyle = gr ? 'rgba(90,255,110,.25)' : 'rgba(255,60,40,.25)';
          g.beginPath();
          g.arc(cx, cy, 10, 0, TAU);
          g.fill();
        }
        g.fillStyle = on ? (gr ? '#6aff80' : '#ff4030') : '#2a2b30';
        g.beginPath();
        g.arc(cx, cy, 7, 0, TAU);
        g.fill();
      }
    }
  }
  if (R.phase == 'go' && R.time < 1.2 && !R.test) txt('GO!', LW / 2, 72, '#eef2f8', 22, 'center');
  if (MMAP) {
    const x0 = LW - 54,
      y0 = touchUI ? 30 : 136,
      w = 50,
      h = 42,
      M_ = MMAP,
      sp = Math.max(M_.x1 - M_.x0, M_.z1 - M_.z0) || 1,
      sc = (Math.min(w, h) / sp) * 0.86,
      mx = x0 + w / 2 - ((M_.x0 + M_.x1) / 2) * sc,
      mz = y0 + h / 2 - ((M_.z0 + M_.z1) / 2) * sc,
      P_ = (x, z) => [mx + x * sc, mz + z * sc];
    g.fillStyle = 'rgba(6,10,20,.72)';
    g.fillRect(x0, y0, w, h);
    g.strokeStyle = '#3a4a6a';
    g.lineWidth = 0.8;
    g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
    g.lineJoin = 'round';
    g.strokeStyle = '#0c1020';
    g.lineWidth = 2.4;
    g.beginPath();
    M_.pts.forEach((q, i) => {
      const v = P_(q[0], q[1]);
      i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]);
    });
    g.stroke();
    g.strokeStyle = '#d8dce8';
    g.lineWidth = 1;
    g.stroke();
    g.lineJoin = 'miter';
    if (OPEN) {
      const s0 = P_(PX[SIDX], PZ[SIDX]),
        f0 = P_(PX[FIDX], PZ[FIDX]);
      g.fillStyle = '#30c050';
      g.fillRect(s0[0] - 1.5, s0[1] - 1.5, 3, 3);
      for (let k = 0; k < 4; k++) {
        g.fillStyle = k % 3 ? '#fff' : '#111';
        g.fillRect(f0[0] - 2 + (k & 1) * 2, f0[1] - 2 + (k >> 1) * 2, 2, 2);
      }
    }
    for (const c_ of R.cars) {
      if (c_ === p) continue;
      const v = P_(c_.x, c_.z),
        cc = PAINTS[c_.look.pi][1];
      g.fillStyle = c_.dnf ? '#555' : rgbs(cc[0], cc[1], cc[2]);
      g.fillRect(v[0] - 1.4, v[1] - 1.4, 2.8, 2.8);
      g.strokeStyle = '#000';
      g.lineWidth = 0.4;
      g.strokeRect(v[0] - 1.4, v[1] - 1.4, 2.8, 2.8);
    }
    {
      const v = P_(p.x, p.z),
        ch = Math.cos(p.h),
        sh = Math.sin(p.h);
      g.fillStyle = (fr >> 3) & 1 ? '#ffe060' : '#ffffff';
      g.beginPath();
      g.moveTo(v[0] + ch * 3.6, v[1] + sh * 3.6);
      g.lineTo(v[0] - ch * 2.4 - sh * 2.2, v[1] - sh * 2.4 + ch * 2.2);
      g.lineTo(v[0] - ch * 2.4 + sh * 2.2, v[1] - sh * 2.4 - ch * 2.2);
      g.closePath();
      g.fill();
      g.strokeStyle = '#000';
      g.lineWidth = 0.5;
      g.stroke();
    }
  }
  noteSign(R, p);
  if (R.splitShow && R.splitShow.T > 0 && R.phase != 'done') {
    const S_ = R.splitShow;
    S_.T--;
    const x0 = LW - 96,
      y0 = Math.max(26, (R.hudY || 0) + 2);
    g.fillStyle = 'rgba(4,7,14,.72)';
    g.fillRect(x0, y0, 92, 12 + (S_.db != null ? 9 : 0) + (S_.dm != null ? 9 : 0));
    g.fillStyle = PAL.warm;
    g.fillRect(x0, y0, 92, 1);
    txt('SPLIT ' + (S_.i + 1) + '   ' + fmt(S_.t), x0 + 4, y0 + 8, PAL.txt, 6);
    const sg = d => (d < 0 ? '-' : '+') + Math.abs(d).toFixed(2);
    let yy = y0 + 17;
    if (S_.db != null) {
      txt('YOUR BEST', x0 + 4, yy, PAL.lab, 5.5);
      txt(sg(S_.db), x0 + 88, yy, S_.db < 0 ? PAL.grn : PAL.red, 6.5, 'right');
      yy += 9;
    }
    if (S_.dm != null) {
      txt('WORLD #1', x0 + 4, yy, PAL.lab, 5.5);
      txt(sg(S_.dm), x0 + 88, yy, S_.dm < 0 ? PAL.grn : PAL.red, 6.5, 'right');
    }
  }
  if (R.msgT > 0 && R.phase != 'done') {
    txt(R.msg, LW / 2, 36, '#eef2f8', 9, 'center');
    if (R.msg2) txt(R.msg2, LW / 2, 48, PAL.warm, 8, 'center');
  }
  /* a world record lap on the test area */ if (R.wrT > 0) {
    R.wrT--;
    drawWRBanner(LW / 2, 64, 300 - R.wrT);
  }
  if (R.phase != 'done' && p.fin == null && p.wrong > 60 && (fr >> 4) & 1)
    txt('WRONG WAY', LW / 2, 70, PAL.red, 10, 'center');
  if (R.phase == 'done') {
    finishPanel(R, p);
    hot(0, 0, LW, LH, { click: skipFinish });
  }
}
/* the finish line show can be cut short */
function skipFinish() {
  const R = RS;
  if (!R || R.phase != 'done' || R.doneT < 30 || fade) return;
  R.doneT = -1e9;
  fadeTo(() => finishSession(false));
}
/* big stopped clock at the finish, compared with your previous best and the stage record */
function finishPanel(R, p) {
  const t = R.doneT,
    tm = p.fin;
  if (tm == null) {
    txt('FINISHED', LW / 2, 46, '#eef2f8', 16, 'center');
    return;
  }
  /* the world record as it stood at the finish: a validated new record must not compare the run with itself */ if (
    R.tp0 === undefined
  )
    R.tp0 = lbTop1(R.ti);
  const tp = R.tp0,
    pb = save.best[R.ti],
    k = Math.min(1, t / 14),
    w = 190,
    h = 86,
    x0 = LW / 2 - w / 2,
    y0 = 24;
  g.save();
  g.globalAlpha = k;
  g.fillStyle = 'rgba(4,7,14,.78)';
  g.fillRect(x0, y0, w, h);
  g.fillStyle = PAL.warm;
  g.fillRect(x0, y0, w, 1.5);
  g.fillRect(x0, y0 + h - 1.5, w, 1.5);
  txt('FINISH', LW / 2, y0 + 11, PAL.lab, 7, 'center');
  const sc = 1 + Math.max(0, 1 - t / 10) * 0.6;
  g.save();
  g.translate(LW / 2, y0 + 38);
  g.scale(sc, sc);
  txt(fmt(tm), 0, 0, t < 40 && (t >> 3) & 1 ? '#ffffff' : PAL.warm, 24, 'center');
  g.restore();
  const row = (i, lab, ref, y) => {
    if (t < 26 + i * 16) return;
    const d = ref == null ? null : tm - ref,
      c = d == null ? PAL.dim : d < 0 ? PAL.grn : d == 0 ? PAL.txt : PAL.red;
    txt(lab, x0 + 10, y, PAL.lab, 6.5);
    txt(ref == null ? '-:--.--' : fmt(ref), x0 + 128, y, PAL.txt, 6.5, 'right');
    txt(d == null ? 'FIRST RUN' : (d < 0 ? '-' : '+') + Math.abs(d).toFixed(2), x0 + w - 10, y, c, 7, 'right');
  };
  row(0, 'YOUR BEST', pb || null, y0 + 58);
  if (tp) row(1, 'WORLD RECORD', tp.t, y0 + 70);
  if (t > 64) {
    const J = lbJudge(R.ti, tm),
      nb = !pb || tm < pb,
      V = typeof LBV != 'undefined' && LBV[R.ti],
      mv = V && V.t === tm && !!save.lbName;
    /* a time sent under a name is a world record only once the server has replayed it; until then the validation shows */
    if (mv && V.st != 'ok') {
      drawLbv(V, LW / 2, y0 + h + 10, J.wr);
      g.restore();
      return;
    }
    if (mv ? V.wr : J.wr) {
      if (!R.wrFan) {
        R.wrFan = 1;
        if (typeof sfxFanfare == 'function') sfxFanfare();
      }
      g.restore();
      drawWRBanner(LW / 2, y0 + h + 18, t);
      return;
    }
    const m = nb ? 'NEW PERSONAL BEST!' : '';
    if (m && (t < 80 || (t >> 4) & 1)) txt(m, LW / 2, y0 + h + 10, PAL.warm, 8, 'center');
  }
  g.restore();
}
