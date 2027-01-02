/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
/* Recorded runs for the tests, in the form the game records them (js/physics.js: vinPut) */
import { META } from '../worker/sim.mjs';

export const TICKS_PER_SECOND = 60;
const COUNTDOWN_TICKS = 180;
const BYTES_PER_TICK = 4;
const STEER_STRAIGHT = 127;
const FULL_THROTTLE = 127;

/* the throttle on the floor and the wheel straight, all the way: slow, but it gets to the finish of the first stage */
export function fullThrottle(seconds) {
  const bytes = new Uint8Array((COUNTDOWN_TICKS + Math.round(seconds * TICKS_PER_SECOND)) * BYTES_PER_TICK);
  for (let i = 0; i < bytes.length; i += BYTES_PER_TICK) {
    bytes[i] = STEER_STRAIGHT;
    bytes[i + 1] = FULL_THROTTLE;
  }
  return bytes;
}

export function runConfig(changes = {}) {
  return {
    mode: 'attack',
    ti: 0,
    cls: 0,
    slot: 0,
    car: META.cars[0],
    pr: {},
    su: {},
    raceN: 0,
    coffee: false,
    sabo: false,
    wx: 'clear',
    night: false,
    sky: null,
    ...changes
  };
}
