/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
/* Counts the game's own files (lines and bytes) and writes the numbers into HOT STUFF magazine's
   "HOW BIG IS SISU RALLY?" page (MAG_FILES in js/screens.js, after the MAGSTATS marker).
   Run before a release: node tools/mag-stats.js */
'use strict';
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..');
/* the files a player's browser loads: the page, the scripts in load order, and the icon */
const GAME_FILES = [
  'index.html',
  'js/core.js',
  'js/data.js',
  'js/world.js',
  'js/physics.js',
  'js/screens.js',
  'js/online.js',
  'js/main.js',
  'favicon.svg'
];
const SCREENS = path.join(ROOT, 'js', 'screens.js');

function countFile(rel) {
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const lines = text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
  return [path.basename(rel), lines, Buffer.byteLength(text, 'utf8')];
}

/* counting screens.js changes its own size, so count and write until the numbers settle */
function writeStats() {
  for (let round = 0; round < 5; round++) {
    const rows = GAME_FILES.map(countFile),
      block = rows
        .map((r, i) => (i ? '  ' : '  /*MAGSTATS*/ ') + JSON.stringify(r).replace(/"/g, "'").replace(/,/g, ', '))
        .join(',\n'),
      src = fs.readFileSync(SCREENS, 'utf8'),
      next = src.replace(/  \/\*MAGSTATS\*\/[\s\S]*?\n\];/, block + '\n];');
    if (next === src) return rows;
    fs.writeFileSync(SCREENS, next);
  }
  throw new Error('the numbers did not settle');
}
const rows = writeStats();
const lines = rows.reduce((a, r) => a + r[1], 0),
  bytes = rows.reduce((a, r) => a + r[2], 0);
console.log(`HOT STUFF: ${rows.length} files, ${lines} lines, ${(bytes / 1024).toFixed(0)} KB`);
