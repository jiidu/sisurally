/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Career: which screen is open, the saved game, the books and the tax, and the sponsors' patience with a dirty car */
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
