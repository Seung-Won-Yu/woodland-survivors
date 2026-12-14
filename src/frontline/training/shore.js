// World-anchored sand patches, reed clusters and old tread marks. No game RNG.
const tiles = new Map();
function terrain(a, b) {
  const key = a + ':' + b;
  if (tiles.has(key)) return tiles.get(key);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const c = tile.getContext('2d');
  let seed = (a * 7617 + b * 347 + 9123) >>> 0;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let j = 0; j < 11; j++) {
    const x = rand() * 128,
      y = rand() * 128;
    for (let i = 0; i < 14; i++) {
      const dx = Math.floor(x + rand() * 28 - 14),
        dy = Math.floor(y + rand() * 15 - 8);
      c.fillStyle = i % 3 ? '#78422430' : '#ffda8e55';
      c.fillRect(dx, dy, Math.ceil(rand() * 4), 1);
    }
  }
  if (a > 0 && rand() > 0.38) {
    const x = 8 + Math.floor(rand() * 104),
      y = 16 + Math.floor(rand() * 106);
    for (let i = 0; i < 10; i++) {
      const dx = x + Math.floor(rand() * 20 - 10),
        dy = y + Math.floor(rand() * 8 - 4);
      c.fillStyle = '#684b2570';
      c.fillRect(dx - 2, dy, 6, 2);
      c.fillStyle = '#7b732b';
      c.fillRect(dx, dy - 3, 2, 4);
      c.fillRect(dx - 1, dy - 4, 1, 3);
      c.fillStyle = '#aaa53a';
      c.fillRect(dx + 1, dy - 3, 2, 2);
      c.fillRect(dx + 2, dy - 5, 1, 2);
      c.fillStyle = '#e6ce63';
      c.fillRect(dx + 3, dy - 5, 1, 2);
    }
  }
  if (tiles.size > 64) tiles.delete(tiles.keys().next().value);
  tiles.set(key, tile);
  return tile;
}
export function shore(c, s, left, top, less) {
  const bottom = top + s.view.height;
  c.save();
  const wash = c.createLinearGradient(250, 0, 1050, 0);
  for (const [x, col] of [
    [0, '#efe0a048'],
    [0.25, '#ffc47432'],
    [0.6, '#c9702036'],
    [1, '#63391d27'],
  ])
    wash.addColorStop(x, col);
  c.fillStyle = wash;
  c.fillRect(272, top, 4800, s.view.height);
  for (let a = Math.max(1, Math.floor(left / 256)); a * 256 < left + s.view.width; a++)
    for (let b = Math.floor(top / 256); b * 256 < bottom; b++)
      c.drawImage(terrain(a, b), a * 256, b * 256, 256, 256);
  for (let y = Math.floor(top / 9) * 9; y < bottom; y += 9) {
    const x = 800 + Math.sin(y * 0.005) * 78 + Math.sin(y * 0.013) * 9;
    for (const side of [-28, 28]) {
      c.fillStyle = '#643a1d1b';
      c.fillRect(Math.floor(x + side), y, 17, 5);
      c.fillStyle = '#ffe8a923';
      c.fillRect(Math.floor(x + side), y + 5, 16, 2);
    }
  }
  if (left < 300) {
    const t = less ? 0 : s.t;
    for (let j = Math.floor(top / 14); j * 14 < bottom; j++) {
      const y = j * 14,
        x = Math.round(134 + Math.sin(j * 0.33) * 14 + Math.cos(j * 0.26 + t) * 12);
      c.fillStyle = '#63debf25';
      c.fillRect(x, y, 210 - x, 15);
      c.fillStyle = '#caffdb73';
      c.fillRect(x + Math.round(Math.sin(j * 12) * 52), y, 4 + Math.abs(j % 11), 2);
      c.fillStyle = '#fefad665';
      c.fillRect(236 + Math.sin(j * 8 + t) * 19, y + 4, 4 + Math.abs(j % 7), 2);
    }
  }
  c.restore();
}
