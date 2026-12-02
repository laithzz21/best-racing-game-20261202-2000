// Sahara Switchback GP entry point: canvas setup, camera, the fixed-step
// loop, menu keys and clicks, and sound events. Simulation lives in race.js,
// drawing in render.js and hud.js.

import { STEP, VIEW } from './config.js';
import { speedOf } from './cars.js';
import { AGAIN_BUTTON, START_BUTTON, drawHud } from './hud.js';
import { createInput, playerInput } from './input.js';
import { drawWorld } from './render.js';
import { createRace, resetRace, startCountdown, stepRace } from './race.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const state = createRace(0);
const input = createInput(canvas, VIEW);
const audio = createAudio();
const cam = { x: state.cars[0].x, y: state.cars[0].y, zoom: 0.92 };
let shotFraming = null;
if (shot) {
  shotFraming = stageShot(shot, state);
  cam.zoom = shotFraming.zoom;
  snapCamera();
}

function snapCamera() {
  const player = state.cars[0];
  cam.x = player.x + Math.cos(player.angle) * 70;
  cam.y = player.y + Math.sin(player.angle) * 70;
}

function inside(rect, p) {
  return p && p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
}

function handleMenus() {
  const pressed = input.pressed;
  if (pressed.has('KeyM')) audio.toggleMute();
  if (state.phase === 'title') {
    if (pressed.has('Digit1')) resetRace(state, 0);
    if (pressed.has('Digit2')) resetRace(state, 1);
    if (pressed.has('Enter') || pressed.has('Space') || inside(START_BUTTON, input.click)) {
      audio.ensure();
      startCountdown(state);
      snapCamera();
    }
  } else if (state.phase === 'racing' || state.phase === 'countdown') {
    if (pressed.has('KeyP') || pressed.has('Escape')) {
      state.phaseBeforePause = state.phase;
      state.phase = 'paused';
    }
    if (pressed.has('KeyR')) { startCountdown(state); snapCamera(); }
  } else if (state.phase === 'paused') {
    if (pressed.has('KeyP') || pressed.has('Escape') || pressed.has('Enter')) {
      state.phase = state.phaseBeforePause || 'racing';
    }
    if (pressed.has('KeyR')) { startCountdown(state); snapCamera(); }
  } else if (state.phase === 'finished') {
    if (pressed.has('Enter') || pressed.has('KeyR') || inside(AGAIN_BUTTON, input.click)) {
      audio.ensure();
      startCountdown(state);
      snapCamera();
    }
    if (pressed.has('KeyT')) resetRace(state, state.circuitIndex);
  }
  if (input.click) audio.ensure();
  input.click = null;
  pressed.clear();
}

function drainEvents() {
  for (const event of state.events) {
    if (event === 'beep') audio.countdown(false);
    else if (event === 'go') audio.countdown(true);
    else if (event === 'lap') audio.lap();
    else if (event === 'finish') audio.finish();
  }
  state.events.length = 0;
}

function updateCamera(dt) {
  const player = state.cars[0];
  const lead = state.phase === 'title' ? 0 : 86;
  const tx = player.x + Math.cos(player.angle) * lead;
  const ty = player.y + Math.sin(player.angle) * lead;
  const ease = shot ? 1 : Math.min(1, 5.2 * dt);
  cam.x += (tx - cam.x) * ease;
  cam.y += (ty - cam.y) * ease;
  if (!shot) {
    // Pull back a little at speed so corners arrive with warning.
    const targetZoom = state.phase === 'title' ? 0.62 : 0.98 - Math.min(0.16, speedOf(player) / 2600);
    cam.zoom += (targetZoom - cam.zoom) * Math.min(1, 2.4 * dt);
  }
}

let last = performance.now();
let accumulator = 0;
let statusTimer = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shot) {
    handleMenus();
    accumulator += dt;
    while (accumulator >= STEP) {
      const driving = playerInput(input, VIEW, state.cars[0].angle);
      stepRace(state, driving, STEP);
      accumulator -= STEP;
    }
    drainEvents();
    audio.engine(Math.min(1, speedOf(state.cars[0]) / 380), state.phase === 'racing');
    statusTimer -= dt;
    if (statusTimer <= 0) {
      statusTimer = 1;
      status.textContent = state.phase === 'racing'
        ? `Lap ${Math.min(3, Math.floor(state.cars[0].progress / 900) + 1)} of 3`
        : state.phase;
    }
  }
  updateCamera(dt || STEP);
  drawWorld(ctx, state, cam);
  drawHud(ctx, state);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
