/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* The page's PLAY button: loads the game. In a file of its own, so that the page can forbid scripts written inside it (_headers). */
(function () {
  /* in load order; the tools read the list from here */
  const GAME_SCRIPTS = [
    'core',
    'data',
    'world',
    'track-sides',
    'props',
    'car-model',
    'car-paint',
    'render',
    'scenery',
    'sky',
    'world-items',
    'render-world',
    'physics',
    'save',
    'title',
    'garage',
    'settings',
    'visitors',
    'screens',
    'shop-models',
    'finn',
    'magazine',
    'results',
    'replay',
    'online',
    'sound',
    'radio-beats',
    'songs',
    'band',
    'radio',
    'sounds',
    'voices',
    'input',
    'car-sound',
    'main'
  ];
  let started = false;
  function goFullScreen() {
    try {
      const page = document.documentElement,
        request = page.requestFullscreen && page.requestFullscreen({ navigationUI: 'hide' });
      if (request && request.then)
        request
          .then(() => screen.orientation.lock('landscape'))
          .catch(() => {
            /* not allowed here: the player turns the phone by hand */
          });
    } catch {
      /* no full screen on this device: the game plays in the page */
    }
  }
  /* the game loads only when PLAY is pressed: the page itself stays light. The press is a user gesture,
     so on a phone it can go full screen and lock to landscape at once (Android; iPhones show the turn screen) */
  function play() {
    if (started) return;
    started = true;
    document.body.classList.add('playing');
    scrollTo(0, 0);
    if (matchMedia('(pointer:coarse)').matches) goFullScreen();
    for (const name of GAME_SCRIPTS) {
      const script = document.createElement('script');
      script.src = 'js/' + name + '.js';
      script.async = false;
      document.body.appendChild(script);
    }
  }
  document.getElementById('play').addEventListener('click', play);
  /* a link straight to the game: sisurally.net/#play */
  if (location.hash == '#play') play();
})();
