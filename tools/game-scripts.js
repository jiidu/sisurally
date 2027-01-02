/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
/* The game's scripts in the order the page loads them. The list itself is in js/start.js, so there is only one to keep. */
'use strict';
const fs = require('fs'),
  path = require('path');

function gameScripts(root) {
  const start = fs.readFileSync(path.join(root, 'js', 'start.js'), 'utf8'),
    list = start.match(/GAME_SCRIPTS = (\[[^\]]*\])/);
  if (!list) throw new Error('js/start.js: the list of scripts was not found');
  return [...list[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
}
module.exports = { gameScripts };
