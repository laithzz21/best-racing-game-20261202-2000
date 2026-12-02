// Heads-up display: lap counter, position, speed readout, minimap,
// standings, countdown lights, title and results panels. Drawn on the same
// canvas as the world, kept to the edges so it never covers the road centre.

import { SAMPLES, TOTAL_LAPS, VIEW } from './config.js';
import { kmh, lapOf, raceOrder } from './cars.js';

export const START_BUTTON = { x: VIEW.width / 2 - 150, y: 478, w: 300, h: 62 };
export const AGAIN_BUTTON = { x: VIEW.width / 2 - 150, y: 540, w: 300, h: 58 };

export function formatTime(seconds) {
  if (!seconds && seconds !== 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(13,16,24,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawMinimap(ctx, state) {
  const { track } = state;
  const w = 238;
  const h = 196;
  const x = 18;
  const y = VIEW.height - h - 18;
  panel(ctx, x, y, w, h, 0.72);
  const b = track.bounds;
  const scale = Math.min((w - 34) / (b.maxX - b.minX), (h - 40) / (b.maxY - b.minY));
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
  const oy = y + h / 2 + 8 - ((b.minY + b.maxY) / 2) * scale;
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 6) {
    const s = track.samples[i % SAMPLES];
    const px = ox + s.x * scale;
    const py = oy + s.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = '#f4ead8';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#3c3f46';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Finish tick on the map.
  const s0 = track.samples[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + s0.x * scale - 5, oy + s0.y * scale - 2, 10, 4);
  for (const car of state.cars) {
    const isPlayer = car === state.cars[0];
    ctx.fillStyle = car.entry.color;
    ctx.strokeStyle = isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = isPlayer ? 2.4 : 1;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, isPlayer ? 6 : 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(track.circuit.name.toUpperCase(), x + 14, y + 22);
}

function drawStandings(ctx, state) {
  const order = raceOrder(state.cars);
  const w = 196;
  const x = VIEW.width - w - 18;
  const y = 18;
  panel(ctx, x, y, w, 34 + order.length * 25, 0.68);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('STANDINGS', x + 14, y + 22);
  order.forEach((car, i) => {
    const rowY = y + 48 + i * 25;
    const isPlayer = car === state.cars[0];
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255,180,0,0.22)';
      ctx.beginPath();
      ctx.roundRect(x + 7, rowY - 16, w - 14, 22, 6);
      ctx.fill();
    }
    ctx.fillStyle = car.entry.color;
    ctx.fillRect(x + 14, rowY - 11, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = `${isPlayer ? 'bold' : '600'} 15px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}. ${car.entry.name}`, x + 34, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `L${lapOf(car)}`, x + w - 14, rowY);
    ctx.textAlign = 'left';
  });
}

function drawSpeed(ctx, state) {
  const player = state.cars[0];
  const speed = kmh(player);
  const w = 252;
  const h = 118;
  const x = VIEW.width - w - 18;
  const y = VIEW.height - h - 18;
  panel(ctx, x, y, w, h, 0.78);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boost > 0 ? '#00e5ff' : '#ffffff';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText(String(speed), x + w - 78, y + 68);
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('km/h', x + w - 18, y + 68);
  // Speed bar, cyan while boosting, amber in a slipstream.
  const ratio = Math.min(1, speed / 232);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 18, y + 84, w - 36, 13, 6); ctx.fill();
  ctx.fillStyle = player.boost > 0 ? '#00e5ff' : player.slipstream ? '#ffb400' : '#e23b3b';
  if (ratio > 0.01) {
    ctx.beginPath(); ctx.roundRect(x + 18, y + 84, (w - 36) * ratio, 13, 6); ctx.fill();
  }
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px system-ui, sans-serif';
  if (player.boost > 0) { ctx.fillStyle = '#00e5ff'; ctx.fillText('BOOST!', x + 18, y + 30); }
  else if (player.slipstream) { ctx.fillStyle = '#ffb400'; ctx.fillText('SLIPSTREAM', x + 18, y + 30); }
  else if (player.drifting) { ctx.fillStyle = '#ffffff'; ctx.fillText('DRIFT', x + 18, y + 30); }
  else if (player.offTrack) { ctx.fillStyle = '#ffb37a'; ctx.fillText('OFF TRACK', x + 18, y + 30); }
}

function drawRaceInfo(ctx, state) {
  const player = state.cars[0];
  const order = raceOrder(state.cars);
  const position = order.indexOf(player) + 1;
  panel(ctx, 18, 18, 292, 118, 0.78);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb400';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(`LAP ${lapOf(player)}/${TOTAL_LAPS}`, 36, 66);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`P${position}`, 238, 66);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(`Time ${formatTime(state.raceTime)}`, 36, 96);
  ctx.fillText(`Best ${player.bestLap ? formatTime(player.bestLap) : '--:--.-'}`, 172, 96);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(state.track.circuit.name, 36, 120);
}

function drawBanner(ctx, state) {
  if (!state.banner || state.bannerTime <= 0) return;
  const alpha = Math.min(1, state.bannerTime / 0.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10,10,14,0.85)';
  ctx.strokeText(state.banner, VIEW.width / 2, 138);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(state.banner, VIEW.width / 2, 138);
  ctx.restore();
}

function drawCountdown(ctx, state) {
  // Five start lights that fill red, then all go green.
  const lit = state.phase === 'countdown' ? Math.min(5, Math.floor(state.phaseTime / 0.62) + 1) : 0;
  const go = state.phase === 'racing' && state.raceTime < 0.9;
  if (!lit && !go) return;
  const w = 330;
  const x = VIEW.width / 2 - w / 2;
  panel(ctx, x, 86, w, 76, 0.85);
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = go ? '#2ecc71' : i < lit ? '#e23b3b' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(x + 45 + i * 60, 124, 21, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillStyle = go ? '#2ecc71' : '#ffffff';
  ctx.fillText(go ? 'GO!' : 'GET READY', VIEW.width / 2, 196);
}

function button(ctx, rect, label) {
  ctx.fillStyle = '#ffb400';
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#1a1206';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 10);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,10,16,0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 410, 92, 820, 470, 0.9);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 63px system-ui, sans-serif';
  ctx.fillText('SAHARA SWITCHBACK GP', VIEW.width / 2, 178);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText(`${TOTAL_LAPS} laps · 8 cars · drift the hairpins, ride the slipstream, hit the boost pads`, VIEW.width / 2, 216);
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = state.circuitIndex === 0 ? '#ffb400' : 'rgba(255,255,255,0.75)';
  ctx.fillText('1  Sahara Switchback — dust and hairpins', VIEW.width / 2, 272);
  ctx.fillStyle = state.circuitIndex === 1 ? '#ffb400' : 'rgba(255,255,255,0.75)';
  ctx.fillText('2  Palm Coast Loop — fast lagoon sweepers', VIEW.width / 2, 304);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('W A S D / arrows drive · Space drifts · hold mouse to steer and accelerate', VIEW.width / 2, 356);
  ctx.fillText('P pause · R restart · M mute · brake early: the dust is slow', VIEW.width / 2, 386);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Cross the chequered line three times. First home wins.', VIEW.width / 2, 428);
  button(ctx, START_BUTTON, 'START RACE');
}

function drawFinish(ctx, state) {
  const order = raceOrder(state.cars);
  const position = order.indexOf(state.cars[0]) + 1;
  ctx.fillStyle = 'rgba(10,10,16,0.38)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 330, 74, 660, 560, 0.92);
  // Chequered strip across the panel top.
  for (let i = 0; i < 22; i += 1) {
    for (let r = 0; r < 2; r += 1) {
      ctx.fillStyle = (i + r) % 2 ? '#111111' : '#ffffff';
      ctx.fillRect(VIEW.width / 2 - 330 + i * 30, 74 + r * 15, 30, 15);
    }
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(position === 1 ? 'YOU WIN!' : `FINISHED P${position}`, VIEW.width / 2, 178);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 19px system-ui, sans-serif';
  const best = state.cars[0].bestLap;
  ctx.fillText(`Best lap ${best ? formatTime(best) : '--:--.-'} · ${state.track.circuit.name}`, VIEW.width / 2, 212);
  order.forEach((car, i) => {
    const y = 258 + i * 34;
    const isPlayer = car === state.cars[0];
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255,180,0,0.22)';
      ctx.beginPath();
      ctx.roundRect(VIEW.width / 2 - 250, y - 24, 500, 32, 8);
      ctx.fill();
    }
    ctx.fillStyle = car.entry.color;
    ctx.fillRect(VIEW.width / 2 - 232, y - 17, 16, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = `${isPlayer ? '900' : '600'} 20px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${car.entry.name}`, VIEW.width / 2 - 204, y);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `+${Math.max(0, Math.round((order[0].progress - car.progress) / 4))} m`, VIEW.width / 2 + 232, y);
    ctx.textAlign = 'center';
  });
  button(ctx, AGAIN_BUTTON, 'RACE AGAIN');
}

/** Draw every HUD element for the current phase. */
export function drawHud(ctx, state) {
  drawRaceInfo(ctx, state);
  drawStandings(ctx, state);
  drawMinimap(ctx, state);
  drawSpeed(ctx, state);
  drawBanner(ctx, state);
  drawCountdown(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'finished') drawFinish(ctx, state);
  if (state.phase === 'paused') {
    ctx.fillStyle = 'rgba(10,10,16,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press P to keep racing', VIEW.width / 2, VIEW.height / 2 + 42);
  }
  // Soft vignette so speed reads at the edges of the frame.
  const grad = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95,
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
