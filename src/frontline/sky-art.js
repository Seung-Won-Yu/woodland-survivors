// Weather over the field. It is painted after the fight and before the enemy's warnings, so night
// can hide a soldier but never a marked blast. Everything is in world units inside the view.
const TAU = Math.PI * 2;
const spread = (i, salt) => ((i * 127.1 + salt * 311.7) * 43758.5453) % 1;
const wrap = (v, size) => ((v % size) + size) % size;

let glow = null,
  dark = null;
// One soft light, stretched to size for every lamp, blast and flame.
function lamp() {
  if (glow) return glow;
  glow = document.createElement('canvas');
  glow.width = glow.height = 96;
  const c = glow.getContext('2d'),
    g = c.createRadialGradient(48, 48, 6, 48, 48, 48);
  g.addColorStop(0, '#000');
  g.addColorStop(0.55, '#000000c0');
  g.addColorStop(1, '#0000');
  c.fillStyle = g;
  c.fillRect(0, 0, 96, 96);
  return glow;
}
const GRAIN = 5;
function night(c, s, left, top) {
  const w = s.view.width,
    h = s.view.height,
    cols = Math.ceil(w / GRAIN),
    rows = Math.ceil(h / GRAIN);
  dark ||= document.createElement('canvas');
  if (dark.width !== cols || dark.height !== rows) Object.assign(dark, { width: cols, height: rows });
  const d = dark.getContext('2d');
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, cols, rows);
  d.fillStyle = '#070d26c4';
  d.fillRect(0, 0, cols, rows);
  d.globalCompositeOperation = 'destination-out';
  const light = (x, y, r, strength = 1) => {
    if (x + r < left || x - r > left + w || y + r < top || y - r > top + h) return;
    d.globalAlpha = strength;
    d.drawImage(lamp(), (x - left - r) / GRAIN, (y - top - r) / GRAIN, (2 * r) / GRAIN, (2 * r) / GRAIN);
  };
  light(s.player.x, s.player.y - 14, 285);
  if (s.boss) light(s.boss.x, s.boss.y, 215);
  if (s.gate) light(s.gate.x, s.gate.y, 150);
  if (s.wreck && !s.wreck.used) light(s.wreck.x, s.wreck.y, 120, 0.8);
  for (const o of s.sites) if (!o.used) light(o.x, o.y, 92, 0.75);
  let lit = 0;
  for (let i = s.effects.length - 1; i >= 0 && lit < 14; i--) {
    const f = s.effects[i];
    if (!f.radius || !/blast|flame/.test(f.kind)) continue;
    light(f.x, f.y, f.radius * 1.7, Math.min(1, f.life / f.maxLife + 0.2));
    lit++;
  }
  for (const o of s.hazards) if (o.type === 'ember') light(o.x, o.y, o.radius * 1.5, 0.6);
  d.globalAlpha = 1;
  const smooth = c.imageSmoothingEnabled;
  c.imageSmoothingEnabled = true;
  c.drawImage(dark, left, top, cols * GRAIN, rows * GRAIN);
  c.imageSmoothingEnabled = smooth;
}
function rain(c, s, left, top, still) {
  const w = s.view.width,
    h = s.view.height;
  c.fillStyle = '#16304c42';
  c.fillRect(left, top, w, h);
  c.strokeStyle = '#d3ebf270';
  c.lineWidth = 1.5;
  // Rings where drops land. They stay when motion is turned down, so the rain still reads.
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const beat = still ? i / 16 : wrap(s.t * 1.3 + i / 16, 1),
      turn = still ? 0 : Math.floor(s.t * 1.3 + i / 16),
      x = left + wrap(Math.abs(spread(i, turn + 1)) * w, w),
      y = top + wrap(Math.abs(spread(i + 40, turn + 3)) * h, h),
      r = 2 + beat * 9;
    c.moveTo(x + r, y);
    c.ellipse(x, y, r, r * 0.45, 0, 0, TAU);
  }
  c.stroke();
  if (still) return;
  c.strokeStyle = '#cfe6f08c';
  c.lineWidth = 1.6;
  c.beginPath();
  for (let i = 0; i < 84; i++) {
    const fall = 760 + (i % 5) * 90,
      y = wrap(Math.abs(spread(i, 7)) * (h + 60) + s.t * fall, h + 60) - 30,
      x = wrap(Math.abs(spread(i, 11)) * (w + 60) - s.t * fall * 0.2, w + 60) - 30;
    c.moveTo(left + x, top + y);
    c.lineTo(left + x - 5, top + y + 24);
  }
  c.stroke();
}
// Sand streaks on the beach, snow on the rails, sea mist in the port.
const WIND = [
  { haze: '#c99a5038', grain: '#ffe2a68c', count: 70, speed: 560, long: 34, thick: 2 },
  { haze: '#c9dbe636', grain: '#f7fcffd0', count: 96, speed: 250, long: 4, thick: 4 },
  { haze: '#9fbecb34', grain: '#e4f3f63d', count: 22, speed: 190, long: 190, thick: 10 },
];
function storm(c, s, left, top, still) {
  const { haze, grain, count, speed, long, thick } = WIND[s.stage],
    w = s.view.width + 2 * long,
    h = s.view.height + 40,
    t = still ? 0 : s.t;
  c.fillStyle = haze;
  c.fillRect(left, top, s.view.width, s.view.height);
  c.fillStyle = grain;
  for (let i = 0; i < (still ? count / 2 : count); i++) {
    const pace = speed * (0.75 + 0.5 * Math.abs(spread(i, 5))),
      x = wrap(Math.abs(spread(i, 2)) * w + t * pace, w) - long,
      y = wrap(Math.abs(spread(i, 3)) * h + t * pace * (s.stage === 1 ? 0.55 : 0.08) + Math.sin(t * 2 + i) * 6, h) - 20,
      size = 0.6 + 0.6 * Math.abs(spread(i, 9));
    c.fillRect(left + x, top + y, long * size, thick * (s.stage === 1 ? size : 1));
  }
}
export function paintSky(c, s, left, top, still) {
  const kind = s.skies?.[s.stage];
  if (!kind) return;
  c.save();
  if (kind === 'night') night(c, s, left, top);
  else if (kind === 'rain') rain(c, s, left, top, still);
  else storm(c, s, left, top, still);
  c.restore();
}
