// World-space combat effects. Cache only discrete animation frames, never positions or seeds.
import { plumePieces } from './presentation.js';

const TAU = 2 * Math.PI;
const sprites = new Map();
function sprite(key, size, draw) {
  if (!sprites.has(key)) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = size;
    const g = tile.getContext('2d');
    draw(g);
    sprites.set(key, tile);
  }
  return sprites.get(key);
}

// Sample a looping front of hot gas. The phase travels out from the root along
// each stream. Carve cool pockets out of the leading edge to leave curling, broken tips.
const fire = [
  [0, 0, 0, 0],
  [117, 38, 28, 188],
  [204, 49, 18, 227],
  [251, 87, 20, 249],
  [255, 149, 26, 255],
  [255, 213, 57, 255],
  [255, 247, 155, 255],
  [255, 255, 232, 255],
];
function plume(frame, wide) {
  return sprite('jet' + (wide ? 'w' : 's') + frame, 96, (g) => {
    const image = g.createImageData(96, 96);
    const clock = (TAU * frame) / 16;
    const heat = new Uint8Array(96 * 96);
    for (const lane of wide ? [-1, 1, 0] : [0]) {
      const phase = clock + lane * 2.2;
      const tip = (lane ? 0.82 : 0.92) + 0.035 * Math.sin(phase);
      for (let x = 0; x < 96; x++) {
        const t = x / 96;
        const wave = 18 * t - phase;
        const sway = Math.sin(9 * t - phase) * 0.052 + Math.cos(wave) * 0.019;
        const center = 48 + x * (lane * 0.36 + sway);
        const width = (wide ? 0.204 : 0.414) * x;
        const roll = 0.87 + 0.16 * Math.sin(wave) + 0.08 * Math.cos(33 * t - 2 * phase);
        const size = 2.5 + width * roll * Math.min(1, Math.max(0, (tip + 0.06 - t) * 4.8));
        for (let y = Math.max(0, Math.floor(center - size - 5)); y <= Math.min(95, center + size + 5); y++) {
          const h = (y - center) / size;
          const curl = Math.sin(wave + h * 3.2) + 0.5 * Math.sin(39 * t - 2 * phase - h * 5);
          const edge = Math.abs(h + 0.15 * curl) + 0.13 * Math.cos(38 * t + 4 * h - 2 * phase);
          const limit = tip + 0.045 * curl - 0.042 * h * h;
          if (t > limit || edge > 1.05 || t * t + ((y - 48) / 96) ** 2 > 1) continue;
          const core = 1 - edge * 0.74 - 0.31 * t + 0.145 * curl + Math.min(0, (limit - t - 0.12) * 4);
          const i = x + 96 * y;
          heat[i] = Math.max(heat[i], Math.max(1, Math.min(7, Math.ceil(core * 7))));
        }
      }
    }
    for (let i = 0; i < heat.length; i++) if (heat[i]) image.data.set(fire[heat[i]], 4 * i);
    g.putImageData(image, 0, 0);
  });
}

export function paintFlame(c, f, time, reduced, player) {
  c.save();
  c.translate(f.x, f.y - 16);
  c.rotate(f.angle);
  const dx = player.x - f.x,
    dy = player.y - f.y - 16,
    r = f.radius;
  // Only bend the root. Keep the far end on the group hit at simulation time.
  const k = Math.min(1, (0.48 * r) / (Math.hypot(dx, dy) || 1));
  const x = k * (dx * Math.cos(f.angle) + dy * Math.sin(f.angle));
  const y = k * (dy * Math.cos(f.angle) - dx * Math.sin(f.angle));
  c.transform(1 - x / r, -y / r, 0, 1, x, y);
  c.globalAlpha = k * Math.min(1, f.life / 0.075) * (reduced ? 0.74 : 0.94);
  const frame = reduced ? 3 : Math.floor(time * 28) % 16;
  const height = 2 * r * Math.sin(f.width / 2);
  c.drawImage(plume(frame, f.evolved), 0, -height / 2, r, height);
  if (!reduced) {
    for (const p of plumePieces(f, time)) {
      if (p.phase < 0.48) continue;
      c.fillStyle = p.lane % 2 ? '#fff5ab' : '#ffac29';
      const lateral = Math.sign(p.y) * p.size * 1.15;
      c.fillRect(p.x, p.y + lateral, p.size * 0.22, 2);
    }
  }
  c.restore();
}

// A broken bed of coals below actors, with a few bright, rising flames.
function coal(frame) {
  return sprite('coal' + frame, 24, (g) => {
    for (let i = 0; i < 3; i++) {
      const height = [12, 19, 10][i] + 3 * Math.sin((frame * TAU) / 8 + 4 * i);
      for (let j = 0; j < height; j++) {
        const t = j / height;
        const x = 6 + i * 5 + Math.round(3 * t * Math.sin(t * 6 - (frame * TAU) / 8 + i));
        const w = Math.round((1 - t) * 4);
        g.fillStyle = t > 0.7 ? '#fc681d' : '#c83a10';
        g.fillRect(x - w - 1, 21 - j, 2 * w + 3, 1);
        g.fillStyle = t > 0.4 ? '#ff9b17' : '#ffdf43';
        g.fillRect(x - w, 21 - j, 2 * w + 1, 1);
        if (t < 0.34) {
          g.fillStyle = '#fff8ad';
          g.fillRect(x - 1, 21 - j, 3, 1);
        }
      }
    }
  });
}

// Break the footprint into charred grains, so adjacent patches blend without a tiled edge.
function scorch(variant) {
  return sprite('ash' + variant, 48, (g) => {
    for (let y = 0; y < 48; y++)
      for (let x = 0; x < 48; x++) {
        const grain = ((x * 197 + y * 317 + x * y * 59 + variant * 131) % 257) / 257;
        const depth = 1 - Math.hypot(x - 24, y - 24) / 24 + 0.13 * Math.sin(variant + x * 0.73 + y * 0.29);
        if (depth < grain * 0.56) continue;
        g.fillStyle =
          grain < 0.08 && depth > 0.4
            ? '#f07b20bd'
            : grain < 0.24
              ? '#aa3a11aa'
              : grain < 0.63
                ? '#351e18c8'
                : '#6d2f1cc2';
        g.fillRect(x, y, 1, 1);
      }
  });
}

export function paintEmbers(c, h, time, reduced) {
  c.save();
  c.translate(h.x, h.y);
  c.globalAlpha = Math.min(1, h.life * 2);
  const seed = Math.floor(h.x + 3 * h.y);
  const r = h.radius;
  c.drawImage(scorch(seed & 3), -r, -r, 2 * r, 2 * r);
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4 + seed,
      d = h.radius * (i + 1) * 0.19;
    const x = d * Math.cos(a),
      y = d * Math.sin(a) * 0.8;
    const frame = (seed + i * 3 + (reduced ? 0 : Math.floor(time * 15))) & 7;
    const size = (h.trail ? 15 : 12) + ((seed + i) % 4) * 4;
    c.drawImage(coal(frame), x - size / 2, y - size * 0.9, size, size);
    if (!reduced) {
      c.fillStyle = '#ffec83';
      c.fillRect(x + Math.cos(a) * 6, y - size * 0.5 - frame * 2, 2, 3);
    }
  }
  c.restore();
}

// Pixel discs with stepped edges. Each lobe rises and cools separately as the centre opens.
function disc(g, x, y, r, color) {
  if (r < 0.5) return;
  g.fillStyle = color;
  for (let j = -Math.floor(r); j <= r; j++) {
    const w = Math.round(Math.sqrt(r * r - j * j));
    g.fillRect(Math.round(x) - w, Math.round(y) + j, 2 * w + 1, 1);
  }
}
function blastCloud(frame) {
  return sprite('cloud' + frame, 80, (g) => {
    const t = frame / 11;
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        variation = Math.sin(i * 7);
      const d = (7 + 20 * Math.sqrt(t)) * (0.84 + 0.14 * variation);
      const x = 40 + Math.cos(a) * d,
        y = 40 + Math.sin(a) * d * 0.8 - 9 * t * t;
      const r = (11 + 3 * Math.cos(i * 4.6)) * (1.15 - t * t);
      disc(g, x, y, r + 1.5, '#412537');
      disc(g, x, y, r, '#693732');
      disc(g, x, y - 0.21 * r, r * 0.82, '#a5593e');
      disc(g, x + 0.32 * r, y - 0.48 * r, r * 0.48, '#ce8c58');
      const hot = Math.max(0, 1.14 - 1.9 * t + variation * 0.31);
      disc(g, x, y + 1, r * hot, '#e94511');
      disc(g, x - 1, y, r * hot * 0.83, '#ff9613');
      disc(g, x + 1, y - 1, r * hot * 0.58, '#ffec6a');
    }
    const core = 20 * Math.max(0, 1 - t * 1.95);
    disc(g, 40, 40, core + 1, '#ff6316');
    disc(g, 40, 40, core, '#ffbf21');
    disc(g, 40, 39, core * 0.86, '#fff893');
    disc(g, 40, 39, core * 0.65, '#ffffea');
  });
}

export function paintDetonation(c, f, reduced) {
  c.save();
  c.translate(f.x, f.y - 10);
  const t = 1 - f.life / f.maxLife,
    r = f.radius;
  const charged = f.fusion === 'conduction';
  const rim = charged ? '#91faff' : f.fusion === 'thermobaric' ? '#ff9e35' : '#fff3ac';
  const edge = reduced ? r : r * (1 - (1 - t) ** 5);
  if (!reduced) {
    c.drawImage(blastCloud(Math.min(11, Math.floor(t * 12))), -r, -r, 2 * r, 2 * r);
    for (let i = 0; i < (f.evolved ? 13 : 8); i++) {
      c.save();
      c.rotate(i * 2.4 + f.x);
      const d = edge * (0.76 + 0.2 * Math.sin(i * 4));
      const length = Math.min(d, r * (1 - t) * 0.36);
      c.fillStyle = charged ? '#227b9f' : '#b13c10';
      c.fillRect(d - length, -2, length, 5);
      c.fillStyle = i % 2 ? '#fffdea' : rim;
      c.fillRect(d - length, -1, length, 2);
      c.restore();
    }
  } else {
    disc(c, 0, 0, 6, rim);
  }
  c.lineWidth = reduced ? 2 : Math.max(1, 4 * (1 - t));
  c.strokeStyle = rim;
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 + f.y;
    c.beginPath();
    c.arc(0, 0, edge, a, a + (f.evolved ? 1.04 : 0.62));
    c.stroke();
  }
  c.restore();
}

export function defeatPose(f, reduced) {
  const t = 1 - f.life / f.maxLife;
  const burning = ['F', 'burn', 'embers', 'carbon', 'thermo'].includes(f.source);
  const force = f.source === 'R' ? 44 : burning ? 13 : 20;
  const distance = reduced ? 0 : force * t * (2 - t);
  const arc = reduced ? 0 : t * (1 - t) * force * 2.5;
  return {
    burning,
    x: f.x + Math.cos(f.angle) * distance,
    y: f.y - 20 + Math.sin(f.angle) * distance - arc,
    t,
  };
}

// A short-lived helmet silhouette and directional fragments carry momentum through a kill.
export function paintDefeat(c, f, reduced, detail, [cloth, light] = ['#928050', '#ffdd89']) {
  const { burning, x, y, t } = defeatPose(f, reduced);
  c.save();
  c.translate(x, y);
  c.globalAlpha = Math.min(1, (1 - t) * 1.8);
  if (!reduced && detail && !burning) {
    c.save();
    c.rotate((Math.cos(f.angle) > 0 ? 1 : -1) * t * 5);
    c.fillStyle = '#322520';
    c.fillRect(-7, -7, 14, 9);
    c.fillRect(-10, 0, 20, 4);
    c.fillStyle = cloth;
    c.fillRect(-5, -6, 10, 6);
    c.fillRect(-8, 0, 16, 2);
    c.fillStyle = light;
    c.fillRect(-4, -6, 6, 2);
    c.restore();
  }
  if (burning && detail && !reduced) c.drawImage(coal(Math.floor(t * 8)), -10, -18, 20, 22);
  for (let i = 0; i < (reduced ? 1 : 4); i++) {
    const a = f.angle + 1.9 * i;
    const d = reduced ? 0 : 6 + t * 16;
    const px = Math.cos(a) * d,
      py = Math.sin(a) * d - (burning && !reduced ? t * 24 : 0);
    c.fillStyle = burning ? '#b3310a' : '#4a3026';
    c.fillRect(px - 2, py - 3, 4, 6);
    c.fillStyle = i % 2 ? f.color : '#fff3a6';
    c.fillRect(px - 1, py - 2, 2, 4);
  }
  c.restore();
}
