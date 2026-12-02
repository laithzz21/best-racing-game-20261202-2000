// Car physics and rival drivers. A car is a point with a heading and a
// velocity vector; grip kills sideways velocity, so drifting is simply
// grip turned down while the nose yaws faster. Progress is tracked in
// centreline samples (see track.js), which drives laps and positions.

import { SAMPLES, TOTAL_LAPS } from './config.js';
import { curveAhead, nearestSample, pointAt, sampleAt } from './track.js';

const ENGINE = 265;        // forward acceleration, world units / s^2
const BRAKE = 420;
const REVERSE_MAX = 90;
const TOP_SPEED = 372;     // ~215 km/h on the readout
const DRAG = 0.55;
const GRIP = 9.5;          // sideways velocity decay per second
const DRIFT_GRIP = 1.7;

export function makeCar(entry, index, track) {
  // Grid: two columns behind the line, player on pole.
  const row = Math.floor(index / 2);
  const col = index % 2 === 0 ? -27 : 27;
  const progress = -14 - row * 17;
  const at = pointAt(track, progress, col);
  return {
    entry, index,
    x: at.x, y: at.y, angle: at.angle,
    vx: 0, vy: 0, steerVis: 0,
    progress, sample: ((Math.round(progress) % SAMPLES) + SAMPLES) % SAMPLES,
    lateral: col, offTrack: false, drifting: false,
    boost: 0, slipstream: false, finished: false, finishTime: 0,
    lapStart: 0, lastLap: 0, bestLap: 0, lapsDone: 0,
    aiOffset: (index % 3 - 1) * 22, aiPhase: index * 1.7,
  };
}

export function speedOf(car) {
  return Math.hypot(car.vx, car.vy);
}

/** Display speed: world units mapped so a fast straight reads ~210 km/h. */
export function kmh(car) {
  return Math.round(speedOf(car) * 0.68);
}

function wrapDelta(d) {
  if (d > SAMPLES / 2) return d - SAMPLES;
  if (d < -SAMPLES / 2) return d + SAMPLES;
  return d;
}

/** Advance one car by dt under `input` {throttle, brake, steer, drift}. */
export function driveCar(car, track, input, dt, raceTime) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let fwd = car.vx * fx + car.vy * fy;
  let side = car.vx * -fy + car.vy * fx;

  const boosting = car.boost > 0 || car.slipstream;
  if (input.throttle > 0) {
    const room = Math.max(0, 1 - fwd / (TOP_SPEED * (boosting ? 1.14 : 1)));
    fwd += ENGINE * input.throttle * (0.35 + 0.65 * room) * (boosting ? 1.5 : 1) * dt;
  }
  if (input.brake > 0) {
    fwd -= (fwd > 12 ? BRAKE : ENGINE * 0.55) * input.brake * dt;
    if (fwd < -REVERSE_MAX) fwd = -REVERSE_MAX;
  }
  // Rolling drag, much heavier on the dust beside the asphalt.
  const drag = car.offTrack ? 1.9 : DRAG;
  fwd -= fwd * drag * 0.22 * dt;
  if (car.offTrack && fwd > 150) fwd -= (fwd - 150) * 2.4 * dt;

  car.drifting = input.drift && Math.abs(fwd) > 120 && Math.abs(input.steer) > 0.15;
  const grip = car.drifting ? DRIFT_GRIP : GRIP;
  side -= side * Math.min(1, grip * dt);
  if (car.drifting) fwd -= fwd * 0.16 * dt;

  // Steering authority grows then settles with speed; reverse flips it.
  const speedFactor = Math.min(1, Math.abs(fwd) / 130) * (1 - Math.min(0.45, Math.abs(fwd) / 1400));
  const yaw = input.steer * 3.15 * speedFactor * (car.drifting ? 1.4 : 1) * (fwd < 0 ? -1 : 1);
  car.angle += yaw * dt;
  car.steerVis += (input.steer - car.steerVis) * Math.min(1, 10 * dt);

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  car.vx = nfx * fwd + -nfy * side;
  car.vy = nfy * fwd + nfx * side;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  if (car.boost > 0) car.boost -= dt;

  // Progress along the centreline, unwrapped across the start line.
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.progress += wrapDelta(near.index - car.sample);
  car.sample = near.index;
  car.lateral = near.lateral;
  car.offTrack = near.dist > track.width / 2;

  // Boost pads: crossing one at speed lights the boost for 1.6 s.
  for (const pad of track.pads) {
    const d = Math.abs(wrapDelta(car.sample - pad));
    if (d < 3 && Math.abs(near.lateral) < 34 && fwd > 80) car.boost = Math.max(car.boost, 1.6);
  }

  // Lap timing: crossing a whole number of laps of progress.
  const laps = Math.floor(car.progress / SAMPLES);
  if (laps > car.lapsDone) {
    car.lapsDone = laps;
    if (laps >= 1) {
      car.lastLap = raceTime - car.lapStart;
      if (!car.bestLap || car.lastLap < car.bestLap) car.bestLap = car.lastLap;
    }
    car.lapStart = raceTime;
    if (laps >= TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = raceTime;
    }
  }
}

/**
 * Rival driver: aims at a point ahead on the centreline, brakes for the
 * curvature coming up, wanders its line a little and keeps off the player.
 * Mild rubber-banding keeps the field close without making it unfair.
 */
export function aiInput(car, track, cars, raceTime) {
  const speed = speedOf(car);
  const look = 9 + speed * 0.05; // samples ahead (~6 world units each)
  const wander = Math.sin(raceTime * 0.35 + car.aiPhase) * 16;
  let offset = car.aiOffset + wander;
  // Steer away from any car just ahead in the same lane.
  for (const other of cars) {
    if (other === car) continue;
    const gap = other.progress - car.progress;
    if (gap > 0 && gap < 16 && Math.abs(other.lateral - car.lateral) < 26) {
      offset += car.lateral <= other.lateral ? -30 : 30;
    }
  }
  offset = Math.max(-42, Math.min(42, offset));
  const target = pointAt(track, car.progress + look, offset);
  const want = Math.atan2(target.y - car.y, target.x - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  const bend = curveAhead(track, car.progress, 44);
  let targetSpeed = TOP_SPEED * car.entry.skill * (1 - Math.min(0.66, bend * 2.05));
  const player = cars[0];
  const gapToPlayer = player.progress - car.progress;
  if (gapToPlayer > 260) targetSpeed *= 1.045;       // catch up a runaway
  if (gapToPlayer < -260) targetSpeed *= 0.962;      // ease off when clear
  if (car.offTrack) targetSpeed = Math.min(targetSpeed, 165);
  return {
    throttle: speed < targetSpeed ? 1 : 0,
    brake: speed > targetSpeed + 26 ? 0.85 : 0,
    steer,
    drift: bend > 0.34 && speed > 215 && Math.abs(steer) > 0.55,
  };
}

/** Autopilot for the player car, used to stage screenshots through real rules. */
export function autopilotInput(car, track, cars, raceTime) {
  return aiInput({ ...car, entry: { ...car.entry, skill: 0.995 } }, track, cars, raceTime);
}

/** Simple circle collisions: push apart, trade a little speed, no tunnelling. */
export function collideCars(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 34;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / 2;
      const ux = dx / d;
      const uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) {
        const impulse = -rel * 0.42;
        a.vx -= ux * impulse; a.vy -= uy * impulse;
        b.vx += ux * impulse; b.vy += uy * impulse;
      }
    }
  }
}

/** Slipstream: a rival 40-130 units dead ahead tows the player along. */
export function updateSlipstream(player, cars) {
  player.slipstream = false;
  const fx = Math.cos(player.angle);
  const fy = Math.sin(player.angle);
  for (const other of cars) {
    if (other === player) continue;
    const dx = other.x - player.x;
    const dy = other.y - player.y;
    const ahead = dx * fx + dy * fy;
    const side = Math.abs(dx * -fy + dy * fx);
    if (ahead > 42 && ahead < 135 && side < 20 && speedOf(player) > 150) {
      player.slipstream = true;
      return;
    }
  }
}

/** Race order: finished cars by time, the rest by progress. */
export function raceOrder(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function lapOf(car) {
  return Math.max(1, Math.min(TOTAL_LAPS, Math.floor(car.progress / SAMPLES) + 1));
}

export { sampleAt };
