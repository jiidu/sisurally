/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Keyboard, mouse, touch and gamepad */
const K = {};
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
