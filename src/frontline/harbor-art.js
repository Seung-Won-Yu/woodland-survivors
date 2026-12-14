import { DOCK } from './model.js';
const tau = Math.PI * 2;
function ring(c, x, y, r, stroke, width) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.stroke();
}
export function harborGround(c, s, top, label) {
  c.save();
  for (let y = Math.floor(top / 180) * 180; y < top + s.view.height; y += 180) {
    for (const x of [1850, 2220, 2580]) {
      c.fillStyle = '#162a3545';
      c.fillRect(x, y, 7, 180);
      c.fillStyle = '#ced3bb55';
      c.fillRect(x + 7, y, 3, 180);
      c.fillStyle = '#fcce7780';
      for (let i = 0; i < 4; i++) c.fillRect(x - 6, y + i * 16, 18, 7);
    }
    c.fillStyle = '#afc9ce2e';
    c.fillRect(1850, y, 740, 3);
    if (y > 900) {
      c.strokeStyle = '#e3edd150';
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(2372, y + 80);
      c.lineTo(2400, y + 58);
      c.lineTo(2428, y + 80);
      c.stroke();
    }
  }
  if (s.harbor && !s.harbor.secured && s.phase === 'field') {
    const { x, y, radius, goal } = DOCK;
    ring(c, x, y, radius, '#17232a', 10);
    c.setLineDash([24, 12]);
    ring(c, x, y, radius, '#ecc56b', 5);
    c.setLineDash([]);
    c.beginPath();
    c.arc(x, y, radius - 9, -Math.PI / 2, (tau * s.harbor.progress) / goal - Math.PI / 2);
    c.lineWidth = 8;
    c.strokeStyle = '#8bffe0';
    c.stroke();
    label('부두 03　·　희귀 보급', x, y + radius - 26, '#ffda80');
  }
  for (const r of [165, 420]) ring(c, 2400, 620, r, '#c1d2bc47', 3);
  c.restore();
}
export function paintTide(c, h, reduced) {
  c.save();
  c.translate(h.x, h.y);
  const radius = h.inner || h.radius;
  c.beginPath();
  c.arc(0, 0, h.radius, 0, tau);
  if (h.inner) {
    c.moveTo(h.inner, 0);
    c.arc(0, 0, h.inner, 0, tau);
  }
  c.fillStyle = '#ea402d44';
  c.fill('evenodd');
  ring(c, 0, 0, radius, '#511e25', 10);
  ring(c, 0, 0, radius, '#ff7961', 5);
  if (h.inner) ring(c, 0, 0, h.radius, '#ff7961', 4);
  const d = h.inner ? 1 : -1;
  if (!reduced) ring(c, 0, 0, radius + (d * 58 * h.life) / h.duration, '#ffd0a6', 2);
  for (let i = 0; i < 16; i++) {
    c.rotate(tau / 16);
    c.fillStyle = '#ffeeb1';
    c.beginPath();
    c.moveTo(radius + d * 9, 0);
    c.lineTo(radius + d * 24, 7);
    c.lineTo(radius + d * 24, -7);
    c.fill();
  }
  c.restore();
}
