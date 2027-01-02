/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* The game opens next-patch.html in a tab of its own: the button closes it and the game is right there in its tab.
   A browser that will not let the page close itself (the page was opened straight from a link) goes to the game instead. */
const CLOSE_WAIT_MS = 200;
document.getElementById('close').addEventListener('click', event => {
  event.preventDefault();
  window.close();
  setTimeout(() => {
    location.href = '/';
  }, CLOSE_WAIT_MS);
});
