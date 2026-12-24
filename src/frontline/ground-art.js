// Worn ground for the rail yard and the quay. Two world units per pixel, cached per tile,
// and quiet enough that warnings and actors keep the strongest edges.
const cache = new Map();
function tile(key, paint) {
  if (!cache.has(key)) {
    const image = document.createElement('canvas');
    image.width = image.height = 128;
    paint(image.getContext('2d'));
    if (cache.size >= 120) cache.delete(cache.keys().next().value);
    cache.set(key, image);
  }
  return cache.get(key);
}
function noise(n) {
  let i = n >>> 0;
  return () => (i = (Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function rect(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
// Ragged pool of colour made of short horizontal runs.
function stain(g, rand, x, y, w, h, color, rim) {
  for (let j = -h; j <= h; j++) {
    const half = Math.sqrt(1 - (j / h) ** 2) * w * (0.82 + rand() * 0.24);
    rect(g, x - half, y + j, Math.round(half * 2), 1, color);
    if (rim) {
      rect(g, x - half, y + j, 2, 1, rim);
      if (j < -h * 0.5) rect(g, x - half * 0.6, y + j, Math.round(half * 0.8), 1, rim);
    }
  }
}
function crack(g, rand, x, y, length, dark, light) {
  let a = rand() * 6.28;
  for (let i = 0; i < length; i++) {
    a += (rand() - 0.5) * 0.9;
    x += Math.cos(a);
    y += Math.sin(a);
    rect(g, x, y, 1, 1, dark);
    if (i % 3) rect(g, x, y + 1, 1, 1, light);
  }
}
const near = (n, line, half) => Math.abs(n - line) < half;
function yard(a, b) {
  return tile('yard' + a + ':' + b, (g) => {
    const rand = noise(a * 7717 + b * 13591 + 91);
    for (let j = 0; j < 128; j += 1)
      for (let i = 0; i < 128; i += 2) {
        const x = a * 256 + i * 2,
          y = b * 256 + j * 2;
        const drift = Math.sin(x / 91 + y / 63) + Math.sin(x / 33 - y / 47) * 0.5 + rand() * 0.5;
        const edge = 92 + Math.sin(y / 19 + x) * 5 + rand() * 13;
        // Crushed stone spills out from under every track.
        const ballast = near(x, 1900, edge) || near(x, 2800, edge) || (near(y, 620, edge) && x > 1280 && x < 3520);
        if (ballast) {
          const n = rand();
          rect(g, i, j, 2, 1, n < 0.2 ? '#a7a08a4d' : n < 0.48 ? '#1e252452' : n < 0.62 ? '#7a6f5f55' : '#3a3f3b38');
        } else if (drift > 1.35) rect(g, i, j, 2, 1, '#a99e7d1f');
        else if (drift < -1.05) rect(g, i, j, 2, 1, '#1f28272e');
        else if (rand() < 0.045) rect(g, i, j, 2, 1, rand() < 0.5 ? '#c0b79a30' : '#1b222238');
      }
    if (rand() < 0.42) {
      const x = 26 + rand() * 76,
        y = 26 + rand() * 76;
      for (let i = 0; i < 6; i++)
        stain(g, rand, x + rand() * 26 - 13, y + rand() * 16 - 8, 3 + rand() * 9, 2 + rand() * 4, '#171c1b2b');
    }
    if (rand() < 0.5) crack(g, rand, rand() * 128, rand() * 128, 34, '#1d242560', '#aaa58d2b');
    for (let n = 0; n < 5; n++) {
      const x = rand() * 122,
        y = rand() * 122;
      rect(g, x, y, 4, 2, '#1a2122a0');
      rect(g, x, y - 1, 3, 2, rand() < 0.5 ? '#8b8069' : '#747668');
      rect(g, x, y - 1, 2, 1, '#b8ad8e');
    }
    if (rand() < 0.34) {
      const x = 12 + rand() * 100,
        y = 22 + rand() * 96;
      for (let i = 0; i < 13; i++) {
        const px = x + rand() * 14 - 7,
          size = 2 + rand() * 5;
        for (let j = 0; j < size; j++)
          rect(g, px + ((px - x) * j) / 11, y - j, 1, 1, j > size - 2 ? '#a9ad69' : '#5d6b45');
      }
    }
  });
}
function quay(a, b) {
  return tile('quay' + a + ':' + b, (g) => {
    const rand = noise(a * 9173 + b * 6151 + 17);
    // Each 256-unit slab weathers a little differently.
    rect(g, 0, 0, 128, 128, ['#ffffff09', '#0b1d2614', '#e7d9ae0b', '#0b1d2608'][Math.floor(rand() * 4)]);
    for (let j = 0; j < 128; j++)
      for (let i = 0; i < 128; i += 2) {
        const x = a * 256 + i * 2,
          y = b * 256 + j * 2;
        const damp = Math.sin(x / 117 - y / 83) + Math.sin(x / 41 + y / 58) * 0.5 + rand() * 0.36;
        if (damp > 1.3) rect(g, i, j, 2, 1, '#d8e2d316');
        else if (damp < -1.12) rect(g, i, j, 2, 1, '#0f28342e');
        else if (rand() < 0.03) rect(g, i, j, 2, 1, rand() < 0.5 ? '#dbe2cf2c' : '#10252f3a');
      }
    rect(g, 0, 0, 128, 1, '#112833a0');
    rect(g, 0, 1, 128, 1, '#d6e0cf30');
    rect(g, 0, 0, 1, 128, '#112833a0');
    rect(g, 1, 0, 1, 128, '#d6e0cf30');
    for (let n = 0; n < 7; n++) {
      const along = rand() * 122,
        size = 2 + Math.floor(rand() * 5);
      rect(g, n % 2 ? along : 0, n % 2 ? 0 : along, size, 2, '#14303c90');
    }
    if (rand() < 0.46) stain(g, rand, 26 + rand() * 76, 26 + rand() * 76, 12 + rand() * 18, 4 + rand() * 6, '#27505e70', '#a5cdcb4a');
    if (rand() < 0.34) stain(g, rand, 24 + rand() * 80, 24 + rand() * 80, 7 + rand() * 9, 3 + rand() * 4, '#5b3a2552');
    if (rand() < 0.6) crack(g, rand, rand() * 128, rand() * 128, 46, '#10262f80', '#cbd8cb30');
    if (rand() < 0.3) {
      // Mooring ring set into the slab.
      const x = 24 + Math.floor(rand() * 78),
        y = 24 + Math.floor(rand() * 78);
      rect(g, x - 6, y - 4, 13, 9, '#14272f9c');
      rect(g, x - 5, y - 3, 11, 6, '#7c5b43');
      rect(g, x - 3, y - 2, 7, 4, '#2b2c2c');
      rect(g, x - 5, y - 3, 11, 1, '#b58a5e');
    }
  });
}
export function wornGround(c, stage, left, top, view) {
  const paint = stage === 1 ? yard : quay;
  for (let a = Math.floor(left / 256); a * 256 < left + view.width; a++)
    for (let b = Math.floor(top / 256); b * 256 < top + view.height; b++)
      c.drawImage(paint(a, b), a * 256, b * 256, 256, 256);
}
