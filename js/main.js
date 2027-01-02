/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* The main loop: one step, one picture, and how the game starts */
function fadeTo(cb) {
  fade = { t: 0, cb };
}

function step() {
  fr++;
  for (const f of FLAKES) {
    f.y += 0.12 + f.z * 0.33;
    f.x += Math.sin(fr * 0.01 + f.z * 10) * 0.1 - 0.08 * f.z;
    if (f.y > LH) {
      f.y = -2;
      f.x = Math.random() * LW;
    }
    if (f.x < -2) f.x = LW + 1;
  }
  /* the player's reset (R) starts here, before the fade moves on, exactly as the server's replay does it (worker/replay.js) */
  if (scr == 'race' && session && session.rq && session.phase != 'pause' && !fade) {
    session.rq = 0;
    if (session.phase == 'go' && session.player.fin == null) {
      session.rqNow = 1;
      fadeTo(plReset);
    }
  }
  if (fade) {
    fade.t++;
    if (fade.t == 20) fade.cb();
    if (fade.t >= 40) fade = null;
  }
  pollPad();
  touchPoll();
  if (scr == 'race' && session) stepRace();
  if (scr == 'replay') stepReplay();
  if (scr == 'depart') {
    if (leaveFn) {
      driveIn = Math.max(0.02, driveIn - 1 / 190);
      if (driveIn <= 0.02) {
        const f = leaveFn;
        leaveFn = null;
        f();
      }
    }
  } else if (driveIn < 1) driveIn = Math.min(1, driveIn + 1 / 230);
  audioUpdate();
  stepGarageExhaust();
}
function draw() {
  HOT = [];
  rawT();
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  uiT();
  SCREENS[scr].draw();
  if (fade) {
    uiT();
    const a = fade.t < 20 ? fade.t / 20 : (40 - fade.t) / 20;
    g.fillStyle = 'rgba(0,0,0,' + a.toFixed(3) + ')';
    g.fillRect(0, 0, LW, LH);
  }
  drawTouchUI();
  uiT();
  drawSaveNote();
  if (showFps) {
    /* small, in the bottom left corner, clear of the HUD */ uiT();
    const f = Math.round(FPS),
      t = f + ' FPS' + (DET < 0.99 ? ' D' + Math.round(DET * 100) : ''),
      lw = t.length * 3.05 + 3,
      yb = scr == 'race' && session && camMode != 2 && session.phase != 'done' ? LH - 16 : LH;
    g.fillStyle = 'rgba(4,6,12,.6)';
    g.fillRect(0, yb - 8, lw, 8);
    txt(t, 1.6, yb - 2, f < 30 ? '#ff6050' : f < 45 ? '#e8c040' : '#c8d0e0', 5, 'left', 0);
  }
  if (PERF.on) {
    /* ?perf: frame rate, detail level, average ms per drawn frame (world and all), ground quads and items */ uiT();
    const t =
        Math.round(FPS) +
        ' FPS D' +
        Math.round(DET * 100) +
        '  WORLD ' +
        PERF.sw.toFixed(1) +
        'MS  DRAW ' +
        PERF.sd.toFixed(1) +
        'MS  ' +
        PERF.q +
        ' Q ' +
        PERF.n +
        ' IT',
      lw = t.length * 3.05 + 3;
    g.fillStyle = 'rgba(4,6,12,.7)';
    g.fillRect(0, 0, lw, 8);
    txt(t, 1.6, 6, '#c8d0e0', 5, 'left', 0);
  }
}
let last = performance.now(),
  acc = 0,
  FPS = 60,
  fpsN = 0,
  fpsT = performance.now(),
  fpsGood = 0,
  DET = 1,
  showFps = (() => {
    try {
      return localStorage.getItem('sisurally_fps2') == '1';
    } catch (e) {
      return false;
    }
  })();
function fpsTick(now) {
  fpsN++;
  if (now - fpsT < 500) return;
  FPS = (fpsN * 1000) / (now - fpsT);
  fpsN = 0;
  fpsT = now;
  if (PERF.on) {
    PERF.sw = PERF.dr ? PERF.w / PERF.dr : 0;
    PERF.sd = PERF.dr ? PERF.d / PERF.dr : 0;
    PERF.w = PERF.d = PERF.dr = 0;
  }
  if (OPT.det) {
    DET = DETF[OPT.det];
    return;
  }
  if (scr != 'race') return;
  if (FPS < 34) {
    DET = Math.max(0.35, DET - (FPS < 25 ? 0.15 : 0.08));
    fpsGood = 0;
  } else if (FPS > 52) {
    if (++fpsGood >= 4 && DET < 1) {
      DET = Math.min(1, DET + 0.05);
      fpsGood = 2;
    }
  } else fpsGood = 0;
}
function loop(now) {
  acc += Math.min(100, now - last);
  last = now;
  fpsTick(now);
  let n = 0;
  const SD = 1000 / 60 / (scr == 'race' ? 1.15 : 1);
  while (acc >= SD && n < 5) {
    step();
    acc -= SD;
    n++;
  }
  if (n == 5) acc = 0;
  /* draw only when the game moved on: on a 120 or 144 Hz screen the same picture is not drawn two or three times over
    (the canvas keeps the last one); the very first frame always draws */
  if (n > 0 || !drawn0) {
    drawn0 = true;
    const t0 = PERF.on ? performance.now() : 0;
    try {
      draw();
    } catch (e) {
      console.error(e);
      rawT();
    }
    if (PERF.on) {
      PERF.d += performance.now() - t0;
      PERF.dr++;
    }
  }
  requestAnimationFrame(loop);
}
let drawn0 = false;
save = loadSave();
sel = 0;
c.focus();
requestAnimationFrame(loop);
/* start the music straight away: browsers that allow autoplay play it at once, the rest stay suspended
   until the very first key, click or touch anywhere on the page, not only a click on the title screen */
initAudio();
for (const ev of ['pointerdown', 'mousedown', 'keydown', 'touchstart', 'touchend'])
  document.addEventListener(
    ev,
    () => {
      initAudio();
    },
    { capture: true, passive: true }
  );
