// What a build is worth: relics, tactics, weather and levels folded into plain numbers.
import { GUNS } from '../data.js';
import { doc, rank, sky } from './core.js';

// Tactics. `edge` says whether one is paying out this moment, for the rules and for the light on the HUD.
export const DIG = { after: 1, rate: 1.5 },
  RUN = { after: 3, damage: 1.25 },
  COUNTER = { seconds: 4, damage: 2 },
  CLOSE = { within: 115, damage: 1.3 },
  LAST = { below: 0.4, rate: 1.6 },
  MINE = { radius: 92, fuse: 0.5, damage: 58 },
  RAM = { reach: 34, damage: 48, shove: 38 },
  HUNTER = { charge: 30 };

export const has = (s, id) => !!s.tactics?.includes(id);

export function edge(s, id) {
  if (!has(s, id)) return false;
  if (id === 'dig') return s.player.still >= DIG.after;
  if (id === 'run') return s.player.running >= RUN.after;
  if (id === 'counter') return s.counterUntil > s.t;
  if (id === 'last') return s.player.hp < s.player.maxHp * LAST.below;
  if (id === 'mine' || id === 'ram') return s.player.dashCooldown <= 0;
  return id === 'barrage' ? s.charge >= 60 : true;
}

// Two guns joined into one work share a tenth more of both. Overcharging gives one gun twice that.
const BOND = 1.1;

export const RAIN = { fire: 0.85, charge: 1.7 },
  STORM = { pace: 0.82, crowd: 1.25 };

export function bonuses(s) {
  const n = (id) => rank(s, id);
  return {
    damage:
      (1 +
        0.08 * doc(s, 'power') +
        0.06 * n('reinforced_casing') +
        0.02 * s.weakBreaks +
        (s.risks.includes('glass') ? 0.3 : 0) +
        s.overgrowth * 0.01) *
      (edge(s, 'run') ? RUN.damage : 1) *
      (edge(s, 'counter') ? COUNTER.damage : 1),
    speed:
      (1 + 0.07 * doc(s, 'tempo') + 0.04 * n('feed_link') + (s.risks.includes('pressure') ? 0.25 : 0)) *
      (edge(s, 'dig') ? DIG.rate : 1) *
      (edge(s, 'last') ? LAST.rate : 1),
    area: 1 + 0.08 * doc(s, 'coverage') + (0.8 * n('expanding_warhead')) / (n('expanding_warhead') + 4),
    pickup:
      40 *
      (1 +
        0.2 * doc(s, 'pickup') +
        (2 * n('magnetic_ring')) / (n('magnetic_ring') + 5) +
        (s.risks.includes('magnet') ? 0.7 : 0)),
    move:
      220 *
      (1 + (0.25 * n('speed_boots')) / (n('speed_boots') + 3)) *
      (s.risks.includes('magnet') ? 0.88 : 1) *
      (s.speedUntil > s.t ? 1.15 : 1),
    armor: 5 * (doc(s, 'armor') + n('reinforced_armor')),
    luck: Math.min(100, 10 * doc(s, 'luck') + 4 * n('luck_patch')),
    crit: Math.min(0.75, 0.05 + 0.04 * doc(s, 'precision')),
  };
}

// The second forms. Numbers only; what they do differently sits in `fire`.
export const ALT = {
  damage: { F: 1.35, R: 1.9, S: 1.3, L: 0.85 },
  reach: 1.55,
  angle: 0.6,
  radius: 86,
  shove: 46,
  stun: 0.45,
  spin: 2.6,
  blade: 0.7,
};

// What stays alight once the jet has moved on, against the damage of one puff. A soldier who caught
// fire should not live to reach the operator; anything armoured shrugs most of it off.
export const FIRE = { soldier: 0.7, armour: 0.35, trail: 4 };

export const second = (w) => w.evolved && w.form === 1;

// Where drone `i` of `n` hangs. The field, the rack and the blades all read it here.
export function droneAt(s, w, i, n) {
  const a = s.t * (second(w) ? ALT.spin : 1) + (i * Math.PI * 2) / n;
  return { x: s.player.x + Math.cos(a) * 80, y: s.player.y + Math.sin(a) * 60 };
}

export function stats(s, w) {
  const b = bonuses(s),
    g = GUNS[w.id],
    e = w.evolved && !w.form ? 1 : 0,
    alt = w.evolved && w.form === 1;
  return {
    damage: g.damage * (w.id === 'F' && sky(s) === 'rain' ? RAIN.fire : 1) * (alt ? ALT.damage[w.id] || 1 : 1) * (1 + 0.08 * w.power) * b.damage * (w.overcharged ? 1.2 : 1) * (s.fusionPair?.includes(w.id) ? BOND : 1),
    frequency: g.frequency * (1 + 0.06 * w.tempo) * b.speed * (w.overcharged ? 1.2 : 1) * (s.fusionPair?.includes(w.id) ? BOND : 1),
    range: g.range * (alt && w.id === 'F' ? ALT.reach : 1) * (1 + 0.04 * w.coverage) * (['H', 'F', 'S', 'D'].includes(w.id) ? b.area : 1),
    area: b.area,
    radius: (w.id === 'R' && e ? 58 : w.id === 'R' && alt ? ALT.radius : 44) * (1 + 0.05 * w.coverage) * b.area,
    angle: (((40 + 2 * w.coverage + 20 * e) * Math.PI) / 180) * b.area * (alt && w.id === 'F' ? ALT.angle : 1),
    pierce: (g.pierce || 0) + (w.id === 'H' ? Math.floor(w.coverage / 3) + e * 2 : 0),
    count:
      w.id === 'R'
        ? Math.min(4, 1 + e + Math.floor(w.coverage / 6))
        : w.id === 'S'
          ? 8 + 2 * e + Math.floor(w.coverage / 3)
          : w.id === 'D'
            ? Math.min(5, 2 + e + Math.floor(w.coverage / 6))
            : 1,
  };
}
