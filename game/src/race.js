// Race state and simulation step: phases (title, countdown, racing,
// finished, paused), the field of cars, particles and skid marks.
// main.js feeds it real input; shots.js feeds it an autopilot.

import { CIRCUITS, ENTRIES, SAMPLES, TOTAL_LAPS } from './config.js';
import { aiInput, collideCars, driveCar, lapOf, makeCar, speedOf, updateSlipstream } from './cars.js';
import { buildDecor } from './render.js';
import { buildTrack } from './track.js';

export function createRace(circuitIndex = 0) {
  const track = buildTrack(CIRCUITS[circuitIndex]);
  return {
    circuitIndex,
    track,
    decor: buildDecor(track),
    cars: ENTRIES.map((entry, i) => makeCar(entry, i, track)),
    phase: 'title',
    phaseTime: 0,
    raceTime: 0,
    banner: '',
    bannerTime: 0,
    particles: [],
    skids: [],
    lastCountdownBeep: -1,
    events: [], // 'beep' | 'go' | 'lap' | 'finish', drained by main.js for sound
  };
}

export function resetRace(state, circuitIndex = state.circuitIndex) {
  const fresh = createRace(circuitIndex);
  Object.assign(state, fresh);
  return state;
}

export function startCountdown(state) {
  resetRace(state, state.circuitIndex);
  state.phase = 'countdown';
  state.phaseTime = 0;
}

function spawnParticles(state, car, dt) {
  const speed = speedOf(car);
  const rearX = car.x - Math.cos(car.angle) * 18;
  const rearY = car.y - Math.sin(car.angle) * 18;
  if (car.drifting && speed > 120) {
    for (let i = 0; i < 2; i += 1) {
      state.particles.push({
        x: rearX + (Math.random() - 0.5) * 16, y: rearY + (Math.random() - 0.5) * 16,
        vx: -car.vx * 0.12 + (Math.random() - 0.5) * 30,
        vy: -car.vy * 0.12 + (Math.random() - 0.5) * 30,
        size: 5 + Math.random() * 6, alpha: 0.34, dust: false, life: 0.55,
      });
    }
    const px = -Math.sin(car.angle);
    const py = Math.cos(car.angle);
    car.lastSkid = car.lastSkid || {};
    for (const side of [-10, 10]) {
      const x = rearX + px * side;
      const y = rearY + py * side;
      if (car.lastSkid[side]) {
        state.skids.push({ x1: car.lastSkid[side].x, y1: car.lastSkid[side].y, x2: x, y2: y });
      }
      car.lastSkid[side] = { x, y };
    }
  } else {
    car.lastSkid = null;
  }
  if (car.offTrack && speed > 90 && Math.random() < 0.75) {
    state.particles.push({
      x: rearX, y: rearY,
      vx: -car.vx * 0.2 + (Math.random() - 0.5) * 44,
      vy: -car.vy * 0.2 + (Math.random() - 0.5) * 44,
      size: 8 + Math.random() * 12, alpha: 0.42, dust: true, life: 0.9,
    });
  }
  void dt;
}

/** Advance the race by one fixed step under the player's input. */
export function stepRace(state, playerIn, dt) {
  state.phaseTime += dt;
  if (state.bannerTime > 0) state.bannerTime -= dt;

  if (state.phase === 'countdown') {
    const beep = Math.floor(state.phaseTime / 0.62);
    if (beep !== state.lastCountdownBeep && beep < 5) {
      state.lastCountdownBeep = beep;
      state.events.push('beep');
    }
    if (state.phaseTime >= 0.62 * 5 + 0.25) {
      state.phase = 'racing';
      state.phaseTime = 0;
      state.raceTime = 0;
      for (const car of state.cars) car.lapStart = 0;
      state.events.push('go');
    }
    return;
  }
  if (state.phase !== 'racing') return;

  state.raceTime += dt;
  const player = state.cars[0];
  const lapBefore = lapOf(player);
  updateSlipstream(player, state.cars);
  driveCar(player, state.track, playerIn, dt, state.raceTime);
  for (let i = 1; i < state.cars.length; i += 1) {
    const car = state.cars[i];
    const input = car.finished
      ? { throttle: 0.35, brake: 0, steer: aiInput(car, state.track, state.cars, state.raceTime).steer, drift: false }
      : aiInput(car, state.track, state.cars, state.raceTime);
    driveCar(car, state.track, input, dt, state.raceTime);
  }
  collideCars(state.cars);
  for (const car of state.cars) spawnParticles(state, car, dt);

  // Particles and skid marks age out so long races stay light.
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.size += 16 * dt;
    p.alpha = Math.max(0, p.alpha - dt * 0.75);
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.skids.length > 2600) state.skids.splice(0, state.skids.length - 2600);

  const lapAfter = lapOf(player);
  if (lapAfter > lapBefore && !player.finished) {
    state.banner = lapAfter >= TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${lapAfter}`;
    state.bannerTime = 2.2;
    state.events.push('lap');
  }
  if (player.finished && state.phase === 'racing') {
    state.phase = 'finished';
    state.phaseTime = 0;
    state.banner = '';
    state.bannerTime = 0;
    state.events.push('finish');
  }
}

export { SAMPLES };
