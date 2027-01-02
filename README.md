# Sisu Rally

[![Tests](https://github.com/jiidu/sisurally/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/jiidu/sisurally/actions/workflows/test.yml)
[![License: GPLv3](https://img.shields.io/badge/license-GPLv3-e0a820.svg)](LICENSE)
[![Play: sisurally.net](https://img.shields.io/badge/play-sisurally.net-e0a820.svg)](https://sisurally.net/)

A free, open source browser rally game, built on its own engine, SisuEngine.

Play: https://sisurally.net/

![Driving through a snowy forest stage, seen from behind the car](img/chase.png)

More games by me: [Jiidu's Workshop](https://jiidu.github.io/workshop/#games).

## Running it yourself
The game is plain HTML and JavaScript with no build step: serve the folder with any static web server and open `index.html`.

The world leaderboard is a Cloudflare Worker with a D1 database (`worker/index.js`, `worker/schema.sql`, `wrangler.jsonc`). A copy of the game needs its own D1 database: put its id in `wrangler.jsonc` before deploying. Without the worker the game plays normally and says the leaderboard is offline.

Every time on the world leaderboard comes with the run's recorded inputs. The checks are off for now (`CHECKS` is `"0"` in `wrangler.jsonc`): every time a named player sends goes on the board, unless it is too short to be driven at all. With `CHECKS` set to `"1"` the worker checks that the run fits the time and that the car and setup are ones the game allows. A time driven with an older version of the game (a page opened before an update) counts too. With `VERIFY` set to `"1"` too, it also drives a run of the current version again with the game's own scripts before the time goes on the board, so a time cannot be made up. That replay is off for now (`"0"`), because it turned down some honest runs. The replay runs in a Durable Object (`Verifier`), and `wrangler deploy` first builds the game's scripts into it (`node tools/build-sim.js`, which writes `worker/sim.mjs`).

A time that does not pass the checks is not thrown away: it is kept in the `rejects` table, and the game tells the player that the admins will check it.

## Resolution
RESOLUTION in the game's settings has three choices: RETRO (480x300), SHARP (960x600, 2x, the default) and ULTRA (1920x1200, 4x).

Time to draw one frame while driving, in milliseconds (less is better, 60 frames a second needs less than 16.7 ms):

| | RETRO | SHARP (2x) | ULTRA (4x) |
|---|---|---|---|
| Graphics card, winter stage from the cockpit | 7.3 | 8.0 | 8.1 |
| Graphics card, summer stage from the helicopter | 11.3 | 11.9 | 10.9 |
| Processor only, winter stage from the cockpit | 14.2 | 18.6 | 30.4 |
| Processor only, summer stage from the helicopter | 17.4 | 26.2 | 50.8 |

Measured in headless Chromium in a 1920x1200 window with DETAIL on HIGH, on an Intel Core i7-6700 with an NVIDIA GeForce GTX 1080. The figures are medians of about 150 frames from a prototype of the setting; the finished one came within 2.5 ms of them, so small differences are only noise. With a graphics card the resolution makes hardly any difference; without one it does.

## Music
Almost all the music is synthesised as you play. Some of the songs are made with [Lyrebird](https://github.com/jiidu/lyrebird), my own music generator: they are the two recordings in `audio/`, listed in `RECORDINGS` in `js/radio.js`. If they cannot be loaded, the game plays its synthesised music instead.

## Files
The scripts in `js/` are classic scripts that share one scope. `start.js` lists them in load order and loads them when PLAY is pressed, and the tools read the list from there. A file may use something from a later file only after all of them have loaded. `core.js`, `data.js`, `world.js` and `physics.js` are the engine, `track-sides.js`, `props.js`, `car-model.js`, `car-paint.js` and `scenery.js` what is seen in the world, `render.js`, `sky.js`, `world-items.js` and `render-world.js` the 3D picture, `online.js` is the leaderboard, `input.js` the keyboard, mouse, touch and gamepad, and `main.js` the main loop. `sound.js` has the audio graph and the basic tones; `songs.js`, `band.js`, `radio-beats.js` and `radio.js` make the music, and `sounds.js`, `voices.js` and `car-sound.js` the rest of the sound. The other files are the screens, one for each feature.

## Tests
`npm test` needs Node.js 24 or newer and nothing else. It joins the game's scripts like a deploy does (`tools/build-sim.js`), starts every stage, drives recorded inputs again and sends times to the leaderboard's worker with a database in memory. GitHub runs the tests on every pull request.

## Code style
The code is formatted with [Prettier](https://prettier.io/) (settings in `.prettierrc.json`). To format it after a change:

```
npx prettier --write js/*.js worker/index.js worker/replay.js tools/*.js test/*.mjs
```

Before a release, `node tools/mag-stats.js` counts the game's files again for the HOT STUFF magazine in the game.

[ESLint](https://eslint.org/) finds mistakes such as misspelt names and unused code: `npm ci` installs it and `npm run lint` runs it, as GitHub does on every pull request. The scripts share one scope, so `tools/shared-scope.mjs` tells it which names the other files define.

The line `const VERSION='...'` in `js/data.js` stays on one line exactly as it is: older copies of the game read it from the file to see that an update is out.

## Contributing

Ideas, code and media are all welcome! I make my projects in the hope that others will enjoy them and find them useful too, so feel free to join in. See [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

## License
Sisu Rally is Copyright (C) 2026 [JP Hakoluoto](https://github.com/jiidu) and is released under the GNU General Public License version 3 (GPL-3.0-only), with additional terms under section 7 of the license. See [LICENSE](LICENSE) for the license text and [ADDITIONAL-TERMS.txt](ADDITIONAL-TERMS.txt) for the additional terms.

In short, if you share a copy or a modified version:
- keep the notice **"Based on Sisu Rally by JP Hakoluoto."** with a link to the original project, https://github.com/jiidu/sisurally, in the source, in the README or credits, and in the game where players can see it (for example the credits screen);
- mark a modified version clearly as different from the original, and do not name it Sisu Rally;
- share its source code under the same license.

LICENSE and ADDITIONAL-TERMS.txt are the binding text; this summary is not.
