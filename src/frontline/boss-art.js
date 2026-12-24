// A boss past half health burns where its plating burst open, so the turn shows on the machine
// itself and not only on the banner. Everything sits on a 3px grid like the sprites.
const SPOTS = [
  [[-46, -18], [40, -44], [58, 8]],
  [[-74, -2], [4, -20], [78, 4]],
  [[-84, 2], [34, -38], [88, 8]],
];
const HEAT = ['#fff1ac', '#ffb53d', '#e5502a', '#8c2f27'];
const snap = (n) => Math.round(n / 3) * 3;
export function paintScorch(c, e, stage, t, reduced) {
  const glow = reduced ? 0.2 : 0.2 + 0.06 * Math.sin(t * 9);
  for (const [grow, color, alpha] of [[1, '#120c0b', 0.38], [0.72, '#ff7a2c', glow]]) {
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(e.x, e.y + 24, (stage ? 132 : 104) * grow, (stage ? 34 : 46) * grow, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}
export function paintBurning(c, e, stage, t, reduced) {
  const time = reduced ? 0.4 : t;
  SPOTS[stage].forEach(([dx, dy], spot) => {
    const x = e.x + dx,
      y = e.y + dy;
    for (let i = 0; i < 4; i++) {
      const rise = (time * 0.7 + i / 4 + spot * 0.31) % 1,
        size = snap(9 + rise * 15);
      c.globalAlpha = 0.42 * (1 - rise);
      c.fillStyle = '#1d1a1c';
      c.fillRect(snap(x + Math.sin(i * 5 + rise * 4) * 8 - size / 2), snap(y - 24 - rise * 62), size, size);
    }
    for (let i = 0; i < 9; i++) {
      const rise = (time * 1.7 + i / 9 + spot * 0.17) % 1,
        size = snap(12 * (1 - rise)) || 3;
      c.globalAlpha = rise > 0.8 ? 0.6 : 1;
      c.fillStyle = HEAT[Math.min(3, Math.floor(rise * 5))];
      c.fillRect(snap(x + Math.sin(i * 2.4 + rise * 6) * 9 * (1 - rise * 0.6) - size / 2), snap(y - rise * 36), size, size);
    }
  });
  c.globalAlpha = 1;
}
