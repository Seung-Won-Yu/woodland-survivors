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
// The red covers the ground below everyone; the rim and arrows go over them.
export function paintTide(c, h, reduced, floor = false) {
  c.save();
  c.translate(h.x, h.y);
  const radius = h.inner || h.radius,
    wedge = h.gap != null,
    from = wedge ? h.gap + h.half : 0,
    to = wedge ? h.gap - h.half + tau : tau;
  if (floor) {
    c.beginPath();
    if (wedge) c.moveTo(0, 0);
    c.arc(0, 0, h.radius, from, to);
    if (h.inner) {
      c.moveTo(h.inner, 0);
      c.arc(0, 0, h.inner, 0, tau);
    }
    c.fillStyle = '#ea402d55';
    c.fill('evenodd');
    c.restore();
    return;
  }
  const rim = (r, stroke, width) => {
    c.beginPath();
    c.arc(0, 0, r, from, to);
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  };
  rim(radius, '#511e25', 10);
  rim(radius, '#ff7961', 5);
  if (h.inner) rim(h.radius, '#ff7961', 4);
  const d = h.inner ? 1 : -1;
  if (!reduced) rim(Math.max(1, radius + (d * (wedge ? radius : 58) * h.life) / h.duration), '#ffd0a6', 2);
  for (let i = 0; i < 16; i++) {
    const a = ((i + 1) * tau) / 16,
      off = wedge ? Math.abs(Math.atan2(Math.sin(a - h.gap), Math.cos(a - h.gap))) : tau;
    if (off < h.half) continue;
    c.save();
    c.rotate(a);
    c.fillStyle = '#ffeeb1';
    c.beginPath();
    c.moveTo(radius + d * 9, 0);
    c.lineTo(radius + d * 24, 7);
    c.lineTo(radius + d * 24, -7);
    c.fill();
    c.restore();
  }
  if (wedge) {
    // The dry wedge, in the colour that always means a safe or friendly mark.
    c.rotate(h.gap);
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, h.radius, -h.half, h.half);
    c.closePath();
    c.fillStyle = '#39fffe1c';
    c.fill();
    c.strokeStyle = '#17333a';
    c.lineWidth = 9;
    c.stroke();
    c.strokeStyle = '#9ff4ea';
    c.lineWidth = 4;
    c.stroke();
    for (let i = 0; i < 4; i++) {
      const x = 130 + i * 72 - (reduced ? 0 : (h.life * 90) % 72);
      c.beginPath();
      c.moveTo(x + 12, -14);
      c.lineTo(x, 0);
      c.lineTo(x + 12, 14);
      c.stroke();
    }
  }
  c.restore();
}
