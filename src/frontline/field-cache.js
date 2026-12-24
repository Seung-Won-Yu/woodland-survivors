import { environmentProp } from './sprites.js';
// Hand-pixelled cases share a brass frame. The lid and contents carry the state, even without colour.
import { icon } from './training/loot.js';

const ink = '#221e20',
  brass = '#c18a48',
  edge = '#f1c77b',
  steel = '#536264';
function box(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function caseBody(c, w, paint, trim, lit) {
  box(c, -w, -12, 2 * w, 18, ink);
  box(c, 1 - w, -11, 2 * w - 2, 14, paint);
  box(c, 2 - w, -9, 2 * w - 4, 2, trim);
  box(c, 2 - w, -6, 2 * w - 4, 1, '#31251e80');
  box(c, 1 - w, 1, 2 * w - 2, 2, '#231d2099');
  for (const side of [-1, 1]) {
    const x = side * (w - 6) - 2;
    box(c, x, -11, 5, 16, ink);
    box(c, x + 1, -11, 3, 15, '#896041');
    box(c, x + 1, -10, 1, 13, brass);
    for (const y of [-9, 0]) {
      box(c, x + 1, y, 3, 3, ink);
      box(c, x + 1, y, 2, 2, edge);
    }
    box(c, side * (w - 2) - 1, -2, 2, 6, steel);
  }
  box(c, -5, -10, 10, 9, ink);
  box(c, -4, -10, 8, 7, lit ? brass : steel);
  box(c, -3, -9, 6, 2, lit ? '#ffe495' : '#8b9a8b');
  box(c, -1, -6, 2, 3, ink);
}
function pennant(c, t) {
  box(c, -30, -58, 2, 61, ink);
  box(c, -29, -58, 1, 59, '#bf935d');
  box(c, -31, -58, 4, 3, ink);
  box(c, -30, -58, 2, 2, edge);
  for (let x = 0; x < 22; x++) {
    const a = x - 28;
    const y = -56 + Math.round(x * 0.1 + (Math.sin(x * 0.31 - t * 5) * x) / 17);
    const h = x < 16 ? 14 : 14 - 2 * (x - 16);
    box(c, a, y, 1, h, ink);
    if (x === 21) continue;
    box(c, a, y + 1, 1, Math.max(1, h - 3), x % 9 < 2 ? '#e89226' : '#ffc439');
    box(c, a, y + 1, 1, 1, '#ffeb93');
    if (x >= 4 && x <= 11) box(c, a, y + 6, 1, 4, ink);
    if (x >= 6 && x <= 9) box(c, a, y + 4, 1, 3, ink);
    if (x >= 5 && x <= 10) box(c, a, y + 7, 1, 1, brass);
  }
}
function rackFrame(c, used, t, focus) {
  if (used) {
    // Same crate, emptied: bare lining, a few straws, no pennant.
    caseBody(c, 28, '#38443a', '#666c4c', false);
    box(c, -26, -18, 52, 9, ink);
    box(c, -25, -17, 50, 1, '#8d9068');
    box(c, -23, -16, 46, 6, '#2a211d');
    for (const [x, w] of [[-19, 9], [-6, 6], [4, 11], [17, 4]]) box(c, x, -12, w, 1, '#a58a5b');
    for (const x of [-14, 8]) box(c, x, -14, 5, 1, '#6f5c40');
    return;
  }
  pennant(c, t);
  // Raised lid with recessed lining and two steel hinges.
  box(c, -25, -42, 50, 32, ink);
  box(c, -26, -39, 52, 26, ink);
  box(c, -24, -41, 48, 29, '#847353');
  box(c, -23, -40, 46, 1, edge);
  box(c, -22, -38, 44, 25, '#332724');
  box(c, -21, -37, 42, 22, '#b0996b');
  for (let y = -36; y < -15; y += 4) box(c, -21, y, 42, 2, '#a58a5b');
  for (const x of [-25, 21]) {
    box(c, x, -40, 4, 27, ink);
    box(c, x + 1, -39, 2, 25, steel);
    for (const y of [-39, -30, -19]) box(c, x + 1, y, 2, 2, '#c7c8a8');
  }
  caseBody(c, 28, '#415141', '#818652', true);
  box(c, -26, -14, 52, 3, ink);
  box(c, -24, -13, 48, 1, focus ? '#fffde1' : edge);
  for (const x of [-16, 11]) {
    box(c, x, -15, 6, 4, ink);
    box(c, x + 1, -14, 4, 2, '#ceaf71');
  }
  for (let x = -18; x < 17; x += 5)
    if (x < -6 || x > 5) {
      for (let i = 0; i < 3; i++) box(c, x - i, -8 + i, 3, 1, '#eab541');
    }
}
// Align fine stitching and rivets before scaling the whole case to a mobile viewport.
const cases = new Map();
export function paintRack(c, o, guns, drawKit, t, reduced, focus) {
  const frame = o.used || reduced ? 0 : Math.floor(t * 10) % 12;
  const key = o.used ? 'empty' : (focus ? 'near' : 'far') + frame;
  if (!cases.has(key)) {
    const tile = document.createElement('canvas');
    tile.width = 64;
    tile.height = 68;
    const g = tile.getContext('2d');
    g.translate(32, 60);
    rackFrame(g, o.used, (frame * Math.PI) / 30, focus);
    cases.set(key, tile);
  }
  c.drawImage(cases.get(key), o.x - 64, o.y - 120, 128, 136);
  if (o.used) return;
  // Draw the real offer silhouettes at the renderer's native pixel scale.
  if (!guns.length) c.drawImage(icon('manual'), o.x - 18, o.y - 66, 36, 32);
  else if (guns.length === 3) {
    drawKit(guns[0], o.x, o.y - 51, 54);
    drawKit(guns[1], o.x - 21, o.y - 28, 37);
    drawKit(guns[2], o.x + 21, o.y - 28, 37);
  } else {
    guns.forEach((id, i) => drawKit(id, o.x, o.y - (i ? 50 : 27), id === 'F' || id === 'D' ? 43 : 57));
  }
}
export function paintCase(c, o, ready) {
  c.save();
  c.translate(o.x, o.y);
  c.scale(2, 2);
  if (o.type === 'chest') {
    box(c, -17, -20, 34, 10, ink);
    box(c, -16, -19, 32, 7, '#756838');
    box(c, -15, -18, 30, 2, '#d3ab5a');
    box(c, -15, -14, 30, 2, '#3b3728');
    for (const x of [-14, 10]) {
      box(c, x, -20, 4, 9, ink);
      box(c, x + 1, -19, 2, 7, brass);
    }
    caseBody(c, 18, '#714225', '#b9803d', ready);
    if (ready) {
      box(c, -1, -26, 2, 9, edge);
      box(c, -4, -23, 8, 3, '#ffe387');
      box(c, -1, -24, 2, 5, '#fffbd1');
    }
  } else {
    caseBody(c, 15, '#30505e', '#658594', false);
    for (const [x, y] of [
      [-9, -14],
      [0, -18],
      [8, -13],
    ]) {
      for (const [r, col] of [
        [6, ink],
        [5, '#63a9bc'],
        [3, '#c5f4ee'],
        [2, '#2a404d'],
      ]) {
        box(c, x - r, y - r + 1, r * 2, r * 2 - 2, col);
        box(c, x - r + 1, y - r, r * 2 - 2, r * 2, col);
      }
    }
    box(c, -14, -9, 28, 2, '#98dfe2');
    box(c, -3, -5, 6, 3, '#71cbd3');
  }
  c.restore();
}

// Reuse the field atlas so the handles, cloth and rust use the same light as the bunkers.
export function workstation(c, art, o, available) {
  c.save();
  c.translate(o.x, o.y);
  if (o.type === 'forge') {
    environmentProp(c, art, 3, 3, 0, 7, 118);
    box(c, -15, -57, 30, 29, ink);
    box(c, -13, -55, 26, 25, available ? '#91582c' : '#465354');
    c.translate(0, -41);
    c.rotate(0.72);
    box(c, -2, -6, 4, 17, available ? '#fff3b3' : '#cdc6ac');
    box(c, -9, -10, 18, 7, available ? '#ffd25c' : '#cdc6ac');
  } else if (o.type === 'risk') {
    environmentProp(c, art, 2, 2, 0, 4, 78);
    for (let y = 0; y < 17; y++) {
      box(c, -y, -50 + 2 * y, 2 * y + 2, 2, ink);
      if (y > 3 && y < 15) box(c, 3 - y, -50 + 2 * y, 2 * y - 4, 2, '#daa6ed');
    }
    box(c, -1, -38, 4, 9, ink);
    box(c, -1, -27, 4, 4, ink);
  } else {
    environmentProp(c, art, 0, 1, 0, 9, 108);
    environmentProp(c, art, 1, 3, -37, 8, 43);
    box(c, -12, -54, 27, 29, ink);
    box(c, -10, -52, 23, 25, '#4d614e');
    c.fillStyle = '#ffda80';
    c.font = 'bold 21px Galmuri,sans-serif';
    c.textAlign = 'center';
    c.fillText('G', 2, -32);
  }
  c.restore();
}
