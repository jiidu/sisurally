/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Screens: what each one draws and how it answers the keys (SCREENS), and moving between them */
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
      /* the rows get closer together as stages are added, so the text under them always fits */
      const rowH = Math.min(11.6, 104 / TRACKS.length);
      TRACKS.forEach((tr, i) => {
        const y = 37 + i * rowH;
        selRow(12, y - 8.3, 152, rowH - 0.6, sel == i);
        hot(12, y - 8.3, 152, rowH - 0.6, touchUI ? { i, noHover: 1 } : { i, act: 1 });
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
        let yy = Math.max(114, 37 + TRACKS.length * rowH + 4);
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
            currentWeather = WXS[Q.wx] || WXS.clear;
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
          currentWeather = WXS.clear;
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
      const R = session,
        cp = camMode == 2 && R.phase != 'done';
      HIDECAR = cp ? R.player : null;
      fitMirror();
      if (cp && OPT.mir && R.rearP && (fr % (DET < 0.6 ? 8 : 4) == 0 || !MIR.ok)) {
        const g0 = g;
        g = MC.getContext('2d');
        FOGOV = [Math.min(7, currentTrack.fogD[0]), Math.min(22, currentTrack.fogD[1])];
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
        ? [Math.min(12, currentTrack.fogD[0]), Math.min(34, currentTrack.fogD[1])]
        : camMode == 0
          ? [currentTrack.fogD[0] + 7, currentTrack.fogD[1] + 9]
          : null;
      renderWorld(R.camP || [0, 9, 0], R.camT || [0, 0, 1], R.cars, R.player, R.shake, FLAKES);
      if (currentWeather.th) wxFlash(R.phase != 'pause');
      if (PHOTO_REQ) {
        takePhoto(PHOTO_REQ);
        PHOTO_REQ = null;
      }
      uiT();
      hud();
      if (R.phase == 'pause') pauseMenu();
    },
    key(k) {
      const R = session;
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
