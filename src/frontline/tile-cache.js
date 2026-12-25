// Ground is drawn once per tile and kept. The three grounds share these four tools.
const cache = new Map(),
  LIMIT = 200;
export function tile(key, w, h, paint) {
  let image = cache.get(key);
  if (image) return image;
  image = document.createElement('canvas');
  image.width = w;
  image.height = h;
  paint(image.getContext('2d'));
  if (cache.size >= LIMIT) cache.delete(cache.keys().next().value);
  cache.set(key, image);
  return image;
}
export function noise(n) {
  let i = n >>> 0;
  return () => (i = (Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function rect(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
// Eight thousand grains a tile, written as pixels: asking the canvas for each one stalled the first
// frame of a front. `pick(i, j)` names the colour of a 2 x 1 grain, or nothing.
const inks = new Map();
function ink(color) {
  let value = inks.get(color);
  if (value === undefined) {
    const n = parseInt(color.slice(1), 16);
    // #rrggbbaa to the byte order of an ImageData seen as little-endian words.
    value = (((n & 255) << 24) | (((n >>> 8) & 255) << 16) | (((n >>> 16) & 255) << 8) | (n >>> 24)) >>> 0;
    inks.set(color, value);
  }
  return value;
}
let sieve = null;
export function grains(c, w, h, pick) {
  sieve ??= document.createElement('canvas');
  sieve.width = w;
  sieve.height = h;
  const g = sieve.getContext('2d'),
    data = g.createImageData(w, h),
    px = new Uint32Array(data.data.buffer);
  for (let j = 0, at = 0; j < h; j++)
    for (let i = 0; i < w; i += 2, at += 2) {
      const color = pick(i, j);
      if (color) px[at] = px[at + 1] = ink(color);
    }
  g.putImageData(data, 0, 0);
  c.drawImage(sieve, 0, 0);
}
