/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* World leaderboard: every stage's best times online, under a name the player picks.
   Times go to /api/* (worker/index.js). Without a connection the game simply plays on. */
const LB = { cache: {}, off: location.protocol == 'file:', flushing: false };
/* the test area behind the garage has a leaderboard of its own, listed after the stages. Here a board goes by its stage's place in
   TRACKS, the test area by LB_TEST, a number no stage can get; the server knows the boards by boardOf (data.js) */
const LB_TEST = 1000;
const lbBoard = ti => boardOf(ti == LB_TEST ? -1 : ti);
const lbName = i => (i == LB_TEST ? 'TEST AREA' : TRACKS[i].n),
  lbBest = i => (i == LB_TEST ? save.tbest : save.best[i]),
  lbIds = () => TRACKS.map((t, i) => i).concat([LB_TEST]);
let LBW = 0;
const LBN = { txt: '', msg: '', busy: false, ret: 'world', mode: 'name' };
/* the recovery code screen: 'warn' before it is shown (someone may be watching), then 'show' */
const LBC = { st: 'warn', msg: '', busy: false, ret: 'world' };
const LB_CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
  LB_KEYS = LB_CH.split('').concat(['SPACE', 'DEL', 'OK']);

function lbPid() {
  if (!save.pid) {
    const a = new Uint8Array(16);
    crypto.getRandomValues(a);
    save.pid = Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
    writeSave();
  }
  return save.pid;
}
async function lbCall(path, body) {
  if (LB.off) {
    const e = new Error('offline');
    e.status = 503;
    throw e;
  }
  const r = await fetch(
    path,
    body
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
      : { cache: 'no-store' }
  );
  let j = null;
  try {
    j = await r.json();
  } catch (e) {
    /* not JSON: handled below as no answer */
  }
  if (!r.ok) {
    const e = new Error((j && j.error) || 'http');
    e.status = r.status;
    throw e;
  }
  return j;
}
function lbLoad(ti, force) {
  const c = LB.cache[ti];
  if (c && !force && (c.busy || Date.now() - c.at < 60000)) return;
  LB.cache[ti] = { busy: true, at: Date.now(), d: c && c.d };
  lbCall('/api/top?ti=' + lbBoard(ti) + (save && save.pid ? '&pid=' + save.pid : ''))
    .then(j => {
      LB.cache[ti] = { at: Date.now(), d: j };
    })
    .catch(e => {
      LB.cache[ti] = {
        at: Date.now(),
        err:
          e.status == 503 || e.status == 404 ? 'THE WORLD LEADERBOARD IS OFFLINE.' : 'NO CONNECTION. TRY AGAIN LATER.'
      };
    });
}

/* a new personal best waits in the save until it has been sent under the player's name */
function lbTop1(ti) {
  const c = LB.cache[ti];
  return (c && c.d && c.d.rows[0]) || null;
}
function lbMine(ti) {
  const c = LB.cache[ti];
  return (c && c.d && c.d.me) || null;
}
/* every time goes with its recorded run (runPack in physics.js): the server drives the run again before the time goes on the board.
   LBV holds each board's validation as it goes: send, run (step 0-3, p = how far the replay is), ok, review, fail or wait.
   review: the time did not pass the checks, but it is not thrown away: the admins look at it and can still approve it */
const LBV = {},
  LBV_STEPS = ['CHECKING THE RUN', 'CHECKING THE CAR', 'REPLAYING THE RUN', 'CHECKING THE FINISH TIME'],
  LBV_REVIEW_TEXT = 'YOUR TIME IS UNDER ADMIN REVIEW';
function lbQueue(ti, t, car, s, run) {
  save.lbQ = save.lbQ || {};
  const q = save.lbQ[ti];
  if (q && t >= q.t) {
    lbFlush();
    return;
  }
  const e = { t, car, v: VERSION, s: s || null, run: null };
  save.lbQ[ti] = e;
  LBV[ti] = { st: 'send', t };
  if (!run) {
    lbFlush();
    return;
  }
  /* the inputs are packed (gzip where the browser has it) before the time can be sent */
  e.packing = 1;
  lbPack(run)
    .then(p => {
      e.run = p;
    })
    .catch(() => {})
    .finally(() => {
      delete e.packing;
      if (save) writeSave();
      lbFlush();
    });
}
async function lbPack(run) {
  let b = run.bytes,
    z = 'raw';
  if (typeof CompressionStream == 'function') {
    try {
      b = new Uint8Array(
        await new Response(new Blob([run.bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
      );
      z = 'gz';
    } catch (e) {
      b = run.bytes;
      z = 'raw';
    }
  }
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
  return { cfg: run.cfg, lap: run.lap || 0, z, d: btoa(s) };
}
/* the server answers line by line as it checks the run: {step}, {p} while it replays,
   then {done, ok, t, wr, top} or {done, ok:false, review, why} */
async function lbSend(body, V) {
  const r = await fetch('/api/time', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!r.ok || !r.body) {
    let j = null;
    try {
      j = await r.json();
    } catch (e) {
      /* not JSON: handled below as no answer */
    }
    const e = new Error((j && j.error) || 'http');
    e.status = r.status;
    throw e;
  }
  const rd = r.body.getReader(),
    dec = new TextDecoder();
  let buf = '',
    fin = null;
  for (;;) {
    const { value, done } = await rd.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const ln = buf.slice(0, i);
      buf = buf.slice(i + 1);
      let m = null;
      try {
        m = JSON.parse(ln);
      } catch (e) {
        /* half a line or not JSON: the next line tells more */
      }
      if (!m) continue;
      if (m.step != null) {
        V.step = m.step;
        V.p = 0;
      }
      if (m.p != null) V.p = m.p;
      if (m.done) fin = m;
    }
  }
  if (!fin) {
    const e = new Error('cut');
    e.status = 0;
    throw e;
  }
  return fin;
}
async function lbFlush() {
  if (!save || !save.lbName || !save.lbQ || LB.off) return;
  if (LB.flushing) {
    LB.again = true;
    return;
  }
  LB.flushing = true;
  LB.again = false;
  const sv = save;
  /* before version 0.4.56 a test area time waited under the number that is now the tenth stage's */
  const waiting = sv.lbQ[TEST_BOARD];
  if (waiting && waiting.run && waiting.run.cfg.mode == 'test') {
    sv.lbQ[LB_TEST] = waiting;
    delete sv.lbQ[TEST_BOARD];
  }
  try {
    for (const k of Object.keys(sv.lbQ)) {
      const q = sv.lbQ[k],
        ti = +k;
      if (q.packing) continue;
      const V = LBV[ti] && LBV[ti].t === q.t ? LBV[ti] : (LBV[ti] = { t: q.t });
      V.st = 'run';
      V.step = 0;
      V.p = 0;
      try {
        const m = await lbSend(
          { pid: lbPid(), ti: lbBoard(ti), t: q.t, car: q.car, v: q.v || VERSION, s: q.s || null, run: q.run || null },
          V
        );
        delete sv.lbQ[k];
        if (m.ok) {
          LB.cache[ti] = { at: Date.now(), d: m.top };
          V.st = 'ok';
          V.wr = !!m.wr;
          LB.sent = true;
          lbCelebrate(ti, m);
        } else {
          V.st = m.review ? 'review' : 'fail';
          V.why = m.why || '';
          lbCelebrate(ti, m);
        }
      } catch (e) {
        if (e.status >= 400 && e.status < 500 && e.status != 429 && e.status != 409) {
          delete sv.lbQ[k];
          V.st = 'fail';
          V.why = e.message;
        } else {
          V.st = 'wait';
          break;
        }
      }
    }
  } finally {
    LB.flushing = false;
    if (save === sv) writeSave();
    if (LB.sent) {
      LB.sent = false;
      lbRankLoad(true);
    }
    if (LB.again) setTimeout(lbFlush, 0);
  }
}
/* a test area lap is told about on the road: the record is celebrated once the server has confirmed it */
function lbCelebrate(ti, m) {
  const R = session;
  if (ti != LB_TEST || !R || !R.test || scr != 'race') return;
  if (m.ok && m.wr) {
    R.wrT = 300;
    R.msg = 'LAP ' + fmt(m.t);
    R.msg2 = '';
    R.msgT = 150;
    if (typeof sfxFanfare == 'function') sfxFanfare();
  } else if (m.ok) {
    R.msg = 'LAP ' + fmt(m.t);
    R.msg2 = 'LAP VALIDATED';
    R.msgT = 120;
  } else if (m.review) {
    R.msg2 = LBV_REVIEW_TEXT;
    R.msgT = 150;
  } else {
    R.msg2 = 'THE LAP COULD NOT BE VERIFIED' + lbWhy(m.why);
    R.msgT = 150;
  }
}
/* the server's reason in brackets (time, ticks, setup...), so a player can tell what went wrong */
const lbWhy = w =>
  w
    ? ' (' +
      String(w)
        .toUpperCase()
        .replace(/[^A-Z ]/g, '')
        .slice(0, 12) +
      ')'
    : '';
/* the validation as one line with a thin bar under it */
function lbvText(V, wr) {
  if (V.st == 'run')
    return (
      (wr ? 'WORLD RECORD? ' : '') +
      'VALIDATING: ' +
      (LBV_STEPS[V.step] || '') +
      (V.step == 2 ? ' ' + Math.round((V.p || 0) * 100) + '%' : '')
    );
  if (V.st == 'review') return LBV_REVIEW_TEXT;
  if (V.st == 'fail') return 'THE RUN COULD NOT BE VERIFIED' + lbWhy(V.why);
  if (V.st == 'wait') return 'NO CONNECTION: THE TIME IS SENT LATER';
  if (V.st == 'ok') return 'RECORD VALIDATED';
  return (wr ? 'WORLD RECORD? ' : '') + (save.lbName ? 'SENDING YOUR TIME...' : 'SET YOUR NAME TO SEND YOUR TIME');
}
function drawLbv(V, cx, y, wr, sz) {
  sz = sz || 7;
  const run = V.st == 'run' || V.st == 'send';
  txt(
    lbvText(V, wr),
    cx,
    y,
    V.st == 'fail'
      ? PAL.red
      : V.st == 'ok'
        ? PAL.grn
        : V.st == 'wait' || V.st == 'review'
          ? PAL.dim
          : wr
            ? '#f6d050'
            : PAL.warm,
    sz,
    'center'
  );
  if (!run || !save.lbName) return;
  const w = 120,
    x = cx - w / 2,
    f = V.st == 'send' ? 0 : V.step < 2 ? 0.04 + V.step * 0.04 : V.step == 2 ? 0.12 + 0.8 * (V.p || 0) : 0.96;
  g.fillStyle = '#1c2640';
  g.fillRect(x, y + 3, w, 2);
  g.fillStyle = PAL.warm;
  g.fillRect(x, y + 3, w * f, 2);
  /* a light runs along the bar while the server works */ const k = (fr % 60) / 60;
  g.fillStyle = 'rgba(255,240,190,.5)';
  g.fillRect(x + w * f * k - 3, y + 3, 6, 2);
}

function lbOpen() {
  const UL = unlockedStages().concat([LB_TEST]);
  if (!UL.includes(LBW)) LBW = UL.includes(evSel) ? evSel : UL[0] || 0;
  lbFlush();
  lbLoad(LBW, true);
  go('world');
}
function lbStage(d) {
  const UL = unlockedStages().concat([LB_TEST]),
    i = UL.indexOf(LBW);
  LBW = UL[(i + d + UL.length) % UL.length];
  lbLoad(LBW);
  sfxSel();
}
function lbNameOpen() {
  LBN.first = false;
  LBN.mode = 'name';
  LBN.txt = save.lbName || '';
  LBN.msg = '';
  LBN.busy = false;
  LBN.ret = scr == 'lbname' ? LBN.ret : scr;
  go('lbname', LB_KEYS.length - 1);
}
/* ---------- recovery code: brings the name and the records back in another profile, browser or computer ---------- */
const fmtCode = c => (c || '').replace(/(.{4})(?=.)/g, '$1-');
function lbCodeOpen(ret) {
  LBC.st = 'warn';
  LBC.msg = '';
  LBC.busy = false;
  LBC.ret = ret || (scr == 'lbname' ? LBN.ret : scr);
  go('lbcode', 1);
}
function lbCodeNew() {
  if (LBC.busy) return;
  LBC.busy = true;
  LBC.msg = 'MAKING A CODE...';
  lbCall('/api/code', { pid: lbPid() })
    .then(j => {
      save.lbCode = j.code;
      writeSave();
      LBC.msg = '';
      LBC.st = 'show';
      sel = 0;
      sfxOk();
    })
    .catch(e => {
      sfxNo();
      LBC.msg = e.status == 429 ? 'TOO MANY TRIES. WAIT A WHILE.' : 'NO CONNECTION. TRY AGAIN LATER.';
    })
    .finally(() => {
      LBC.busy = false;
    });
}
function lbCodeReveal() {
  if (save.lbCode) {
    LBC.st = 'show';
    sel = 0;
    sfxOk();
  } else lbCodeNew();
}
function lbClaimOpen() {
  LBN.mode = 'code';
  LBN.txt = '';
  LBN.msg = '';
  LBN.busy = false;
  LBN.ret = scr == 'lbname' ? LBN.ret : scr;
  go('lbname', LB_KEYS.length - 1);
}
function lbClaim() {
  const c = LBN.txt.replace(/[^A-Z0-9]/g, '');
  if (c.length != 12) {
    LBN.msg = 'THE CODE HAS 12 LETTERS AND NUMBERS.';
    sfxNo();
    return;
  }
  LBN.busy = true;
  LBN.msg = 'CHECKING...';
  lbCall('/api/claim', { pid: lbPid(), code: c })
    .then(j => {
      save.pid = j.pid;
      save.lbName = j.name;
      save.lbCode = c;
      writeSave();
      LBN.busy = false;
      sfxOk();
      LB.cache = {};
      LB.rank = null;
      lbFlush().then(() => lbLoad(LBW, true));
      LBN.mode = 'name';
      LBN.txt = j.name;
      LBN.msg = 'WELCOME BACK, ' + j.name + '.';
      LBN.ok = 1;
    })
    .catch(e => {
      LBN.busy = false;
      sfxNo();
      LBN.msg =
        e.status == 404 || e.status == 400
          ? 'THAT CODE DOES NOT WORK.'
          : e.status == 429
            ? 'TOO MANY TRIES. WAIT A WHILE.'
            : 'NO CONNECTION. TRY AGAIN LATER.';
    });
}
function lbType(ch) {
  if (LBN.busy) return;
  LBN.ok = 0;
  if (LBN.mode == 'code') {
    if (ch == 'DEL') {
      LBN.txt = LBN.txt.slice(0, -1);
      sfxSel();
    } else if (ch == 'OK') lbClaim();
    else if (ch != 'SPACE' && LBN.txt.length < 12) {
      LBN.txt += ch;
      sfxSel();
    }
    LBN.msg = '';
    return;
  }
  if (ch == 'DEL') {
    LBN.txt = LBN.txt.slice(0, -1);
    sfxSel();
  } else if (ch == 'SPACE') {
    if (LBN.txt && !LBN.txt.endsWith(' ') && LBN.txt.length < 12) {
      LBN.txt += ' ';
      sfxSel();
    }
  } else if (ch == 'OK') lbNameSend();
  else if (LBN.txt.length < 12) {
    LBN.txt += ch;
    sfxSel();
  }
  LBN.msg = '';
}
function lbNameSend() {
  const n = LBN.txt.trim().replace(/ +/g, ' ');
  if (n.length < 3) {
    LBN.msg = 'AT LEAST 3 LETTERS.';
    sfxNo();
    return;
  }
  LBN.busy = true;
  LBN.msg = 'SAVING...';
  lbCall('/api/name', { pid: lbPid(), name: n })
    .then(j => {
      save.lbName = j.name;
      writeSave();
      LBN.busy = false;
      sfxOk();
      LB.cache = {};
      lbFlush().then(() => lbLoad(LBW, true));
      if (!save.lbCode) lbCodeOpen(LBN.ret || 'world');
      else go(LBN.ret || 'world', LBN.ret == 'records' ? LBW : 0);
    })
    .catch(e => {
      LBN.busy = false;
      sfxNo();
      LBN.msg =
        e.status == 409
          ? 'THAT NAME IS TAKEN. TRY ANOTHER.'
          : e.status == 400
            ? 'THAT NAME IS NOT ALLOWED.'
            : e.status == 429
              ? 'TOO MANY TRIES. WAIT A WHILE.'
              : 'NO CONNECTION. TRY AGAIN LATER.';
    });
}
/* typing on a real keyboard; arrows, Enter and Esc go on to the screen's own keys */
function lbKeyDown(e) {
  if (scr != 'lbname') return false;
  const k = e.key || '';
  if (k == 'Backspace') {
    e.preventDefault();
    lbType('DEL');
    return true;
  }
  if (k == ' ') {
    e.preventDefault();
    lbType('SPACE');
    return true;
  }
  const ch = k.toUpperCase();
  if (ch.length == 1 && LB_CH.includes(ch)) {
    e.preventDefault();
    lbType(ch);
    return true;
  }
  return false;
}

/* the account button: the name with a gear, as the name, the recovery code and an old code are all set there */
function drawGearIco(x, y, r, col) {
  g.save();
  g.translate(x, y);
  g.fillStyle = col;
  for (let i = 0; i < 8; i++) {
    g.rotate(TAU / 8);
    g.fillRect(-r * 0.2, -r, r * 0.4, r * 0.5);
  }
  g.beginPath();
  g.arc(0, 0, r * 0.7, 0, TAU);
  g.fill();
  g.fillStyle = '#0a0e1c';
  g.beginPath();
  g.arc(0, 0, r * 0.28, 0, TAU);
  g.fill();
  g.restore();
}
function acctBtn(x, y, w) {
  if (!save.lbName) {
    btn(
      'SET YOUR NAME',
      x,
      y,
      w,
      () => {
        sfxOk();
        lbNameOpen();
      },
      true
    );
    return;
  }
  const l = 'ACCOUNT: ' + save.lbName;
  btn('', x, y, w, () => {
    sfxOk();
    lbNameOpen();
  });
  g.font = 'bold 7px monospace';
  const tw0 = g.measureText(l).width,
    sz = Math.min(7, (7 * (w - 16)) / tw0),
    tw = (tw0 * sz) / 7,
    cx = x + w / 2 + 4.5;
  txt(l, cx, y + 8, PAL.txt, sz, 'center', 0);
  drawGearIco(cx - tw / 2 - 5, y + 5.5, 3.4, PAL.warm);
}
/* your best on a stage: the one in this profile, or the one on the world leaderboard if a recovery code brought back a faster one */
function myBest(ti) {
  const b = lbBest(ti),
    m = lbMine(ti);
  return m && (b == null || m.t < b) ? m.t : b;
}

/* ---------- trophies, gold titles and the world ranking ---------- */
function goldBar(x, y, w, t) {
  g.fillStyle = '#1c1406';
  g.fillRect(x, y, w, 13);
  g.fillStyle = '#d8a028';
  g.fillRect(x, y, w, 0.8);
  g.fillRect(x, y + 12.2, w, 0.8);
  txt(t, x + w / 2, y + 9.6, '#f6d050', 8, 'center', 0);
  const tw = t.length * 5.3;
  drawCup(x + w / 2 - tw / 2 - 10, y + 11.5, 2, 1);
  drawCup(x + w / 2 + tw / 2 + 10, y + 11.5, 2, 1);
}
const medal = i => (i < 3 ? i + 1 : null),
  medalTint = ['rgba(240,190,60,.16)', 'rgba(200,206,220,.12)', 'rgba(210,130,70,.13)'];

LB.rank = null;
function lbRankLoad(force) {
  const c = LB.rank;
  if (c && !force && (c.busy || Date.now() - c.at < 60000)) return;
  LB.rank = { busy: true, at: Date.now(), d: c && c.d };
  lbCall('/api/rank' + (save && save.pid ? '?pid=' + save.pid : ''))
    .then(j => {
      LB.rank = { at: Date.now(), d: j };
    })
    .catch(e => {
      LB.rank = {
        at: Date.now(),
        err:
          e.status == 503 || e.status == 404 ? 'THE WORLD LEADERBOARD IS OFFLINE.' : 'NO CONNECTION. TRY AGAIN LATER.'
      };
    });
}
const lbRankMe = () => (LB.rank && LB.rank.d && LB.rank.d.me) || null;

/* a finished run against the world, judged before the time is sent */
function lbJudge(ti, t) {
  const c = LB.cache[ti];
  if (t == null || !c || !c.d) return { online: false };
  const r0 = c.d.rows[0] || null;
  return { online: true, wr: !r0 || t < r0.t, ref: r0 };
}
function drawWRBanner(cx, cy, t) {
  const w = 226,
    h = 26,
    x = cx - w / 2,
    y = cy - h / 2,
    p = 0.5 + 0.5 * Math.sin(t * 0.15);
  g.fillStyle = 'rgba(255,200,60,' + (0.15 + 0.15 * p).toFixed(2) + ')';
  g.fillRect(x - 4, y - 4, w + 8, h + 8);
  g.fillStyle = '#1c1406';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#e0a828';
  g.fillRect(x, y, w, 1.2);
  g.fillRect(x, y + h - 1.2, w, 1.2);
  drawCup(x + 16, y + h - 3, 4, 1);
  drawCup(x + w - 16, y + h - 3, 4, 1);
  txt('NEW WORLD RECORD!', cx, y + 17, (t >> 3) & 1 ? '#fff6c0' : '#f6d050', 12, 'center', 0);
  for (let i = 0; i < 8; i++) {
    const a = t * 0.05 + i * 0.785,
      r = w * 0.52;
    g.fillStyle = 'rgba(255,240,170,' + (0.4 + 0.4 * Math.sin(t * 0.2 + i)).toFixed(2) + ')';
    g.fillRect(cx + Math.cos(a) * r - 1, cy + Math.sin(a) * h * 0.9 - 1, 2, 2);
  }
}
/* the lines under every result: the world record and your place on the stage */
function drawWorldCmp(r, y, compact) {
  const J = r.judge || {},
    me = lbMine(r.ti);
  if (!J.online) {
    txt(
      LB.off ? 'THE WORLD LEADERBOARD IS OFFLINE.' : 'NO CONNECTION TO THE WORLD LEADERBOARD.',
      LW / 2,
      y,
      PAL.dim,
      6.5,
      'center'
    );
    return y + 10;
  }
  if (J.wr)
    txt(
      J.ref ? 'PREVIOUS WORLD RECORD ' + fmt(J.ref.t) + '  ' + J.ref.name : 'THE FIRST TIME ON THE BOARD',
      LW / 2,
      y,
      PAL.lab,
      6.5,
      'center'
    );
  else {
    const d = r.time - J.ref.t;
    txt('WORLD RECORD ' + fmt(J.ref.t) + '  ' + J.ref.name, LW / 2 + 18, y, PAL.warm, 6.5, 'right');
    txt('+' + d.toFixed(2) + ' S', LW / 2 + 26, y, d < 1 ? PAL.warm : PAL.red, 7, 'left');
  }
  y += 10;
  if (!save.lbName) {
    txt('SET YOUR NAME ON THE LEADERBOARD TO GET A WORLD RANK', LW / 2, y, PAL.warm, 6, 'center');
    return y + 10;
  }
  /* this run's validation, while it goes and if it fails; once validated the place on the stage shows */
  const V = LBV[r.ti],
    ok = V && V.t === r.time && V.st == 'ok';
  if (V && V.t === r.time && !ok) {
    drawLbv(V, LW / 2, y, false, compact ? 6 : 6.5);
    return y + (compact ? 11 : 12);
  }
  const sending = save.lbQ && save.lbQ[r.ti];
  /* compact: the place on the stage and the world ranking share one line */ if (compact) {
    const t = sending
      ? 'SENDING YOUR TIME...'
      : me
        ? (ok ? 'VALIDATED: ' : '') +
          '#' +
          me.rank +
          (LB.cache[r.ti].d ? ' OF ' + LB.cache[r.ti].d.total : '') +
          ' ON THIS STAGE'
        : '';
    if (t) txt(t, LW / 2, y, me && me.rank == 1 ? '#f6d050' : PAL.txt, 6, 'center');
    return y + (t ? 9 : 0);
  }
  txt(
    sending
      ? 'SENDING YOUR TIME...'
      : me
        ? (ok ? 'VALIDATED. ' : '') +
          'YOUR PLACE ON THIS STAGE: #' +
          me.rank +
          (LB.cache[r.ti].d ? ' OF ' + LB.cache[r.ti].d.total : '')
        : '',
    LW / 2,
    y,
    me && me.rank == 1 ? '#f6d050' : PAL.txt,
    6.5,
    'center'
  );
  y += 10;
  return y;
}

/* ---------- who is playing: a ping every minute while the game is open ---------- */
LB.stats = null;
LB.runs = 0;
LB.pingAt = 0;
function lbRun() {
  LB.runs++;
}
function lbPing() {
  if (LB.off || LB.pinging || (typeof document != 'undefined' && document.hidden) || !save) return;
  LB.pinging = true;
  const n = Math.min(4, LB.runs);
  lbCall('/api/ping', { pid: lbPid(), runs: n })
    .then(j => {
      LB.runs -= n;
      LB.stats = { at: Date.now(), d: j };
    })
    .catch(() => {})
    .finally(() => {
      LB.pinging = false;
      LB.pingAt = Date.now();
    });
}
function lbStats() {
  const s = LB.stats;
  if (!s && !LB.statsBusy && !LB.off) {
    LB.statsBusy = true;
    lbCall('/api/stats')
      .then(j => {
        if (!LB.stats) LB.stats = { at: Date.now(), d: j };
      })
      .catch(() => {})
      .finally(() => (LB.statsBusy = false));
  }
  return (s && s.d) || null;
}
setInterval(() => {
  if (Date.now() - LB.pingAt >= 60000) lbPing();
}, 5000);
/* ---------- a new version on the server: the garage phone rings, and the game updates when it starts again ---------- */
let NEWV = null,
  newvCalled = null;
const verNum = v =>
  String(v)
    .split('.')
    .reduce((a, x) => a * 1000 + (parseInt(x) || 0), 0);
function verCheck() {
  if (LB.off || (typeof document != 'undefined' && document.hidden)) return;
  fetch('js/data.js', { cache: 'no-store' })
    .then(r => (r.ok ? r.text() : ''))
    .then(t => {
      const m = /const VERSION\s*=\s*'([^']+)'/.exec(t);
      if (m && verNum(m[1]) > verNum(VERSION)) NEWV = m[1];
    })
    .catch(() => {});
}
/* the call waits for a quiet moment in the garage, and comes once per new version */
function verCall() {
  if (
    !NEWV ||
    newvCalled == NEWV ||
    !save ||
    scr != 'garage' ||
    callOpen ||
    (typeof visitOpen != 'undefined' && visitOpen) ||
    driveIn < 1
  )
    return;
  save.callQ = save.callQ || [];
  save.callQ = save.callQ.filter(c => !(c && c.t == 'update'));
  save.callQ.unshift({ t: 'update', v: NEWV });
  newvCalled = NEWV;
}
setTimeout(verCheck, 30000);
setInterval(verCheck, 300000);
setInterval(verCall, 2000);
const bigN = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/* straight from the top 10 to the start of that stage: the start screen comes up with START SOLO, the run at the world record, already chosen */
function lbDrive() {
  if (fade || !save) return;
  sfxOk();
  if (LBW == LB_TEST) {
    goTestArea();
    return;
  }
  const ti = LBW,
    cd = pickCond(TRACKS[ti]);
  evSel = ti;
  pending = { mode: 'race', ti, cls: save.cls, slot: 0, wx: cd.wx, night: cd.night, sky: cd.sky };
  loadT = 0;
  loadPick = 1;
  fadeTo(() => go('loading'));
}
Object.assign(SCREENS, {
  world: {
    draw() {
      drawGarage();
      dim();
      const c = LB.cache[LBW] || {};
      panel(8, 14, 304, 172, null);
      goldBar(11, 17, 298, 'WORLD TOP 10');
      const l = hot(14, 29, 16, 14, { click: () => lbStage(-1) }),
        r = hot(290, 29, 16, 14, { click: () => lbStage(1) });
      txt('<', 22, 40, l ? PAL.warm : PAL.txt, 9, 'center');
      txt('>', 298, 40, r ? PAL.warm : PAL.txt, 9, 'center');
      txt(lbName(LBW) + (LBW == LB_TEST ? ' - BEST LAP' : ''), LW / 2, 40, PAL.warm, 9, 'center');
      let y = 53;
      txt('NAME', 36, y, PAL.lab, 5.5);
      txt('CAR', 148, y, PAL.lab, 5.5, 'center');
      txt('TIME', 300, y, PAL.lab, 5.5, 'right');
      y += 4;
      g.fillStyle = PAL.bd;
      g.fillRect(14, y, 292, 0.6);
      y += 10;
      if (c.err) para(c.err, 40, y + 20, 240, PAL.dim, 8, 7);
      else if (!c.d) txt('LOADING...', LW / 2, y + 24, PAL.dim, 7, 'center');
      else {
        const d = c.d;
        if (!d.rows.length) para('NO TIMES YET. SET THE FIRST ONE.', 40, y + 20, 240, PAL.dim, 8, 7);
        d.rows.forEach((q, i) => {
          const col = q.me ? PAL.grn : i == 0 ? '#f6d050' : PAL.txt,
            md = medal(i);
          if (md) {
            g.fillStyle = medalTint[i];
            g.fillRect(14, y - 7.5, 292, 9.4);
          }
          if (q.me) {
            g.fillStyle = 'rgba(60,140,80,.2)';
            g.fillRect(14, y - 7.5, 292, 9.4);
          }
          if (md) drawCup(26, y + 1.5, 1.6, md);
          else txt(i + 1 + '.', 30, y, PAL.dim, 6.5, 'right');
          if (i == 0) txt('WORLD RECORD', 258, y, '#c8a040', 4.6, 'right');
          txt(q.name, 36, y, col, 6.5);
          txt((carBy(q.car) || { n: '' }).n, 148, y, PAL.dim, 5.2, 'center');
          txt(fmt(q.t), 300, y, col, 6.5, 'right');
          y += 9.4;
        });
        if (d.me && !d.rows.some(q => q.me)) {
          g.fillStyle = PAL.bd;
          g.fillRect(14, y - 6, 292, 0.6);
          y += 4;
          txt(d.me.rank + '.', 30, y, PAL.dim, 6.5, 'right');
          txt(save.lbName || 'YOU', 36, y, PAL.grn, 6.5);
          txt(fmt(d.me.t), 300, y, PAL.grn, 6.5, 'right');
        }
        txt(d.total + (d.total == 1 ? ' DRIVER' : ' DRIVERS'), 18, 181, PAL.lab, 5.5);
      }
      const q = save.lbQ && save.lbQ[LBW];
      if (q && !save.lbName) txt('YOUR ' + fmt(q.t) + ' IS WAITING FOR A NAME', LW / 2, 161, PAL.warm, 6, 'center');
      /* the name and the account are set on the world leaderboard only */
      btn(LBW == LB_TEST ? 'DRIVE THE TEST AREA' : 'DRIVE THIS STAGE', 96, 166, 128, () => lbDrive(), !!save.lbName);
      backBtn();
    },
    key(k) {
      if (k == 'left' || k == 'up') lbStage(-1);
      else if (k == 'right' || k == 'down') lbStage(1);
      else if (k == 'enter' || k == 'd') lbDrive();
      else if (k == 'esc') go('records', LBW);
    }
  },
  wrank: {
    draw() {
      drawGarage();
      dim();
      panel(8, 14, 304, 172, null);
      goldBar(11, 17, 298, 'WORLD RANKING');
      lbRankLoad();
      const c = LB.rank || {};
      txt('EVERY STAGE AND THE TEST AREA: 1000 POINTS X WORLD RECORD / YOUR TIME', LW / 2, 40, PAL.lab, 5.2, 'center');
      let y = 53;
      txt('NAME', 36, y, PAL.lab, 5.5);
      txt('BOARDS', 196, y, PAL.lab, 5.5, 'center');
      txt('RECORDS', 240, y, PAL.lab, 5.5, 'center');
      txt('POINTS', 300, y, PAL.lab, 5.5, 'right');
      y += 4;
      g.fillStyle = PAL.bd;
      g.fillRect(14, y, 292, 0.6);
      y += 10;
      if (c.err) para(c.err, 40, y + 20, 240, PAL.dim, 8, 7);
      else if (!c.d) txt('LOADING...', LW / 2, y + 24, PAL.dim, 7, 'center');
      else {
        const d = c.d;
        if (!d.rows.length) para('NO DRIVERS YET. BE THE FIRST.', 40, y + 20, 240, PAL.dim, 8, 7);
        d.rows.forEach((q, i) => {
          const md = medal(i),
            col = q.me ? PAL.grn : i == 0 ? '#f6d050' : PAL.txt;
          if (md) {
            g.fillStyle = medalTint[i];
            g.fillRect(14, y - 7.5, 292, 9.4);
          }
          if (q.me) {
            g.fillStyle = 'rgba(60,140,80,.2)';
            g.fillRect(14, y - 7.5, 292, 9.4);
          }
          if (md) drawCup(26, y + 1.5, 1.6, md);
          else txt(i + 1 + '.', 30, y, PAL.dim, 6.5, 'right');
          txt(q.name, 36, y, col, 6.5);
          txt('' + q.n, 196, y, PAL.dim, 6, 'center');
          txt(q.wrs ? '' + q.wrs : '-', 240, y, q.wrs ? '#f6d050' : PAL.dim, 6, 'center');
          txt('' + q.pts, 300, y, col, 6.5, 'right');
          y += 9.4;
        });
        if (d.me && !d.rows.some(q => q.me)) {
          g.fillStyle = PAL.bd;
          g.fillRect(14, y - 6, 292, 0.6);
          y += 4;
          txt(d.me.rank + '.', 30, y, PAL.dim, 6.5, 'right');
          txt(save.lbName || 'YOU', 36, y, PAL.grn, 6.5);
          txt('' + d.me.n, 196, y, PAL.dim, 6, 'center');
          txt('' + d.me.pts, 300, y, PAL.grn, 6.5, 'right');
        }
        txt(d.total + (d.total == 1 ? ' DRIVER' : ' DRIVERS'), 18, 181, PAL.lab, 5.5);
      }
      backBtn();
    },
    key(k) {
      if (k == 'esc') go('records', LBW);
    }
  },
  lbname: {
    draw() {
      drawGarage();
      dim();
      const CM = LBN.mode == 'code';
      panel(
        40,
        24,
        240,
        164,
        CM
          ? 'ENTER YOUR RECOVERY CODE'
          : LBN.first
            ? 'WHAT IS YOUR NAME, DRIVER?'
            : save.lbName
              ? 'YOUR ACCOUNT'
              : 'YOUR NAME ON THE WORLD LEADERBOARD'
      );
      g.fillStyle = 'rgba(6,10,20,.9)';
      g.fillRect(90, 39, 140, 16);
      g.strokeStyle = PAL.bd;
      g.lineWidth = 0.8;
      g.strokeRect(90.5, 39.5, 139, 15);
      /* a code being typed is hidden but for its last character, in case someone is watching */ const shown = CM
        ? fmtCode(LBN.txt.slice(0, -1).replace(/./g, '*') + LBN.txt.slice(-1))
        : LBN.txt;
      txt(shown + ((fr >> 4) & 1 && !LBN.busy ? '_' : ''), LW / 2, 51, PAL.txt, CM ? 8.5 : 10, 'center');
      LB_KEYS.forEach((ch, i) => {
        const big = i >= LB_CH.length,
          col = big ? i - LB_CH.length : i % 10,
          row = big ? 4 : (i / 10) | 0,
          w = big ? 50 : 18,
          x = big ? 82 + col * 54 : 66 + col * 19,
          y = 61 + row * 17;
        selRow(x, y, w, 14, sel == i);
        hot(x, y, w, 14, { i, act: 1 });
        g.strokeStyle = PAL.bd;
        g.lineWidth = 0.6;
        g.strokeRect(x + 0.5, y + 0.5, w - 1, 13);
        txt(ch, x + w / 2, y + 10, sel == i ? PAL.txt : '#c8cce0', big ? 6.5 : 8, 'center');
      });
      if (LBN.msg) txt(LBN.msg, LW / 2, 158, LBN.busy ? PAL.dim : LBN.ok ? PAL.grn : PAL.red, 6.5, 'center');
      txt(
        CM
          ? save.lbName
            ? 'THIS PROFILE IS ' + save.lbName + ' NOW. A CODE SWITCHES IT TO ANOTHER NAME.'
            : 'THE CODE YOU GOT WHEN YOU PICKED YOUR NAME. DASHES DO NOT MATTER.'
          : LBN.first
            ? 'IT GOES ON THE WORLD LEADERBOARD. 3-12 LETTERS OR NUMBERS. ESC: LATER'
            : '3-12 LETTERS OR NUMBERS. TYPE, OR PICK WITH THE ARROWS.',
        LW / 2,
        168,
        PAL.lab,
        5.5,
        'center'
      );
      if (!CM) {
        if (save.lbName)
          btn('RECOVERY CODE', 62, 174, 94, () => {
            sfxOk();
            lbCodeOpen();
          });
        btn('I HAVE A CODE', save.lbName ? 164 : 113, 174, 94, () => {
          sfxOk();
          lbClaimOpen();
        });
      } else
        btn('BACK TO NAME', 113, 174, 94, () => {
          sfxSel();
          LBN.mode = 'name';
          LBN.txt = save.lbName || '';
          LBN.msg = '';
        });
      backBtn();
    },
    key(k) {
      const n = LB_KEYS.length,
        big = sel >= LB_CH.length;
      if (k == 'left') {
        sel = (sel + n - 1) % n;
        sfxSel();
      } else if (k == 'right') {
        sel = (sel + 1) % n;
        sfxSel();
      } else if (k == 'up') {
        sel = big ? 30 + (sel - LB_CH.length) * 3 : sel >= 10 ? sel - 10 : sel;
        sfxSel();
      } else if (k == 'down') {
        sel = big ? sel : sel >= 30 ? LB_CH.length + Math.min(2, ((sel - 30) / 3) | 0) : sel + 10;
        sfxSel();
      } else if (k == 'enter') lbType(LB_KEYS[sel]);
      else if (k == 'esc' && !LBN.busy) {
        if (LBN.mode == 'code') {
          LBN.mode = 'name';
          LBN.txt = save.lbName || '';
          LBN.msg = '';
          sfxSel();
        } else go(LBN.ret || 'world', LBN.ret == 'records' ? LBW : 0);
      }
    }
  },
  /* the recovery code: first a warning, as the code must not be seen by anyone else (a stream, a recording, people around) */
  lbcode: {
    draw() {
      drawGarage();
      dim();
      panel(40, 30, 240, 140, 'RECOVERY CODE');
      if (LBC.st == 'warn') {
        g.fillStyle = 'rgba(120,30,20,.35)';
        g.fillRect(48, 46, 224, 72);
        g.strokeStyle = '#d05040';
        g.lineWidth = 0.8;
        g.strokeRect(48.4, 46.4, 223.2, 71.2);
        txt('! KEEP THIS CODE SECRET !', LW / 2, 58, '#ff8070', 8, 'center', 0);
        para(
          'YOUR RECOVERY CODE WILL BE SHOWN NEXT. IF YOU ARE STREAMING OR RECORDING, OR SOMEONE ELSE CAN SEE YOUR SCREEN, HIDE THE GAME NOW. ANYONE WHO KNOWS THE CODE CAN DRIVE UNDER YOUR NAME.',
          56,
          70,
          208,
          '#e8dcd0',
          6.4,
          5.4
        );
        [
          ['OK, SHOW IT', 0],
          ['LATER', 1]
        ].forEach(([l, i]) => {
          const x = LW / 2 - 74 + i * 78,
            y = 128;
          const ov = hot(x, y, 70, 13, {
              click: () => {
                sel = i;
                SCREENS.lbcode.key('enter');
              }
            }),
            on = sel == i || ov;
          g.fillStyle = on ? (i ? 'rgba(60,70,110,.95)' : 'rgba(170,40,30,.95)') : 'rgba(10,12,26,.9)';
          g.fillRect(x, y, 70, 13);
          g.strokeStyle = i ? '#6a70a0' : '#d05040';
          g.lineWidth = 0.6;
          g.strokeRect(x + 0.3, y + 0.3, 69.4, 12.4);
          txt(l, x + 35, y + 9, on ? '#fff' : '#c8cce0', 6.4, 'center', 0);
        });
      } else {
        g.fillStyle = 'rgba(6,10,20,.92)';
        g.fillRect(70, 50, 180, 24);
        g.strokeStyle = '#d8a028';
        g.lineWidth = 0.8;
        g.strokeRect(70.4, 50.4, 179.2, 23.2);
        txt(fmtCode(save.lbCode || ''), LW / 2, 67, '#f6d050', 12, 'center', 0);
        para(
          'WRITE IT DOWN. IT BRINGS YOUR NAME ' +
            (save.lbName || '') +
            ' AND ALL YOUR RECORDS BACK ON ANY COMPUTER OR PROFILE. DELETING A PROFILE NEVER REMOVES THEM.',
          52,
          86,
          216,
          PAL.txt,
          6.4,
          5.4
        );
        txt(
          'IF SOMEONE ELSE HAS SEEN IT, MAKE A NEW ONE: THE OLD ONE STOPS WORKING.',
          LW / 2,
          126,
          PAL.lab,
          5.2,
          'center'
        );
        btn(
          'DONE',
          LW / 2 - 70,
          140,
          64,
          () => {
            sel = 0;
            SCREENS.lbcode.key('enter');
          },
          sel == 0
        );
        btn(
          'NEW CODE',
          LW / 2 + 6,
          140,
          64,
          () => {
            sel = 1;
            SCREENS.lbcode.key('enter');
          },
          sel == 1
        );
      }
      if (LBC.msg) txt(LBC.msg, LW / 2, 162, LBC.busy ? PAL.dim : PAL.red, 6.2, 'center');
      backBtn();
    },
    key(k) {
      if (LBC.busy) return;
      if (k == 'left' || k == 'right') {
        sel ^= 1;
        sfxSel();
      } else if (k == 'esc') {
        go(LBC.ret || 'world', LBC.ret == 'records' ? LBW : 0);
      } else if (k == 'enter') {
        if (LBC.st == 'warn') {
          if (sel == 0) lbCodeReveal();
          else SCREENS.lbcode.key('esc');
        } else {
          if (sel == 0) {
            sfxOk();
            SCREENS.lbcode.key('esc');
          } else lbCodeNew();
        }
      }
    }
  }
});
