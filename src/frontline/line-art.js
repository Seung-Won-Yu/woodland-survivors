// The wire, sandbags and pennants of the defended line. Decoration only: nothing here collides.
import { environmentProp } from './sprites.js';

const WIDTH = 640;
function box(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function bags(c, x, y, columns) {
  box(c, x - 4, y + 3, columns * 25 + 8, 9, '#1b221f55');
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < columns - row; i++) {
      const bx = x + i * 25 + row * 12,
        by = y - 4 - row * 11;
      box(c, bx, by, 24, 12, '#352a22');
      box(c, bx + 1, by + 1, 22, 9, (i + row) % 2 ? '#a98c5b' : '#b99a64');
      box(c, bx + 3, by + 1, 17, 2, '#e2c78c');
      box(c, bx + 11, by + 3, 2, 6, '#7a6241');
    }
}
function pennant(c, x, y, color, t, reduced) {
  box(c, x - 2, y - 66, 5, 68, '#211f20');
  box(c, x - 1, y - 65, 2, 66, '#a9a48c');
  for (let i = 0; i < 8; i++) {
    const sway = reduced ? 0 : Math.round(Math.sin(t * 5 - i * 0.8) * i * 0.35);
    const h = 22 - i * 1.6;
    box(c, x + 3 + i * 5, y - 65 + i * 0.8 + sway, 5, h, '#26181a');
    box(c, x + 3 + i * 5, y - 64 + i * 0.8 + sway, 5, h - 3, i % 4 < 2 ? color[0] : color[1]);
  }
}
export function paintLine(c, art, s, reduced) {
  const { x, y, state } = s.line;
  const open = state === 'broken' || state === 'passed';
  c.save();
  // Churned earth ties the pieces into one position.
  for (let i = 0; i < 40; i++) {
    const a = Math.sin(i * 12.9) * 0.5 + 0.5,
      b = Math.sin(i * 78.2) * 0.5 + 0.5;
    box(c, x - WIDTH / 2 + i * 16, y - 16 + a * 42, 14 + b * 20, 4 + a * 4, i % 3 ? '#2b251f33' : '#d9bd8222');
  }
  if (state === 'broken') {
    for (const [dx, dy, w] of [[-90, 24, 92], [70, 34, 112]]) environmentProp(c, art, 3, 0, x + dx, y + dy, w, 0.9);
  }
  // The centre opens when the line falls; both ends stay as a landmark.
  for (let i = -3; i <= 3; i++) {
    if (open && Math.abs(i) < 2) continue;
    environmentProp(c, art, 3, 2, x + i * 88, y + 12, 104, open ? 0.75 : 1);
  }
  bags(c, x - WIDTH / 2 - 70, y + 6, 4);
  bags(c, x + WIDTH / 2 - 24, y + 6, 4);
  const colors = open ? ['#ffd45e', '#ffb52e'] : ['#d6442f', '#a52a24'];
  for (const side of [-1, 1]) pennant(c, x + side * (WIDTH / 2 + 34), y - 12, colors, s.t + side, reduced);
  c.restore();
}
