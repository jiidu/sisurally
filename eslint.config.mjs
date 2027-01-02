/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
import js from '@eslint/js';
import globals from 'globals';
import gameScripts from './tools/game-scripts.js';
import { createSharedScope } from './tools/shared-scope.mjs';

/* the game's scripts share one scope, and worker/replay.js joins it in the leaderboard's check */
const SHARED = [...gameScripts.gameScripts(import.meta.dirname).map(name => `js/${name}.js`), 'worker/replay.js'];
const shared = createSharedScope(SHARED, ['simMeta', 'simReplay']);

/* only rules that find mistakes: the layout is Prettier's */
export default [
  { ignores: ['worker/sim.mjs', '.wrangler/'] },
  js.configs.recommended,
  {
    files: SHARED,
    plugins: { shared: shared.plugin },
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...shared.globals } },
    rules: {
      'no-redeclare': ['error', { builtinGlobals: false }],
      'no-unused-vars': ['error', { vars: 'local', args: 'none' }],
      'shared/no-unused': 'error',
      /* the pages are drawn from top to bottom with y += ..., also after the last row */
      'no-useless-assignment': 'off'
    }
  },
  /* the scripts of the pages themselves, outside the game */
  { files: ['js/start.js', 'js/next-patch.js'], languageOptions: { sourceType: 'script', globals: globals.browser } },
  { files: ['worker/index.js'], languageOptions: { globals: globals.serviceworker } },
  { files: ['tools/*.js'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  { files: ['test/**', '**/*.mjs'], languageOptions: { globals: globals.node } }
];
