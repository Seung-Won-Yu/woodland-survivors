// Coats of paint for the operators. Only the colour they are known by changes, straight on the sheet
// they are drawn from, so the field, the lobby and the small faces always agree.
import { HEROES } from './data.js';

// `from` is the slice of the colour wheel that belongs to the cloth, with the least saturation it has.
const CLOTH = {
  hajin: { from: [200, 235], least: 0.45 },
  daon: { from: [160, 190], least: 0.3 },
  maru: { from: [344, 374], least: 0.5 },
};
const COAT = {
  olive: { name: '올리브', cost: 60, hue: 78, sat: 0.62, light: 0.86, chip: '#7d8b3c' },
  crimson: { name: '진홍', cost: 100, hue: 356, sat: 1, light: 0.95, chip: '#c63a3a' },
  amber: { name: '호박', cost: 100, hue: 32, sat: 1.25, light: 1, chip: '#e08a2c' },
  cobalt: { name: '코발트', cost: 100, hue: 216, sat: 1, light: 1, chip: '#3f7fd8' },
  night: { name: '야간', cost: 150, hue: 222, sat: 0.24, light: 0.62, chip: '#3d4657' },
  gold: { name: '금장', earned: true, hue: 45, sat: 1.35, light: 1.12, chip: '#f2c33d' },
};
const WARDROBE = {
  hajin: ['olive', 'crimson', 'night', 'gold'],
  daon: ['olive', 'amber', 'night', 'gold'],
  maru: ['olive', 'cobalt', 'night', 'gold'],
};
export const coats = (hero) => WARDROBE[hero].map((id) => ({ id, ...COAT[id] }));
const known = (hero, id) => WARDROBE[hero]?.includes(id);

export const emptyPaint = () => ({ worn: {}, owned: [] });
export function readPaint(value) {
  const paint = emptyPaint();
  if (!value || typeof value !== 'object') return paint;
  if (Array.isArray(value.owned)) paint.owned = value.owned.filter((x) => typeof x === 'string' && known(...x.split(':')));
  for (const hero of Object.keys(HEROES)) if (paint.owned.includes(`${hero}:${value.worn?.[hero]}`)) paint.worn[hero] = value.worn[hero];
  return paint;
}
// Gold is not for sale: it comes with one gun's full row of marks.
export const golden = (profile) => Object.values(profile.stats.marks).some((n) => n >= 4);
export function wear(profile, hero, id) {
  const { paint } = profile,
    key = `${hero}:${id}`;
  if (!id) return void delete paint.worn[hero], true;
  if (!known(hero, id)) return false;
  if (!paint.owned.includes(key)) {
    const coat = COAT[id];
    if (coat.earned ? !golden(profile) : profile.credits < coat.cost) return false;
    if (!coat.earned) profile.credits -= coat.cost;
    paint.owned.push(key);
  }
  paint.worn[hero] = id;
  return true;
}

function recolour(px, { from: [low, high], least }, coat) {
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8) continue;
    const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255,
      max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    if (!d) continue;
    const l = (max + min) / 2,
      s = d / (1 - Math.abs(2 * l - 1));
    if (s < least || l < 0.09) continue;
    let h = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
    if (h < low - 1 && high > 360) h += 360;
    if (h < low || h > high) continue;
    const L = Math.min(0.94, l * coat.light),
      C = (1 - Math.abs(2 * L - 1)) * Math.min(0.92, s * coat.sat);
    for (const [k, n] of [[0, 0], [1, 8], [2, 4]]) {
      const at = (n + coat.hue / 30) % 12;
      px[i + k] = 255 * (L - (C / 2) * Math.max(-1, Math.min(at - 3, 9 - at, 1)));
    }
  }
}
// The walk sheet with everyone's coat on, or the sheet itself when nobody wears one.
export function painted(image, worn) {
  const list = Object.entries(worn).filter(([hero, id]) => known(hero, id));
  if (!list.length) return image;
  const sheet = document.createElement('canvas');
  sheet.width = image.width;
  sheet.height = image.height;
  const c = sheet.getContext('2d', { willReadFrequently: true });
  c.drawImage(image, 0, 0);
  const row = sheet.height / 6;
  for (const [hero, id] of list) {
    const top = Math.round(HEROES[hero].row * row),
      tall = Math.round((HEROES[hero].row + 2) * row) - top,
      cut = c.getImageData(0, top, sheet.width, tall);
    recolour(cut.data, CLOTH[hero], COAT[id]);
    c.putImageData(cut, 0, top);
  }
  return sheet;
}
