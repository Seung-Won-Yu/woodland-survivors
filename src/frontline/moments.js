// The big moments, drawn large: a machine coming apart, a gun changing shape, a barrage landing.
// Render only. Everything is read from the run's own clock, so a pause or a hit-stop holds it too.
import { paintDetonation } from './impact-art.js';

const TAU = 2 * Math.PI;
// Seconds after the last hit, offset from the hull, size. The last one takes the hull with it.
const BURSTS = [
  [0, -46, -30, 62],
  [0.14, 52, 6, 70],
  [0.27, -18, 26, 66],
  [0.4, 34, -44, 74],
  [0.58, 0, -8, 150],
];
export const FALL = { hull: 0.72, seconds: 1.15 };
// The hull shudders harder as it goes, then the frame is white for a beat.
export const fallShake = (since) => Math.sin(since * 83) * (2 + 7 * Math.min(1, since / FALL.hull));
export function paintFall(c, at, since, reduced) {
  for (const [start, x, y, radius] of reduced ? BURSTS.slice(-1) : BURSTS) {
    const age = since - (reduced ? 0 : start),
      span = radius > 100 ? 0.55 : 0.36;
    if (age < 0 || age > span) continue;
    paintDetonation(c, { x: at.x + x, y: at.y + y, radius, evolved: true, life: span - age, maxLife: span }, reduced);
  }
}

// A gun reaching L6: two shock rings and a crown of light around the operator.
export function paintEvolve(c, f, reduced) {
  const t = 1 - f.life / f.maxLife,
    y = f.y - 20;
  c.save();
  if (reduced) {
    c.globalAlpha = 1 - t;
    c.lineWidth = 5;
    c.strokeStyle = '#f2bc5b';
    c.beginPath();
    c.arc(f.x, y, 70, 0, TAU);
    c.stroke();
    c.restore();
    return;
  }
  for (const [delay, color, width] of [[0, '#f2bc5b', 12], [0.14, '#fff6dc', 5]]) {
    const k = (t - delay) / (1 - delay);
    if (k <= 0) continue;
    c.globalAlpha = 1 - k;
    c.lineWidth = Math.max(1, width * (1 - k));
    c.strokeStyle = color;
    c.beginPath();
    c.arc(f.x, y, 26 + 150 * (1 - (1 - k) ** 3), 0, TAU);
    c.stroke();
  }
  c.translate(f.x, y);
  c.globalAlpha = Math.min(1, 1.6 * (1 - t));
  const out = 34 + 74 * (1 - (1 - t) ** 3);
  for (let i = 0; i < 14; i++) {
    c.save();
    c.rotate((i * TAU) / 14);
    c.fillStyle = i % 2 ? '#fff6dc' : '#f2bc5b';
    c.fillRect(out, -2, (i % 2 ? 20 : 38) * (1 - t), 4);
    c.restore();
  }
  c.restore();
}

// The support call. Shells walk outward from the middle of the ring that takes the damage.
const SHELLS = 10;
export function paintBarrage(c, f, reduced) {
  const age = f.maxLife - f.life;
  for (let i = 0; i < SHELLS; i++) {
    const start = 0.03 + i * 0.038,
      a = i * 2.4,
      far = f.radius * 0.86 * Math.sqrt((i + 0.4) / SHELLS),
      x = f.x + Math.cos(a) * far,
      y = f.y + Math.sin(a) * far * 0.86;
    if (reduced) {
      if (i % 3 === 0) paintDetonation(c, { x, y, radius: 74, life: f.life, maxLife: f.maxLife }, true);
      continue;
    }
    if (age < start && age > start - 0.09) {
      const drop = 230 * ((start - age) / 0.09);
      c.fillStyle = '#ffe6a6';
      c.fillRect(x - 2, y - drop - 44, 4, 44);
    }
    if (age >= start && age < start + 0.32)
      paintDetonation(c, { x, y, radius: 84, evolved: true, life: start + 0.32 - age, maxLife: 0.32 }, false);
  }
}
