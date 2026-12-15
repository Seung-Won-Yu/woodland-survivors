// A tidal line, access road and broken piers in world coordinates. None are collision geometry.
import { environmentProp } from '../mission/art.js';

// Match the normal 1100 x 620 field in landscape. Give the tall rack a little
// headroom at spawn, then release the camera continuously as the player leaves.
export function landingView(width, height, base, player, spawn) {
  const scale = width > height ? Math.max(width / 4800, Math.min(base, height / 620)) : base;
  const near = spawn ? Math.max(0, 1 - Math.hypot(player.x - spawn.x, player.y - spawn.y) / 440) : 0;
  const lead = width > height && height <= 540 ? 26 * near : 0;
  return { scale, y: player.y - lead };
}

const cache = new Map();
function tile(key, w, h, paint) {
  if (!cache.has(key)) {
    const image = document.createElement('canvas');
    image.width = w;
    image.height = h;
    paint(image.getContext('2d'));
    if (cache.size >= 96) cache.delete(cache.keys().next().value);
    cache.set(key, image);
  }
  return cache.get(key);
}
function rect(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function noise(n) {
  let i = n >>> 0;
  return () => (i = (Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function roadX(y) {
  return Math.round(816 + Math.sin(y / 234) * 64 + Math.max(0, 2630 - y) * 0.84);
}
function waterline(y) {
  return Math.round(254 + 17 * Math.sin(y / 64) + 7 * Math.sin(y / 23) + 3 * Math.sin(y / 7));
}
function sand(a, b) {
  return tile('sand' + a + ':' + b, 128, 128, (g) => {
    const rand = noise(a * 4427 + b * 11861);
    // Broad patches of windblown sand. Break up the edges along the wind, not the tile grid.
    for (let j = 0; j < 128; j++) {
      const y = b * 256 + j * 2;
      const road = roadX(y);
      const bank = waterline(y);
      const ridge = Math.sin(y / 53) * 1.7 + Math.sin(y / 17) * 0.46;
      for (let i = 0; i < 128; i += 2) {
        const x = a * 256 + i * 2;
        const curve = Math.sin(x / 106 + y / 76) + Math.sin(x / 37 - y / 52) * 0.34 + ridge + rand() * 0.32;
        const d = Math.abs(x - road);
        const grit = Math.sin(y / 16 + x / 36) * 9 + rand() * 17;
        let color;
        if (x < bank + 36 + grit) color = '#ffe3a346';
        else if (d < 72 + grit) color = rand() < 0.13 ? '#735b453f' : '#80543a2b';
        else if (d < 85 + grit) color = '#ffd88538';
        else if (curve > 2.1) color = '#fff0ad21';
        else if (curve > 1.25) color = '#ffdd9114';
        else if (curve < -2.22) color = '#85533224';
        else if (curve < -1.7) color = '#66391613';
        if (color) rect(g, i, j, 2, 1, color);
      }
      if ((128 * b + j) % 5 === 0) {
        for (const side of [-1, 1]) {
          const x = Math.round((road - 256 * a) / 2) + side * 20;
          rect(g, x, j, 9, 3, '#58392031');
          rect(g, x, j + 3, 9, 1, '#fce29c4b');
          rect(g, x + 2, j, 2, 1, '#58392037');
        }
      }
    }
    for (let j = 0; j < 14; j++) {
      const x = rand() * 128,
        y = rand() * 128;
      for (let i = 0; i < 17; i++) {
        const dx = x + rand() * 26 - 13,
          dy = y + rand() * 8 - 4;
        const w = 1 + Math.floor(rand() * 4);
        rect(g, dx, dy, w, 1, i % 3 ? '#764b3044' : '#ffedaa65');
        if (i === 4) rect(g, dx, dy - 1, w, 1, '#ffedaa7a');
      }
    }
    if (a > 0 && rand() < 0.68) {
      const x = 12 + Math.round(rand() * 99),
        y = 15 + Math.round(rand() * 102);
      for (let i = 0; i < 25; i++) {
        const px = x + Math.round(rand() * 21 - 10),
          py = y + Math.round(rand() * 7);
        rect(g, px - 2, py, 5, 2, '#79512c59');
        const size = 2 + Math.floor(rand() * 5);
        for (let j = 0; j < size; j++) {
          const lean = ((px - x) * j) / 15;
          rect(g, px + lean, py - j, 2, 1, j === size - 1 ? '#ead26b' : j > 2 ? '#a99834' : '#71602e');
        }
      }
    }
  });
}
function surf(c, top, bottom, t, water) {
  const start = Math.floor(top / 4) * 4;
  rect(c, 0, start, 222, bottom - start + 5, '#12415a');
  if (water) {
    c.save();
    c.globalAlpha = 0.36;
    c.fillStyle = water;
    c.fillRect(0, start, 222, bottom - start + 5);
    c.restore();
  }
  for (let y = start; y < bottom; y += 4) {
    const bank = waterline(y);
    const wave = Math.sin(t * 1.8 + y / 27);
    const crest = bank + wave * 6;
    const h = 4 + 1 / c.getTransform().a;
    rect(c, 200, y, bank - 168, h, '#b59965');
    rect(c, 200, y, bank - 180, h, '#d4bd7b');
    const shelf = bank - 125 + 10 * Math.cos(y / 16) + Math.sin(y / 4) * 3;
    rect(c, shelf, y, bank - shelf, h, '#206576');
    rect(c, bank - 86, y, 86, h, '#25838b');
    rect(c, bank - 54 + wave * 4, y, 52, h, '#379591');
    rect(c, crest - 28, y, 32, h, '#65b1a4');
    rect(c, crest - 11, y, 18, h, '#a3d0af');
    const foam = Math.sin(y * 0.113 + t * 2) + Math.sin(y * 0.55);
    if (foam > -0.98) rect(c, crest - 1, y, 5 + Math.round(foam * 2), h, '#fff6cb');
    if (foam > 0.1) rect(c, crest - 11 + Math.sin(y) * 9, y, 5, 3, '#e2f4cd');
    for (let j = 0; j < 6; j++) {
      const fleck = Math.sin(y * 73 + j * 841);
      if (fleck + foam > 0.4)
        rect(c, crest + fleck * 6 - j * 3, y + Math.cos(j * y) * 2, 2 + (j % 4), 2, '#eff5c9cf');
    }
    if (foam < 0.45)
      rect(c, bank - 68 + Math.sin(y / 40 + t) * 10, y, 7 + Math.round(wave * 3), 3, '#98dbbbba');
    for (let i = 0; i < 3; i++) {
      const x = 113 + Math.sin(y * 0.87 + i * 3.17) * 93;
      if (Math.cos(y * 0.65 + i + t) > 0.45)
        rect(c, x, y + 2, 6 + Math.floor(5 * Math.cos(y)), 2, '#9ae4cb73');
    }
  }
}
function pier(index) {
  return tile('pier' + index, 164, 59, (g) => {
    const rand = noise(index + 126);
    const n = index === 1 ? 16 : 19;
    rect(g, 0, 13, n * 8 + 5, 39, '#0927387d');
    for (const y of [14, 33]) {
      rect(g, 0, y, n * 8 + 4, 7, '#402f27');
      rect(g, 0, y, n * 8 + 4, 2, '#96653e');
    }
    for (let i = 0; i < n; i++) {
      if (index === 1 && i === 12) continue;
      const x = i * 8,
        y = 7 + Math.floor(rand() * 4),
        h = 31 - Math.floor(rand() * 4);
      rect(g, x, y, 8, h + 3, '#402d25');
      rect(g, x + 1, y, 7, h, i % 2 ? '#90603a' : '#a77445');
      rect(g, x + 1, y, 1, h, '#d89a58');
      rect(g, x + 1, y + 1, 6, 1, '#e7af6b');
      for (let j = 0; j < 8; j++)
        rect(
          g,
          x + 2 + rand() * 4,
          y + rand() * (h - 7),
          1,
          2 + Math.floor(rand() * 5),
          j % 3 ? '#572d2388' : '#eabc7155',
        );
      for (const yy of [14, 32]) rect(g, x + 3, yy, 2, 2, '#493126');
    }
    for (const y of [6, 37]) {
      for (let x = n * 8 - 4; x > 0; x -= 49) {
        for (let i = 0; i < 49; i++) {
          const v = y + Math.sin((i * Math.PI) / 49) * 7;
          rect(g, x - i, v, 1, 3, '#423125');
          rect(g, x - i, v, 1, 1, '#e6b970');
        }
        rect(g, x - 4, y - 2, 9, 15, '#2e2623');
        rect(g, x - 3, y, 6, 12, '#855437');
        rect(g, x - 3, y + 4, 2, 7, '#b57a41');
        rect(g, x - 4, y + 6, 9, 2, '#dfb369');
        rect(g, x - 5, y - 3, 11, 7, '#513826');
        rect(g, x - 4, y - 2, 9, 5, '#e9bb74');
        rect(g, x - 2, y - 1, 5, 3, '#865032');
      }
    }
  });
}
function tender() {
  return tile('tender', 52, 100, (g) => {
    // Moored hull, thwarts, coiled line and canvas cargo.
    for (let j = 0; j < 88; j++) {
      const w = Math.round(Math.min(20, 4 + Math.sqrt(j) * 3.6, 18 + (84 - j) * 0.42));
      const x = 24 - w;
      rect(g, x + 3, 7 + j, 2 * w + 2, 1, '#0a3643a8');
      for (const [n, color] of [
        [0, '#28242a'],
        [1, '#5d4b31'],
        [3, '#c9985d'],
        [5, '#392b29'],
        [7, '#714c36'],
      ]) {
        if (w > n) rect(g, x + n, 3 + j, (w - n) * 2, 1, color);
      }
      if (j % 7 === 0 && w > 9) rect(g, x + 7, 3 + j, 2 * w - 14, 1, '#452f27');
    }
    for (const y of [24, 46, 71]) {
      rect(g, 9, y, 30, 6, '#382728');
      rect(g, 10, y, 28, 4, '#99633b');
      rect(g, 10, y, 28, 1, '#eeb269');
    }
    for (const [x, y] of [
      [11, 50],
      [21, 56],
      [18, 29],
    ]) {
      rect(g, x, y, 15, 12, '#29221c');
      rect(g, x + 1, y + 1, 13, 9, '#676139');
      rect(g, x + 2, y + 1, 11, 1, '#ac9351');
      for (const a of [3, 10]) rect(g, x + a, y, 2, 11, '#3f3b2a');
    }
    for (let i = 0; i < 50; i++) {
      rect(g, 33 - i * 0.32, 29 + i, 3, 1, '#432b20');
      rect(g, 33 - i * 0.32, 29 + i, 1, 1, '#ffc778');
    }
    for (let i = 0; i < 55; i++)
      rect(g, 23 + (Math.sin(i) * i) / 9, 18 + (Math.cos(i) * i) / 10, 2, 1, '#d2ac70');
  });
}
function jetty(c, top, bottom, t) {
  for (const [i, y] of [458, 1440, 2580, 3220].entries()) {
    if (y < top - 320 || y > bottom + 100) continue;
    const x = i === 2 ? 1 : 18;
    c.drawImage(pier(i % 3), x, y - 18, 328, 118);
    if (i === 3 || i === 0) {
      c.save();
      c.translate(200, y + 97 + Math.round(2 * Math.cos(t * 2)));
      c.rotate(-0.17);
      c.drawImage(tender(), -52, 0, 104, 200);
      c.restore();
    }
  }
}
function lane(c, x, y, angle, count) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  for (let i = 0; i < count; i++) {
    const offset = 18 * Math.sin(i / 11);
    for (const side of [-1, 1]) {
      const dx = side * 32 + offset;
      if ((i * 37) % 19 < 3) continue;
      rect(c, dx, i * 9, 16, 5, '#63452623');
      rect(c, dx, i * 9 + 5, 16, 2, '#ffe4a332');
    }
  }
  c.restore();
}
export function landfall(c, s, left, top, water, less, art) {
  const bottom = top + s.view.height,
    right = left + s.view.width;
  const t = less ? 0 : s.t;
  c.save();
  for (let a = Math.floor(left / 256); a * 256 < right; a++)
    for (let b = Math.floor(top / 256); b * 256 < bottom; b++)
      c.drawImage(sand(a, b), a * 256, b * 256, 256, 256);
  if (left < 360) {
    surf(c, top, bottom, t, water);
    jetty(c, top, bottom, t);
  }
  if (left < 1010 && bottom > 2480) {
    lane(c, 302, 3242, -1.76, 58);
    lane(c, 310, 2610, -1.35, 54);
  }
  // Low-contrast ground dressing is always below actors and interactive objects.
  const stamp = (r, n, x, y, w, opacity) => {
    if (x < left - w || x > right + w || y < top || y > bottom + w * 1.8) return;
    environmentProp(c, art, r, n, x, y, w, opacity);
  };
  for (const p of s.props) {
    if (p.type === 'palm' || p.type === 'bunker') {
      stamp(3, 1, p.x - p.w * 0.37, p.y + 4, p.w * 0.75, 0.85);
      if (p.type === 'bunker') stamp(2, 2, p.x + p.w * 0.53, p.y + 9, p.w * 0.51, 0.93);
    }
  }
  for (const [x, y, w] of [
    [339, 2688, 72],
    [337, 3117, 75],
    [713, 3330, 83],
    [1260, 2160, 120],
    [2120, 959, 120],
    [2750, 1420, 115],
  ]) {
    stamp(0, 0, x + 35, y - 23, w * 1.26, 0.91);
    stamp(3, 1, x, y, w * 0.97, 0.93);
  }
  stamp(2, 2, 335, 3270, 57, 0.95);
  stamp(1, 3, 318, 2608, 60, 0.94);
  stamp(2, 3, 2224, 878, 114, 0.97);
  stamp(0, 1, 2535, 864, 137, 0.96);
  stamp(2, 2, 2608, 904, 68, 0.94);
  for (const o of s.sites) {
    if (o.type === 'beacon' || o.type === 'event') lane(c, o.x, o.y, 0.4, 14);
  }
  c.restore();
}
