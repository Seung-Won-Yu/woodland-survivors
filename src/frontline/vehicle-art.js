// The coast armour is a hull and a turret, each drawn from eight sides: E, SE, S, SW, W, NW, N, NE.
import { blit } from './sprites.js';

// Measured on the 1254 px master. A smaller copy of the sheet scales them.
const MASTER = 1254;
// The SW and NE hulls of the sheet repeat SE and NW, so those two are mirrored instead.
const HULLS = [
  { cell: 0, x: 165, y: 133, bottom: 265 },
  { cell: 1, x: 159, y: 132, bottom: 283 },
  { cell: 2, x: 156, y: 132, bottom: 277 },
  { cell: 1, x: 159, y: 132, bottom: 283, mirror: true },
  { cell: 4, x: 154, y: 127, bottom: 253 },
  { cell: 5, x: 158, y: 107, bottom: 271 },
  { cell: 6, x: 151, y: 98, bottom: 266 },
  { cell: 5, x: 158, y: 107, bottom: 271, mirror: true },
];
const TURRETS = [
  { cell: 8, x: 128, y: 176 },
  { cell: 9, x: 142, y: 176 },
  { cell: 10, x: 156, y: 176 },
  { cell: 11, x: 182, y: 176 },
  { cell: 12, x: 211, y: 176 },
  { cell: 13, x: 195, y: 176 },
  { cell: 14, x: 166, y: 176 },
  { cell: 15, x: 139, y: 176 },
];
const SOLE = 14;
export const vehicleDirection = (angle) => ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;

function region(im, index) {
  const col = index % 4,
    row = Math.floor(index / 4),
    x = Math.round((im.width * col) / 4),
    y = Math.round((im.height * row) / 4);
  return { x, y, w: Math.round((im.width * (col + 1)) / 4) - x, h: Math.round((im.height * (row + 1)) / 4) - y };
}
// Burnt and shadowed copies of a cell. Filters are slow, so each is made once.
const tiles = new WeakMap(),
  LIMIT = 24;
function filtered(im, r, filter) {
  let cache = tiles.get(im);
  if (!cache) tiles.set(im, (cache = new Map()));
  const key = `${r.x},${r.y},${r.w},${r.h}:${filter}`;
  if (!cache.has(key)) {
    const tile = document.createElement('canvas');
    tile.width = r.w;
    tile.height = r.h;
    const g = tile.getContext('2d');
    g.filter = filter;
    g.drawImage(im, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    if (cache.size >= LIMIT) cache.delete(cache.keys().next().value);
    cache.set(key, tile);
  }
  return cache.get(key);
}
function piece(c, im, frame, scale, filter) {
  const unit = im.width / MASTER,
    r = region(im, frame.cell),
    at = [-frame.x * scale, -frame.y * scale, (r.w / unit) * scale, (r.h / unit) * scale];
  c.save();
  if (frame.mirror) c.scale(-1, 1);
  if (filter) blit(c, filtered(im, r, filter), { x: 0, y: 0, w: r.w, h: r.h }, ...at);
  else blit(c, im, r, ...at);
  c.restore();
}
export function paintCoastVehicle(
  c,
  im,
  { x, y, width = 185, body = 0, turret = 0, tread = 0, moving = false, damaged = false, wreck = false, reduced = false, turretRemoved = false },
) {
  const hull = HULLS[vehicleDirection(body)],
    head = TURRETS[vehicleDirection(turret)],
    unit = im.width / MASTER,
    scale = width / 284,
    bob = moving && !reduced ? Math.sin(tread * 0.12) * 0.9 : 0;
  c.save();
  c.translate(x, y - width * 0.16);
  // Only the cleats touch the ground: their own outline is the shadow, not an oval under the hull.
  const r = region(im, hull.cell),
    floor = hull.bottom - SOLE,
    sole = { x: r.x, y: r.y + Math.round(floor * unit), w: r.w, h: Math.round(SOLE * unit) };
  c.save();
  if (hull.mirror) c.scale(-1, 1);
  c.globalAlpha *= 0.7;
  blit(
    c,
    filtered(im, sole, 'brightness(0)'),
    { x: 0, y: 0, w: sole.w, h: sole.h },
    -hull.x * scale,
    (floor - hull.y) * scale + 3,
    (sole.w / unit) * scale,
    SOLE * scale,
  );
  c.restore();
  c.translate(0, bob);
  piece(c, im, hull, scale, damaged && (wreck ? 'brightness(.42) saturate(.35)' : 'brightness(.9) saturate(.8)'));
  if (!turretRemoved) {
    if (wreck) c.translate(width * 0.08, 5);
    piece(c, im, head, scale, damaged && (wreck ? 'brightness(.4) saturate(.3)' : 'brightness(.92) saturate(.85)'));
  }
  c.restore();
}
