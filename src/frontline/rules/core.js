// The ground everything stands on: distance, seeded chance, events and the end of a run.
import { GRADES } from '../data.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function segmentDistance(a, b, p) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

export const xpNeeded = (l) => 8 + 4 * (l - 1) + Math.floor((l - 1) ** 2 / 8);

export const weapon = (id) => ({
  id,
  level: 1,
  power: 0,
  tempo: 0,
  coverage: 0,
  cooldown: 0,
  evolved: false,
  overcharged: false,
});

export function hash(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function random(s, key = 'rng') {
  const previous = s[key] ?? hash(`${s.seed}:${key}`);
  s[key] = (Math.imul(1664525, previous) + 1013904223) >>> 0;
  return s[key] / 4294967296;
}

export function stream(seed) {
  return { rng: hash(seed) };
}

export const pick = (s, a) => a[Math.floor(random(s) * a.length)];

export function emit(s, type, data = {}) {
  s.events.push({ type, ...data });
  // A crowded frame drops its routine sounds first, never the one that announces a reward.
  if (s.events.length > 40) {
    const routine = s.events.findIndex((e) => e.type === 'kill' || e.type === 'xp' || e.type === 'rifle-hit');
    s.events.splice(Math.max(0, routine), 1);
  }
}

export function fx(s, kind, x, y, data = {}) {
  s.effects.push({ kind, x, y, life: 0.3, maxLife: 0.3, ...data });
  if (s.effects.length > 360) s.effects.shift();
}

export function open(s, type, offers, extra = {}) {
  s.status = 'choice';
  s.overlay = { type, ...extra };
  s.offers = offers;
  emit(s, 'menu');
}

export const rank = (s, id) => s.relics[id] || 0,
  // The first page of a manual counts twice, so opening one is a real alternative to feeding the gun.
  doc = (s, id) => (s.doctrines[id] ? s.doctrines[id] + 1 : 0);

export const grade = (s) => GRADES[s.grade || 0];
export const sky = (s) => s.skies?.[s.stage] || null;
export const CLAUSE = { hunt: 0.75, armour: 1.5, pace: 1.2, hull: 1.35, pay: 0.15 };

// Clauses are taken on by hand once the last grade is done. Each makes one rule harsher and pays more.
export const clause = (s, id) => !!s.clauses?.includes(id);

export function finish(s, extracted) {
  if (s.status === 'result') return;
  s.status = 'result';
  s.extracted = extracted;
  const bosses = s.counts.bosses;
  const last = bosses.length ? Math.max(...bosses) : -1;
  s.won = last === 2;
  const normal = s.counts.kills.reduce((n, v) => n + Math.min(12, Math.floor(v / 50)), 0),
    elite = s.counts.elites.reduce((n, v) => n + Math.min(5, v), 0),
    boss = bosses.reduce((n, i) => n + [10, 15, 25][i], 0);
  s.payout =
    normal +
    elite +
    boss +
    (last >= 0 ? [10, 15, 25][last] : 0) +
    (extracted ? 5 : 0) +
    (s.firstClear && last === 2 ? 30 : 0);
  s.payout = Math.round(s.payout * grade(s).pay * (1 + CLAUSE.pay * (s.clauses?.length || 0)));
  s.overlay = null;
  s.offers = [];
  emit(s, 'result');
}
