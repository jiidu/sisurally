/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Vehicle physics (bicycle model with tyre slip), AI drivers, race sessions.

   Units: speeds and forces are in metres, seconds and newtons. Positions on the map (cr.x, cr.z) are in world units of S metres.
   Every number below is tuned by driving: a change to any of them changes the lap times, and the world leaderboard's server
   (worker/sim.mjs, built from these scripts) must drive exactly the same physics as the game. */
const S = 2.3, // metres per world unit
  GRAVITY = 9.81, // m/s²
  TICK = 1 / 60, // one game tick, in seconds
  SUBSTEPS = 4, // the tyre forces are worked out this many times per tick, so fast slides stay stable
  ROAD_EDGE = 1.75; // half the road's width, in world units
/* a car counts as off the road this far past the road's edge (world units) */
const OFF_ROAD_MARGIN = 0.3;

/* ---------- engine and drivetrain ---------- */
/* the engine's pull: the most force the wheels get is power x final drive / TORQUE_DIVISOR, so a small engine cannot spin its tyres
   and accelerates by its power from the start. AIR_DRAG is the air's drag, so the power, not only the gearing, sets the top speed.
   The stock gearing goes longer with the engine parts (as the cube root of the power, like the air's drag), so more power gives a higher top speed */
const TORQUE_DIVISOR = 64,
  AIR_DRAG = 2;
/* four-wheel drive loses part of the power in its extra shafts and diffs (AWD_EFFICIENCY); the driven wheels of a two-wheel-drive car
   get TWO_WD_TRACTION times the pull before they spin, and use it without losing that much side grip, so two driven wheels are not half of four */
const AWD_EFFICIENCY = 0.88,
  TWO_WD_TRACTION = 1.25;
/* a tyre starts to spin at TRACTION_SLIP_START of its grip. A spinning tyre still digs: a share (SPIN_PUSH_SHARE) of the pull
   past the grip pushes on, up to SPIN_PUSH_MAX more, so a stronger engine is quicker on snow too */
const TRACTION_SLIP_START = 0.8,
  SPIN_PUSH_SHARE = 0.2,
  SPIN_PUSH_MAX = 0.15;
/* a perfect launch gives the driven wheels more grip for a moment; too many revs gives less */
const LAUNCH_GRIP_GOOD = 1.12,
  LAUNCH_GRIP_BAD = 0.6;

/* ---------- chassis ---------- */
/* anti-roll bars: grip moved between the axles per step of difference (ARB_GRIP_SHIFT), and the turn-in it gives on the arcade assist (ARB_TURN_IN).
   GRIP_ASSIST_EXP: how strongly the car's grip and tires set the assist's cornering */
const ARB_GRIP_SHIFT = 0.02,
  ARB_TURN_IN = 0.03,
  GRIP_ASSIST_EXP = 1.5;
/* the height of the centre of gravity by class: the old soft family cars pitch more, so a lift or a dab of the brake lightens the tail */
const CG_HEIGHT_BY_CLASS = [0.8, 0.65, 0.5, 0.5];
/* an axle never carries less than this share of the car's weight, however hard the weight moves to the other end */
const MIN_AXLE_LOAD = 0.2;
/* the steering lock shrinks with speed (MAX_STEER radians at a standstill, STEER_FALLOFF sets how fast it shrinks),
   and the wheels turn at most STEER_RATE radians per tick */
const MAX_STEER = 0.55,
  STEER_FALLOFF = 600,
  STEER_RATE = 0.045;
/* the shape of the tyre's grip curve (the "C" of the magic formula): how the side force builds with the slip angle */
const TYRE_CURVE_SHAPE = 1.3;

/* ---------- driving aids of the player's car ---------- */
/* countersteer: steering against a slide catches it (gain), and the yaw is damped so the catch does not overshoot */
const COUNTERSTEER_GAIN = 8,
  COUNTERSTEER_DAMP = 4;
/* on the throttle in a slide the car holds its angle instead of spinning */
const THROTTLE_SLIDE_GAIN = 4.5,
  THROTTLE_SLIDE_DAMP = 1.6;
/* full steering on the throttle at speed takes this share of the rear grip away, so the tail steps out */
const POWER_OVERSTEER = 0.14;
/* the arcade assist (player only): yaw follows the steering and the path bends toward where the nose points.
   ASSIST_YAW_TARGET: the yaw rate full steering asks for; ASSIST_YAW_GAIN and ASSIST_STRAIGHT_GAIN: how hard the yaw is pulled to it
   while steering and while going straight; ASSIST_THROTTLE_ROTATION: extra turn on the throttle; ASSIST_PATH_BEND: how hard the
   path bends toward the nose (in g); ASSIST_SLIDE_SCRUB: speed lost in a big slide (in g) */
const ARCADE_ASSIST = 1,
  ASSIST_YAW_TARGET = 20,
  ASSIST_YAW_GAIN = 2.5,
  ASSIST_STRAIGHT_GAIN = 4,
  ASSIST_PATH_BEND = 1.1,
  ASSIST_THROTTLE_ROTATION = 1,
  ASSIST_SLIDE_SCRUB = 0.3;

const driveEff = def => (def.drive == 'AWD' ? AWD_EFFICIENCY : 1);
/* no dice in the driving: everything that can change a run is seeded per stage.
   PRND is the player's own stream (the same driving always gives the same result), ARND drives the rivals. */
let PRND = rng(1),
  ARND = rng(2);

/* what ploughing through the ground beside the road costs, as a share of the car's weight: [always, per 10 m/s]. It grows from the verge
   to full depth, so a wheel over the edge is cheap and a short cut is not */
const OFFROAD_DRAG = {
  snow: [0.1, 0.16],
  packed: [0.1, 0.16],
  ice: [0.09, 0.14],
  gravel: [0.08, 0.13],
  mud: [0.1, 0.16],
  tarmac: [0.05, 0.08]
};
function setupFactors(su, tr) {
  const sf = SURF[tr.surf],
    tyreF = tyreBy(su.tyre).g[tr.surf],
    pF = Math.max(0.7, 1 - 0.12 * (su.p - sf.pOpt) ** 2),
    sOpt = 9 - 7 * tr.bump,
    hOpt = 2 + 6 * tr.bump,
    sF = Math.max(0.75, 1 - 0.008 * (su.spring - sOpt) ** 2),
    hF = Math.max(0.75, 1 - 0.006 * (su.height - hOpt) ** 2);
  return { tyreF, pF, sF, hF, sOpt, hOpt, mech: pF * sF * hF };
}
function effSetup(pr, setup) {
  const su = Object.assign({}, DEF_SETUP, setup || {});
  if (!pr.gear) su.fd = DEF_SETUP.fd;
  if (!pr.coil) {
    su.spring = 5;
    su.height = 5;
  }
  if (!pr.arb) {
    su.arbF = 5;
    su.arbR = 5;
  }
  if (!pr.lsd) {
    su.diff = DEF_SETUP.diff;
    su.split = 50;
  }
  if (!pr.bias) su.bias = DEF_SETUP.bias;
  return su;
}
/* a car ready to drive: its build (def, parts pr, setup su) turned into the numbers the physics uses, and its state on the road.
   o: { look, player, ai, name }. The short property names are read all over the game (drawing, sound, HUD, replays), so they stay;
   what each one means is noted where it is set */
function mkCar(def, pr, setup, tr, o) {
  pr = pr || {};
  o = o || {};
  const su = effSetup(pr, setup);
  const P = def.kw * 1000 * powerMul(pr) * driveEff(def),
    m = def.kg * (1 - (pr.wt2 ? 0.12 : pr.wt1 ? 0.06 : 0));
  const L = 2.45,
    a = L * (1 - def.wf),
    b = L * def.wf,
    F = setupFactors(su, tr),
    muB = SURF[tr.surf].mu * F.tyreF * F.mech * (def.grip || 1) * tyreQ(pr),
    muOff = 0.7 * tyreBy(su.tyre).g[tr.summer ? 'gravel' : 'snow'] * F.pF * tyreQ(pr);
  return {
    def,
    pr,
    su,
    F,
    look: o.look || defLook(def),
    dmg: 0,
    stuckT: 0,
    parts: carParts(def, o.look || defLook(def), pr),
    P, // engine power at the wheels, W
    m, // mass, kg
    L, // wheelbase, m
    a, // centre of gravity to the front axle, m
    b, // centre of gravity to the rear axle, m
    I: m * a * b * 1.15, // moment of inertia for turning
    /* muA: grip on the stage's tarmac patches relative to its own surface */
    muA: tr.asph ? (SURF.tarmac.mu * tyreBy(su.tyre).g.tarmac) / (SURF[tr.surf].mu * tyreBy(su.tyre).g[tr.surf]) : 1,
    /* the anti-roll bars shift grip between the ends: a stiffer bar takes grip from its own axle and gives it to the other.
     Soft front and stiff rear (1 and 10) is 18% more grip at the front and 18% less at the rear */
    muF: muB * (1 + ARB_GRIP_SHIFT * (su.arbR - su.arbF)) * (o.player ? 1.12 : 1),
    muR: muB * (1 - ARB_GRIP_SHIFT * (su.arbR - su.arbF)) * (o.player ? 1.12 : 1),
    /* the player's car corners on the arcade assist: how hard it bends the path (gk) follows the car's own grip, its tires and how well the
     setup suits the road, and how eagerly it turns in (rot) follows the anti-roll bars, so stats, parts and setup are felt in every corner */
    /* the height of the centre of gravity: the old soft family cars pitch more, so a lift or a dab of the brake lightens the tail and it steps out */
    cg: CG_HEIGHT_BY_CLASS[def.cls] || 0.5,
    gk: o.player ? Math.pow((def.grip || 1) * tyreQ(pr), GRIP_ASSIST_EXP) * F.mech : 1,
    rot: 1 + ARB_TURN_IN * (su.arbR - su.arbF),
    muOff: muOff * (o.player ? 1.15 : 1),
    betaT: o.player ? 0.7 : 0.3, // slide angle (rad) past which the car straightens itself
    cs: o.player ? 1 : 0, // the player's driving aids are on
    offK: 1.4 - 0.08 * su.height, // how deep a low car digs in beside the road
    betaK: o.player ? 10 : 7, // how hard it straightens past betaT
    /* B: the tyres' stiffness, how quickly the side force builds with the slip angle */
    B: 9 + 0.2 * (su.spring - 5) + 0.15 * (su.arbF + su.arbR - 10),
    vmax: (def.K / su.fd) * Math.cbrt(powerMul(pr)), // top speed on the gearing, m/s
    Fpeak: (P * su.fd) / TORQUE_DIVISOR, // the most pull the gearing gives, N
    /* rolling resistance on the road and off it, as a share of the weight (soft tyres roll heavier) */
    rollRoad: 0.012 + 0.006 * Math.max(0, 2 - su.p),
    rollOff: 0.045 * (1.4 - 0.08 * su.height),
    diff: su.diff / 100, // diff lock, 0 (open) to 1 (locked)
    /* trF, trR: how much pull each axle takes before it spins (two-wheel drive gets more); split: the share of the push to the rear */
    trF: def.drive == 'FWD' ? TWO_WD_TRACTION : 1,
    trR: def.drive == 'RWD' ? TWO_WD_TRACTION : 1,
    split: def.drive == 'AWD' ? su.split / 100 : def.drive == 'RWD' ? 1 : 0,
    bias: su.bias / 100, // the brakes' share at the front
    bottomRisk: Math.max(0, 2 + 4 * tr.bump - (su.height * 0.6 + su.spring * 0.3)) * 0.004 * tr.bump,
    /* the state on the road: position (world units), heading h (rad), velocity vx, vz (m/s), yaw rate r (rad/s),
       front wheel angle delta (rad), smoothed forward acceleration ax, and the readouts u (forward speed), vlat (sideways speed)
       and spd (speed), all in m/s; aF, aR: the front and rear slip angles */
    x: 0,
    z: 0,
    y: 0,
    h: 0,
    vx: 0,
    vz: 0,
    r: 0,
    delta: 0,
    ax: 0,
    u: 0,
    vlat: 0,
    spd: 0,
    thrIn: 0,
    stIn: 0,
    spin: false,
    lim: false,
    aF: 0,
    aR: 0,
    bumpT: 0,
    bounce: 0,
    off: false,
    thrOn: false,
    idx: 0,
    prog: 0,
    lat: 0,
    laps: 0,
    lapT: [],
    lapStart: 0,
    fin: null,
    wrong: 0,
    tl: [null, null],
    ph: Math.random() * 6,
    ai: o.ai || null,
    name: o.name || 'YOU',
    stuck: 0,
    rev: 0,
    lost: 0,
    /* the run data for the setup notes: ticks, on the limiter, wheelspin, off the road, understeer, bottoming out, top speed */
    tele: { n: 0, lim: 0, spin: 0, off: 0, us: 0, usN: 0, bottom: 0, vtop: 0 }
  };
}
function carY(c) {
  return c.air && c.yc != null ? c.yc : hAt(c.x, c.z);
}
function placeCar(cr, k0, lat) {
  k0 = roadIndex(k0);
  cr.air = false;
  cr.vy = 0;
  cr.yc = null;
  cr.x = roadX[k0] - roadDirZ[k0] * lat;
  cr.z = roadZ[k0] + roadDirX[k0] * lat;
  cr.h = Math.atan2(roadDirZ[k0], roadDirX[k0]);
  cr.vx = cr.vz = cr.r = 0;
  cr.y = hAt(cr.x, cr.z);
  cr.idx = k0;
  cr.tl = [null, null];
}

/* the steering lock at this forward speed (m/s) */
function maxSteerAngle(forward) {
  return MAX_STEER / (1 + (forward * forward) / STEER_FALLOFF);
}

/* one tick of a car's movement: turn the wheels, work out the tyre forces SUBSTEPS times, then the readouts the rest of the game
   uses, the run data, the height above the ground (jumps and landings), potholes and the body's bounce */
function physStep(cr, inp, isPlayer) {
  const offRoad = cr.lat > ROAD_EDGE + OFF_ROAD_MARGIN;
  cr.off = offRoad;
  turnWheels(cr, inp);
  if (cr.bumpT > 0) cr.bumpT--;
  const ground = groundUnderCar(cr, offRoad);
  let spinAny = false,
    limiterAny = false;
  for (let s = 0; s < SUBSTEPS; s++) {
    const sub = physSubstep(cr, inp, offRoad, ground);
    if (sub.limiter) limiterAny = true;
    if (sub.spinning) spinAny = true;
  }
  updateReadouts(cr, inp, spinAny, limiterAny);
  checkBottoming(cr, offRoad, isPlayer);
  recordTelemetry(cr, inp, limiterAny, offRoad);
  stepHeight(cr, isPlayer);
  checkPotholes(cr, isPlayer);
  cr.bounce = bodyBounce(cr, offRoad);
}

/* the front wheels turn toward the steering input, at most STEER_RATE per tick and within the lock at this speed */
function turnWheels(cr, inp) {
  const forward = cr.vx * Math.cos(cr.h) + cr.vz * Math.sin(cr.h);
  cr.delta += clamp(inp.steer * maxSteerAngle(forward) - cr.delta, -STEER_RATE, STEER_RATE);
}

/* the ground under the car for this tick: whether the wheels touch it, its slope (gravity pulls the car down it),
   and off the road the drag of ploughing through it and how deep the car is in it */
function groundUnderCar(cr, offRoad) {
  const slopePull = 0.22;
  return {
    onGround: cr.air ? 0 : 1,
    slopeX: cr.air ? 0 : (hAt(cr.x + 0.5, cr.z) - hAt(cr.x - 0.5, cr.z)) * slopePull,
    slopeZ: cr.air ? 0 : (hAt(cr.x, cr.z + 0.5) - hAt(cr.x, cr.z - 0.5)) * slopePull,
    offDrag: offRoad ? OFFROAD_DRAG[dirtSurf()] || OFFROAD_DRAG.snow : null,
    /* from the verge to full depth over 2.5 world units; a lower car digs in deeper */
    offDepth: offRoad ? clamp(0.15 + (cr.lat - ROAD_EDGE - OFF_ROAD_MARGIN) / 2.5, 0, 1) * cr.offK : 0
  };
}

/* the engine's push on the road: full power is capped by the gearing's pull (Fpeak) at low speed and falls off as power / speed.
   Holding the brake when (nearly) stopped reverses. Returns the force and whether the car is reversing or on the rev limiter */
function driveForce(cr, inp, forward, absForward) {
  let force = 0,
    reversing = false,
    limiter = false;
  if (inp.thr > 0) {
    if (forward < cr.vmax) force = inp.thr * Math.min(cr.Fpeak, cr.P / Math.max(absForward, 1));
    else limiter = true;
  }
  if (inp.brk > 0 && forward < 1.5 && !inp.stop) {
    reversing = true;
    if (forward > -6) force = -inp.brk * cr.Fpeak * 0.3;
  }
  if (cr.launch > 0 && cr.launchK > 0) force *= LAUNCH_GRIP_GOOD;
  return { force, reversing, limiter };
}

/* a wheel asked to push harder than its grip allows spins: the push is cut to what the tyre can take, plus a little dig */
function limitWheelspin(push, cap) {
  if (Math.abs(push) > cap * TRACTION_SLIP_START) {
    push =
      Math.sign(push) *
      cap *
      (TRACTION_SLIP_START + Math.min(SPIN_PUSH_MAX, (Math.abs(push) / cap - TRACTION_SLIP_START) * SPIN_PUSH_SHARE));
    return { push, spinning: true };
  }
  return { push, spinning: false };
}

/* the side force a tyre gives at this slip angle (the magic formula), for an axle that can take `grip` newtons */
function tyreSideForce(grip, stiffness, slipAngle) {
  return -grip * Math.sin(TYRE_CURVE_SHAPE * Math.atan(stiffness * slipAngle));
}

/* the player's driving aids, each adding to the yaw moment. slideAngle is the angle between the car's nose and its path */
function slideStability(cr, yawMoment, forward, absForward, slideAngle) {
  /* past betaT the car's own stability turns the nose back toward the path */
  if (absForward > 3 && !cr.air) {
    const excess = Math.abs(slideAngle) - cr.betaT;
    if (excess > 0) yawMoment += Math.sign(slideAngle) * cr.I * cr.betaK * excess * (forward < 0 ? -1 : 1);
  }
  return yawMoment;
}
function countersteerAid(cr, inp, yawMoment, forward, slideAngle, yawRate) {
  if (cr.cs && forward > 4 && !cr.air) {
    const against = inp.steer * Math.sign(slideAngle);
    if (against > 0.05 && Math.abs(slideAngle) > 0.05) {
      yawMoment +=
        cr.I *
        against *
        (COUNTERSTEER_GAIN * Math.sign(slideAngle) * Math.min(0.6, Math.abs(slideAngle)) - COUNTERSTEER_DAMP * yawRate);
    }
  }
  return yawMoment;
}
function throttleSlideAid(cr, inp, yawMoment, forward, slideAngle, yawRate) {
  if (cr.cs && forward > 4 && !cr.air && inp.thr > 0.15) {
    const angle = Math.abs(slideAngle);
    if (angle > 0.05) {
      /* steering further into the turn lets a small slide grow, but holds a big one */
      const into = inp.steer * Math.sign(yawRate) > 0.3 ? (angle < 0.6 ? 0.15 : 0.6) : 1;
      yawMoment +=
        cr.I *
        inp.thr *
        into *
        (THROTTLE_SLIDE_GAIN * Math.sign(slideAngle) * Math.min(0.5, angle) -
          THROTTLE_SLIDE_DAMP * yawRate * Math.min(1, angle * 3));
    }
  }
  return yawMoment;
}
/* arcade assist: the yaw follows the steering, so a full-throttle slide carries through the corner and a straight stop stays straight */
function arcadeYawAid(cr, inp, yawMoment, forward, sideways, slideAngle, yawRate) {
  if (cr.cs && ARCADE_ASSIST && forward > 4 && !cr.air) {
    const targetYaw = clamp(
        (inp.steer * ASSIST_YAW_TARGET * cr.rot * (1 + ASSIST_THROTTLE_ROTATION * inp.thr * Math.abs(inp.steer))) /
          Math.max(Math.hypot(forward, sideways), 9),
        -1.3,
        1.3
      ),
      gain =
        (inp.hb ? 0.25 : 1) *
        (Math.abs(inp.steer) < 0.15 ? ASSIST_STRAIGHT_GAIN : ASSIST_YAW_GAIN) *
        (1 + inp.brk) *
        /* a big slide the assist would only make bigger is left to the driver */
        (Math.abs(slideAngle) > 0.55 && (targetYaw - yawRate) * slideAngle < 0 ? 0.3 : 1);
    yawMoment += cr.I * gain * (targetYaw - yawRate);
  }
  return yawMoment;
}
/* arcade assist: the path bends toward where the nose points, as far as the car's grip allows */
function arcadePathBend(cr, inp, offRoad, forward, absForward, sideways, dt) {
  if (cr.cs && ARCADE_ASSIST && forward > 4 && !cr.air) {
    const speed = Math.hypot(cr.vx, cr.vz),
      slideAngle = Math.atan2(sideways, absForward);
    if (Math.abs(slideAngle) > 0.01) {
      const turn =
          Math.min(
            Math.abs(slideAngle),
            ((ASSIST_PATH_BEND * cr.gk * (offRoad ? 0.8 : 1) * GRAVITY) / speed) * dt * (0.5 + 0.5 * inp.thr)
          ) * Math.sign(slideAngle),
        c = Math.cos(turn),
        s = Math.sin(turn),
        vx = cr.vx * c + cr.vz * s,
        vz = -cr.vx * s + cr.vz * c;
      cr.vx = vx;
      cr.vz = vz;
    }
  }
}

/* one substep of the tyre forces (a bicycle model: one front and one rear wheel), moving the car on by TICK / SUBSTEPS.
   Returns whether a driven wheel spun and whether the engine hit the rev limiter */
function physSubstep(cr, inp, offRoad, ground) {
  const dt = TICK / SUBSTEPS,
    cs = Math.cos(cr.h),
    sn = Math.sin(cr.h);
  /* the velocity in the car's own frame */
  const forward = cr.vx * cs + cr.vz * sn,
    sideways = -cr.vx * sn + cr.vz * cs,
    absForward = Math.abs(forward),
    yawRate = cr.r,
    mass = cr.m,
    toFront = cr.a, // centre of gravity to the front axle
    toRear = cr.b, // centre of gravity to the rear axle
    wheelbase = cr.L,
    steerAngle = cr.delta;

  /* the weight on each axle: braking (negative cr.ax) moves weight forward, the more the higher the centre of gravity */
  const loadFront = Math.max(
      MIN_AXLE_LOAD * mass * GRAVITY,
      (mass * GRAVITY * toRear) / wheelbase - (mass * cr.ax * cr.cg) / wheelbase
    ),
    loadRear = Math.max(
      MIN_AXLE_LOAD * mass * GRAVITY,
      (mass * GRAVITY * toFront) / wheelbase + (mass * cr.ax * cr.cg) / wheelbase
    );

  /* the grip each axle has: off the road the loose stuff decides; a bump halves it for a moment; in the air there is none */
  const bumpGrip = (cr.bumpT > 0 ? 0.55 : 1) * ground.onGround,
    tarmacGrip = !offRoad && isAsphaltAt[cr.idx] ? cr.muA : 1,
    muFront = (offRoad ? cr.muOff : cr.muF * tarmacGrip) * bumpGrip,
    muRear = (offRoad ? cr.muOff : cr.muR * tarmacGrip) * bumpGrip,
    gripFront = muFront * loadFront,
    gripRear = muRear * loadRear;

  /* the engine's push, split between the axles by the drivetrain, and cut where a wheel spins.
     An open diff in a corner lets the inside wheel spin earlier */
  const drive = driveForce(cr, inp, forward, absForward),
    launchGrip = cr.launch > 0 ? (cr.launchK > 0 ? LAUNCH_GRIP_GOOD : LAUNCH_GRIP_BAD) : 1;
  let pushRear = drive.force * cr.split,
    pushFront = drive.force * (1 - cr.split);
  const cornering = Math.min(1, Math.abs(yawRate) * 1.5),
    capFront = gripFront * cr.trF * (1 - 0.3 * (1 - cr.diff) * cornering) * launchGrip,
    capRear = gripRear * cr.trR * (1 - 0.3 * (1 - cr.diff) * cornering) * launchGrip;
  const spinFront = limitWheelspin(pushFront, capFront),
    spinRear = limitWheelspin(pushRear, capRear);
  pushFront = spinFront.push;
  pushRear = spinRear.push;

  /* the brakes, shared by the brake bias; a wheel braked past its grip locks */
  let lockFront = false,
    lockRear = false;
  if (inp.brk > 0 && !drive.reversing) {
    const brakeForce = inp.brk * mass * GRAVITY * (muFront + muRear) * 0.5,
      brakeFront = brakeForce * cr.bias,
      brakeRear = brakeForce * (1 - cr.bias),
      direction = Math.sign(forward);
    pushFront -= direction * Math.min(brakeFront, gripFront * 0.95);
    pushRear -= direction * Math.min(brakeRear, gripRear * 0.95);
    lockFront = brakeFront > gripFront * 0.95;
    lockRear = brakeRear > gripRear * 0.95;
  }
  if (inp.hb) pushRear -= Math.sign(forward) * Math.min(gripRear * 0.5, absForward * mass * 2);

  /* the slip angles: how far each wheel's path is from where it points */
  const slipSpeed = Math.max(absForward, 2.5),
    slipFront = Math.atan2(sideways + toFront * yawRate, slipSpeed) - steerAngle * (forward < -0.5 ? -1 : 1),
    slipRear = Math.atan2(sideways - toRear * yawRate, slipSpeed);
  let sideFront = tyreSideForce(gripFront, cr.B, slipFront),
    sideRear = tyreSideForce(gripRear, cr.B, slipRear);

  /* the friction circle: grip used to push or brake is not there for cornering. A spinning or locked wheel, the handbrake
     and power oversteer take more */
  const powerOversteer =
    cr.cs && absForward > 10 && !offRoad
      ? POWER_OVERSTEER * clamp((Math.abs(inp.steer) - 0.5) / 0.5, 0, 1) * clamp(inp.thr * 1.5, 0, 1)
      : 0;
  const sideLimitFront =
      Math.sqrt(Math.max(0, gripFront * gripFront - (pushFront / cr.trF) ** 2)) *
      (spinFront.spinning ? 0.85 : 1) *
      (lockFront ? (cr.cs ? 0.85 : 0.3) : 1),
    sideLimitRear =
      Math.sqrt(Math.max(0, gripRear * gripRear - (pushRear / cr.trR) ** 2)) *
      (spinRear.spinning ? 0.8 : 1) *
      (lockRear ? (cr.cs ? 0.85 : 0.3) : 1) *
      (inp.hb ? 0.3 : 1) *
      (1 - powerOversteer);
  sideFront = clamp(sideFront, -sideLimitFront, sideLimitFront);
  sideRear = clamp(sideRear, -sideLimitRear, sideLimitRear);

  /* what holds the car back: rolling resistance, ploughing through the ground beside the road, and the air */
  const rollDirection = clamp(forward / 0.5, -1, 1),
    rolling =
      (offRoad ? cr.rollOff : cr.rollRoad) * mass * GRAVITY * rollDirection +
      (ground.offDrag
        ? ground.offDepth *
          (ground.offDrag[0] + (ground.offDrag[1] * absForward) / 10) *
          mass *
          GRAVITY *
          rollDirection *
          ground.onGround
        : 0),
    drag = AIR_DRAG * forward * absForward,
    cosSteer = Math.cos(steerAngle),
    sinSteer = Math.sin(steerAngle);

  /* the total force in the car's frame, and the turning moment about its centre of gravity.
     A locked diff resists turning while it drives */
  const forceForward = pushFront * cosSteer - sideFront * sinSteer + pushRear - drag - rolling,
    forceSideways = pushFront * sinSteer + sideFront * cosSteer + sideRear;
  let yawMoment =
    toFront * (sideFront * cosSteer + pushFront * sinSteer) -
    toRear * sideRear -
    cr.diff * 0.25 * Math.abs(drive.force) * yawRate * ground.onGround;
  const slideAngle = Math.atan2(sideways, absForward);
  yawMoment = slideStability(cr, yawMoment, forward, absForward, slideAngle);
  yawMoment = countersteerAid(cr, inp, yawMoment, forward, slideAngle, yawRate);
  yawMoment = throttleSlideAid(cr, inp, yawMoment, forward, slideAngle, yawRate);
  yawMoment = arcadeYawAid(cr, inp, yawMoment, forward, sideways, slideAngle, yawRate);

  /* the arcade assist scrubs speed in a big slide */
  let forceForwardAided = forceForward;
  if (cr.cs && ARCADE_ASSIST && forward > 8 && !cr.air) {
    const angle = Math.abs(slideAngle);
    if (angle > 0.2) forceForwardAided -= mass * GRAVITY * ASSIST_SLIDE_SCRUB * Math.min(1, (angle - 0.2) / 0.4);
  }

  /* move the car: accelerate (and slide down slopes), bend the path, turn */
  const accelForward = forceForwardAided / mass,
    accelSideways = forceSideways / mass;
  cr.ax += (accelForward - cr.ax) * 0.1;
  cr.vx += (cs * accelForward - sn * accelSideways - GRAVITY * ground.slopeX) * dt;
  cr.vz += (sn * accelForward + cs * accelSideways - GRAVITY * ground.slopeZ) * dt;
  arcadePathBend(cr, inp, offRoad, forward, absForward, sideways, dt);
  let newYawRate = yawRate + (yawMoment / cr.I) * dt;
  /* nearly stopped: the yaw follows the wheels and a slow sideways creep dies away. Counted from the whole speed, not the forward part,
     so a car swung sideways by the handbrake keeps its slide instead of stopping dead */
  const speed = Math.hypot(forward, sideways);
  if (speed < 3 && !cr.air) {
    const k = speed / 3,
      wheelYaw = (forward * Math.tan(steerAngle)) / wheelbase;
    newYawRate = newYawRate * k + wheelYaw * (1 - k);
    const f2 = cr.vx * cs + cr.vz * sn,
      s2 = (-cr.vx * sn + cr.vz * cs) * (0.9 + 0.1 * k);
    cr.vx = cs * f2 - sn * s2;
    cr.vz = sn * f2 + cs * s2;
  }
  cr.r = newYawRate;
  cr.h += newYawRate * dt;
  cr.x += (cr.vx * dt) / S;
  cr.z += (cr.vz * dt) / S;
  cr.aF = slipFront;
  cr.aR = slipRear;
  return { spinning: spinFront.spinning || spinRear.spinning, limiter: drive.limiter };
}

/* what the rest of the game reads off the car: speed along and across it, whether it spins its wheels, is on the limiter or on the gas */
function updateReadouts(cr, inp, spinAny, limiterAny) {
  const cs = Math.cos(cr.h),
    sn = Math.sin(cr.h);
  cr.u = cr.vx * cs + cr.vz * sn;
  cr.vlat = -cr.vx * sn + cr.vz * cs;
  cr.spd = Math.hypot(cr.vx, cr.vz);
  cr.slipAmt = Math.abs(cr.vlat);
  cr.spin = spinAny && inp.thr > 0;
  cr.lim = limiterAny;
  cr.thrOn = inp.thr > 0.1;
}

/* a car set up too low or too soft for a bumpy road bottoms out now and then: a thump and a moment of less grip */
function checkBottoming(cr, offRoad, isPlayer) {
  if (
    !offRoad &&
    cr.bottomRisk > 0 &&
    cr.spd > 5 &&
    (isPlayer ? PRND : ARND)() < cr.bottomRisk * Math.min(1, cr.spd / 20)
  ) {
    cr.bumpT = 8;
    cr.tele.bottom++;
    if (isPlayer) sfxThump(0.07);
  }
}

/* the run data the setup notes are made from */
function recordTelemetry(cr, inp, limiterAny, offRoad) {
  const t = cr.tele;
  t.n++;
  if (limiterAny && inp.thr > 0) t.lim++;
  if (cr.spin && cr.spd > 9) t.spin++;
  if (offRoad) t.off++;
  if (cr.spd > t.vtop) t.vtop = cr.spd;
  /* understeer: the front slipping more than the rear while turning */
  if (Math.abs(cr.r) > 0.12 && cr.spd > 8) {
    t.us += Math.abs(cr.aF) - Math.abs(cr.aR);
    t.usN++;
  }
}

/* the car's height: on the ground it follows the road; off a crest it takes off and flies until it lands */
function stepHeight(cr, isPlayer) {
  const groundH = hAt(cr.x, cr.z),
    gravityW = GRAVITY / S, // gravity in world units
    speedW = cr.spd / S; // speed in world units
  if (cr.yc == null) {
    cr.yc = groundH;
    cr.vy = 0;
  }
  if (isPlayer) {
    if (cr.air) {
      cr.airF = (cr.airF || 0) + 1;
      if (cr.airF == 26 && session && !session.airShot) {
        session.airShot = 1;
        photoAsk(TRACKS[session.ti].n + ' - BIG AIR', 'air');
      }
    } else cr.airF = 0;
  }
  if (cr.air) {
    cr.vy -= gravityW * TICK * (cr.airG || 1);
    cr.yc += cr.vy * TICK;
    if (cr.yc <= groundH) landCar(cr, groundH, isPlayer);
  } else followGround(cr, groundH, gravityW, speedW);
}
function landCar(cr, groundH, isPlayer) {
  if (cr.vy < -2) {
    cr.bumpT = 8;
    if (isPlayer) {
      sfxThump(Math.min(0.2, -cr.vy * 0.03));
      session.shake = Math.min(10, session.shake - cr.vy * 1.5);
    }
  }
  cr.yc = groundH;
  cr.vy = 0;
  cr.air = false;
}
function followGround(cr, groundH, gravityW, speedW) {
  const dirX = speedW > 0.1 ? cr.vx / S / speedW : 0,
    dirZ = speedW > 0.1 ? cr.vz / S / speedW : 0;
  const heightAhead = d => hAt(cr.x + dirX * d, cr.z + dirZ * d);
  cr.vy = ((heightAhead(1.5) - heightAhead(-1.5)) / 3) * speedW;
  cr.yc = groundH;
  /* the slope is read over three metres and the ground ahead is averaged, so ripples and potholes cannot launch the car */
  if (speedW > 4) {
    const tau = 0.16, // how far ahead in time the car looks for the ground falling away
      lookAhead = speedW * tau,
      groundAhead = (heightAhead(lookAhead - 0.6) + heightAhead(lookAhead) + heightAhead(lookAhead + 0.6)) / 3,
      flightH = groundH + cr.vy * tau - 0.5 * gravityW * tau * tau,
      onJump = jumpIndexes.some(k => {
        const d = cr.idx - k;
        return d >= -4 && d <= 10;
      });
    if (groundAhead < flightH - (onJump ? 0.08 : 0.4)) {
      cr.air = true;
      cr.airG = 1;
      /* off the lip of a real jump the car leaves at the angle of the ramp behind it, with a kick, and floats a little: big air on the jumps only.
         Elsewhere the ground must fall well away first, so ripples and potholes do not launch the car */
      if (onJump) {
        const rampVy = ((groundH - heightAhead(-1.2)) / 1.2) * speedW;
        cr.vy = Math.max(cr.vy, rampVy) * JUMP_KICK;
        cr.airG = 0.78;
      }
    }
  }
}

/* a pothole: a jolt and a moment of less grip, then the car cannot hit another for a while */
function checkPotholes(cr, isPlayer) {
  if (cr.holeT > 0) cr.holeT--;
  else if (!cr.air && cr.spd > 7 && HOLE[Math.round(cr.x) * M + Math.round(cr.z)]) {
    cr.bumpT = 6;
    cr.holeT = 25;
    if (isPlayer) {
      sfxThump(0.11);
      session.shake = Math.min(10, session.shake + 3);
    }
  }
}

/* how much the body shakes on its springs, for the picture: more off the road and over bumps, more with speed */
function bodyBounce(cr, offRoad) {
  return cr.air
    ? 0
    : ((offRoad ? 0.05 : 0.012) + (cr.bumpT > 0 ? 0.06 : 0)) *
        Math.abs(Math.sin(fr * 0.9 + cr.ph)) *
        Math.min(1, cr.spd / 10);
}

function playerInput(cr) {
  const up = K.ArrowUp || K.KeyW,
    dn = K.ArrowDown || K.KeyS,
    l = K.ArrowLeft || K.KeyA,
    r = K.ArrowRight || K.KeyD,
    pd = PAD || TCH || { steer: 0, thr: 0, brk: 0, hb: false };
  if (PAD && TCH) {
    pd.steer = pd.steer || TCH.steer;
    pd.thr = Math.max(pd.thr, TCH.thr);
    pd.brk = Math.max(pd.brk, TCH.brk);
    pd.hb = pd.hb || TCH.hb;
  }
  /* every input is rounded to 1/127 before the car sees it, so the recorded run (VIN below) is exactly what was driven */
  cr.thrIn = q127(Math.max(clamp(cr.thrIn + (up ? 0.12 : -0.3), 0, 1), pd.thr));
  const ts = r || l ? (r ? 1 : 0) - (l ? 1 : 0) : pd.steer;
  cr.stIn = q127(cr.stIn + clamp(ts - cr.stIn, -0.14, 0.14));
  return { thr: cr.thrIn, brk: q127(dn ? 1 : pd.brk), steer: cr.stIn, hb: !!K.Space || pd.hb };
}
/* ---------- the recorded run: one tick is 4 bytes (steering, throttle, brake, flags). The world leaderboard's server drives
   the run again from these alone and takes its own finish time (worker/index.js); there session.vin feeds them back in ---------- */
const VIN_HB = 1,
  VIN_RESET = 2,
  VIN_UP = 4,
  VIN_MAX = 15 * 60 * 60,
  q127 = x => Math.round(clamp(x, -1, 1) * 127) / 127;
function vinPut(R, o, up) {
  if (!R.vrec || R.vin) return;
  const f = (o.hb ? VIN_HB : 0) | (R.rqNow ? VIN_RESET : 0) | (up ? VIN_UP : 0);
  R.rqNow = 0;
  R.vrec.push(Math.round(o.steer * 127) + 127, Math.round(o.thr * 127), Math.round(o.brk * 127), f);
}
function vinGet(R, cr) {
  const v = R.vin,
    i = (R.t - 1) * 4;
  if (i + 3 >= v.length) return { thr: 0, brk: 1, steer: 0, hb: false, up: false };
  const o = {
    steer: (v[i] - 127) / 127,
    thr: v[i + 1] / 127,
    brk: v[i + 2] / 127,
    hb: !!(v[i + 3] & VIN_HB),
    up: !!(v[i + 3] & VIN_UP)
  };
  if (cr) {
    cr.thrIn = o.thr;
    cr.stIn = o.steer;
  }
  return o;
}
/* the player's input for this tick: read live and recorded, or played back from a recorded run */
function plIn(cr) {
  const R = session;
  if (R.vin) return vinGet(R, cr);
  const o = playerInput(cr);
  vinPut(R, o, false);
  return o;
}
/* what a run needs to be driven again: everything that goes into startSession besides the stage */
function runCfg(mode, ti, cls, slot, coffee, sabo) {
  const own = save.owned[save.car];
  return {
    mode,
    ti,
    cls,
    slot: slot || 0,
    car: save.car,
    pr: Object.assign({}, own.parts),
    su: Object.assign({}, own.setups[ti] || {}),
    raceN: save.raceN || 0,
    coffee: !!coffee,
    sabo: !!sabo,
    wx: currentWeather.id || currentWeather.k || 'clear',
    night: !!NIGHT,
    sky: DAWN || null,
    v: VERSION
  };
}
/* the run so far, ready to send: the inputs as bytes up to now */
function runPack(R, extra) {
  return Object.assign({ cfg: R.cfg, bytes: Uint8Array.from(R.vrec) }, extra || {});
}
/* the player's own reset (R): asked for by the key, done by the main loop at the start of a tick so it lands in the recording */
function plReset() {
  const R = session;
  resetCar(R.player);
  R.camP = null;
  R.msg = 'BACK ON THE ROAD';
  R.msg2 = '';
  R.msgT = 90;
}
/* a fair shuffle that draws the same numbers in every browser (sort with a random comparator does not) */
function shuffleR(a, R) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (R() * (i + 1)) | 0,
      t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

function raceOrd(cars) {
  return cars
    .slice()
    .sort((a, b) =>
      a.fin != null && b.fin != null
        ? a.fin - b.fin
        : a.fin != null
          ? -1
          : b.fin != null
            ? 1
            : a.dnf && !b.dnf
              ? 1
              : b.dnf && !a.dnf
                ? -1
                : b.prog - a.prog
    );
}
function hazLo(i, lo) {
  for (const h of roadHazards) {
    let d = h.k - i;
    if (!isOpenRoad) {
      if (d < -ROAD_POINTS / 2) d += ROAD_POINTS;
      if (d > ROAD_POINTS / 2) d -= ROAD_POINTS;
    }
    if (d > -5 && d < 45) return -h.side * 1.05;
  }
  return lo;
}
/* pacenotes: the co-driver calls the next corner over the intercom and a small sign shows it */
function paceNotes(p, R) {
  if (!isOpenRoad || !paceNoteList.length) return;
  R.noteT = (R.noteT || 0) + 1;
  while (R.ni < paceNoteList.length && paceNoteList[R.ni].s <= p.idx) R.ni++;
  const n = paceNoteList[R.ni];
  if (!n || n.called) return;
  const dm = roadDistances[n.s] - roadDistances[p.idx];
  if (dm > Math.max(55, p.spd * 3.2)) return;
  n.called = true;
  R.note = n;
  R.noteT = 0;
  const nx = paceNoteList[R.ni + 1];
  R.noteInto = nx && roadDistances[nx.s] - roadDistances[n.e] < 35 ? nx : null;
  if (typeof voxCall == 'function')
    voxCall(
      { EASY: 3, MEDIUM: 4, SHARP: 4, HAIRPIN: 5, JUMP: 3 }[n.sev] + (R.noteInto ? 3 : 0) + ((Math.random() * 2) | 0),
      n.sev == 'HAIRPIN' || n.sev == 'JUMP'
    );
}
function hazWarn(p, R) {
  for (const h of roadHazards) {
    if (h.warned) continue;
    let dm = roadDistances[h.k] - roadDistances[p.idx];
    if (!isOpenRoad && dm < 0) dm += roadDistances[ROAD_POINTS - 1];
    if (dm > 0 && dm < 190) {
      h.warned = true;
      R.msg = 'CAUTION!';
      R.msg2 = h.t == 'rock' ? 'ROCK ON THE ROAD' : 'FALLEN TREE ON THE ROAD';
      R.msgT = 110;
    }
  }
}
/* jumps: a rival takes each jump only as fast as lets it land on the road. Off the lip the car flies straight on, and where the
   road bends after the jump a flat-out car came down off the road, sideways, into the trees. For every jump the flight is played out
   as physStep does it (the ramp's kick and the floaty gravity) at falling speeds, and the fastest one that lands close to the line
   and nearly straight becomes the speed limit at the lip. aiInput brakes for it like for a corner. */
/* the kick off a jump's lip, on the ramp's own climb: 1.04 (was 1.3) makes the flight about 20% shorter */
const JUMP_KICK = 1.04;
let JUMP_SPEED_LIMIT = null,
  JUMP_SPEED_TRACK = null;
function jumpSpeeds() {
  JUMP_SPEED_TRACK = currentTrack;
  JUMP_SPEED_LIMIT = new Float32Array(ROAD_POINTS).fill(99);
  const GU = GRAVITY / S;
  for (const k0 of jumpIndexes) {
    /* the car leaves where the ramp is steepest, a few points before the crest; the ramp is not even across
   the road, so the steepest line anywhere on it counts */ let ks = k0,
      slope = 0;
    for (let k = k0 - 8; k <= k0; k++)
      for (let lat = -1.5; lat <= 1.5; lat += 0.5) {
        const q = roadIndex(k),
          x = roadX[q] - roadDirZ[q] * lat,
          z = roadZ[q] + roadDirX[q] * lat,
          hS = d => hAt(x + roadDirX[q] * d, z + roadDirZ[q] * d),
          sl = Math.max((hS(0) - hS(-1.2)) / 1.2, (hS(1.5) - hS(-1.5)) / 3);
        if (sl > slope) {
          slope = sl;
          ks = q;
        }
      }
    const lx = roadX[ks],
      lz = roadZ[ks],
      dx = roadDirX[ks],
      dz = roadDirZ[ks],
      h0 = hAt(lx, lz);
    let vOk = 12;
    for (let v = 46; v >= 12; v -= 1) {
      const sp = v / S;
      let x = lx,
        z = lz,
        y = h0,
        vy = slope * sp * JUMP_KICK,
        t = 0;
      while (t < 4) {
        t += TICK;
        x += dx * sp * TICK;
        z += dz * sp * TICK;
        vy -= GU * 0.78 * TICK;
        y += vy * TICK;
        if (t > 0.05 && y <= hAt(x, z)) break;
      }
      let bi = k0,
        bd = 1e9;
      for (let j = 0; j < 220; j++) {
        const q = roadIndex(k0 + j),
          d = Math.hypot(roadX[q] - x, roadZ[q] - z);
        if (d < bd) {
          bd = d;
          bi = q;
        }
      }
      const across = Math.abs(dx * roadDirZ[bi] - dz * roadDirX[bi]);
      if (bd < 0.9 && v * across < 4) {
        vOk = v;
        break;
      }
    }
    for (let j = -14; j <= 2; j++)
      JUMP_SPEED_LIMIT[roadIndex(k0 + j)] = Math.min(JUMP_SPEED_LIMIT[roadIndex(k0 + j)], vOk);
  }
}
/* ---------- the rivals' driving ---------- */
/* a rival drives by looking down the road: it brakes for the slowest corner (or jump) it can still reach, steers for a point ahead
   on its racing line, and eases off the throttle when its tyres slip (its own traction control, cr.tc) */
function aiInput(cr) {
  const ai = cr.ai,
    forward = cr.u,
    absForward = Math.abs(forward);
  if (JUMP_SPEED_TRACK !== currentTrack) jumpSpeeds();
  if (cr.dnf) return { thr: 0, brk: absForward > 1 ? 0.35 : 1, steer: 0, hb: false, stop: true };
  const mistake = cr.err,
    /* the grip the rival dares to use */
    grip = Math.min(cr.muF, cr.muR) * (ai.mu || 0.78) * ai.skill;
  const targetSpeed = aiTargetSpeed(cr, forward, grip, mistake && mistake.t == 'late' ? 1.4 : 1),
    line = hazLo(
      cr.idx,
      ai.line * Math.sin(cr.idx * 0.02 + ai.ph) * 0.5 + (mistake && mistake.t == 'wide' ? mistake.side * 3.2 : 0)
    ),
    steer = aiSteer(cr, forward, absForward, line);
  let thr = 0,
    brk = 0;
  if (forward < targetSpeed - 0.5) thr = 1;
  else if (forward > targetSpeed + 0.8) brk = clamp((forward - targetSpeed) * 0.5, 0, 0.85);
  else thr = 0.45;
  aiTractionControl(cr, absForward);
  const corner = clamp(roadCurvature[cr.idx] * 40, 0, 1);
  thr *= cr.tc * (1 - 0.35 * corner);
  if (mistake && mistake.t == 'spin' && session.time < mistake.t0 + 0.45)
    return { thr: 1, brk: 0, steer: mistake.side, hb: true };
  /* stuck against something: back out for a moment with the wheels turned the other way */
  if (cr.rev > 0) {
    cr.rev--;
    return { thr: 0, brk: 1, steer: -steer, hb: false };
  }
  if (absForward < 1 && thr > 0) cr.stuck++;
  else cr.stuck = Math.max(0, cr.stuck - 2);
  if (cr.stuck > 90) {
    cr.rev = 50;
    cr.stuck = 0;
  }
  return { thr, brk, steer, hb: false };
}
/* the speed to drive at now: the lowest of what every corner and jump within braking distance allows, given that the car can
   still brake (with half its grip) over the road between. A rival late on the brakes (lateFactor) overestimates it */
function aiTargetSpeed(cr, forward, grip, lateFactor) {
  let target = 99,
    dist = 0;
  const brakingDist = (forward * forward) / (2 * grip * GRAVITY * 0.5) + 12;
  for (let j = 0; j < 200 && dist < brakingDist; j++) {
    const k = roadIndex(cr.idx + j),
      cornerSpeed = Math.min(Math.sqrt((grip * GRAVITY) / (roadCurvature[k] + 1e-4)), JUMP_SPEED_LIMIT[k]),
      allowed = Math.sqrt(cornerSpeed * cornerSpeed + 2 * grip * GRAVITY * 0.5 * Math.max(0, dist - 3)) * lateFactor;
    if (allowed < target) target = allowed;
    dist += roadSegmentLengths[k];
  }
  return target;
}
/* steering: aim at a point ahead on the line (pure pursuit), catch a slide, follow the road's bend and keep near the line.
   Returns the steering input, -1 to 1 */
function aiSteer(cr, forward, absForward, line) {
  const segMetres = (pathLen / ROAD_POINTS) * S,
    ahead = Math.max(3, Math.round((6 + absForward * 0.5) / segMetres)),
    k = roadIndex(cr.idx + ahead);
  const aimX = roadX[k] - roadDirZ[k] * line,
    aimZ = roadZ[k] + roadDirX[k] * line,
    aimDist = Math.max(3, Math.hypot(aimX - cr.x, aimZ - cr.z) * S),
    headingError = wrapA(Math.atan2(aimZ - cr.z, aimX - cr.x) - cr.h);
  const slideAngle = absForward > 3 ? Math.atan2(cr.vlat, absForward) : 0;
  const i0 = cr.idx,
    offLine = (cr.x - roadX[i0]) * -roadDirZ[i0] + (cr.z - roadZ[i0]) * roadDirX[i0] - line,
    roadBend = Math.sign(roadTurn[roadIndex(i0 + 3)]) * roadCurvature[roadIndex(i0 + 3)];
  let wheelAngle =
    Math.atan((cr.L * 2 * Math.sin(headingError)) / aimDist) +
    slideAngle * 0.6 +
    0.3 * (forward * roadBend - cr.r) -
    clamp(offLine * 0.05, -0.12, 0.12);
  if (forward < -0.5) wheelAngle = -wheelAngle;
  return clamp(wheelAngle / maxSteerAngle(forward), -1, 1);
}
/* the rival's traction control: slipping tyres cut the throttle fast, grip brings it back slowly; at low speed it never cuts much */
function aiTractionControl(cr, absForward) {
  cr.tc = cr.tc == null ? 1 : cr.tc;
  if (absForward > 6 && (cr.spin || Math.abs(cr.aR) > 0.22 || Math.abs(cr.aF) > 0.17))
    cr.tc = Math.max(0.05, cr.tc * 0.85);
  else cr.tc = Math.min(1, cr.tc + 0.025);
  if (absForward < 8) cr.tc = Math.max(cr.tc, 0.75);
}

function aiErrors(cr, R) {
  const sk = cr.ai.skill;
  if (cr.dnfAt && !cr.dnf && cr.fin == null && R.time > cr.dnfAt) {
    cr.dnf = true;
    cr.err = null;
    for (let i = 0; i < 6; i++) addDamage(cr);
    if (R.player.fin == null && R.phase != 'done') {
      R.msg = cr.name + ' RETIRES';
      R.msg2 = ['ENGINE FAILURE', 'BROKEN DRIVESHAFT', 'OUT OF FUEL', 'GEARBOX GAVE UP'][(ARND() * 4) | 0];
      R.msgT = 170;
    }
    return;
  }
  if (cr.dnf || cr.fin != null) return;
  if (!cr.err && R.time > cr.errNext) {
    const ts = ['late', 'wide', 'wide', 'spin'];
    cr.err = { t: ts[(ARND() * 4) | 0], side: ARND() < 0.5 ? -1 : 1, t0: R.time, end: R.time + 1.6 + ARND() * 1.6 };
    cr.offMsg = false;
  }
  if (cr.err) {
    if (cr.lat > 3 && !cr.offMsg && R.msgT <= 0 && R.phase != 'done' && R.player.fin == null) {
      cr.offMsg = true;
      R.msg = cr.name + ' IS OFF THE TRACK!';
      R.msg2 = '';
      R.msgT = 110;
    }
    if (R.time > cr.err.end) {
      cr.err = null;
      cr.errNext = R.time + (30 + ARND() * 40) * Math.pow(sk / 0.8, 2);
    }
  }
}
function aiAssist(cr) {
  if (cr.air) return;
  const i = cr.idx,
    nx = -roadDirZ[i],
    nz = roadDirX[i],
    side = (cr.x - roadX[i]) * nx + (cr.z - roadZ[i]) * nz,
    ex = Math.abs(side) - 0.6;
  if (ex > 0) {
    const pull = Math.min(6, ex * 5) * TICK * Math.sign(side);
    cr.vx -= nx * pull;
    cr.vz -= nz * pull;
    const vs = cr.vx * nx + cr.vz * nz;
    if (vs * side > 0) {
      cr.vx -= nx * vs * 0.08;
      cr.vz -= nz * vs * 0.08;
    }
  }
  const want = Math.atan2(cr.vz, cr.vx);
  if (cr.spd > 4) {
    const d = wrapA(want - cr.h);
    if (Math.abs(d) > 0.35) cr.h += d * 0.06;
  }
}
function aiWatch(cr) {
  if (cr.prog > (cr.bestProg ?? -1e9)) {
    cr.bestProg = cr.prog;
    cr.lost = 0;
  } else cr.lost++;
  if (cr.lost > 200) {
    resetCar(cr);
    cr.lost = 0;
  }
}
function resetCar(cr) {
  const k = roadIndex(cr.idx + 2);
  placeCar(cr, k, 0);
  cr.delta = 0;
  cr.thrIn = 0;
  cr.stIn = 0;
  cr.rev = 0;
  cr.stuck = 0;
}
function trackProg(p) {
  let best = 1e9,
    bi = p.idx;
  for (let k = -30; k <= 30; k++) {
    const i = roadIndex(p.idx + k),
      dx = roadX[i] - p.x,
      dz = roadZ[i] - p.z,
      d = dx * dx + dz * dz;
    if (d < best) {
      best = d;
      bi = i;
    }
  }
  let dl = bi - p.idx;
  if (!isOpenRoad) {
    if (dl > ROAD_POINTS / 2) dl -= ROAD_POINTS;
    if (dl < -ROAD_POINTS / 2) dl += ROAD_POINTS;
  }
  p.prog += dl;
  p.idx = bi;
  p.lat = Math.sqrt(best);
}
function collideTrees(p, isPlayer) {
  const ci = p.x | 0,
    cj = p.z | 0;
  for (let di = -1; di <= 1; di++)
    for (let dj = -1; dj <= 1; dj++) {
      const ii = ci + di,
        jj = cj + dj;
      if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
      for (const t of tgrid[ii * N + jj] || []) {
        const r = t.r || 0.5 + 0.32 * t.s,
          dx = p.x - t.x,
          dz = p.z - t.z,
          d = Math.hypot(dx, dz);
        if (d < r && d > 0 && !t.nc) {
          const nx = dx / d,
            nz = dz / d;
          p.x = t.x + nx * r;
          p.z = t.z + nz * r;
          const vn = p.vx * nx + p.vz * nz;
          if (vn < 0) {
            p.vx -= vn * nx * 1.5;
            p.vz -= vn * nz * 1.5;
            p.vx *= 0.6;
            p.vz *= 0.6;
            p.r *= 0.5;
            if (-vn > 2.5) addDamage(p);
            if (!p.wreck && (isPlayer ? -vn > 13 && p.dmg >= 6 && PRND() < 0.2 : -vn > 7 && ARND() < 0.5))
              wreckCar(p, isPlayer);
            if (-vn > 4) crushHit(p, nx, nz, -vn);
            if (isPlayer) {
              hitFx(-vn, t);
              if (-vn > 2 && typeof sfxCrash == 'function') sfxCrash(-vn, hitMat(t));
              if (-vn > 9 && !session.crashShot && Math.random() < 0.6) {
                session.crashShot = 1;
                photoAsk(
                  TRACKS[session.ti].n +
                    ' - ' +
                    ['TOO CLOSE TO THE TREES', 'THAT ONE HURT', 'THE FOREST WON THIS ONE'][(Math.random() * 3) | 0],
                  'crash'
                );
              }
              if (-vn > 3 && !p.crashT) p.crashT = 50;
            }
          }
        }
      }
    }
  if (p.x < 4) {
    p.x = 4;
    p.vx = Math.abs(p.vx) * 0.3;
  }
  if (p.z < 4) {
    p.z = 4;
    p.vz = Math.abs(p.vz) * 0.3;
  }
  if (p.x > N - 4) {
    p.x = N - 4;
    p.vx = -Math.abs(p.vx) * 0.3;
  }
  if (p.z > N - 4) {
    p.z = N - 4;
    p.vz = -Math.abs(p.vz) * 0.3;
  }
}
/* bodywork that crumples: a hard hit pushes the nose or tail in, or dents the side where it landed.
   cr.crush keeps the amounts; crushP bends a freshly built set of body parts to match */
function crushHit(cr, nx, nz, f) {
  const v = clamp((f - 4) * 0.022, 0, 0.12);
  if (v <= 0) return;
  const C = cr.crush || (cr.crush = { f: 0, r: 0, l: null, rt: null }),
    ch = Math.cos(cr.h),
    sh = Math.sin(cr.h),
    la = -(nx * ch + nz * sh),
    lb = -(-nx * sh + nz * ch);
  if (Math.abs(la) > Math.abs(lb) * 1.2) {
    if (la > 0) {
      C.f = Math.min(0.38, C.f + v);
      if (!cr.hoodOff && (f > 11 || (C.f > 0.16 && f > 7)) && (cr == session.player ? PRND : ARND)() < 0.5) hoodFly(cr);
    } else C.r = Math.min(0.3, C.r + v);
  } else {
    const s = lb > 0 ? 'rt' : 'l',
      o = C[s];
    C[s] = { a: clamp(la * 1.4, -1, 1), v: Math.min(0.2, (o ? o.v : 0) + v * 0.8) };
  }
  cr.parts = crushP(
    cr,
    carParts(
      cr.def,
      cr.look,
      cr.pr,
      cr.dmg,
      cr.dirtL ? { v: cr.dirtL, s: cr.dirtS } : null,
      cr.crack,
      cr.hoodOff ? 2 : 0
    )
  );
}
/* the bonnet comes off and flies over the roof; the engine is open to the weather after that */
function hoodFly(cr) {
  cr.hoodOff = 1;
  const ch = Math.cos(cr.h),
    sh = Math.sin(cr.h),
    sc = cr.def.sc || 1,
    sp = Math.max(4, cr.spd);
  cr.hoodF = {
    x: cr.x + ch * 0.6 * sc,
    y: (cr.y || 0) + cr.def.sh.hood * sc + 0.05,
    z: cr.z + sh * 0.6 * sc,
    vx: (cr.vx * 0.5) / 60 + ch * 0.02,
    vy: 0.09 + sp * 0.004,
    vz: (cr.vz * 0.5) / 60 + sh * 0.02,
    h: cr.h,
    rot: 0,
    vr: 0.12 + Math.random() * 0.1,
    t: 0,
    len: (cr.def.sh.len - cr.def.sh.cabF) * sc,
    wid: (cr.def.sh.wid - 0.03) * sc,
    col: (() => {
      const L = cr.look,
        bo = L.bonnet || 0;
      let c =
        bo == 1
          ? [30, 30, 34]
          : bo == 2
            ? PAINTS[L.pi3 != null ? L.pi3 : L.pi2][1]
            : bo == 3
              ? [50, 52, 60]
              : PAINTS[L.pi][1];
      return L.rust ? c.map(v => v * 0.7 + 40) : c;
    })()
  };
  if (cr == session.player) {
    session.msg = 'THE BONNET FLEW OFF!';
    session.msg2 = '';
    session.msgT = 150;
  }
}
function crushP(cr, P) {
  const C = cr.crush;
  if (!C || !P.body) return P;
  let aMx = -9,
    aMn = 9,
    wM = 0;
  for (const q of P.body) {
    if (q.q || q.wh) continue;
    aMx = Math.max(aMx, q[1]);
    aMn = Math.min(aMn, q[0]);
    wM = Math.max(wM, Math.abs(q[2]), Math.abs(q[3]));
  }
  const R = rng(7 + cr.dmg * 3),
    fa = a => {
      if (C.f && a > aMx - 0.6) a -= (C.f * (a - (aMx - 0.6))) / 0.6;
      if (C.r && a < aMn + 0.6) a += (C.r * (aMn + 0.6 - a)) / 0.6;
      return a;
    },
    fb = (a, b) => {
      for (const s of [-1, 1]) {
        const d = s < 0 ? C.l : C.rt;
        if (!d || b * s < wM - 0.32) continue;
        const t = Math.min(1, (b * s - (wM - 0.32)) / 0.32) * Math.exp(-((a - d.a) ** 2) / 0.45);
        b -= s * d.v * t;
      }
      return b;
    },
    fh = (a, h) => {
      let k = 0;
      if (C.f && a > aMx - 0.7) k += (C.f * (a - (aMx - 0.7))) / 0.7;
      if (C.r && a < aMn + 0.7) k += (C.r * (aMn + 0.7 - a)) / 0.7;
      return h > 0.35 ? h - k * 0.35 : h;
    };
  for (const q of P.body) {
    if (q.wh) continue;
    if (q.q) {
      for (const v of q.q) {
        const a = v[0];
        v[1] = fb(a, v[1]);
        v[2] = fh(a, v[2]);
        v[0] = fa(a);
      }
      continue;
    }
    const am = (q[0] + q[1]) / 2,
      j = (C.f && q[1] > aMx - 0.6) || (C.r && q[0] < aMn + 0.6) ? (R() - 0.5) * 0.06 : 0;
    q[2] = fb(am, q[2]);
    q[3] = fb(am, q[3]);
    const h0 = fh(am, q[4]) + j * 0.5,
      h1 = fh(am, q[5]) + j;
    q[4] = h0;
    q[5] = Math.max(h0 + 0.005, h1);
    const a0 = fa(q[0]),
      a1 = fa(q[1]);
    q[0] = Math.min(a0, a1);
    q[1] = Math.max(a0, a1);
  }
  return P;
}
/* what was hit decides the sound: trees knock and crack, bushes rustle, rocks thud, posts and signs clang */
function hitMat(t) {
  const k = t && t.k;
  return k == 0 || k == 5 || k == 20 ? 'wood' : k == 21 ? 'bush' : k == 1 || k == 22 ? 'rock' : 'metal';
}
/* photos from the career, for the look back when you become the Flying Finn: the request is taken on the next frame,
   straight after the world is drawn and before the dashboard goes on top */
let PHOTO_REQ = null,
  PHOTOS = null;
function photoAsk(cap, k) {
  if (!cap || !session || session.mode == 'test' || session.ti < 0) return;
  PHOTO_REQ = { cap, k };
}
/* each save slot keeps its own photos and best splits; slot 1 keeps the old keys so existing careers carry over */
function slotSfx() {
  return SLOT ? '_' + (SLOT + 1) : '';
}
function photoKey() {
  return 'sisurally_photos' + slotSfx();
}
function spKey(ti) {
  return SPKEY + (SLOT ? SLOT + 1 + '_' : '') + ti;
}
function loadPhotos() {
  try {
    return JSON.parse(localStorage.getItem(photoKey()) || '[]');
  } catch (e) {
    return [];
  }
}
function takePhoto(q) {
  try {
    const P = document.createElement('canvas');
    P.width = 128;
    P.height = 80;
    P.getContext('2d').drawImage(c, 0, 0, c.width, c.height, 0, 0, 128, 80);
    const L = loadPhotos();
    L.push({ d: P.toDataURL('image/jpeg', 0.72), c: q.cap, k: q.k });
    while (L.length > 14) {
      const i = L.findIndex(p => p.k != 'fin');
      L.splice(i >= 0 ? i : 0, 1);
    }
    localStorage.setItem(photoKey(), JSON.stringify(L));
    PHOTOS = null;
  } catch (e) {}
}
function collideCars(cars) {
  for (let i = 0; i < cars.length; i++)
    for (let j = i + 1; j < cars.length; j++) {
      const A = cars[i],
        B = cars[j],
        dx = A.x - B.x,
        dz = A.z - B.z,
        d = Math.hypot(dx, dz);
      if (d < 1.3 && d > 0) {
        const nx = dx / d,
          nz = dz / d,
          o = (1.3 - d) / 2,
          wa = B.m / (A.m + B.m),
          wb = 1 - wa;
        A.x += nx * o * 2 * wa;
        A.z += nz * o * 2 * wa;
        B.x -= nx * o * 2 * wb;
        B.z -= nz * o * 2 * wb;
        const vn = (A.vx - B.vx) * nx + (A.vz - B.vz) * nz;
        if (vn < 0) {
          A.vx -= vn * nx * wa * 1.3;
          A.vz -= vn * nz * wa * 1.3;
          B.vx += vn * nx * wb * 1.3;
          B.vz += vn * nz * wb * 1.3;
          if (-vn > 3.5) {
            addDamage(A);
            addDamage(B);
          }
          if (-vn > 4) {
            crushHit(A, nx, nz, -vn);
            crushHit(B, -nx, -nz, -vn);
          }
          if (A == session.player || B == session.player) {
            hitFx(-vn * 0.5);
            if (-vn > 1.5 && typeof sfxCrash == 'function') sfxCrash(-vn, 'car');
          }
        }
      }
    }
}
function wreckCar(cr, isP, f) {
  const fire = f != null ? f : (isP ? PRND : ARND)() < (isP ? 0.4 : 0.55);
  cr.wreck = { fire, t0: session.time };
  cr.P *= 0.3;
  cr.Fpeak *= 0.3;
  cr.vmax = Math.min(cr.vmax, fire ? 12 : 15);
  for (let i = 0; i < 4; i++) addDamage(cr);
  session.msg = isP
    ? fire
      ? 'YOUR CAR IS ON FIRE!'
      : 'ENGINE DAMAGED!'
    : cr.name + (fire ? ' IS ON FIRE!' : ' BREAKS DOWN!');
  session.msg2 = isP ? 'LIMP IT TO THE FINISH' : '';
  session.msgT = 200;
  if (isP) sfxThump(0.2);
}
function noteWord(n) {
  return n.type == 'jump' ? 'JUMP' : n.sev + ' ' + (n.dir > 0 ? 'RIGHT' : 'LEFT');
}
function addDamage(cr) {
  if (cr.dmg >= 12) return;
  cr.dmg++;
  cr.parts = crushP(
    cr,
    carParts(
      cr.def,
      cr.look,
      cr.pr,
      cr.dmg,
      cr.dirtL ? { v: cr.dirtL, s: cr.dirtS } : null,
      cr.crack,
      cr.hoodOff ? 2 : 0
    )
  );
}
/* road dirt builds up with distance, much faster off the road */
function dirtSurf() {
  return currentTrack.surf == 'gravel' && currentWeather.k == 'rain' ? 'mud' : currentTrack.surf;
}
function dirtStep(cr) {
  const ds = dirtSurf(),
    f = { gravel: 1.1, mud: 1.7, snow: 0.9, packed: 0.7, ice: 0.45, tarmac: 0.22 }[ds] || 1;
  cr.dirt = Math.min(1, (cr.dirt || 0) + (cr.spd / 60 / 900) * (cr.off ? 3.5 : 1) * f);
  const lv = Math.floor(cr.dirt * 6) / 6;
  if (lv !== (cr.dirtL || 0)) {
    cr.dirtL = lv;
    cr.dirtS = ds;
    cr.parts = crushP(cr, carParts(cr.def, cr.look, cr.pr, cr.dmg, { v: lv, s: ds }, cr.crack, cr.hoodOff ? 2 : 0));
  }
}
/* ---------- replay recording: every car, every frame ---------- */
function recFrame(R) {
  if (R.phase != 'go' && R.phase != 'done') return;
  if (!R.rec) R.rec = { frames: [], parts: R.cars.map(c => [[0, c.parts]]) };
  const F = R.rec.frames;
  if (F.length > 60 * 240) return;
  const fi = F.length,
    fr_ = [];
  R.cars.forEach((c, i) => {
    const pl = R.rec.parts[i];
    if (pl[pl.length - 1][1] !== c.parts) pl.push([fi, c.parts]);
    fr_.push(
      new Float32Array([
        c.x,
        c.z,
        c.h,
        c.air ? c.yc : -999,
        c.bounce || 0,
        c.vlat || 0,
        c.r || 0,
        c.u || 0,
        c.delta || 0,
        c.ax || 0,
        c.spd || 0,
        c.slipAmt || 0,
        c.off ? 1 : 0,
        c.spin ? 1 : 0,
        c.brkOn ? 1 : 0,
        c.revOn ? 1 : 0,
        c.dnf ? 1 : 0,
        c.idx,
        c.thrOn ? 1 : 0,
        c.lim ? 1 : 0
      ])
    );
  });
  F.push({ t: R.time, c: fr_ });
}
/* ---------- reference times for splits: your best run ---------- */
const SPKEY = 'sisurally_split_';
/* old versions stored whole ghost runs: keep only their split times */
try {
  for (let i = 0; i < TRACKS.length; i++) {
    const k = 'sisurally_ghost_' + i,
      o = localStorage.getItem(k);
    if (o != null) {
      if (localStorage.getItem(SPKEY + i) == null) {
        const j = JSON.parse(o);
        if (j && j.t) localStorage.setItem(SPKEY + i, JSON.stringify({ t: j.t, s: j.s || [] }));
      }
      localStorage.removeItem(k);
    }
  }
  localStorage.removeItem('sisurally_gh_timo');
  localStorage.removeItem('sisurally_gh_best');
} catch (e) {}
function loadBestSplits(ti) {
  try {
    return JSON.parse(localStorage.getItem(spKey(ti)));
  } catch (e) {
    return null;
  }
}
/* Mäkinen's split times from a speed profile along the centre line, scaled to his record */
function mkProfile(ti) {
  const mu = SURF[currentTrack.surf].mu,
    vt = 46,
    v = new Float32Array(ROAD_POINTS);
  for (let k = 0; k < ROAD_POINTS; k++) {
    const c = roadCurvature[k],
      mk = isAsphaltAt[k] ? Math.max(mu, SURF.tarmac.mu) : mu;
    v[k] = Math.min(vt, c > 1e-4 ? Math.sqrt((mk * GRAVITY * 1.2) / c) : vt);
  }
  v[startIndex] = 0;
  for (let k = startIndex + 1; k < ROAD_POINTS; k++)
    v[k] = Math.min(v[k], Math.sqrt(v[k - 1] * v[k - 1] + 2 * 4.5 * roadSegmentLengths[k - 1]));
  for (let k = ROAD_POINTS - 2; k > startIndex; k--)
    v[k] = Math.min(v[k], Math.sqrt(v[k + 1] * v[k + 1] + 2 * 8 * roadSegmentLengths[k]));
  const t = new Float32Array(ROAD_POINTS);
  for (let k = startIndex + 1; k < ROAD_POINTS; k++)
    t[k] = t[k - 1] + roadSegmentLengths[k - 1] / Math.max(1.5, (v[k - 1] + v[k]) / 2);
  const s = TRACKS[ti].rec / t[finishIndex];
  for (let k = 0; k < ROAD_POINTS; k++) t[k] *= s;
  return { t, v };
}
function setupSplits(R) {
  R.bestSp = loadBestSplits(R.ti);
  R.mkProf = mkProfile(R.ti);
}
/* ---------- split times at a quarter, half and three quarters ---------- */
const SPLITS = [0.25, 0.5, 0.75];
/* the world record's own splits come with the top 10 from the server; older records have none */
function wrSplits(R) {
  const tp = typeof lbTop1 == 'function' ? lbTop1(R.test ? LB_TEST : R.ti) : null;
  return tp && Array.isArray(tp.s) && tp.s.length == SPLITS.length ? tp.s : null;
}
function splitStep(R) {
  const p = R.player;
  if (R.phase != 'go' || p.fin != null || R.runup) return;
  R.spl = R.spl || [];
  const i = R.spl.length,
    lp = R.test ? p.prog - p.laps * R.finP : p.prog;
  if (i >= SPLITS.length || lp < R.finP * SPLITS[i]) return;
  /* in the test area every lap has splits of its own, from the moment the lap started */ const t = R.test
    ? R.time - p.lapStart
    : R.time;
  R.spl.push(t);
  const b = R.bestSp && R.bestSp.s && R.bestSp.s[i],
    w = wrSplits(R);
  R.splitShow = { i, t, db: b != null ? t - b : null, dm: w ? t - w[i] : null, T: 200 };
  blip(990, 0.06, 0.04);
}
function saveSplits(R) {
  const p = R.player;
  if (p.fin == null) return;
  const old = loadBestSplits(R.ti);
  if (old && old.t <= p.fin) return;
  try {
    localStorage.setItem(spKey(R.ti), JSON.stringify({ t: p.fin, s: (R.spl || []).slice() }));
  } catch (e) {}
}
function hitFx(force, tr) {
  session.shake = Math.min(10, session.shake + force * 0.8);
  sfxThump(Math.min(0.15, force * 0.02));
  if (force > 6.5) wsCrack(force);
  if (tr && tr.k == 0)
    for (let i = 0; i < 24; i++)
      addFx({
        x: tr.x + (Math.random() - 0.5) * 1.2,
        y: tr.y + 1.2 + Math.random() * 1.4,
        z: tr.z + (Math.random() - 0.5) * 1.2,
        vx: (Math.random() - 0.5) * 0.02,
        vy: Math.random() * 0.02,
        vz: (Math.random() - 0.5) * 0.02,
        l: 60 + Math.random() * 40,
        s: 0.08 + Math.random() * 0.08,
        c: currentTrack.summer ? [52, 86, 48] : [236, 240, 248]
      });
}
/* the end of the exhaust pipe from the middle of the car: back, to the side and up from the ground */
function exhaustEnd(def) {
  const sc = def.sc || 1;
  return { back: (def.sh.len + 0.1) * sc, side: (def.sh.wid * 0.42 + 0.035) * sc, up: 0.1 * sc };
}
const FLAME_COLORS = [
  [255, 170, 40],
  [255, 110, 30],
  [255, 230, 120]
];
/* how high the rivals rev while they wait for the start (0-1) */
const RIVAL_START_REVS = 0.45;
/* exhaust smoke, thicker with the revs on the start line, and flames when the exhaust bangs */
function exFx(cr, R) {
  if (cr.dnf || cr.wreck) return;
  const dx = cr.x - cam[0],
    dz = cr.z - cam[2];
  if (dx * dx + dz * dz > 900) return;
  const end = exhaustEnd(cr.def),
    ch = Math.cos(cr.h),
    sh = Math.sin(cr.h),
    pipe = {
      x: cr.x - ch * end.back - sh * end.side,
      y: carY(cr) + end.up,
      z: cr.z - sh * end.back + ch * end.side,
      ch,
      sh,
      vx: cr.vx / S / 60,
      vz: cr.vz / S / 60
    },
    waiting = R.phase == 'count',
    isPlayer = cr === R.player,
    revs = !waiting ? 0 : isPlayer ? cr.lrpm || 0 : RIVAL_START_REVS,
    rate = waiting ? 0.25 + 0.65 * revs : cr.thrOn ? 0.45 : 0.14;
  if (Math.random() < rate) exhaustSmoke(pipe, revs);
  /* the player's flames come with the bangs that are heard (carBang); the rivals make no sound, so theirs come at random */
  const lifted = cr.thr0 && !cr.thrOn && cr.spd > 15;
  if (cr.bang) exhaustFlame(pipe, cr.bang);
  else if (lifted && !(isPlayer && AC) && Math.random() < 0.3) exhaustFlame(pipe, 0.5);
  cr.bang = 0;
  cr.thr0 = cr.thrOn;
}
function exhaustSmoke(pipe, revs) {
  const cold = !currentTrack.summer,
    /* uneven, so that a waiting car leaves a drifting trail and not one lump */
    push = 0.012 + revs * 0.022 * Math.random();
  addFx({
    x: pipe.x,
    y: pipe.y,
    z: pipe.z,
    vx: pipe.vx * 0.35 - pipe.ch * push + (Math.random() - 0.5) * 0.006,
    vy: 0.001 + Math.random() * (0.003 + revs * 0.008),
    vz: pipe.vz * 0.35 - pipe.sh * push + (Math.random() - 0.5) * 0.006,
    l: (cold ? 40 : 26) + Math.random() * 18 + revs * 22,
    s: 0.045 + Math.random() * 0.035 + revs * 0.05,
    grow: (cold ? 0.004 : 0.003) + revs * 0.002,
    c: cold ? [228, 232, 240] : [150, 152, 158],
    smoke: 2
  });
}
/* power 0-1: from a small spit to an anti-lag bang */
function exhaustFlame(pipe, power) {
  const n = 3 + Math.round(power * 6);
  for (let i = 0; i < n; i++) {
    const back = 0.04 + Math.random() * 0.22 * power;
    addFx({
      x: pipe.x - pipe.ch * back,
      y: pipe.y + 0.04 + Math.random() * 0.05,
      z: pipe.z - pipe.sh * back,
      vx: pipe.vx * 0.9 - pipe.ch * 0.025 * Math.random(),
      vy: 0.003,
      vz: pipe.vz * 0.9 - pipe.sh * 0.025 * Math.random(),
      l: 5 + Math.random() * 6,
      /* large, because a particle is drawn smaller the less life it has left (renderWorld) */
      s: 0.16 + Math.random() * 0.12 + power * 0.22,
      c: FLAME_COLORS[i % FLAME_COLORS.length],
      smoke: 1,
      hot: 1
    });
  }
}
/* what the wheels throw up depends on the ground: tyre smoke on tarmac, sand and dust on summer gravel,
   stones on winter gravel, grass and soil on a summer verge, snow on snow, ice crystals on ice */
function groundKind(cr) {
  if (cr.off)
    return currentTrack.surf == 'tarmac' || currentTrack.city || currentTrack.desert
      ? 'sand'
      : currentTrack.summer
        ? 'grass'
        : 'snow';
  if (currentTrack.surf == 'tarmac' || isAsphaltAt[cr.idx]) return 'tarmac';
  if (currentTrack.surf == 'gravel') return currentTrack.summer ? 'sand' : 'gravel';
  return currentTrack.surf == 'ice' ? 'ice' : 'snow';
}
function spawnSnow(cr) {
  const sp = cr.spd / S / 60;
  if (sp < 0.02 || cr.air) return;
  const kind = groundKind(cr),
    R = Math.random;
  let n =
    kind == 'tarmac'
      ? Math.max(0, cr.slipAmt - 0.25) * 0.5 + (cr.spin ? 1.2 : 0)
      : cr.slipAmt * 0.25 + (cr.off ? sp * 28 : sp * 6) + (cr.spin ? 2 : 0);
  n = Math.floor(n + R());
  const ch = Math.cos(cr.h),
    sh = Math.sin(cr.h);
  for (let i = 0; i < n; i++) {
    const sd = R() < 0.5 ? -1 : 1,
      x = cr.x - ch * 0.65 - sh * sd * 0.42,
      z = cr.z - sh * 0.65 + ch * sd * 0.42,
      bx = -ch * sp * 0.25,
      bz = -sh * sp * 0.25,
      jx = (R() - 0.5) * 0.05 - sh * sd * R() * 0.04,
      jz = (R() - 0.5) * 0.05 + ch * sd * R() * 0.04;
    if (kind == 'tarmac') {
      const v = 196 + R() * 30;
      addFx({
        x,
        y: cr.y + 0.12,
        z,
        vx: bx * 0.25 + jx * 0.4,
        vy: 0.004 + R() * 0.006,
        vz: bz * 0.25 + jz * 0.4,
        l: 55 + R() * 40,
        s: 0.14 + R() * 0.1,
        c: [v, v, v + 6],
        smoke: 2,
        grow: 0.006
      });
      continue;
    }
    if (kind == 'sand' || kind == 'grass' || kind == 'gravel') {
      /* a puff of dust behind the solid bits */ if (R() < (kind == 'sand' ? 0.5 : 0.25)) {
        const d = kind == 'grass' ? [120, 104, 80] : kind == 'sand' ? [196, 172, 130] : [150, 140, 128];
        addFx({
          x,
          y: cr.y + 0.1,
          z,
          vx: bx * 0.3,
          vy: 0.006,
          vz: bz * 0.3,
          l: 50 + R() * 40,
          s: 0.16 + R() * 0.1,
          c: d,
          smoke: 2,
          grow: 0.007
        });
      }
    }
    const c =
      kind == 'sand'
        ? R() < 0.5
          ? [184, 158, 116]
          : [160, 134, 98]
        : kind == 'grass'
          ? R() < 0.55
            ? [R() < 0.5 ? 72 : 96, R() < 0.5 ? 112 : 132, R() < 0.5 ? 46 : 60]
            : [98, 72, 46]
          : kind == 'gravel'
            ? R() < 0.35
              ? [226, 232, 242]
              : R() < 0.5
                ? [120, 112, 104]
                : [150, 138, 120]
            : kind == 'ice'
              ? [180, 206, 232]
              : R() < 0.5
                ? [236, 240, 248]
                : [206, 216, 232];
    const heavy = kind == 'gravel' || kind == 'sand';
    addFx({
      x,
      y: cr.y + 0.08,
      z,
      vx: bx + jx,
      vy: (heavy ? 0.035 : 0.025) + R() * 0.06 * (cr.off ? 1.6 : 1),
      vz: bz + jz,
      l: 30 + R() * 30,
      s: heavy ? 0.04 + R() * 0.05 : kind == 'grass' ? 0.05 + R() * 0.08 : 0.06 + R() * 0.09,
      c
    });
  }
}
function addTracks(cr) {
  if (cr.spd < 3 || fr & 1 || (isAsphaltAt[cr.idx] && currentTrack.surf != 'tarmac' && !cr.off)) return;
  const ch = Math.cos(cr.h),
    sh = Math.sin(cr.h);
  for (let s = 0; s < 2; s++) {
    const sd = s ? 1 : -1,
      x = cr.x - ch * 0.62 - sh * sd * 0.42,
      z = cr.z - sh * 0.62 + ch * sd * 0.42,
      y = hAt(x, z) + 0.03,
      pv = cr.tl[s];
    if (pv) {
      const dx = x - pv[0],
        dz = z - pv[1],
        l = Math.hypot(dx, dz);
      if (l > 0.05 && l < 1.5) {
        const nx = (-dz / l) * 0.08,
          nz = (dx / l) * 0.08;
        addSeg(pv[0] + nx, pv[2], pv[1] + nz, pv[0] - nx, pv[2], pv[1] - nz, x - nx, y, z - nz, x + nx, y, z + nz);
      }
    }
    cr.tl[s] = [x, z, y];
  }
}

/* ---------- sessions ---------- */
/* RS: the session being driven (null outside a race); LAST: the last finished run, for the run data screen */
let session = null,
  LAST = null;
function aiSetup(cls, tr) {
  const C = CLASSES[cls],
    F = {
      tyre: C.aiTyre[tr.surf],
      p: SURF[tr.surf].pOpt,
      spring: Math.round(9 - 7 * tr.bump),
      height: Math.round(2 + 6 * tr.bump),
      fd: tr.surf == 'snow' ? 4.6 : tr.surf == 'packed' ? 3.7 : 4.1,
      bias: 62
    };
  return F;
}
/* the test area starts this many metres before the line, so the car is up to speed when the first lap starts */
function runUpK(m) {
  let d = 0,
    k = 0;
  while (d < m && k < ROAD_POINTS / 4) {
    k++;
    d += roadSegmentLengths[ROAD_POINTS - k];
  }
  return k;
}
function startSession(mode, ti, cls, slot) {
  build(ti);
  applyWeather();
  wsReset();
  const tr = TRACKS[ti];
  PRND = rng(tr.seed * 7919 + 11);
  ARND = rng(tr.seed * 104729 + (save.raceN || 0) * 31 + cls * 7);
  const own = save.owned[save.car],
    def = carBy(save.car),
    sabo0 = mode == 'race' && !!save.sabo;
  const pl = mkCar(def, own.parts, Object.assign({}, own.setups[ti], { tyre: recTyre(tr) }), tr, {
    look: Object.assign({}, curOwn().look, { spon: save.sponsors || [] }),
    player: 1
  });
  const cars = [pl];
  if (own.dirt && own.dirt.v > 0.03) {
    pl.dirt = own.dirt.v;
    pl.dirtL = Math.floor(pl.dirt * 6) / 6;
    pl.dirtS = own.dirt.s;
    pl.parts = carParts(def, pl.look, pl.pr, 0, pl.dirtL > 0.05 ? { v: pl.dirtL, s: pl.dirtS } : null);
  }
  if (mode == 'race') {
    const C = CLASSES[cls],
      pool = CARS.filter(x => x.cls == cls),
      R = rng(ti * 7 + cls * 13 + (save.raceN || 0) * 3 + 1);
    const names = shuffleR(DRIVERS.slice(), R);
    for (let i = 0; i < 3; i++) {
      const d = pool[(i + ((R() * 3) | 0)) % pool.length];
      cars.push(
        mkCar(d, C.aiParts, aiSetup(cls, tr), tr, {
          look: natFlag(aiLook(cls, R, i + 1 + ((R() * 20) | 0)), names[i], R),
          ai: { skill: C.skill * (0.96 + R() * 0.06), mu: C.aiMu, line: 0.8, ph: R() * 6 },
          name: names[i]
        })
      );
    }
    const order = [cars[1], cars[2], cars[3], pl];
    order.forEach((cr, i) =>
      placeCar(cr, (isOpenRoad ? startIndex - 3 : ROAD_POINTS - 10) - Math.floor(i / 2) * 7, i % 2 ? 1 : -1)
    );
    order.forEach(cr => (cr.prog = isOpenRoad ? cr.idx - startIndex : -(ROAD_POINTS - cr.idx)));
    /* the player's car corners on the arcade assist, far past its tyres' grip; the rivals get grip of their own to match (aiGrip in CLASSES) */
    for (const cr of cars)
      if (cr.ai) {
        const gm = C.aiGrip || 1;
        cr.muF *= gm;
        cr.muR *= gm;
        cr.muOff *= gm;
      }
    for (const cr of cars)
      if (cr.ai) {
        cr.errNext = (20 + R() * 35) * Math.pow(cr.ai.skill / 0.8, 2);
        if (R() < C.dnf) cr.dnfAt = 25 + R() * 55;
      }
    /* sabotage bought from the man in the grey coat: most rivals' cars start to smoke or catch fire, some right after the start, some out on the stage */
    if (save.sabo) {
      save.sabo = 0;
      writeSave();
      for (const cr of cars)
        if (cr.ai && ARND() < 0.85)
          cr.sabo = { at: ARND() < 0.4 ? 0.6 + ARND() * 2.5 : 10 + ARND() * 40, fire: ARND() < 0.5 };
    }
  } else {
    placeCar(pl, isOpenRoad ? startIndex - 3 : mode == 'test' ? ROAD_POINTS - runUpK(80) : ROAD_POINTS - 10, 0);
    pl.prog = isOpenRoad ? pl.idx - startIndex : -(ROAD_POINTS - pl.idx);
  }
  for (const n of paceNoteList) n.called = false;
  for (const c of cars) {
    c.muF *= currentWeather.grip;
    c.muR *= currentWeather.grip;
    c.muOff *= currentWeather.grip;
  }
  const cof = !!save.coffee;
  if (cof) {
    pl.muF *= 1.03;
    pl.muR *= 1.03;
    save.coffee = false;
    writeSave();
  }
  session = {
    laps: mode == 'test' ? 999 : 1,
    test: mode == 'test',
    hold: mode == 'test',
    coffee: cof,
    ni: 0,
    note: null,
    noteT: 0,
    noteInto: null,
    mode,
    ti,
    cls,
    slot: slot || 0,
    finP: isOpenRoad ? finishIndex - startIndex : ROAD_POINTS,
    cars,
    player: pl,
    phase: mode == 'test' ? 'go' : 'count',
    t: 0,
    time: 0,
    msg: '',
    msg2: '',
    msgT: 0,
    shake: 0,
    camP: null,
    camT: null,
    camHd: pl.h,
    doneT: 0,
    pause: 0,
    dirt0: own.dirt ? own.dirt.v : 0
  };
  setupSplits(session);
  if (mode == 'test') session.runup = true;
  REPLAY = null;
  /* the run is recorded from the first tick, for the world leaderboard's replay check */ session.vrec = [];
  session.cfg = runCfg(mode, ti, cls, slot, cof, sabo0);
  scr = 'race';
}

/* most drivers fly their own country's flag somewhere on the car */
function natFlag(L, nm, R) {
  if (R() < 0.7) {
    L.flag = DRIVER_FLAG[nm] || 1;
    L.flagpos = R() < 0.55 ? 0 : 1 + Math.floor(R() * 4);
  }
  return L;
}

/* Browsers may differ in the last decimal of Math.sin and the like. Over a long stage that grew until the leaderboard's replay
   took another line than the run it checked. Rounding each car's motion to single precision every tick (about 0.01 mm) stops
   the difference from building up. */
const MOTION = ['x', 'z', 'y', 'yc', 'vy', 'h', 'vx', 'vz', 'r', 'delta', 'ax', 'u', 'vlat', 'spd', 'aF', 'aR', 'lat'];
function roundMotion(cr) {
  for (const key of MOTION) if (typeof cr[key] === 'number') cr[key] = Math.fround(cr[key]);
}

/* one tick of a session: the countdown, every car (input, physics, laps, mishaps), the cars touching, the recording, the splits,
   the smoke and sparks, and the camera */
function stepRace() {
  const R = session;
  if (R.phase == 'pause') return;
  R.t++;
  if (R.phase == 'count') stepCountdown(R);
  else R.time += 1 / 60;
  for (const cr of R.cars) {
    const isP = cr === R.player;
    exFx(cr, R);
    if (R.phase == 'count') {
      holdOnStartLine(cr, R, isP);
      continue;
    }
    const inp = carInput(cr, R, isP);
    /* a test area session is recorded for its first VIN_MAX ticks; laps after that cannot be checked and stay off the world leaderboard */
    if (isP && R.vrec && R.vrec.length > VIN_MAX * 4) R.vrec = null;
    /* the test area starts without a countdown: the car waits on the parking brake until you touch the throttle or the brake */
    if (isP && R.hold && (inp.thr > 0.05 || inp.brk > 0.05)) {
      R.hold = false;
      cr.lapStart = R.time;
    }
    if (isP && R.hold) {
      cr.vx = cr.vz = cr.r = 0;
      cr.u = 0;
    } else physStep(cr, inp, isP);
    cr.brkOn = inp.brk > 0 && cr.u > 0.5;
    cr.revOn = cr.u < -0.5;
    if (cr.launch > 0) cr.launch--;
    if (!isP && !cr.err && !cr.dnf) aiAssist(cr);
    collideTrees(cr, isP);
    trackProg(cr);
    if (!isP && !cr.dnf) aiWatch(cr);
    if (!isP && R.phase != 'count') aiErrors(cr, R);
    /* the test area clock starts when the car crosses the line */
    if (isP && R.runup && cr.prog >= 0) {
      R.runup = false;
      cr.lapStart = R.time;
      R.spl = [];
      R.lapOff = false;
      R.offRun = 0;
      blip(880, 0.2, 0.06);
    }
    checkLap(cr, R, isP);
    if (isP) playerChecks(cr, R);
    carMishaps(cr, R, isP);
    spawnSnow(cr);
    addTracks(cr);
    dirtStep(cr);
  }
  collideCars(R.cars);
  R.cars.forEach(roundMotion);
  recFrame(R);
  splitStep(R);
  if (R.msgT > 0) R.msgT--;
  stepParticles();
  for (const s of segs) s.a++;
  wsStep(R.player);
  stepCamera(R);
}

/* the countdown: three beeps a second apart, then GO. The revs held at GO decide the launch */
function stepCountdown(R) {
  if (R.t == 1 || R.t == 60 || R.t == 120) blip(440, 0.3, 0.07);
  if (R.t < 180) return;
  R.phase = 'go';
  blip(880, 0.5, 0.08);
  const p = R.player,
    revs = p.lrpm || 0;
  if (revs >= 0.5 && revs <= 0.82) {
    p.launch = 90;
    p.launchK = 1;
    R.msg = 'PERFECT LAUNCH';
    R.msg2 = '';
    R.msgT = 80;
  } else if (revs > 0.9) {
    p.launch = 75;
    p.launchK = -1;
    R.msg = 'TOO MANY REVS';
    R.msg2 = 'WHEELSPIN!';
    R.msgT = 80;
  }
}
/* during the countdown the cars stand still; the player revs the engine (lrpm) on the throttle */
function holdOnStartLine(cr, R, isP) {
  if (isP) {
    const up = R.vin ? vinGet(R).up : !!(K.ArrowUp || K.KeyW || (PAD && PAD.thr > 0.4) || (TCH && TCH.thr > 0.4));
    vinPut(R, { steer: 0, thr: 0, brk: 0, hb: false }, up);
    cr.lrpm = clamp((cr.lrpm || 0) + (up ? 0.028 : -0.045), 0, 1);
    cr.thrOn = !!up;
    cr.lim = cr.lrpm >= 1;
  }
  cr.vx = cr.vz = cr.r = 0;
  trackProg(cr);
}
/* this tick's controls: the player's (live or recorded), or the rival's own; past the finish every car slows to a stop */
function carInput(cr, R, isP) {
  if (isP)
    return cr.fin != null
      ? { thr: 0, brk: R.doneT < 40 ? 0.35 : 1, steer: R.vin ? 0 : playerInput(cr).steer * 0.6, hb: false, stop: true }
      : plIn(cr);
  const inp = aiInput(cr);
  if (cr.fin != null) {
    inp.thr = 0;
    inp.brk = 0.8;
    inp.stop = true;
  }
  return inp;
}
/* a lap done, or the stage: the time goes down, and for the player a finish ends the run (and a personal best goes off for validation) */
function checkLap(cr, R, isP) {
  const lapsDone = R.test ? Math.max(0, Math.floor(cr.prog / R.finP)) : cr.prog >= R.finP ? 1 : 0;
  if (lapsDone <= cr.laps) return;
  const lapTime = R.time - cr.lapStart;
  cr.lapT.push(lapTime);
  cr.lapStart = R.time;
  cr.laps = lapsDone;
  if (isP) onPlayerLap(lapTime);
  if (cr.laps < R.laps || cr.fin != null || R.mode == 'test') return;
  cr.fin = R.time;
  if (
    isP &&
    !R.vin &&
    R.vrec &&
    (save.best[R.ti] == null || cr.fin < save.best[R.ti]) &&
    typeof lbQueue == 'function'
  ) {
    /* a new personal best goes for validation at once, while the finish is still on screen */
    R.lbQ = 1;
    lbQueue(R.ti, cr.fin, save.car, R.spl && R.spl.length == SPLITS.length ? R.spl.slice() : null, runPack(R));
  }
  if (isP) {
    R.phase = 'done';
    blip(523, 0.3, 0.07);
    setTimeout(() => blip(784, 0.5, 0.07), 200);
    const tr = TRACKS[R.ti];
    photoAsk(
      R.mode == 'race' && !R.cars.some(c => c !== cr && c.fin != null)
        ? tr.n + ' - STAGE WIN'
        : save.best[R.ti] == null || cr.fin < save.best[R.ti]
          ? tr.n + ' - NEW PERSONAL BEST'
          : null,
      'fin'
    );
  }
}
/* the player's car: put back on the road after a crash, a long time off it or being stuck; the wrong-way warning; the test area's
   lap that stops counting far off the road, and the garage to drive back to; hazard warnings and pacenotes */
function playerChecks(cr, R) {
  if (R.phase == 'go' && cr.fin == null && !fade) {
    cr.offT = cr.lat > 6 ? (cr.offT || 0) + 1 : 0;
    if (cr.crashT > 0) cr.crashT--;
    if (cr.offT > 75 || (cr.crashT == 1 && (cr.spd < 4 || cr.lat > 3.5)) || cr.stuckT > 170) {
      cr.offT = 0;
      cr.crashT = 0;
      cr.stuckT = 0;
      fadeTo(() => {
        resetCar(cr);
        R.camP = null;
        R.msg = 'BACK ON THE ROAD';
        R.msg2 = '';
        R.msgT = 90;
      });
    }
  }
  const alongRoad = cr.vx * roadDirX[cr.idx] + cr.vz * roadDirZ[cr.idx];
  cr.wrong = alongRoad < -1 ? cr.wrong + 1 : Math.max(0, cr.wrong - 2);
  if (R.test && R.phase == 'go') {
    /* the lap only stops counting after a long time well away from the road: cutting a corner or a wide slide is fine */
    R.offRun = cr.lat > 8 ? (R.offRun || 0) + 1 : 0;
    if (R.offRun > 150) R.lapOff = true;
    /* drive up to the garage to call it a day */
    if (GARAGE_XZ && !fade && !R.leaving && Math.hypot(cr.x - GARAGE_XZ.x, cr.z - GARAGE_XZ.z) < 2.6) {
      R.leaving = 1;
      R.msg = 'BACK TO THE GARAGE';
      R.msg2 = '';
      R.msgT = 90;
      fadeTo(() => finishSession(false));
    }
  }
  cr.stuckT = cr.spd < 1.5 && cr.thrIn > 0.5 ? cr.stuckT + 1 : 0;
  if (R.phase == 'go' && cr.fin == null) {
    hazWarn(cr, R);
    paceNotes(cr, R);
  }
}
/* engines that let go (on their own, or sabotaged), and the smoke and fire from a wrecked or badly damaged car */
function carMishaps(cr, R, isP) {
  /* old rally cars are fragile: now and then a rival's engine lets go on its own and starts smoking or burning */
  if (!isP && !cr.wreck && R.phase == 'go' && cr.fin == null && R.time > 10 && ARND() < 1.5e-5) wreckCar(cr, false);
  if (cr.sabo && !cr.wreck && !cr.dnf && R.phase == 'go' && cr.fin == null && R.time > cr.sabo.at) {
    wreckCar(cr, false, cr.sabo.fire);
    cr.sabo = null;
  }
  if (cr.wreck) {
    /* a burning rival retires a few seconds later */
    if (!isP && cr.wreck.fire && !cr.dnf && R.time > cr.wreck.t0 + 4) {
      cr.dnf = true;
      cr.err = null;
    }
    wreckSmoke(cr);
  } else if (cr.dmg >= 4 && Math.random() < cr.dmg * 0.025) damageSmoke(cr);
}
/* smoke (and flames, if it burns) from under the bonnet of a wrecked car, blown back by its speed */
function wreckSmoke(cr) {
  const ch = Math.cos(cr.h),
    sh = Math.sin(cr.h),
    hoodX = cr.x + ch * 0.55,
    hoodZ = cr.z + sh * 0.55,
    windX = (-cr.vx / S / 60) * 0.4,
    windZ = (-cr.vz / S / 60) * 0.4;
  for (let i = 0; i < 2; i++)
    addFx({
      x: hoodX + (Math.random() - 0.5) * 0.3,
      y: cr.y + 0.5,
      z: hoodZ + (Math.random() - 0.5) * 0.3,
      vx: windX + 0.006 + (Math.random() - 0.5) * 0.01,
      vy: 0.012 + Math.random() * 0.014,
      vz: windZ + 0.004 + (Math.random() - 0.5) * 0.01,
      l: 140 + Math.random() * 90,
      s: 0.18 + Math.random() * 0.12,
      grow: 0.006,
      c: cr.wreck.fire ? [38, 38, 42] : [88, 88, 92],
      smoke: 1
    });
  if (cr.wreck.fire)
    for (let i = 0; i < 3; i++) {
      const flame = [
        [255, 170, 40],
        [255, 96, 24],
        [255, 224, 90]
      ][(Math.random() * 3) | 0];
      addFx({
        x: hoodX + (Math.random() - 0.5) * 0.5,
        y: cr.y + 0.45,
        z: hoodZ + (Math.random() - 0.5) * 0.5,
        vx: windX + (Math.random() - 0.5) * 0.01,
        vy: 0.02 + Math.random() * 0.03,
        vz: windZ + (Math.random() - 0.5) * 0.01,
        l: 14 + Math.random() * 14,
        s: 0.14 + Math.random() * 0.12,
        c: flame,
        smoke: 1,
        hot: 1
      });
    }
}
/* a puff of grey smoke from a badly damaged engine */
function damageSmoke(cr) {
  const ch = Math.cos(cr.h),
    sh = Math.sin(cr.h);
  addFx({
    x: cr.x + ch * 0.6,
    y: cr.y + 0.5,
    z: cr.z + sh * 0.6,
    vx: (Math.random() - 0.5) * 0.01 - (cr.vx / S / 60) * 0.5,
    vy: 0.012 + Math.random() * 0.01,
    vz: (Math.random() - 0.5) * 0.01 - (cr.vz / S / 60) * 0.5,
    l: 40 + Math.random() * 30,
    s: 0.12 + Math.random() * 0.12,
    c: [96, 96, 100],
    smoke: 1
  });
}
/* smoke rises and spreads, sparks and stones fall; whatever hits the ground stops and fades faster */
function stepParticles() {
  for (let k = fx.length - 1; k >= 0; k--) {
    const q = fx[k];
    q.x += q.vx;
    q.y += q.vy;
    q.z += q.vz;
    q.vy -= q.smoke == 2 ? -0.00008 : q.smoke ? -0.0004 : 0.005;
    if (q.grow) q.s += q.grow;
    q.vx *= 0.97;
    q.vz *= 0.97;
    const groundH = hAt(q.x, q.z);
    if (q.y < groundH) {
      q.y = groundH + 0.01;
      q.vx = q.vy = q.vz = 0;
      q.l -= 2;
    }
    if (--q.l <= 0) killFx(k);
  }
}
/* the camera: after the finish it circles the car; in the cockpit view it sits in the driver's seat (with the rear-view mirror);
   otherwise it follows behind, high up (camMode 0) or close (camMode 1). The session ends a few seconds after the finish */
function stepCamera(R) {
  const p = R.player,
    velH = p.spd > 2 ? Math.atan2(p.vz, p.vx) : p.h;
  R.camHd += wrapA(velH - R.camHd) * (camMode ? 0.08 : 0.022);
  if (R.phase == 'done') {
    R.doneT++;
    const a = R.camHd + Math.PI * 0.75 + R.doneT * 0.009,
      want = [p.x + Math.cos(a) * 7.5, carY(p) + 4.2, p.z + Math.sin(a) * 7.5],
      wantT = [p.x, carY(p) + 0.8, p.z];
    if (!R.camP) {
      R.camP = want.slice();
      R.camT = wantT.slice();
    }
    for (let k = 0; k < 3; k++) {
      R.camP[k] += (want[k] - R.camP[k]) * 0.05;
      R.camT[k] += (wantT[k] - R.camT[k]) * 0.1;
    }
    R.camP[1] = Math.max(R.camP[1], hAt(R.camP[0], R.camP[2]) + 1.5);
    R.shake *= 0.9;
    if (R.doneT > 420) finishSession(false);
    return;
  }
  if (camMode == 2) {
    const ch = Math.cos(p.h),
      sh = Math.sin(p.h),
      pitch = (hAt(p.x + ch * 0.8, p.z + sh * 0.8) - hAt(p.x - ch * 0.8, p.z - sh * 0.8)) / 1.6,
      eyeY = carY(p) + p.bounce + 0.64,
      eyeX = p.x - ch * 0.05 + sh * 0.17,
      eyeZ = p.z - sh * 0.05 - ch * 0.17;
    R.camP = [eyeX, eyeY, eyeZ];
    R.camT = [eyeX + ch * 10, eyeY - 0.22 + pitch * 10, eyeZ + sh * 10];
    R.rearP = [eyeX, eyeY + 0.12, eyeZ];
    R.rearT = [eyeX - ch * 10, eyeY - 0.1 - pitch * 10, eyeZ - sh * 10];
    R.shake *= 0.9;
    return;
  }
  let ang, dist, height;
  if (camMode == 0) {
    ang = R.camHd + Math.PI + 0.55 + Math.sin(fr * 0.003) * 0.35;
    dist = 9.5;
    height = 9;
  } else {
    ang = R.camHd + Math.PI;
    dist = 5.5;
    height = 3.2;
  }
  const lead = (1 / S / 60) * 10,
    want = [p.x + Math.cos(ang) * dist, carY(p) + height + Math.sin(fr * 0.0025) * 0.6, p.z + Math.sin(ang) * dist],
    wantT = [p.x + p.vx * lead, carY(p) + 0.4, p.z + p.vz * lead];
  if (!R.camP) {
    R.camP = want.slice();
    R.camT = wantT.slice();
  }
  const easeP = camMode ? 0.15 : 0.07,
    easeT = camMode ? 0.25 : 0.12;
  for (let k = 0; k < 3; k++) {
    R.camP[k] += (want[k] - R.camP[k]) * easeP;
    R.camT[k] += (wantT[k] - R.camT[k]) * easeT;
  }
  R.camP[1] = Math.max(R.camP[1], hAt(R.camP[0], R.camP[2]) + 3);
  R.shake *= 0.9;
}

function onPlayerLap(lt) {
  const R = session,
    p = R.player;
  blip(660, 0.15, 0.06);
  const lsp = (R.spl || []).slice();
  if (R.test) R.spl = [];
  if (R.mode == 'record') {
    const best = Math.min(...p.lapT),
      rec = TRACKS[R.ti].rec;
    R.msg = 'LAP ' + fmt(lt);
    R.msg2 = lt == best ? 'BEST LAP' : '';
    R.msgT = 180;
  } else if (R.test) {
    R.msg = 'LAP ' + fmt(lt);
    if (R.lapOff) R.msg2 = 'OFF THE ROAD - NOT COUNTED';
    else {
      const J = typeof lbJudge == 'function' ? lbJudge(LB_TEST, lt) : {};
      /* under a name the lap is validated first, and the record is celebrated when the server confirms it (lbFlush) */
      if (J.online && J.wr && save.lbName && R.vrec && (!save.tbest || lt < save.tbest))
        R.msg2 = 'WORLD RECORD? VALIDATING...';
      else if (J.online && J.wr) {
        R.wrT = 300;
        R.msg2 = '';
        const c = LB.cache[LB_TEST];
        if (c && c.d)
          c.d.rows.unshift({
            name: save.lbName || 'YOU',
            t: lt,
            car: save.car,
            me: true,
            s: lsp.length == SPLITS.length ? lsp : null
          });
        if (typeof sfxFanfare == 'function') sfxFanfare();
      }
      if (!save.tbest || lt < save.tbest) {
        save.tbest = lt;
        if (!J.wr) R.msg2 = 'NEW BEST LAP';
        const sp = lsp.length == SPLITS.length ? lsp : null;
        if (sp) {
          R.bestSp = { t: lt, s: sp };
          try {
            localStorage.setItem(spKey(R.ti), JSON.stringify(R.bestSp));
          } catch (e) {}
        }
        if (typeof lbQueue == 'function') {
          if (R.vrec) lbQueue(LB_TEST, lt, save.car, sp, runPack(R, { lap: p.laps }));
          else R.msg2 = 'TOO LONG A SESSION FOR THE WORLD LEADERBOARD';
        }
      } else if (!J.wr) R.msg2 = 'BEST ' + fmt(save.tbest);
    }
    R.msgT = 150;
    R.lapOff = false;
    R.offRun = 0;
  } else {
    R.msg = 'LAP ' + fmt(lt);
    R.msg2 = R.mode == 'race' && p.laps == R.laps - 1 ? 'FINAL LAP' : '';
    R.msgT = 150;
  }
}

function finishSession(retired) {
  const R = session,
    p = R.player,
    oldBest = save.best[R.ti];
  if (!retired && R.mode != 'test') saveSplits(R);
  /* the dirt and snow stay on the car until it is washed in the garage */ {
    const o = curOwn();
    if (p.dirt > 0.03) o.dirt = { v: Math.round(p.dirt * 100) / 100, s: p.dirtS || dirtSurf() };
    else delete o.dirt;
  }
  if (R.rec && R.rec.frames.length > 60) REPLAY = { ti: R.ti, cars: R.cars, rec: R.rec, player: R.player };
  LAST = {
    ti: R.ti,
    car: save.car,
    mode: R.mode,
    laps: p.lapT.slice(),
    tele: p.tele,
    F: p.F,
    su: p.su,
    pr: p.pr,
    vmax: p.vmax,
    drive: p.def.drive
  };
  const res = { mode: R.mode, ti: R.ti, cls: R.cls, retired };
  if (R.mode == 'race' && !retired) {
    /* rivals still out on the stage get the time their pace so far would bring them home in */
    for (const c of R.cars) {
      if (c === p || c.fin != null || c.dnf) continue;
      const done = clamp(c.prog / R.finP, 0.02, 1),
        pace = R.time / Math.max(done, 0.05);
      c.fin = Math.max(R.time + 0.5, pace * (1 + (Math.random() - 0.3) * 0.04));
      c.est = true;
    }
    const ord = raceOrd(R.cars);
    res.rows = ord.map(c => ({ name: c.name, car: c.def.n, time: c.fin, dnf: !!c.dnf, me: c === p }));
    res.pos = ord.indexOf(p) + 1;
    const C = CLASSES[R.cls],
      ev = R.ti + '_' + R.cls;
    res.prize = C.prize[res.pos - 1] || 0;
    save.money += res.prize;
    finAdd('prize', res.prize);
    save.raceN = (save.raceN || 0) + 1;
    rollDay();
    const prev = save.results[ev];
    save.results[ev] = prev ? Math.min(prev, res.pos) : res.pos;
    const cut = dirtCheck(R.dirt0);
    if (cut) res.dirtCut = cut;
    res.spon = [];
    for (const id of save.sponsors || []) {
      const sp = SPONSORS.find(q => q.id == id);
      if (!sp) continue;
      const v = Math.round((sp.per + (res.pos == 1 ? sp.win : 0)) * (1 - cut));
      res.spon.push([sp.n, v]);
      save.money += v;
      finAdd('spon', v);
    }
    if (save.raceN == 1) queueFirstOffers();
    else {
      if (Math.random() < (res.pos == 1 ? 0.4 : res.pos <= 3 ? 0.2 : 0.06)) queueCall();
      if (Math.random() < 0.35) queueMisc();
      if (save.raceN >= 2 && Math.random() < 0.3) queueVisit();
    }
    sponsorMood(res.pos);
    {
      const cl = save.cls;
      if (R.cls == cl && TRACKS.every((t, i) => save.results[i + '_' + cl] == 1)) {
        if (cl < 3) {
          save.cls = cl + 1;
          const b = CLASSES[cl].bonus;
          save.money += b;
          finAdd('bonus', b);
          res.promo = { bonus: b, to: clsFull(cl + 1) };
          queueCall();
        }
      }
      /* the Flying Finn: a gold trophy for every stage in every class */
      if (!save.legend && CLASSES.every((c, ci) => TRACKS.every((t, i) => save.results[i + '_' + ci] == 1))) {
        save.legend = true;
        res.legend = true;
      }
    }
    if (p.fin != null) {
      const tm = p.fin;
      res.best = tm;
      if (!save.best[R.ti] || tm < save.best[R.ti]) save.best[R.ti] = tm;
    }
  }
  if (R.mode == 'record' && p.lapT.length) {
    const best = Math.min(...p.lapT);
    res.best = best;
    if (!save.best[R.ti] || best < save.best[R.ti]) save.best[R.ti] = best;
  }
  if ((R.mode == 'practice' || R.mode == 'attack') && p.lapT.length) {
    const best = Math.min(...p.lapT);
    res.best = best;
    if (!save.best[R.ti] || best < save.best[R.ti]) save.best[R.ti] = best;
  }
  /* every finished run is measured against the world record as it stood before the run */
  if (!retired && R.mode != 'test' && p.fin != null) {
    res.time = p.fin;
    res.prev = oldBest;
    if (typeof lbJudge == 'function') res.judge = lbJudge(R.ti, p.fin);
  }
  if (retired && R.mode == 'race') sponsorMood(4);
  {
    const rep = Math.min(Math.max(0, save.money), p.dmg * [90, 200, 450, 1000][p.def.cls]);
    save.money -= rep;
    finAdd('repair', rep);
    res.repair = rep;
    if (retired) msgBox = rep ? sayOne('repair', SAY.repair) + mk(rep) + '.' : null;
  }
  if (R.mode == 'race' && !retired) taxTick();
  /* a new personal best goes to the world leaderboard */
  if (R.mode != 'test' && save.best[R.ti] != null && save.best[R.ti] !== oldBest) {
    res.pb = true;
    /* the splits go with the time when they belong to it (a whole run, not a lap) */ const sp =
      p.fin === save.best[R.ti] && R.spl && R.spl.length == SPLITS.length ? R.spl.slice() : null;
    if (typeof lbQueue == 'function' && !R.lbQ)
      lbQueue(R.ti, save.best[R.ti], save.car, sp, p.fin === save.best[R.ti] && R.vrec ? runPack(R) : null);
  }
  if (R.mode == 'test') writeSave();
  else autoSave();
  RES = res;
  cameFromRace = true;
  if (retired || R.mode == 'test') /* through go(), so the car drives into the garage straight away */ go('garage');
  else scr = R.mode == 'practice' ? 'data' : 'results';
  if (R.mode == 'attack' && !retired) lbRankLoad(true);
  if (!retired && p.fin != null && typeof lbRun == 'function') lbRun();
  sel = 0;
  session = null;
}

/* windscreen: rain drops, snow, mud + wipers (cockpit view) */
let WS = { cr: [], d: [], wt: -1, wa: 0.12, cool: 0, on: true };
const WA0 = 0.12,
  WA1 = 2.05,
  WP = [
    [92, 150],
    [210, 150]
  ],
  WL = 126;
function wsReset() {
  WS = { cr: [], d: [], wt: -1, wa: WA0, cool: 0, on: WS.on !== false };
}
function wsCrack(force) {
  if (WS.cr.length >= 5) return;
  if (Math.random() < 0.4) return wsLongCrack(force);
  const R = Math.random,
    cx = 40 + R() * 240,
    cy = 34 + R() * 86,
    sz = Math.min(1.6, 0.55 + force / 16) * (26 + R() * 14),
    n = 7 + ((R() * 5) | 0),
    L = [],
    spk = [];
  for (let i = 0; i < n; i++) {
    let an = (i / n) * TAU + (R() - 0.5) * 0.5,
      x = cx,
      y = cy;
    const len = sz * (0.45 + R() * 0.6),
      pts = [[x, y]];
    for (let k = 0; k < 4; k++) {
      an += (R() - 0.5) * 0.45;
      const st = len / 4;
      x += Math.cos(an) * st;
      y += Math.sin(an) * st * 0.8;
      pts.push([x, y]);
    }
    L.push(pts);
    spk.push(pts);
    if (R() < 0.45) {
      const b = pts[2],
        ba = an + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.5),
        bl = len * 0.3;
      L.push([b, [b[0] + Math.cos(ba) * bl, b[1] + Math.sin(ba) * bl * 0.8]]);
    }
  }
  for (const rf of [0.22, 0.5])
    for (let i = 0; i < n; i++) {
      if (R() < 0.3) continue;
      const a = spk[i],
        b = spk[(i + 1) % n],
        k = Math.round(rf * 4);
      L.push([a[k], [(a[k][0] + b[k][0]) / 2 + (R() - 0.5) * 2, (a[k][1] + b[k][1]) / 2 + (R() - 0.5) * 2], b[k]]);
    }
  WS.cr.push({ x: cx, y: cy, L });
  if (session && session.player) {
    const p = session.player;
    p.crack = (p.crack || 0) + 1;
    p.parts = crushP(
      p,
      carParts(p.def, p.look, p.pr, p.dmg, p.dirtL ? { v: p.dirtL, s: p.dirtS } : null, p.crack, p.hoodOff ? 2 : 0)
    );
  }
  sfxCrack(Math.min(1, force / 12));
}
/* a long crack: starts at an edge (or a small chip) and runs across the glass, sometimes the whole width */
function wsLongCrack(force) {
  const R = Math.random,
    L = [],
    vert = R() < 0.25,
    full = R() < 0.35 + force / 60;
  let x, y, an;
  if (vert) {
    x = 50 + R() * 220;
    y = 146;
    an = -Math.PI / 2 + (R() - 0.5) * 0.7;
  } else {
    const lf = R() < 0.5;
    x = lf ? -4 : LW + 4;
    y = 40 + R() * 80;
    an = (lf ? 0 : Math.PI) + (R() - 0.5) * 0.35;
  }
  const len = vert ? (full ? 135 : 60 + R() * 60) : full ? LW + 10 : 110 + R() * 130,
    n = Math.max(6, Math.round(len / 12)),
    pts = [[x, y]];
  for (let k = 0; k < n; k++) {
    an += (R() - 0.5) * 0.32;
    x += (Math.cos(an) * len) / n;
    y += (Math.sin(an) * len) / n;
    pts.push([x, y]);
    if (R() < 0.22) {
      const ba = an + (R() < 0.5 ? -1 : 1) * (0.6 + R() * 0.6),
        bl = 6 + R() * 14,
        b2 = [x + Math.cos(ba) * bl, y + Math.sin(ba) * bl];
      L.push([
        [x, y],
        [x + Math.cos(ba) * bl * 0.5 + (R() - 0.5) * 2, y + Math.sin(ba) * bl * 0.5 + (R() - 0.5) * 2],
        b2
      ]);
    }
  }
  L.unshift(pts);
  if (R() < 0.4) {
    /* a second line running alongside for part of the way */ const o = 1.5 + R() * 2,
      s0 = (R() * n * 0.4) | 0,
      s1 = Math.min(n, s0 + 3 + ((R() * n * 0.4) | 0));
    L.push(pts.slice(s0, s1 + 1).map(q => [q[0] + (R() - 0.5) * 0.8, q[1] + o]));
  }
  WS.cr.push({ x: pts[0][0], y: pts[0][1], L, long: 1 });
  if (session && session.player) {
    const p = session.player;
    p.crack = (p.crack || 0) + 1;
    p.parts = crushP(
      p,
      carParts(p.def, p.look, p.pr, p.dmg, p.dirtL ? { v: p.dirtL, s: p.dirtS } : null, p.crack, p.hoodOff ? 2 : 0)
    );
  }
  sfxCrack(Math.min(1, force / 12));
}
function wsAdd(q) {
  if (WS.d.length < 170) WS.d.push(q);
}
function splat(p, n) {
  const tr = TRACKS[session.ti],
    mud = tr.surf == 'gravel',
    c = mud ? (currentWeather.k == 'rain' ? [64, 48, 30] : [118, 94, 62]) : [226, 231, 238];
  const x = 40 + Math.random() * 240,
    y = 32 + Math.random() * 100;
  for (let i = 0; i < (n || 1 + Math.random() * 3); i++)
    wsAdd({
      x: x + (Math.random() - 0.5) * 16,
      y: y + (Math.random() - 0.5) * 10,
      k: 2,
      s: 1.5 + Math.random() * (mud ? 5 : 4),
      a: 0.75 + Math.random() * 0.2,
      c
    });
}
function wsStep(p) {
  const R = session;
  if (!R || R.phase == 'done') return;
  const spd = p.spd,
    tr = TRACKS[R.ti];
  for (let n = currentWeather.hv ? 3 : 1; n--;)
    if (currentWeather.k == 'rain' && Math.random() < 0.55)
      wsAdd({ x: 28 + Math.random() * 264, y: 16 + Math.random() * 124, k: 0, s: 0.7 + Math.random() * 1.5, a: 1 });
  for (let n = currentWeather.hv ? 3 : 1; n--;)
    if (currentWeather.k == 'snow' && Math.random() < 0.4)
      wsAdd({ x: 28 + Math.random() * 264, y: 16 + Math.random() * 124, k: 1, s: 0.8 + Math.random() * 1.2, a: 1 });
  const ch = Math.cos(p.h),
    sh = Math.sin(p.h);
  for (const c of R.cars) {
    if (c === p || c.spd < 6) continue;
    const dx = c.x - p.x,
      dz = c.z - p.z,
      dd = Math.hypot(dx, dz);
    if (dd < 0.5 || dd > 7) continue;
    if ((dx * ch + dz * sh) / dd > 0.8 && Math.random() < 0.14 * (1 - dd / 7) * Math.min(1, c.spd / 14)) splat(p);
  }
  if ((p.off || p.lat > 3.5) && spd > 5 && Math.random() < 0.1) splat(p);
  if (
    tr.surf == 'gravel' &&
    currentWeather.k == 'rain' &&
    spd > 10 &&
    Math.random() < (currentWeather.hv ? 0.07 : 0.025)
  )
    splat(p, 1);
  for (const q of WS.d) {
    if (q.k == 0) {
      q.y += spd > 16 ? -Math.random() * 0.4 : Math.random() * 0.2;
      if (q.y < 14) q.a = 0;
    } else if (q.k == 1) q.a -= 0.001;
    else if (currentWeather.k == 'rain') q.a -= 0.0006;
  }
  if (WS.wt < 0) {
    WS.cool--;
    const dirty = WS.d.some(q => q.k == 2) || WS.d.length > 12;
    if (WS.on && WS.cool <= 0 && (currentWeather.k == 'rain' || currentWeather.k == 'snow' || dirty)) {
      WS.wt = 0;
      if (camMode == 2) sfxWiper();
    }
  }
  if (WS.wt >= 0) {
    WS.wt += 1 / 42;
    const ph = WS.wt < 0.5 ? WS.wt * 2 : 2 - WS.wt * 2,
      na = WA0 + ((WA1 - WA0) * (1 - Math.cos(ph * Math.PI))) / 2,
      a0 = Math.min(WS.wa, na) - 0.04,
      a1 = Math.max(WS.wa, na) + 0.04;
    for (let i = WS.d.length - 1; i >= 0; i--) {
      const q = WS.d[i];
      for (const [px, py] of WP) {
        const dx = q.x - px,
          dy = py - q.y,
          r = Math.hypot(dx, dy),
          an = Math.atan2(dy, dx);
        if (r < WL && r > 6 && an >= a0 && an <= a1) {
          if (q.k == 2) {
            q.a *= 0.4;
            q.x += (Math.random() - 0.5) * 5;
            q.s *= 1.15;
            if (q.a < 0.14) q.a = 0;
          } else q.a = 0;
          break;
        }
      }
    }
    WS.wa = na;
    if (WS.wt >= 1) {
      WS.wt = -1;
      WS.wa = WA0;
      WS.cool = currentWeather.hv ? 10 : currentWeather.k == 'rain' ? 18 : currentWeather.k == 'snow' ? 36 : 50;
    }
  }
  if (WS.d.some(q => q.a <= 0)) WS.d = WS.d.filter(q => q.a > 0);
}
