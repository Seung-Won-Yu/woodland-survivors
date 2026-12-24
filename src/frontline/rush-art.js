// The shield bearer's two readable moments: the lane he is about to run, and the opening after.
import { RUSH } from './model.js';
export function paintLane(c, e, time, reduced) {
  const ready = 1 - Math.max(0, e.rushAt - time) / RUSH.windup,
    half = RUSH.width / 2;
  c.save();
  c.translate(e.x, e.y - 4);
  c.rotate(e.rushAngle);
  c.fillStyle = '#ff64502e';
  c.fillRect(0, -half, RUSH.length, RUSH.width);
  c.fillStyle = '#ff645066';
  c.fillRect(0, -half, RUSH.length * ready, RUSH.width);
  c.fillStyle = '#ff7467';
  for (const side of [-half - 2, half - 1]) c.fillRect(0, side, RUSH.length, 3);
  c.fillStyle = '#ffd9c4';
  for (let i = 0; i < 4; i++) {
    const x = 46 + i * 54;
    if (!reduced && x > RUSH.length * ready + 30) continue;
    for (const side of [-1, 1])
      for (let k = 0; k < 3; k++) c.fillRect(x - k * 4, side * (k * 4 + 2) - 2, 5, 4);
  }
  c.restore();
}
export function paintOpening(c, e, time, reduced) {
  const spin = reduced ? 0 : time * 5;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3,
      x = e.x + Math.cos(a) * 15,
      y = e.y - 60 + Math.sin(a) * 5;
    c.fillStyle = '#3a2413';
    c.fillRect(x - 4, y - 2, 8, 4);
    c.fillRect(x - 2, y - 4, 4, 8);
    c.fillStyle = '#ffe377';
    c.fillRect(x - 3, y - 1, 6, 2);
    c.fillRect(x - 1, y - 3, 2, 6);
  }
}
