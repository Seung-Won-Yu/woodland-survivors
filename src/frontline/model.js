// The rules of a run. Screens, tests and tools import from here; rules/ is how it works inside.
// Each file of rules/ may use the ones listed above it, never the ones below.
import { GRADES, HEROES, SKIES, VERSION } from './data.js';
import { clamp, clause, dist, emit, fx, hash, weapon } from './rules/core.js';
import { bonuses, has, RAM } from './rules/stats.js';
import { buildStage, move, skies } from './rules/world.js';
import { damage } from './rules/combat.js';
import { bulletStep, captureStep, gunStep } from './rules/guns.js';
import { railField } from './rules/rail.js';
import { bossStep } from './rules/boss.js';
import { crowdStep, duelling, enemyStep, lineStep, markPatrol, rejoin, surgeStep, trackMark } from './rules/foes.js';
import { hazardStep } from './rules/hazards.js';
import { openLevel, takeRisk } from './rules/choices.js';
import { dockReward, dropStep, taskStep } from './rules/field.js';
export { clamp, dist, emit, finish, fx, hash, random, segmentDistance, sky, weapon, xpNeeded } from './rules/core.js';
export { bonuses, droneAt, edge, stats } from './rules/stats.js';
export {
  buildStage, DOCK, railPreference, railVent, skies, spawnEnemy, SPECIALIST, TOWERS, YARD,
} from './rules/world.js';
export { gainXp, grantRelic, redeemHarborPass, relicRoll, unpack } from './rules/relics.js';
export { damage, RUSH, TURN } from './rules/combat.js';
export { summonBoss } from './rules/boss.js';
export { lineLeft } from './rules/foes.js';
export { inWedge } from './rules/hazards.js';
export {
  banish, choose, coastPlan, forgeOffers, levelOffers, openLevel, reroll, tacticLevels, takeRisk,
} from './rules/choices.js';
export { action, collectDrop, interact, nearby, RECOVERY, startResidual, supplyWeapons } from './rules/field.js';

// Two sorties in a row that ended on the same front, on the grades people learn on.
const slump = (recent = [], level) => {
  const [a, b] = recent.filter((r) => !r.daily);
  return a && b && !a.extracted && !b.extracted && a.stage === b.stage && a.grade === level && b.grade === level && level < 2 ? a.stage : null;
};

export function createRun(seed, operator = 'hajin', profile = {}, level = 0) {
  const s = {
    version: VERSION,
    id: `${seed}:${profile.sequence || 0}`,
    seed: seed >>> 0,
    rng: hash(seed),
    status: 'playing',
    stage: 0,
    phase: 'field',
    t: 0,
    stageTime: 0,
    level: 1,
    xp: 0,
    gold: 0,
    opened: 0,
    weakBreaks: 0,
    weakHits: 0,
    parts: 0,
    partRewards: 0,
    speedUntil: 0,
    overgrowth: 0,
    player: {
      x: 2400,
      y: 3050,
      hp: 100,
      maxHp: 100,
      shield: 0,
      shieldUntil: 0,
      invincible: 0,
      dash: 0,
      dashCooldown: 0,
      dir: 0,
      moving: false,
    },
    operator,
    grade: level,
    weapons: [weapon(HEROES[operator].gun)],
    doctrines: {},
    tactics: [],
    clauses: level === GRADES.length - 1 ? [...(profile.clauses || [])] : [],
    relief: slump(profile.recent, level),
    skies: skies(profile.sequence),
    relics: {},
    risks: [],
    fusion: null,
    forgeToken: false,
    forged: false,
    capture: null,
    capturesUsed: [],
    captureTask: null,
    charge: 0,
    rerolls: profile.research?.includes('supply_control') ? 3 : 2,
    banishes: 1,
    excluded: [],
    pendingLevels: 0,
    offerSequence: 0,
    offers: [],
    overlay: null,
    events: [],
    effects: [],
    enemies: [],
    projectiles: [],
    hazards: [],
    drops: [],
    sites: [],
    props: [],
    spawnBudget: 0,
    enemySequence: 0,
    shotSequence: 0,
    nextElite: 30,
    nextDrop: 0,
    view: { width: 1100, height: 700 },
    research: profile.research || [],
    reserved: profile.reserved || null,
    unlocks: profile.unlocks || [],
    usedWeapons: [HEROES[operator].gun],
    counts: {
      kills: [0, 0, 0],
      elites: [0, 0, 0],
      bosses: [],
      score: 0,
      xpCreated: 0,
      xpCollected: 0,
      relics: 0,
      weakHits: 0,
      procKills: 0,
      damage: {},
      maxHorde: 0,
    },
    warning: 0,
    threat: 0,
    firstClear: !profile.wins,
    settled: false,
  };
  if (clause(s, 'sky')) s.skies = s.skies.map((x, i) => x || Object.keys(SKIES)[hash(`${seed}:clause:${i}`) % Object.keys(SKIES).length]);
  if (clause(s, 'fixed')) s.rerolls = 0;
  for (const id of profile.risks || []) takeRisk(s, id);
  buildStage(s);
  emit(s, 'stage');
  return s;
}

function ramThrough(s, p, b) {
  for (const e of s.enemies) {
    if (e.hp <= 0 || e.ramUntil > s.t || dist(e, p) > e.r + RAM.reach) continue;
    e.ramUntil = s.t + 0.5;
    const away = Math.atan2(e.y - p.y, e.x - p.x);
    if (!e.elite && !e.relay) move(s, e, Math.cos(away) * RAM.shove, Math.sin(away) * RAM.shove, e.r);
    damage(s, e, RAM.damage * b.damage, 'ram');
    fx(s, 'hit', e.x, e.y - 15, { angle: away, source: 'S', life: 0.16, maxLife: 0.16 });
  }
}

// The player's own step: walking, the ram of a dash and every timer that hangs on the body.
function walk(s, dt, input, b) {
  const p = s.player,
    ix = input.x || 0,
    iy = input.y || 0,
    len = Math.hypot(ix, iy),
    speed = b.move * (p.dash > 0 ? 3.5 : 1);
  p.moving = len > 0.05;
  if (p.moving) {
    p.moveAngle = Math.atan2(iy, ix);
    move(s, p, (ix / Math.max(1, len)) * speed * dt, (iy / Math.max(1, len)) * speed * dt);
  }
  p.still = p.moving ? 0 : (p.still || 0) + dt;
  p.running = p.moving ? (p.running || 0) + dt : 0;
  if (p.dash > 0 && has(s, 'ram')) ramThrough(s, p, b);
  p.dash = Math.max(0, p.dash - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.invincible = Math.max(0, p.invincible - dt);
  if (s.t > p.shieldUntil) p.shield = 0;
}

// Everything spent leaves the lists at the end of the tick, never during it.
function sweep(s, dt) {
  s.projectiles = s.projectiles.filter((x) => x.life > 0);
  if (s.pelletHits) {
    const groups = new Set(s.projectiles.map((p) => String(p.volley)));
    for (const key of Object.keys(s.pelletHits)) if (!groups.has(key.split(':')[0])) delete s.pelletHits[key];
  }
  s.hazards = s.hazards.filter((h) => h.life > 0);
  s.enemies = s.enemies.filter((e) => e.hp > 0);
  s.drops = s.drops.filter((d) => d.expires > s.t);
  for (const e of s.effects) e.life -= dt;
  s.effects = s.effects.filter((e) => e.life > 0);
}

// One tick. The order is part of the rules: the player moves first, then the field reacts.
export function step(s, dt, input = {}, onCollected) {
  if (s.status !== 'playing') return;
  dt = clamp(dt, 0, 0.04);
  s.t += dt;
  s.stageTime += dt;
  const p = s.player,
    b = bonuses(s),
    startX = p.x,
    startY = p.y;
  walk(s, dt, input, b);
  if (s.stage === 1 && s.rail && s.phase === 'field') railField(s);
  surgeStep(s);
  if (!s.fixedDrill) {
    lineStep(s);
    crowdStep(s, dt);
    if (!duelling(s)) rejoin(s);
    markPatrol(s);
  }
  for (const e of s.enemies) if (e.marked) trackMark(s, e, p.x - startX, p.y - startY, dt);
  gunStep(s, dt);
  if (s.capture) captureStep(s, p, b, dt);
  enemyStep(s, dt);
  if (s.status !== 'playing') return;
  bossStep(s, dt);
  if (s.status !== 'playing') return;
  bulletStep(s, dt);
  hazardStep(s, dt);
  dropStep(s, dt, input, b, onCollected);
  // Whoever fell on this very tick collects nothing more.
  if (s.status !== 'playing') return;
  taskStep(s, dt);
  sweep(s, dt);
  dockReward(s);
  s.counts.maxHorde = Math.max(s.counts.maxHorde, s.enemies.length);
  if (s.pendingLevels && s.status === 'playing' && s.t >= (s.nextStop || 0)) openLevel(s);
}
