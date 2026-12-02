// World rendering: ground, the asphalt ribbon with kerbs, start/finish
// chequers, boost pads, trackside decor, skid marks, smoke and the cars.
// The camera follows the player north-up so the circuit shape stays readable
// and the minimap matches what is on screen.

import { CAR_LENGTH, CAR_WIDTH, SAMPLES, VIEW } from './config.js';
import { pointAt, sampleAt } from './track.js';

function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Deterministic decor anchors beside the circuit: trees, rocks, tents. */
export function buildDecor(track) {
  const decor = [];
  for (let i = 0; i < SAMPLES; i += 23) {
    for (const side of [-1, 1]) {
      const r = hash(i * 3 + side * 17);
      if (r < 0.34) continue;
      const s = track.samples[i];
      const off = side * (track.width / 2 + 46 + r * 150);
      decor.push({
        x: s.x + s.nx * off + (hash(i + side) - 0.5) * 60,
        y: s.y + s.ny * off + (hash(i * 7 + side) - 0.5) * 60,
        kind: r > 0.86 ? 'tent' : r > 0.58 ? 'tree' : 'rock',
        size: 13 + hash(i * 13 + side) * 22,
        seed: i * 31 + side,
      });
    }
  }
  return decor;
}

function centrelinePath(ctx, track, offset = 0) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 1) {
    const s = track.samples[i % SAMPLES];
    const x = s.x + s.nx * offset;
    const y = s.y + s.ny * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawGround(ctx, state, cam) {
  const c = state.track.circuit;
  ctx.fillStyle = c.ground;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Mown / raked bands and speckle, anchored to world coordinates.
  const left = cam.x - VIEW.width / 2 / cam.zoom;
  const top = cam.y - VIEW.height / 2 / cam.zoom;
  const right = cam.x + VIEW.width / 2 / cam.zoom;
  const bottom = cam.y + VIEW.height / 2 / cam.zoom;
  ctx.save();
  ctx.translate(VIEW.width / 2, VIEW.height / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = c.groundDark;
  const band = 190;
  for (let y = Math.floor(top / band) * band; y < bottom; y += band) {
    if (Math.round(y / band) % 2 === 0) ctx.fillRect(left, y, right - left, band);
  }
  for (let gx = Math.floor(left / 90); gx * 90 < right; gx += 1) {
    for (let gy = Math.floor(top / 90); gy * 90 < bottom; gy += 1) {
      const r = hash(gx * 101 + gy * 57);
      ctx.fillStyle = r > 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.ellipse(gx * 90 + r * 70, gy * 90 + hash(gx + gy * 3) * 70, 16 + r * 26, 9 + r * 13, r * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawTrack(ctx, state) {
  const { track } = state;
  const c = track.circuit;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Kerbs: solid base, then the contrasting dash over it.
  centrelinePath(ctx, track);
  ctx.strokeStyle = c.kerbA;
  ctx.lineWidth = track.width + 20;
  ctx.stroke();
  centrelinePath(ctx, track);
  ctx.strokeStyle = c.kerbB;
  ctx.lineWidth = track.width + 20;
  ctx.setLineDash([30, 30]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Asphalt, white edges, dashed centre line.
  centrelinePath(ctx, track);
  ctx.strokeStyle = c.asphalt;
  ctx.lineWidth = track.width;
  ctx.stroke();
  for (const side of [-1, 1]) {
    centrelinePath(ctx, track, side * (track.width / 2 - 4));
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  centrelinePath(ctx, track);
  ctx.strokeStyle = 'rgba(255,214,64,0.5)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish: a chequered band across the full width of the road.
  const s0 = sampleAt(track, 0);
  const rows = 3;
  const cols = 10;
  const cellW = track.width / cols;
  const cellL = 11;
  for (let r = 0; r < rows; r += 1) {
    for (let col = 0; col < cols; col += 1) {
      const lateral = -track.width / 2 + cellW * (col + 0.5);
      const along = (r - (rows - 1) / 2) * cellL;
      ctx.save();
      ctx.translate(s0.x + s0.nx * lateral + s0.tx * along, s0.y + s0.ny * lateral + s0.ty * along);
      ctx.rotate(Math.atan2(s0.ty, s0.tx));
      ctx.fillStyle = (r + col) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-cellL / 2, -cellW / 2, cellL, cellW);
      ctx.restore();
    }
  }
  // Grid slots behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i += 1) {
    const at = pointAt(track, -14 - Math.floor(i / 2) * 17, i % 2 === 0 ? -27 : 27);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(at.angle);
    ctx.strokeRect(-CAR_LENGTH / 2 - 4, -CAR_WIDTH / 2 - 5, CAR_LENGTH + 8, CAR_WIDTH + 10);
    ctx.restore();
  }
  // Boost pads: glowing chevrons on corner exits.
  for (const pad of track.pads) {
    const at = pointAt(track, pad, 0);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(at.angle);
    ctx.fillStyle = 'rgba(0,229,255,0.20)';
    ctx.fillRect(-30, -36, 60, 72);
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 6;
    for (const dx of [-16, 4]) {
      ctx.beginPath();
      ctx.moveTo(dx, -24);
      ctx.lineTo(dx + 18, 0);
      ctx.lineTo(dx, 24);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawDecor(ctx, state) {
  const c = state.track.circuit;
  for (const d of state.decor) {
    if (d.kind === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(d.x + 6, d.y + 8, d.size, d.size * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.tree;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(d.x - d.size * 0.3, d.y - d.size * 0.3, d.size * 0.55, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'tent') {
      ctx.fillStyle = hash(d.seed) > 0.5 ? '#e8e3d5' : '#c94f38';
      ctx.beginPath();
      ctx.moveTo(d.x - d.size, d.y + d.size * 0.7);
      ctx.lineTo(d.x, d.y - d.size);
      ctx.lineTo(d.x + d.size, d.y + d.size * 0.7);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.moveTo(d.x, d.y - d.size);
      ctx.lineTo(d.x + d.size, d.y + d.size * 0.7);
      ctx.lineTo(d.x, d.y + d.size * 0.7);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = c.rock;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.size * 0.8, d.size * 0.55, hash(d.seed) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Grandstand and banner by the start line.
  const stand = pointAt(state.track, 20, -(state.track.width / 2 + 122));
  ctx.save();
  ctx.translate(stand.x, stand.y);
  ctx.rotate(stand.angle);
  ctx.fillStyle = '#5d4037';
  ctx.fillRect(-120, -34, 240, 68);
  for (let row = 0; row < 4; row += 1) {
    for (let i = 0; i < 34; i += 1) {
      ctx.fillStyle = ['#e23b3b', '#ffd23f', '#2e7de2', '#f2f2f2', '#16a085'][Math.floor(hash(row * 40 + i) * 5)];
      ctx.beginPath();
      ctx.arc(-112 + i * 6.6, -24 + row * 15, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#173a5e';
  ctx.fillRect(-120, 38, 240, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.track.circuit.name.toUpperCase(), 0, 59);
  ctx.restore();
  // Tyre stacks guarding the tightest corners.
  for (let i = 0; i < SAMPLES; i += 10) {
    const s = state.track.samples[i];
    if (s.curve < 0.30) continue;
    const side = Math.sign(
      s.tx * state.track.samples[(i + 8) % SAMPLES].ty - s.ty * state.track.samples[(i + 8) % SAMPLES].tx,
    ) || 1;
    for (let k = 0; k < 3; k += 1) {
      const x = s.x + s.nx * side * (state.track.width / 2 + 20) + s.tx * (k - 1) * 17;
      const y = s.y + s.ny * side * (state.track.width / 2 + 20) + s.ty * (k - 1) * 17;
      ctx.fillStyle = k % 2 ? '#f4ead8' : '#22252b';
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a4f58';
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** One car, nose toward +x in its local frame. */
export function drawCar(ctx, car, isPlayer) {
  const e = car.entry;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow and boost flame.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  roundedRect(ctx, -CAR_LENGTH / 2 + 4, -CAR_WIDTH / 2 + 6, CAR_LENGTH, CAR_WIDTH, 9);
  ctx.fill();
  if (car.boost > 0 || car.slipstream) {
    const flame = 16 + Math.sin(car.x * 0.7 + car.y) * 5;
    ctx.fillStyle = car.boost > 0 ? 'rgba(0,229,255,0.85)' : 'rgba(255,190,60,0.8)';
    ctx.beginPath();
    ctx.moveTo(-CAR_LENGTH / 2, -6);
    ctx.lineTo(-CAR_LENGTH / 2 - flame, 0);
    ctx.lineTo(-CAR_LENGTH / 2, 6);
    ctx.closePath(); ctx.fill();
  }
  // Wheels (front pair steers).
  ctx.fillStyle = '#15171c';
  for (const [wx, wy, front] of [[14, -13, 1], [14, 13, 1], [-15, -13, 0], [-15, 13, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(car.steerVis * 0.42);
    roundedRect(ctx, -7, -4, 14, 8, 3);
    ctx.fill();
    ctx.restore();
  }
  // Body: tapered nose, wide rear haunches.
  ctx.fillStyle = e.color;
  ctx.beginPath();
  ctx.moveTo(CAR_LENGTH / 2, 0);
  ctx.lineTo(12, -CAR_WIDTH / 2 + 2);
  ctx.lineTo(-CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2);
  ctx.lineTo(-CAR_LENGTH / 2, 0);
  ctx.lineTo(-CAR_LENGTH / 2 + 3, CAR_WIDTH / 2);
  ctx.lineTo(12, CAR_WIDTH / 2 - 2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Centre stripe and cockpit.
  ctx.fillStyle = e.stripe;
  ctx.fillRect(-CAR_LENGTH / 2 + 4, -3.5, CAR_LENGTH - 12, 7);
  ctx.fillStyle = '#10151f';
  roundedRect(ctx, -9, -7.5, 19, 15, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,0.75)';
  roundedRect(ctx, 3, -6, 6, 12, 3);
  ctx.fill();
  // Silhouette: rear wing, shark fin, or plain ducktail.
  ctx.fillStyle = e.stripe;
  if (e.shape === 'wing') {
    ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 - 3, 7, CAR_WIDTH + 6);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(-CAR_LENGTH / 2 + 3, -2, 5, 4);
  } else if (e.shape === 'fin') {
    ctx.beginPath();
    ctx.moveTo(-CAR_LENGTH / 2 + 2, 0);
    ctx.lineTo(-4, -3);
    ctx.lineTo(-4, 3);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillRect(-CAR_LENGTH / 2, -CAR_WIDTH / 2 + 2, 5, CAR_WIDTH - 4);
  }
  // Race number on the nose.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(16, 0, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14161c';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.index + 1), 16, 0.5);
  ctx.restore();
  if (isPlayer) {
    // Marker so the player never loses their car in the pack.
    ctx.save();
    ctx.translate(car.x, car.y - 40);
    ctx.fillStyle = '#ffb400';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 10); ctx.lineTo(-9, -6); ctx.lineTo(9, -6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

/** Draw the whole world for one frame. `cam` is {x, y, zoom}. */
export function drawWorld(ctx, state, cam) {
  drawGround(ctx, state, cam);
  ctx.save();
  ctx.translate(VIEW.width / 2, VIEW.height / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawDecor(ctx, state);
  drawTrack(ctx, state);
  // Skid marks under the cars.
  ctx.strokeStyle = 'rgba(18,18,22,0.5)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const mark of state.skids) {
    ctx.beginPath();
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
    ctx.stroke();
  }
  const ordered = [...state.cars].sort((a, b) => a.y - b.y);
  for (const car of ordered) drawCar(ctx, car, car === state.cars[0]);
  // Drift / dust smoke over the cars.
  for (const p of state.particles) {
    ctx.fillStyle = p.dust ? `rgba(214,178,116,${p.alpha})` : `rgba(235,235,240,${p.alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
