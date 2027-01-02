/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
/* The game itself, driven without a screen */
import test from 'node:test';
import assert from 'node:assert';
import { makeSim, META } from '../worker/sim.mjs';
import { fullThrottle, runConfig } from './runs.mjs';

const replay = (cfg, seconds) => makeSim().replay({ cfg: runConfig(cfg), bytes: fullThrottle(seconds), lap: 0 });

test('the same inputs always give the same time', async () => {
  const first = await replay({}, 120);
  assert.ok(first.t > META.minTimes[0], JSON.stringify(first));
  assert.equal(first.s.length, META.splits);
  assert.deepEqual(await replay({}, 120), first);
});

test('weather changes the time', async () => {
  const dry = await replay({ mode: 'practice' }, 120);
  const snow = await replay({ mode: 'practice', wx: 'snow' }, 120);
  assert.notDeepEqual(snow, dry);
});

for (let ti = 0; ti < META.stages; ti++) {
  test(`a race against the rivals runs on ${META.names[ti]}`, async () => {
    /* too short to finish: the run must end for that reason and no other */
    const result = await replay({ mode: 'race', ti }, 5);
    assert.ok(result.t > META.minTimes[ti] || result.why === 'nofinish', JSON.stringify(result));
  });
}

test('no list is put in order at random, as the browsers would each do it differently', async () => {
  const builtInSort = Array.prototype.sort;
  const unsteady = [];
  Array.prototype.sort = function (compare) {
    if (compare && this.length > 1) {
      const answers = new Set(Array.from({ length: 20 }, () => Math.sign(compare(this[0], this[1]))));
      if (answers.size > 1) unsteady.push(compare.toString());
    }
    return builtInSort.call(this, compare);
  };
  try {
    for (let cls = 0; cls < META.classes; cls++) await replay({ mode: 'race', cls }, 5);
  } finally {
    Array.prototype.sort = builtInSort;
  }
  assert.deepEqual(unsteady, []);
});
