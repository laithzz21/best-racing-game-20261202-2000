// Screenshot scenes behind ?shot=cover|grid|drift|finish. Each scene puts
// the field at a chosen point of the circuit, then runs the real simulation
// with an autopilot at the wheel, so every frame is the game as it plays:
// same physics, same rivals, same HUD. Fixed steps keep frames repeatable.

import { SAMPLES, STEP } from './config.js';
import { autopilotInput } from './cars.js';
import { pointAt } from './track.js';
import { stepRace } from './race.js';

/** Place a car at a progress/lateral with a given speed along the road. */
function place(state, car, progress, lateral, speed) {
  const at = pointAt(state.track, progress, lateral);
  car.x = at.x;
  car.y = at.y;
  car.angle = at.angle;
  car.vx = Math.cos(at.angle) * speed;
  car.vy = Math.sin(at.angle) * speed;
  car.progress = progress;
  car.sample = ((Math.round(progress) % SAMPLES) + SAMPLES) % SAMPLES;
  car.lateral = lateral;
  car.lapsDone = Math.max(0, Math.floor(progress / SAMPLES));
  car.lapStart = 0;
}

/** Run the simulation with the autopilot driving the player car. */
function simulate(state, seconds, mode = '') {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = autopilotInput(state.cars[0], state.track, state.cars, state.raceTime);
    if (mode === 'drift' || mode === 'flat') { input.throttle = 1; input.brake = 0; }
    if (mode === 'drift') input.drift = true;
    stepRace(state, input, STEP);
    if (state.phase === 'finished') break;
  }
}

function toRacing(state, raceTime) {
  state.phase = 'racing';
  state.phaseTime = raceTime;
  state.raceTime = raceTime;
  state.events.length = 0;
}

/**
 * Stage a named scene on `state` and return the camera framing for it.
 * cover:  the pack charging at the chequered line on lap 2 (the cover shot)
 * grid:   eight cars under the start lights, title panel up
 * drift:  the player sideways through the switchback hairpin, boost lit
 * finish: crossing the line to the results panel
 */
export function stageShot(name, state) {
  if (name === 'grid') {
    // On the grid under the start lights, four reds lit.
    state.phase = 'countdown';
    state.phaseTime = 0.62 * 3 + 0.3;
    return { zoom: 0.8, follow: 1 };
  }
  if (name === 'drift') {
    toRacing(state, 54.2);
    // Hairpin on the Sahara circuit: progress ~0.36 of the lap.
    const base = SAMPLES + Math.floor(SAMPLES * 0.345);
    place(state, state.cars[0], base, 6, 224);
    place(state, state.cars[1], base + 15, -24, 246);
    place(state, state.cars[2], base - 19, 26, 238);
    place(state, state.cars[3], base - 38, -14, 230);
    place(state, state.cars[4], base + 44, 18, 240);
    place(state, state.cars[5], base - 62, 8, 222);
    place(state, state.cars[6], base - 88, -26, 214);
    place(state, state.cars[7], base - 112, 20, 206);
    state.cars[0].boost = 1.2;
    for (const car of state.cars) car.bestLap = 38.6 + car.index * 0.9;
    simulate(state, 0.85, 'drift');
    state.banner = 'LAP 2';
    state.bannerTime = 2;
    return { zoom: 1.02, follow: 1 };
  }
  if (name === 'finish') {
    toRacing(state, 117.4);
    const base = SAMPLES * 3 - 17;
    place(state, state.cars[0], base, -8, 318);
    place(state, state.cars[1], base - 34, 22, 306);
    place(state, state.cars[2], base - 71, -26, 296);
    place(state, state.cars[3], base - 118, 12, 288);
    place(state, state.cars[4], base - 164, -16, 280);
    place(state, state.cars[5], base - 214, 26, 272);
    place(state, state.cars[6], base - 268, -8, 264);
    place(state, state.cars[7], base - 322, 18, 256);
    for (const car of state.cars) {
      car.bestLap = 38.4 + car.index * 0.85;
      car.lapStart = state.raceTime - 39.1;
    }
    simulate(state, 0.62);
    return { zoom: 0.94, follow: 1 };
  }
  // Cover (default): crossing into the final lap, the whole pack in frame.
  toRacing(state, 78.6);
  const base = SAMPLES * 2 - 16;
  place(state, state.cars[0], base, -14, 290);
  place(state, state.cars[1], base + 13, 24, 284);
  place(state, state.cars[2], base - 17, 28, 278);
  place(state, state.cars[3], base - 36, -28, 270);
  place(state, state.cars[4], base + 38, -30, 282);
  place(state, state.cars[5], base - 58, 6, 262);
  place(state, state.cars[6], base - 82, -20, 254);
  place(state, state.cars[7], base - 108, 24, 246);
  for (const car of state.cars) {
    car.bestLap = 38.9 + car.index * 0.8;
    car.lapStart = state.raceTime - 39.4;
  }
  simulate(state, 0.42, 'flat');
  state.banner = 'FINAL LAP!';
  state.bannerTime = 2;
  return { zoom: 0.92, follow: 1 };
}
