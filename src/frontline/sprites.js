// Cut-outs are resampled once for the exact size they occupy on this screen, then copied
// straight onto the device pixel grid. Shrinking the full atlas on every frame dropped
// rows of pixels, shimmered while walking and cost a filter pass for every hit.
const LIMIT = 260;
const store = new WeakMap();
const TINT = {
  hit: ['#fff6dc', 0.72],
  soft: ['#fff6dc', 0.28],
  ghost: ['#9fe6f2', 0.85],
};
function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
function remember(image, key, make) {
  let tiles = store.get(image);
  if (!tiles) store.set(image, (tiles = new Map()));
  let tile = tiles.get(key);
  if (!tile) {
    tile = make();
    if (tiles.size >= LIMIT) tiles.delete(tiles.keys().next().value);
    tiles.set(key, tile);
  }
  return tile;
}
// Halve until the last step is small. One large bilinear step would skip source pixels.
function resample(image, box, width, height) {
  let from = image,
    { x, y, w, h } = box;
  while (w / 2 >= width && h / 2 >= height) {
    const half = surface(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
    const g = half.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(from, x, y, w, h, 0, 0, half.width, half.height);
    [from, x, y, w, h] = [half, 0, 0, half.width, half.height];
  }
  const out = surface(width, height);
  const g = out.getContext('2d');
  // Enlarged art keeps its hard pixels.
  g.imageSmoothingEnabled = w > width;
  g.imageSmoothingQuality = 'high';
  g.drawImage(from, x, y, w, h, 0, 0, width, height);
  return out;
}
function silhouette(tile, color) {
  const g = tile.getContext('2d');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = color;
  g.fillRect(0, 0, tile.width, tile.height);
  return tile;
}
export function cut(image, box, width, height, tint = '') {
  const key = `${box.x},${box.y},${box.w},${box.h}:${width}x${height}:${tint}`;
  return remember(image, key, () => {
    const tile = resample(image, box, width, height);
    if (tint) {
      const g = tile.getContext('2d');
      g.globalAlpha = TINT[tint][1];
      silhouette(tile, TINT[tint][0]);
    }
    return tile;
  });
}
function place(c, dx, dy, dw, dh, draw) {
  const m = c.getTransform();
  const width = Math.max(1, Math.round(Math.hypot(m.a, m.b) * dw)),
    height = Math.max(1, Math.round(Math.hypot(m.c, m.d) * dh));
  c.save();
  if (!m.b && !m.c) {
    c.setTransform(Math.sign(m.a), 0, 0, Math.sign(m.d), Math.round(m.a * dx + m.e), Math.round(m.d * dy + m.f));
    draw(width, height, 1, 0, 0);
  } else {
    // Leaning or turning bodies cannot sit on the grid. Let them blend.
    c.imageSmoothingEnabled = true;
    c.translate(dx, dy);
    c.scale(dw / width, dh / height);
    draw(width, height);
  }
  c.restore();
}
export function blit(c, image, box, dx, dy, dw, dh, tint) {
  place(c, dx, dy, dw, dh, (width, height) => c.drawImage(cut(image, box, width, height, tint), 0, 0));
}
function frameOf(atlas, row, frame, height) {
  const r = atlas.rows[row],
    b = r.cells[frame % 4],
    scale = height / r.height;
  return {
    box: { x: b.sx, y: b.sy, w: b.w, h: b.h },
    x: (b.left - r.anchor) * scale,
    y: (b.top - r.ground) * scale,
    w: b.w * scale,
    h: b.h * scale,
  };
}
export function actor(c, atlas, row, frame, x, y, height, mirror = false, tint = '') {
  const f = frameOf(atlas, row, frame, height);
  c.save();
  c.translate(x, y);
  if (mirror) c.scale(-1, 1);
  blit(c, atlas.image, f.box, f.x, f.y, f.w, f.h, tint);
  c.restore();
}
// The operator carries a rim cut at screen resolution, so it stays even on every side.
export function outlineActor(c, atlas, row, frame, x, y, height, mirror = false, tint = '') {
  const f = frameOf(atlas, row, frame, height);
  c.save();
  c.translate(x, y);
  if (mirror) c.scale(-1, 1);
  place(c, f.x, f.y, f.w, f.h, (w, h) => {
    const rim = Math.max(2, Math.round((w / f.w) * 2));
    const key = `rim:${row}:${frame % 4}:${w}x${h}:${tint}`;
    const tile = remember(atlas.image, key, () => {
      const body = cut(atlas.image, f.box, w, h, tint);
      const mask = surface(w, h);
      mask.getContext('2d').drawImage(body, 0, 0);
      silhouette(mask, '#fff3be');
      const out = surface(w + 2 * rim, h + 2 * rim);
      const g = out.getContext('2d');
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        g.drawImage(mask, rim + Math.round(Math.cos(a) * rim), rim + Math.round(Math.sin(a) * rim));
      }
      g.drawImage(body, rim, rim);
      return out;
    });
    c.drawImage(tile, -rim, -rim);
  });
  c.restore();
}
export function environmentProp(c, art, row, col, x, y, width, alpha = 1) {
  const atlas = art.environment,
    b = atlas.rows[row].cells[col],
    height = (b.h / b.w) * width;
  c.save();
  c.globalAlpha *= alpha;
  blit(c, atlas.image, { x: b.sx, y: b.sy, w: b.w, h: b.h }, x - width / 2, y - height, width, height);
  c.restore();
}
