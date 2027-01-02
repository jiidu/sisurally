/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Visitors at the garage door and the list of sponsors */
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
  } catch (e) {
    /* the browser did not open a new tab */
  }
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
    dm = Math.max(0, roadDistances[n.s] - roadDistances[p.idx]),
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
