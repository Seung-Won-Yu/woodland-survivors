import { actor } from '../../mission/art.js';
const TAU = Math.PI * 2;
const masks = new Map();
function polygon(c, points, fill) {
  c.fillStyle = fill;
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fill();
}
export function outlineActor(c, atlas, row, frame, x, y, h, flip) {
  const key = row * 4 + frame;
  if (!masks.has(key)) {
    const mask = document.createElement('canvas');
    mask.width = 176;
    mask.height = 90;
    const g = mask.getContext('2d');
    g.imageSmoothingEnabled = false;
    actor(g, atlas, row, frame, 88, 80, h);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#fff3be';
    g.fillRect(0, 0, 176, 90);
    masks.set(key, mask);
  }
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (flip) c.scale(-1, 1);
  const mask = masks.get(key);
  for (const [dx, dy] of [
    [0, -2],
    [-2, 0],
    [2, 0],
    [0, 2],
  ])
    c.drawImage(mask, dx - 88, dy - 80);
  c.restore();
  actor(c, atlas, row, frame, x, y, h, flip);
}
export function runner(c, art, e, t, reduced) {
  const sign = Math.cos(e.dir) < 0 ? -1 : 1;
  c.save();
  c.translate(e.x, e.y);
  c.scale(sign, 1);
  if (!reduced)
    for (let j = 0; j < 3; j++) {
      const k = (t * 3 + j / 3 + e.id * 0.17) % 1;
      c.fillStyle = '#e9d199';
      c.globalAlpha = 0.8 * (1 - k);
      c.fillRect(-16 - 22 * k, -3 - 9 * k, 10 - 5 * k, 3);
    }
  c.globalAlpha = 1;
  // Back-swept, forked cloth reads against the slow soldier's rounded pack.
  c.save();
  c.translate(0, -4);
  polygon(
    c,
    [
      [-8, -34],
      [-32, -40],
      [-43, -35],
      [-31, -33],
      [-40, -27],
      [-21, -29],
      [-7, -23],
    ],
    '#40262a',
  );
  polygon(
    c,
    [
      [-8, -32],
      [-32, -38],
      [-37, -36],
      [-23, -33],
      [-33, -29],
      [-18, -30],
      [-6, -25],
    ],
    '#ed6338',
  );
  c.restore();
  c.transform(1, 0, -0.25, 0.9, 0, 0);
  if (e.hit > 0) c.filter = 'brightness(1.65) saturate(.8)';
  actor(c, art.enemies, 0, Math.floor(t * 13 + e.id) % 4, 0, 0, 52);
  c.restore();
}
export function flag(c, o, t, reduced) {
  c.save();
  c.translate(o.x - 43, o.y - 52);
  c.fillStyle = '#342a25';
  c.fillRect(-4, -50, 6, 55);
  c.fillStyle = '#ffe0a1';
  c.fillRect(-3, -49, 2, 52);
  const dy = reduced ? 0 : Math.round(Math.sin(t * 6) * 2);
  polygon(
    c,
    [
      [1, -49],
      [33, -46 + dy],
      [26, -35],
      [34, -25 + dy],
      [1, -28],
    ],
    '#493626',
  );
  polygon(
    c,
    [
      [1, -47],
      [29, -44 + dy],
      [22, -35],
      [29, -28 + dy],
      [1, -30],
    ],
    '#ffc438',
  );
  c.fillStyle = '#42351d';
  c.fillRect(6, -41, 14, 9);
  c.fillRect(9, -44, 8, 4);
  c.fillStyle = '#ffe191';
  c.fillRect(6, -38, 14, 2);
  c.fillRect(12, -39, 2, 4);
  c.restore();
}
export function shore(c, s, left, top, reduced) {
  if (s.stage || left > 360) return;
  c.save();
  for (let i = Math.floor(top / 520); i * 520 < top + s.view.height; i++) {
    const y = i * 520 + 72;
    c.fillStyle = '#133b4480';
    c.fillRect(45, y + 14, 197, 64);
    for (let j = 0; j < 15; j++) {
      if (j === 11 || j === 13) continue;
      const x = 40 + j * 14;
      c.fillStyle = '#553e32';
      c.fillRect(x, y, 13, 62);
      c.fillStyle = j % 2 ? '#99734c' : '#876449';
      c.fillRect(x, y - 2, 12, 58 - (j % 4) * 2);
      c.fillStyle = '#c49966';
      c.fillRect(x + 1, y, 2, 45);
      c.fillStyle = '#65402e';
      c.fillRect(x + 5, y + (j % 5), 2, 29);
      c.fillRect(x + 8, y + 4, 2, 3);
      c.fillRect(x + 8, y + 45, 2, 3);
    }
    for (const x of [69, 162, 239])
      for (const yy of [y - 6, y + 52]) {
        c.fillStyle = '#422f26';
        c.fillRect(x - 5, yy, 13, 21);
        c.fillStyle = '#966949';
        c.fillRect(x - 4, yy, 9, 14);
        c.fillStyle = '#ddb980';
        c.fillRect(x - 5, yy, 12, 6);
        c.fillStyle = '#6c4b31';
        c.fillRect(x - 2, yy + 2, 6, 2);
      }
    for (let j = 0; j < 20; j++) {
      const x = 217 + Math.sin(j * 7 + i) * 20;
      c.fillStyle = '#f0f9d878';
      c.fillRect(x, y + 99 + j * 19, 3 + (j % 6), 3);
    }
  }
  c.restore();
}

// Fixed-size pixel buffers, no particle allocations in the game state.
const jets = new Map();
function jetSprite(evolved, frame) {
  const key = frame + (evolved ? 12 : 0);
  if (jets.has(key)) return jets.get(key);
  const im = document.createElement('canvas');
  im.width = 80;
  im.height = 84;
  const g = im.getContext('2d'),
    image = g.createImageData(80, 84),
    t = frame / 12;
  const palette = [
    [130, 39, 27, 212],
    [216, 58, 17, 238],
    [255, 115, 17, 250],
    [255, 191, 35, 255],
    [255, 239, 118, 255],
    [255, 255, 223, 255],
  ];
  // Thin hooked ribbons, each rolling away from the player. Leave gaps between the outer tongues.
  for (let x = 7; x < 80; x++)
    for (let y = -42; y < 42; y++) {
      const r = Math.hypot(x, y),
        u = r / 80;
      if (u >= 1) continue;
      const a = Math.atan2(y, x);
      if (r < 15 || Math.abs(a) > (evolved ? 0.52 : 0.35)) continue;
      let hot = -1;
      for (const lane of evolved ? [-2, -1, 0, 1, 2] : [-1, 0, 1]) {
        const k = lane * (evolved ? 0.197 : 0.24),
          phase = TAU * (u * 2.4 - t + lane * 0.32);
        const line = k + 0.038 * Math.sin(phase) + 0.023 * Math.cos(2 * phase + lane);
        const wave =
          Math.sin(phase * 0.5 + TAU * t * 1.5 + lane * 8) +
          0.55 * Math.cos(phase * 1.5 + TAU * t * 0.5 + lane);
        const end = 0.89 - 0.036 * Math.abs(lane) + 0.078 * Math.cos(lane * 7 - TAU * t);
        const width =
          ((evolved ? 0.112 : 0.142) + 0.04 * wave + 0.018 * Math.sin(phase * 3) + 0.016 / u) *
          Math.min(1, Math.max(0, (end - u) * 6));
        if (width <= 0) continue;
        const d = Math.abs(a - line) / width;
        hot = Math.max(hot, 1 - d - 0.68 * u + 0.18 * wave + 0.11 * Math.sin(4 * phase + a * 24));
      }
      if (Math.abs(a) < 0.065 * (1 - u) && u < 0.67)
        hot = Math.max(hot, 0.91 + 0.12 * Math.sin(15 * u - TAU * t));
      if (hot < -0.15) continue;
      const col = palette[Math.min(5, Math.floor((hot + 0.15) * 5.5))];
      image.data.set(col, ((y + 42) * 80 + x) * 4);
    }
  g.putImageData(image, 0, 0);
  jets.set(key, im);
  return im;
}
export function flame(c, f, time, reduced, player) {
  c.save();
  c.translate(f.x, f.y - 15);
  c.rotate(f.angle);
  const dx = player.x - f.x,
    dy = player.y - f.y - 18,
    r = f.radius;
  const k = Math.min(1, (0.48 * r) / (Math.hypot(dx, dy) || 1));
  const x = k * (dx * Math.cos(f.angle) + dy * Math.sin(f.angle)),
    y = k * (dy * Math.cos(f.angle) - dx * Math.sin(f.angle));
  c.transform(1 - x / r, -y / r, 0, 1, x, y);
  c.globalAlpha = k * Math.min(1, f.life / 0.075) * 0.94;
  const frame = reduced ? 0 : Math.floor(time * 27) % 12;
  const h = (r * 1.05 * f.width) / (((f.evolved ? 60 : 40) * Math.PI) / 180);
  c.drawImage(jetSprite(f.evolved, frame), 0, -h / 2, r, h);
  // Leave negative space between the three tips so the evolved arc reads in grayscale.
  if (f.evolved)
    for (const sign of [-1, 0, 1]) {
      c.save();
      c.rotate(sign * f.width * 0.39);
      const tip = r * (0.94 + 0.035 * Math.cos((frame * TAU) / 12 + sign * 3));
      polygon(
        c,
        [
          [r * 0.47, -3],
          [r * 0.72, -5],
          [tip, 0],
          [r * 0.82, 4],
          [r * 0.57, 5],
        ],
        '#ef5e13',
      );
      polygon(
        c,
        [
          [r * 0.49, -1],
          [r * 0.68, -3],
          [tip * 0.95, 0],
          [r * 0.72, 2],
        ],
        '#ffe871',
      );
      c.restore();
    }
  polygon(
    c,
    [
      [15, -3],
      [r * 0.34, -5],
      [r * 0.62, 0],
      [r * 0.36, 3],
      [15, 3],
    ],
    '#fff3ad',
  );
  if (!reduced)
    for (let j = 0; j < 11; j++) {
      const t = (frame / 12 + j * 0.37) % 1;
      const a = Math.sin(j * 13.24) * f.width * 0.48;
      const d = r * (0.52 + 0.43 * t);
      c.fillStyle = j % 2 ? '#fff6ad' : '#ff691c';
      c.fillRect(Math.cos(a) * d - 4, Math.sin(a) * d - 1, 5, 3);
    }
  c.restore();
}
export function rocket(c, p, time, reduced) {
  const path = (time - p.born) * p.speed;
  const hot = p.fusion === 'thermobaric',
    charged = p.fusion === 'conduction';
  const glint = charged ? '#6de9ff' : hot ? '#ff8250' : '#ffc85a';
  if (!reduced)
    for (let j = 0; j < 4; j++) {
      const d = 19 + j * 12 + (path % 12);
      if (d > path) break;
      const y = Math.sin(Math.floor(path / 12) - j) * (2 + j);
      c.fillStyle = j < 2 ? '#fff7decc' : '#49444480';
      c.fillRect(-d - 3, y - 2, 7 + j * 2, 4 + j);
      c.fillRect(-d, y - 4, 5, 8 + j);
    }
  const len = Math.min(14 + path, (p.evolved ? 52 : 38) + (reduced ? 0 : (Math.floor(time * 30) % 3) * 3));
  polygon(
    c,
    [
      [-9, -5],
      [-len, 0],
      [-9, 5],
    ],
    glint,
  );
  polygon(
    c,
    [
      [-10, -2],
      [-len * 0.83, 0],
      [-10, 2],
    ],
    '#fff',
  );
  polygon(
    c,
    [
      [-15, -9],
      [-4, -6],
      [6, -6],
      [16, 0],
      [6, 6],
      [-4, 6],
      [-15, 9],
      [-12, 0],
    ],
    '#202132',
  );
  polygon(
    c,
    [
      [2, -4],
      [7, -4],
      [13, 0],
      [7, 4],
      [2, 4],
    ],
    glint,
  );
  c.fillStyle = '#fffad6';
  c.fillRect(-8, -4, 10, 4);
  c.fillRect(6, -2, 4, 3);
  c.fillStyle = '#8fafa9';
  c.fillRect(-7, 0, 8, 3);
  c.fillStyle = glint;
  c.fillRect(-12, -5, 3, 10);
  if (p.evolved) for (const side of [-1, 1]) c.fillRect(-Math.min(path, 33), side * 7, Math.min(17, path), 2);
}
export function burst(c, f, reduced) {
  const u = Math.min(1, 1 - f.life / f.maxLife);
  c.translate(f.x, f.y - 10);
  const r = f.radius;
  if (f.evolved) {
    c.strokeStyle = '#fff6c4';
    c.lineWidth = reduced ? 2 : 4 * (1 - u);
    const radius = r * (reduced ? 1 : 1 - (1 - u) ** 4);
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.arc(0, 0, radius, i * TAU / 4 + 0.12, (i + 1) * TAU / 4 - 0.12);
      c.stroke();
    }
  }
  if (!reduced)
    for (let i = 0; i < 9; i++) {
      c.save();
      c.rotate((i * TAU) / 9 + f.x);
      const d = r * (0.24 + 0.68 * u),
        w = r * (1 - u) * (0.18 + 0.1 * Math.cos(i * 9));
      c.fillStyle = u < 0.28 ? '#b14326' : '#45322cd4';
      c.fillRect(d - w, -w * 0.7, w * 2, w * 1.4);
      c.fillRect(d - w * 0.64, -w, w * 1.28, w * 2);
      c.fillStyle = u < 0.44 ? '#ff9634' : '#b1815999';
      c.fillRect(d - w, -w * 0.52, w * 1.4, w);
      c.fillStyle = '#fff4aa';
      c.fillRect(d + w, -1.7, Math.min(12, r * (1 - u) * 0.36), 3);
      c.restore();
    }
  for (const [factor, color] of [
    [1, '#ad3e22'],
    [0.84, '#ff952c'],
    [0.64, '#fffbd3'],
  ]) {
    const size = r * factor * (reduced ? 0.5 : Math.max(0, 0.96 - u * 2));
    if (!size) continue;
    polygon(
      c,
      Array.from({ length: 20 }, (_, i) => {
        const a = (i * TAU) / 20;
        const d = size * (i % 2 ? 0.34 : 1);
        return [d * Math.cos(a), d * Math.sin(a)];
      }),
      color,
    );
  }
}
function spark(c, x, y, a, k, reduced) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.fillStyle = '#47241a';
  c.fillRect(-4, -4, 8, 8);
  c.fillStyle = '#ffe4a3';
  c.fillRect(-3, -3, 6, 6);
  if (!reduced)
    for (const angle of [-0.9, 0.04, 0.72]) {
      c.save();
      c.rotate(angle);
      c.fillRect(4 + (1 - k) * 9, -1.5, 11 * k, 3);
      c.restore();
    }
  c.restore();
}
export function contacts(c, s, visible, reduced) {
  let budget = 9;
  for (const e of s.enemies) {
    if (e.hit <= 0 || !visible(e)) continue;
    if (s.hazards.some((h) => h.type === 'mortar' && Math.hypot(h.x - e.x, h.y - e.y + 23) < h.radius))
      continue;
    const a = e.hitAngle || 0;
    spark(c, e.x - 6 * Math.cos(a), e.y - 23 - 6 * Math.sin(a), a, e.hit / 0.09, reduced);
    if (--budget === 0) return;
  }
  for (const f of s.effects) {
    if (
      f.kind !== 'death' ||
      !['F', 'R', 'H', 'S', 'D', 'L'].includes(f.source) ||
      f.life < 0.16 ||
      !visible(f)
    )
      continue;
    const a = f.angle || 0;
    spark(c, f.x - 6 * Math.cos(a), f.y - 23 - 6 * Math.sin(a), a, (f.life - 0.16) / 0.09, reduced);
    if (--budget === 0) break;
  }
}
export function threats(c, s, visible) {
  for (const h of s.hazards) {
    if (!visible(h, 500)) continue;
    if (h.type === 'charge' || h.type === 'line') {
      c.save();
      c.translate(h.x, h.y);
      c.rotate(Math.atan2(h.ty - h.y, h.tx - h.x));
      const d = Math.hypot(h.tx - h.x, h.ty - h.y);
      for (const sign of [-1, 1]) {
        const y = (sign * h.width) / 2;
        c.fillStyle = '#4b1926';
        c.fillRect(0, y - 3, d, 6);
        c.fillStyle = '#ff6753';
        c.fillRect(0, y - 1.5, d, 3);
      }
      c.restore();
      continue;
    }
    if (!['mortar', 'circle'].includes(h.type)) continue;
    c.save();
    c.translate(h.x, h.y);
    const r = h.radius;
    for (const [color, width] of [
      ['#421a29', 5],
      ['#ff6359', 2.75],
    ]) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
    c.fillStyle = '#751c272e';
    c.fill();
    for (let j = 0; j < 4; j++) {
      c.rotate(Math.PI / 2);
      c.fillStyle = '#4d1921';
      c.fillRect(r - 10, -3, 12, 6);
      c.fillStyle = '#fff2c9';
      c.fillRect(r - 9, -1.5, 9, 3);
    }
    c.restore();
  }
}
export function hostileRound(c, s, visible) {
  for (const p of s.projectiles)
    if (p.enemy && visible(p)) {
      for (const [inc, col] of [
        [3, '#461425'],
        [1, '#ff514c'],
        [-3, '#fff9d5'],
      ]) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(p.x, p.y - 15, Math.max(2, (p.r || 5) + inc), 0, TAU);
        c.fill();
      }
    }
}
export function hurt(c, f, reduced) {
  const u = 1 - f.life / f.maxLife;
  c.save();
  c.translate(f.x, f.y - 24);
  for (let j = 0; j < 4; j++) {
    c.rotate(Math.PI / 2);
    const r = reduced ? 30 : 27 + u * 13;
    c.fillStyle = '#7e1b2a';
    c.fillRect(r - 4, -9, 8, 18);
    c.fillStyle = '#ff6854';
    c.fillRect(r - 3, -8, 6, 16);
    c.fillStyle = '#fff4de';
    c.fillRect(r - 3, -5, 2, 10);
  }
  c.restore();
}
export function ripple(c, f, reduced) {
  const k = 1 - f.life / f.maxLife;
  if (reduced || k > 0.82) return;
  c.save();
  c.translate(f.x, f.y);
  for (let i = 0; i < 12; i++) {
    c.rotate(TAU / 12);
    const r = f.radius * (0.42 + k * 0.65);
    c.fillStyle = '#71332b';
    c.fillRect(r, -2, 9, 4);
    c.fillStyle = '#ffde71';
    c.fillRect(r, -1, 6, 2);
  }
  c.restore();
}

// Broken yellow corners mark friendly targets. Red attack warnings are drawn later.
export function lockMarker(c, shot) {
  c.save();
  c.translate(shot.target.x, shot.target.y - 14);
  const r = 21;
  for (const [width, color] of [[5, '#30251c'], [2.5, '#ffdc65']]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      c.moveTo(-r, -r + 10);
      c.lineTo(-r, -r);
      c.lineTo(-r + 10, -r);
      c.rotate(TAU / 4);
    }
    c.stroke();
  }
  c.fillStyle = '#312316';
  c.fillRect(-9, -r - 15, 18, 18);
  c.fillStyle = '#ffdc65';
  c.font = 'bold 15px Galmuri, monospace';
  c.textAlign = 'center';
  c.fillText(String(shot.order), 0, -r);
  c.restore();
}
