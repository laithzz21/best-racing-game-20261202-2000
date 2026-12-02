// Circuit geometry: smooths a circuit's control points into a closed
// centreline of SAMPLES points, each with tangent, normal and curvature.
// Cars measure progress in samples, which makes laps and positions exact.

import { SAMPLES, TRACK_WIDTH } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline plus boost-pad and decor anchor positions. */
export function buildTrack(circuit) {
  const pts = circuit.points;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < SAMPLES; i += 1) {
    const u = (i / SAMPLES) * n;
    const seg = Math.floor(u) % n;
    const t = u - Math.floor(u);
    const [x, y] = catmullRom(
      pts[(seg - 1 + n) % n], pts[seg], pts[(seg + 1) % n], pts[(seg + 2) % n], t,
    );
    raw.push({ x, y });
  }
  let length = 0;
  for (let i = 0; i < SAMPLES; i += 1) {
    const a = raw[i];
    const b = raw[(i + 1) % SAMPLES];
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const samples = raw.map((p, i) => {
    const prev = raw[(i - 1 + SAMPLES) % SAMPLES];
    const next = raw[(i + 1) % SAMPLES];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    return { x: p.x, y: p.y, tx, ty, nx: -ty, ny: tx, curve: 0 };
  });
  for (let i = 0; i < SAMPLES; i += 1) {
    const a = samples[(i - 6 + SAMPLES) % SAMPLES];
    const b = samples[(i + 6) % SAMPLES];
    const turn = Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty);
    samples[i].curve = Math.abs(turn);
  }
  // Bounds for the minimap.
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return {
    circuit,
    samples,
    length,
    width: TRACK_WIDTH,
    bounds: { minX, minY, maxX, maxY },
    // Boost pads sit on corner exits: fixed fractions of the lap.
    pads: [0.16, 0.47, 0.78].map((f) => Math.floor(f * SAMPLES)),
  };
}

/** Sample at a (possibly fractional, possibly negative) progress value. */
export function sampleAt(track, progress) {
  const i = ((Math.floor(progress) % SAMPLES) + SAMPLES) % SAMPLES;
  return track.samples[i];
}

/** World position at a progress value, offset sideways by `lateral`. */
export function pointAt(track, progress, lateral = 0) {
  const s = sampleAt(track, progress);
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral, angle: Math.atan2(s.ty, s.tx) };
}

/**
 * Nearest centreline sample to (x, y), searching near `hint` first so a car
 * on a switchback never snaps to the parallel straight beside it.
 * Returns { index, dist, lateral } with lateral signed across the track.
 */
export function nearestSample(track, x, y, hint) {
  let best = hint;
  let bestD2 = Infinity;
  for (let k = -70; k <= 70; k += 1) {
    const i = ((hint + k) % SAMPLES + SAMPLES) % SAMPLES;
    const s = track.samples[i];
    const d2 = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  const s = track.samples[best];
  return {
    index: best,
    dist: Math.sqrt(bestD2),
    lateral: (x - s.x) * s.nx + (y - s.y) * s.ny,
  };
}

/** Worst curvature in the next `ahead` samples: how hard the road bends soon. */
export function curveAhead(track, progress, ahead) {
  let worst = 0;
  for (let k = 4; k < ahead; k += 4) {
    worst = Math.max(worst, sampleAt(track, progress + k).curve);
  }
  return worst;
}
