// The three fronts: what stands where, what blocks a body, and how anyone gets on the field.
import { MAP, REGIONS, RISKS, SKIES } from '../data.js';
import { CLAUSE, clause, dist, emit, grade, pick, random, stream } from './core.js';

// One defended line crosses the way forward in every stage. Walking around it costs nothing;
// breaking it returns the loose XP and a little health. Coordinates follow the road to the boss.
const LINES = [
  { x: 1545, y: 1800, garrison: 36, shields: 4, flank: 8 },
  { x: 2400, y: 2700, garrison: 40, shields: 6, flank: 10 },
  { x: 2290, y: 2690, garrison: 44, shields: 8, flank: 10 },
];

export const DOCK = { x: 2040, y: 2240, radius: 218, goal: 60 };

// Two optional sidings. Missions can be abandoned for the central signal at any time.
export const YARD = [{ x: 1850, y: 2320 }, { x: 1950, y: 1980 }];

export const TOWERS = [{ x: 2650, y: 2060 }, { x: 2950, y: 2060 }];

export function railPreference(s) {
  const score = id => {
    const w = s.weapons.find(w => w.id === id);
    return w ? w.level + (s.fusionPair?.includes(id) ? 12 : 0) : 0;
  };
  return score('F') === score('R') ? null : score('F') > score('R') ? 'F' : 'R';
}

export function railVent(s) {
  return { x: s.boss.x + s.rail.side * 125, y: s.boss.y + 45 };
}

export function passable(s, x, y, r = 14) {
  return (
    x > (s.stage === 0 ? 290 : 180) + r &&
    x < MAP.width - 180 - r &&
    y > 120 + r &&
    y < MAP.height - 120 - r &&
    !s.props.some((p) => p.solid && Math.abs(p.x - x) < p.w * 0.43 + r && Math.abs(p.y - y) < p.w * 0.22 + r)
  );
}

export function move(s, e, dx, dy, r = 14) {
  if (passable(s, e.x + dx, e.y, r)) e.x += dx;
  if (passable(s, e.x, e.y + dy, r)) e.y += dy;
}

export function drop(s, type, x, y, value = 1) {
  s.drops.push({
    id: `${s.stage}:${s.enemySequence}:${s.drops.length}:${type}`,
    type,
    x,
    y,
    value,
    born: s.t,
    expires: ['xp', 'gold'].includes(type) ? Infinity : s.t + (type === 'part' ? 30 : 45),
  });
}

// The coast opens in contact. One squad is already ashore, then another runs in from the edge
// of the screen every few seconds. A squad man falls to one round, hits for half and is worth
// less, and squads replace part of the single walkers: auto-aim would otherwise be busy with a
// squad while soldiers slip in behind it. The level curve stays where it was tuned.
export const SQUAD = { every: 2.8, until: 90, early: 40, walkers: [0.4, 0.7], hp: 0.45, hit: 3, xp: 0.4 };

export function spawnEnemy(s, kind = 'infantry', position) {
  let p = position;
  for (let i = 0; !p && i < 16; i++) {
    const a = random(s, 'spawnRng') * Math.PI * 2,
      x = s.player.x + Math.cos(a) * (s.view.width * 0.65 + 100),
      y = s.player.y + Math.sin(a) * (s.view.height * 0.65 + 100);
    if (passable(s, x, y)) p = { x, y };
  }
  if (!p) return null;
  const elite = kind === 'elite',
    hp = elite
      ? REGIONS[s.stage].eliteHp * (1 + 0.05 * s.threat) * grade(s).hp * (clause(s, 'hunt') ? CLAUSE.armour : 1)
      : REGIONS[s.stage].ordinaryHp * (kind === 'shield' ? 2 : 1) * grade(s).hp;
  const e = {
    id: ++s.enemySequence,
    ...p,
    kind,
    elite,
    hp,
    maxHp: hp,
    r: elite ? 24 : kind === 'shield' ? 20 : 14,
    speed: elite ? 70 * (clause(s, 'hunt') ? CLAUSE.pace : 1) : kind === 'runner' ? 140 : 60 + s.stage * 8,
    dir: 0,
    cooldown: 1 + random(s, 'spawnRng') * 2,
    burn: 0,
    burnUntil: 0,
    hit: 0,
    weakHp: elite ? hp * 0.25 : 0,
    weakBroken: false,
    weakLast: -10,
    partDropped: false,
  };
  s.enemies.push(e);
  return e;
}

// Each front has one specialist that asks for its own move, from the first minute on: runners on
// the coast, mortar crews on the rail, shield rushes in the harbor. `room` caps how many warnings
// can overlap.
export const SPECIALIST = [
  { kind: 'runner', after: 45, share: 0.12, room: 14 },
  { kind: 'ranged', after: 5, share: 0.12, room: 5 },
  { kind: 'shield', after: 5, share: 0.13, room: 6 },
];

export function nextKind(s) {
  const own = SPECIALIST[s.stage];
  const roll = random(s, 'spawnRng');
  if (s.stageTime < own.after) return 'infantry';
  const crowded = () => s.enemies.filter((e) => e.kind === own.kind && !e.line && e.hp > 0).length >= own.room;
  if (roll < own.share) return crowded() ? 'infantry' : own.kind;
  return s.stage && s.stageTime > 60 && roll > 0.95 ? 'runner' : 'infantry';
}

export function tower(s, x, y, link) {
  const e = spawnEnemy(s, 'relay', { x, y });
  e.relay = link;
  e.hp = e.maxHp = (link === 'train' ? 410 : 530) * (1 + s.threat * 0.05);
  e.r = 26;
  e.speed = 0;
  return e;
}

function prepareRail(s) {
  s.rail = { passes: 0, charge: 0, side: -1, cooldown: 0, route: null, broken: 0, wave: 0 };
  // Keep the two task areas, the approach to the central beacon and the boss arena passable.
  s.props = s.props.filter(o => o.x < 1460 || o.x > 3340 || o.y < 230 || o.y > 3190);
  for (const x of [1685, 2115])
    for (const y of [1800, 2030, 2260, 2490]) s.props.push({ type: 'wagon', x, y, w: 158, solid: true });
  for (const o of s.sites) {
    if (o.type === 'risk') Object.assign(o, { x: 1530, y: 2610 });
    if (o.type === 'event') Object.assign(o, { x: 3230, y: 2390 });
    if (o.type === 'vendor') Object.assign(o, { x: 1750, y: 1130 });
    if (o.type === 'forge') Object.assign(o, { x: 3100, y: 1050 });
    if (!['chest','parts'].includes(o.type)) continue;
    if (o.x > 1450 && o.x < 3340) {
      const i = s.sites.indexOf(o);
      o.x = 1550 + (i % 6) * 318;
      o.y = 1200 + Math.floor(i / 6) * 150;
    }
  }
}

// The weather of sortie `n`: the first one is clear, every later one has something on one front or more.
export function skies(n) {
  if (!(n > 1)) return [null, null, null];
  const r = stream(`sky:${n}`),
    kinds = Object.keys(SKIES),
    out = [0, 1, 2].map(() => (random(r) < 0.5 ? kinds.splice(Math.floor(random(r) * kinds.length), 1)[0] : null));
  if (!out.some(Boolean)) out[Math.floor(random(r) * 3)] = pick(r, kinds);
  return out;
}

export function buildStage(s) {
  const r = stream(`${s.seed}:stage:${s.stage}`);
  s.enemies = [];
  s.projectiles = [];
  s.hazards = [];
  s.effects = [];
  s.drops = [];
  s.sites = [];
  s.props = [];
  s.stageTime = 0;
  if (s.capture) {
    s.capture.counter = false;
    s.capture.cooldown = 0;
    s.capture.flash = 0;
  }
  s.rail = null;
  s.harbor = null;
  s.phase = 'field';
  s.spawnBudget = 0;
  s.emberOrigin = null;
  s.surge = null;
  s.lastImpact = null;
  s.squads = 0;
  s.line = { ...LINES[s.stage], state: 'ahead', sent: 0, progress: 0, waves: 0 };
  s.nextElite = s.stage ? 60 : 30;
  s.boss = null;
  s.gate = null;
  s.captureTask = null;
  s.eventGoal = null;
  s.residual = null;
  s.residualDone = false;
  s.wreck = null;
  s.spawn = { x: s.stage === 0 ? 500 : 2400, y: 3050 };
  s.player.x = s.spawn.x;
  s.player.y = s.spawn.y;
  s.player.invincible = 2;
  const site = (id, type, x, y, extra = {}) => s.sites.push({ id, type, x, y, used: false, ...extra });
  site('beacon', 'beacon', 2400, 900);
  site('supply', 'supply', s.spawn.x + 130, 2900);
  site('forge', 'forge', 2170, 1200);
  for (let i = 0; i < 8; i++) site(`chest${i}`, 'chest', 600 + random(r) * 3600, 500 + random(r) * 2600);
  for (let i = 0; i < 4; i++)
    site(
      `parts${i}`,
      'parts',
      s.stage === 0 ? 650 + random(r) * 750 : 1500 + random(r) * 1700,
      1800 + random(r) * 1200,
    );
  // A bargain is struck once: taking the same one twice would only pay its price again.
  const bargain = pick(r, RISKS.filter((x) => !s.risks.includes(x.id)))?.id;
  if (bargain) site('risk', 'risk', s.stage === 0 ? 900 : 2100, 2400, { risk: bargain });
  site('convoy', 'event', 2900, 2200);
  site('vendor', 'vendor', 1700, 1800);
  for (let i = 0; i < 72; i++) {
    const x = 250 + random(r) * 4300,
      y = 200 + random(r) * 3200;
    if (
      Math.hypot(x - s.spawn.x, y - s.spawn.y) < 200 ||
      s.sites.some((o) => Math.hypot(x - o.x, y - o.y) < 140)
    )
      continue;
    const type =
      s.stage === 0
        ? i % 3 === 0
          ? 'palm'
          : i % 3 === 1
            ? 'rock'
            : 'crate'
        : s.stage === 1
          ? i % 3 === 0
            ? 'wagon'
            : i % 3 === 1
              ? 'rock'
              : 'barrel'
          : i % 3 === 0
            ? 'container'
            : i % 3 === 1
              ? 'barrel'
              : 'crate';
    s.props.push({
      x,
      y,
      type,
      w: type === 'wagon' ? 100 : type === 'container' ? 125 : 50 + random(r) * 40,
      solid: type === 'wagon' || type === 'container',
    });
  }
  if (s.stage === 0)
    s.props.push(
      { x: 340, y: 3130, type: 'palm', w: 100 },
      { x: 810, y: 3220, type: 'bunker', w: 120 },
      { x: 370, y: 2720, type: 'palm', w: 90 },
      { x: 870, y: 2760, type: 'bunker', w: 90 },
    );
  if (s.stage === 0) {
    const rack = s.sites.find((o) => o.type === 'supply');
    // Separate stream. Moving the landing must not reroll later enemies or loot.
    const layout = stream(`${s.seed}:landing`);
    const [dx, dy, mx] = pick(layout, [
      [130, -130, 70],
      [-125, -115, 160],
      [145, -42, -35],
      [-130, -48, 85],
    ]);
    Object.assign(rack, { x: s.spawn.x + dx, y: s.spawn.y + dy });
    drop(s, 'bomb', s.spawn.x - Math.sign(dx) * 120, s.spawn.y - (dy < -80 ? 50 : 130));
    drop(s, 'magnet', s.spawn.x + mx, s.spawn.y - 340);
    const clear = [rack, s.spawn, ...s.drops];
    for (const o of s.sites) {
      if (o === rack || !clear.some((p) => dist(p, o) < 150)) continue;
      // Beach has no solid props. Keep a free interaction radius around the landing.
      for (let i = 0; i < 48; i++) {
        const p = { x: 800 + random(layout) * 600, y: 1700 + random(layout) * 800 };
        if (s.sites.every((other) => other === o || dist(other, p) >= 155)) {
          Object.assign(o, p);
          break;
        }
      }
    }
    s.props = s.props.filter((p) => clear.every((o) => dist(p, o) >= 105));
  } else {
    if (s.stage === 1) prepareRail(s);
    if (s.stage === 2) {
      s.harbor = { progress: 0, secured: false };
      s.props = s.props.filter(o => Math.abs(o.x - 2400) > 490 && dist(o, DOCK) > 320);
      // Random chests must never compete with a beacon or a cache for the same tap.
      for (const o of s.sites) {
        if (!['chest', 'parts', 'risk'].includes(o.type)) continue;
        if (dist(o, DOCK) < 290 || dist(o, s.sites[0]) < 340) {
          for (let y = 420; y < 3100; y += 180) {
            if (s.sites.every(other => other === o || dist(other, { x: 1310, y }) > 155) &&
                passable(s, 1310, y, 70)) {
              Object.assign(o, { x: 1310, y });
              break;
            }
          }
        }
      }
    }
    drop(s, 'bomb', s.spawn.x - 90, 2940);
    drop(s, 'magnet', s.spawn.x + 210, 2690);
  }
  // Last of all: the landing above moves any site that stands close to a drop.
  if (s.relief === s.stage) {
    drop(s, 'heal', 2330, 960);
    s.drops.at(-1).expires = Infinity;
    emit(s, 'notice', { text: '보스 호출기 옆에 구급 상자를 떨어뜨려 뒀어요' });
  }
}
