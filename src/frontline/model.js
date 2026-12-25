import { VERSION, REGIONS, RELICS, CAPTURES, QUALITY, GUNS, DOCTRINES, RISKS, MAP, LINKS, HEROES, GRADES, TACTICS, TACTIC_AT, SKIES } from './data.js';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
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
function stream(seed) {
  return { rng: hash(seed) };
}
const pick = (s, a) => a[Math.floor(random(s) * a.length)];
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
const rank = (s, id) => s.relics[id] || 0,
  // The first page of a manual counts twice, so opening one is a real alternative to feeding the gun.
  doc = (s, id) => (s.doctrines[id] ? s.doctrines[id] + 1 : 0);
// Tactics. `edge` says whether one is paying out this moment, for the rules and for the light on the HUD.
const DIG = { after: 1, rate: 1.5 },
  RUN = { after: 3, damage: 1.25 },
  COUNTER = { seconds: 4, damage: 2 },
  CLOSE = { within: 115, damage: 1.3 },
  LAST = { below: 0.4, rate: 1.6 },
  MINE = { radius: 92, fuse: 0.5, damage: 58 },
  RAM = { reach: 34, damage: 48, shove: 38 },
  HUNTER = { charge: 30 };
const has = (s, id) => !!s.tactics?.includes(id);
export function edge(s, id) {
  if (!has(s, id)) return false;
  if (id === 'dig') return s.player.still >= DIG.after;
  if (id === 'run') return s.player.running >= RUN.after;
  if (id === 'counter') return s.counterUntil > s.t;
  if (id === 'last') return s.player.hp < s.player.maxHp * LAST.below;
  if (id === 'mine' || id === 'ram') return s.player.dashCooldown <= 0;
  return id === 'barrage' ? s.charge >= 60 : true;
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
// Maru: kills within arm's reach build a plate.
const PLATE = { within: 120, gain: 6, max: 12, seconds: 5, rest: 10 };
function plate(s, e) {
  if (dist(e, s.player) > PLATE.within + e.r) return;
  s.closeKills = Math.min(HEROES.maru.steps, (s.closeKills || 0) + 1);
  if (s.closeKills < HEROES.maru.steps || s.t < (s.plateAt || 0)) return;
  s.closeKills = 0;
  s.plateAt = s.t + PLATE.rest;
  s.player.shield = Math.max(s.player.shield, Math.min(PLATE.max, s.player.shield + PLATE.gain));
  s.player.shieldUntil = Math.max(s.player.shieldUntil, s.t + PLATE.seconds);
  fx(s, 'pulse', s.player.x, s.player.y, { radius: 46, life: 0.3, maxLife: 0.3 });
}
// Two guns joined into one work share a tenth more of both. Overcharging gives one gun twice that.
const BOND = 1.1;
export const sky = (s) => s.skies?.[s.stage] || null;
const RAIN = { fire: 0.85, charge: 1.7 },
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
const ALT = {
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
const FIRE = { soldier: 0.7, armour: 0.35, trail: 4 };
const second = (w) => w.evolved && w.form === 1;
// Where drone `i` of `n` hangs. The field, the rack and the blades all read it here.
export function droneAt(s, w, i, n) {
  const a = s.t * (second(w) ? ALT.spin : 1) + (i * Math.PI * 2) / n;
  return { x: s.player.x + Math.cos(a) * 80, y: s.player.y + Math.sin(a) * 60 };
}
function bladeStep(s, w) {
  const st = stats(s, w);
  for (let i = 0; i < st.count; i++) {
    const at = droneAt(s, w, i, st.count);
    for (const e of targets(s))
      if (!(e.bladeAt > s.t) && dist(at, e) < e.r + 24) {
        e.bladeAt = s.t + 0.35;
        damage(s, e, st.damage * ALT.blade, 'blade');
        fx(s, 'hit', e.x, e.y - 15, { angle: 0, source: 'D', life: 0.14, maxLife: 0.14 });
      }
  }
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
const grade = (s) => GRADES[s.grade || 0];
export function takeRisk(s, id) {
  s.risks.push(id);
  if (id !== 'pressure') return;
  s.player.maxHp *= 0.85;
  s.player.hp = Math.min(s.player.hp, s.player.maxHp);
}
// Clauses are taken on by hand once the last grade is done. Each makes one rule harsher and pays more.
const clause = (s, id) => !!s.clauses?.includes(id);
const CLAUSE = { hunt: 0.75, armour: 1.5, pace: 1.2, hull: 1.35, pay: 0.15 };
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
  buildStage(s);
  emit(s, 'stage');
  return s;
}
// Consume only after a new run has loaded. Continuing or training never calls this.
export function redeemHarborPass(profile, s, id) {
  if (!(profile.harborPass > 0) || profile.active || s.t || s.stage || s.kit || !['F', 'R'].includes(id))
    return false;
  s.kit = id;
  s.coastPick = id;
  s.weapons = [weapon(id)];
  s.usedWeapons = [id];
  grantRelic(s, id === 'F' ? 'carbon_catalyst' : 'split_fuse');
  profile.harborPass--;
  return true;
}
// Something small packed before a sortie, paid for from the credits. One at a time, never needed.
export function unpack(s, id) {
  s.pack = id;
  if (id === 'reroll') s.rerolls++;
  if (id === 'charge') s.charge = 100;
  if (id === 'relic') grantRelic(s, relicRoll(s, 'pack'));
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
// One defended line crosses the way forward in every stage. Walking around it costs nothing;
// breaking it returns the loose XP and a little health. Coordinates follow the road to the boss.
export const LINES = [
  { x: 1545, y: 1800, garrison: 36, shields: 4, flank: 8 },
  { x: 2400, y: 2700, garrison: 40, shields: 6, flank: 10 },
  { x: 2290, y: 2690, garrison: 44, shields: 8, flank: 10 },
];
export const DOCK = { x: 2040, y: 2240, radius: 218, goal: 60 };
function dockReward(s) {
  const dock = s.harbor;
  if (!dock || dock.secured || s.phase !== 'field' || dock.progress < DOCK.goal || s.status !== 'playing')
    return;
  dock.secured = true;
  gainXp(s, 48);
  for (const d of s.drops) if (d.type === 'xp') d.magnetUntil = s.t + 2;
  const first = railPreference(s) === 'R' ? 'conduction_coil' : 'orbital_shards';
  const offers = rackRelics(s, 1, [first]);
  if (relicPool(s).some((r) => r.id === first)) offers.unshift({ kind: 'relic', id: first });
  // The attack cache raises the alarm. The field kit trades it for recovery.
  if (offers.length > 1 && s.threat < 6) offers[0].alarm = true;
  if (offers.length) open(s, 'dock', offers.slice(0, 2));
  else s.gold += 50;
}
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
function tower(s, x, y, link) {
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
function completeSiding(s, route) {
  const r = s.rail;
  if (r.route || s.phase !== 'field') return;
  r.route = route;
  r.rewardAt = s.t;
  // A detour is worthwhile even if the player skipped the coastal weapon rack.
  const matching = s.weapons.some(w => w.id === route);
  grantRelic(s, matching ? (route === 'F' ? 'carbon_catalyst' : 'split_fuse') : 'feed_link');
  for (const d of s.drops) if (d.type === 'xp') d.magnetUntil = s.t + 2;
  const xp = clamp(Math.ceil(xpNeeded(s.level) - s.xp), 48, 96);
  drop(s, 'xp', s.player.x, s.player.y, xp);
  s.counts.xpCreated += xp;
  heal(s, 12);
  fx(s, 'pulse', s.player.x, s.player.y, { radius: 240, life: 0.6, maxLife: 0.6 });
  for (const e of s.enemies) if (e.relay === 'yard') e.hp = 0;
}
function railField(s) {
  const r = s.rail, p = s.player;
  if (r.route) return;
  const point = YARD[r.passes % 2];
  if (dist(p,point) < 83 && p.moving) {
    r.passes++;
    const flame = s.weapons.find(w => w.id === 'F');
    r.charge += flame?.evolved ? 2 : 1;
    fx(s, 'fireblast', point.x, point.y, { radius: 90 });
    emit(s,'turret-impact');
    if (r.charge >= 10) return completeSiding(s,'F');
  }
  const east = Math.hypot(p.x - 2800, p.y - 2060) < 470;
  const west = Math.hypot(p.x - 1900, p.y - 2150) < 440;
  if (east && !r.armed) {
    r.armed = true;
    for (const t of TOWERS) tower(s,t.x,t.y,'yard');
  }
  if (r.armed && r.broken >= 2) return completeSiding(s,'R');
  if ((!west && !east) || s.t < r.wave) return;
  r.wave = s.t + 3.5;
  // Pursuit down the service aisle or two staggered packs on the open sidings.
  const gap = s.view.height / 2 + 35;
  for (let i = 0; i < 12 && s.enemies.length < 225; i++) {
    const x = (west ? 1900 : i < 6 ? 2650 : 2950) + ((i % 3) - 1) * 36;
    const y = p.y + (west && i >= 6 ? 1 : -1) * (gap + 38 * Math.floor(i / 3));
    if (passable(s,x,y)) {
      const enemy = spawnEnemy(s,west ? 'runner' : 'infantry',{x,y});
      enemy.speed = west ? 161 : 126;
    }
  }
}
function railBossStep(s,e,dt) {
  const r = s.rail;
  if (!r) return;
  // The train shunts across the junction and stops for each telegraphed crossing.
  if (e.warmup <= 0 && !(e.stun > s.t) && !(e.railStop > s.t)) {
    e.x += e.travel * dt * 54;
    if (Math.abs(e.x - e.homeX) >= 150) e.travel = e.x > e.homeX ? -1 : 1;
  }
  if (r.route !== 'F' || s.t < r.cooldown || dist(s.player,railVent(s)) > 72) return;
  const burning = e.burnUntil > s.t || s.hazards.some(h => h.trail && dist(h,s.player) < 65);
  r.side *= -1;
  r.cooldown = s.t + 3.6;
  if (burning) {
    s.hazards = s.hazards.filter(h => !(h.rail && ['line', 'open'].includes(h.type)));
    e.cooldown = Math.max(e.cooldown,1.3);
    s.player.shield = Math.max(s.player.shield, 8);
    s.player.shieldUntil = Math.max(s.player.shieldUntil, s.t + 2.5);
    s.counts.ignitions = (s.counts.ignitions || 0) + 1;
  }
  e.exposed = s.t + 2.2;
  e.railStop = s.t + 1.35;
  s.counts.ventHits = (s.counts.ventHits || 0) + 1;
  fx(s,'fireblast',e.x,e.y,{radius:145});
  emit(s,'turret-impact');
  damage(s,e,e.maxHp*(burning ? 0.065 : 0.033),'vent');
}
export function segmentDistance(a, b, p) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
function passable(s, x, y, r = 14) {
  return (
    x > (s.stage === 0 ? 290 : 180) + r &&
    x < MAP.width - 180 - r &&
    y > 120 + r &&
    y < MAP.height - 120 - r &&
    !s.props.some((p) => p.solid && Math.abs(p.x - x) < p.w * 0.43 + r && Math.abs(p.y - y) < p.w * 0.22 + r)
  );
}
function move(s, e, dx, dy, r = 14) {
  if (passable(s, e.x + dx, e.y, r)) e.x += dx;
  if (passable(s, e.x, e.y + dy, r)) e.y += dy;
}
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
function nextKind(s) {
  const own = SPECIALIST[s.stage];
  const roll = random(s, 'spawnRng');
  if (s.stageTime < own.after) return 'infantry';
  const crowded = () => s.enemies.filter((e) => e.kind === own.kind && !e.line && e.hp > 0).length >= own.room;
  if (roll < own.share) return crowded() ? 'infantry' : own.kind;
  return s.stage && s.stageTime > 60 && roll > 0.95 ? 'runner' : 'infantry';
}
function drop(s, type, x, y, value = 1) {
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
function quality(s, r) {
  const luck = bonuses(s).luck;
  let n = random(r) * QUALITY.reduce((a, q, i) => a + q.weight * (1 + luck / 100) ** i, 0);
  return QUALITY.findIndex((q, i) => (n -= q.weight * (1 + luck / 100) ** i) < 0);
}
function relicPool(s) {
  return RELICS.filter(
    (x) =>
      (!x.unlock || s.research.includes(x.id)) &&
      !s.excluded.includes(x.id) &&
      (x.stackCap === null || rank(s, x.id) < x.stackCap),
  );
}
export function relicRoll(s, key, minimum = 0, exclude = []) {
  const r = stream(`${s.seed}:loot:${s.stage}:${key}`),
    pool = relicPool(s).filter((x) => !exclude.includes(x.id)),
    weights = minimum ? [0, 70, 27, 3] : [75, 20, 4, 1],
    luck = bonuses(s).luck;
  const groups = QUALITY.map((q, i) =>
    pool.filter((x) => x.rarity === ['common', 'rare', 'epic', 'legendary'][i]),
  );
  let total = weights.reduce((n, w, i) => n + (groups[i].length ? w * (1 + luck / 100) ** i : 0), 0);
  if (!total) return null;
  let v = random(r) * total,
    i = 0;
  for (; i < 4; i++) if ((v -= groups[i].length ? weights[i] * (1 + luck / 100) ** i : 0) < 0) break;
  return pick(r, groups[Math.min(i, 3)])?.id;
}
export function grantRelic(s, id, origin) {
  if (!id) {
    s.gold += 50;
    return;
  }
  const def = RELICS.find((r) => r.id === id);
  if (!def || (def.stackCap !== null && rank(s, id) >= def.stackCap)) return;
  s.relics[id] = rank(s, id) + 1;
  s.counts.relics++;
  if (id === 'growth_wrench') s.wrenchAt = s.level + Math.max(5, 11 - rank(s, id));
  emit(s, 'relic', { id, origin });
  fx(s, 'reward', s.player.x, s.player.y, { life: 0.7, maxLife: 0.7, id });
}
function open(s, type, offers, extra = {}) {
  s.status = 'choice';
  s.overlay = { type, ...extra };
  s.offers = offers;
  emit(s, 'menu');
}
// The first rack anchors one upgrade slot. A third pickup cannot silently replace
// the selected pair. The other slots still roll from the full unlocked pool.
export function coastPlan(s) {
  if (s.stage !== 0 || s.forged || !s.coastPick) return null;
  const lead = s.weapons.find(w => w.id === s.coastPick);
  if (!lead) return null;
  const pair = LINKS.find(([a,b,key]) =>
    (!s.coastLink || key === s.coastLink) && [a,b].includes(lead.id) && s.weapons.some(w => w !== lead && [a,b].includes(w.id)));
  const partner = pair && s.weapons.find(w => w !== lead && pair.slice(0,2).includes(w.id));
  const next = [lead, partner].find(w => w && !w.evolved && !s.excluded.includes(w.id));
  return { lead, partner, next, pair, ready: !!partner && lead.evolved && partner.evolved };
}
// Training moves the first one up to Lv.3 and adds a third.
export const tacticLevels = (s) => [
  s.research?.includes('early_tactic') ? 3 : TACTIC_AT[0],
  TACTIC_AT[1],
  ...(s.research?.includes('third_tactic') ? [17] : []),
];
// A tactic is due once its level is reached. A run saved before 0.214 gets the ones it missed.
function tacticOffers(s) {
  const now = s.level - Math.max(0, s.pendingLevels - 1),
    held = s.tactics || [];
  // The order of the day hands one out before the first level.
  if (s.fixedDrill || held.length - (s.issued || 0) >= tacticLevels(s).filter((at) => now >= at).length) return null;
  // Its own draw, so a tactic never reshuffles the gun cards that follow. A reroll moves it on.
  const r = stream(`${s.seed}:tactic:${held.length}:${s.rerolls}`),
    pool = Object.keys(TACTICS).filter((id) => !held.includes(id));
  return Array.from({ length: 3 }, () => ({ kind: 'tactic', id: pool.splice(Math.floor(random(r) * pool.length), 1)[0] }));
}
export function levelOffers(s) {
  const tactics = tacticOffers(s);
  if (tactics) return tactics;
  const r = stream(`${s.seed}:level:${s.level - s.pendingLevels}:${s.offerSequence++}`),
    available = s.weapons.filter((w) => w.level < 10 && !s.excluded.includes(w.id)),
    guns = Object.keys(GUNS).filter(
      (id) =>
        !s.weapons.some((w) => w.id === id) &&
        !s.excluded.includes(id) &&
        (id !== 'L' || s.research.includes('laser_pool')),
    ),
    doctrines = Object.keys(DOCTRINES).filter(
      (id) =>
        !s.excluded.includes(id) &&
        (s.doctrines[id] || 0) < 5 &&
        ((!s.doctrines[id] && Object.keys(s.doctrines).length < 3) || s.doctrines[id]),
    );
  const offers = [],
    // The level this card belongs to: several can be waiting at once.
    due = s.level - Math.max(0, s.pendingLevels - 1);
  let steered = false;
  const upgrade = (w, extra = 0) => {
    const axes = ['power', 'tempo', 'coverage'],
      a = pick(r, axes),
      b = pick(
        r,
        axes.filter((x) => x !== a),
      );
    const card = { kind: 'rank', id: w.id, axes: [a, b], quality: Math.min(3, Math.max(0, quality(s, r)) + extra) };
    if (w.level === 5) card.form = pick(r, [0, 1]);
    return card;
  };
  if (available.length) {
    const priority =
      coastPlan(s)?.next ||
      (s.stage === 2 && (available.find(w => w.id === railPreference(s)) ||
        available.find(w => s.fusionPair?.includes(w.id)))) ||
      (s.stage === 1 &&
        s.rail &&
        (available.find((w) => w.id === s.rail.route) || available.find((w) => w.id === railPreference(s))));
    steered = !!priority;
    const first = upgrade(priority || pick(r, available));
    // The mark is for a gun one or two cards short of its new shape. Past that, any card is as good.
    if (priority && priority.level >= 3 && priority.level < 5) first.focus = true;
    offers.push(first);
    // The step to L6 puts both forms on the table.
    if (first.form != null) {
      first.form = 0;
      offers.push({ ...first, form: 1 });
    }
  }
  const led = offers.length > 0 && steered;
  // Lv.2 opens the second gun, Lv.8 the third for whoever still carries two.
  if ((due === 2 || (due === 8 && s.weapons.length === 2)) && s.weapons.length < 3 && guns.length)
    offers.push({ kind: 'weapon', id: pick(r, guns) });
  if (due === 2 && doctrines.length) offers.push({ kind: 'doctrine', id: pick(r, doctrines) });
  for (let attempts = 0; offers.length < 3 && attempts < 30; attempts++) {
    const n = random(r);
    let offer;
    // Leaving the main gun behind is slower, so the other card pays more on the spot.
    if (n < 0.5 && available.length) offer = upgrade(pick(r, available), led ? 1 : 0);
    else if (n < 0.7 && s.weapons.length < 3 && guns.length) offer = { kind: 'weapon', id: pick(r, guns) };
    else if (doctrines.length) offer = { kind: 'doctrine', id: pick(r, doctrines) };
    if (offer && !offers.some((x) => x.id === offer.id)) offers.push(offer);
  }
  if (offers.length < 3) offers.push({ kind: 'heal', id: 'heal' });
  return offers;
}
// Every card stops the fight. After the opening levels the stops keep a distance, and a new shape of
// a gun gets a stretch of play to itself: levels earned meanwhile wait and are dealt together.
const STOP = { from: 4, gap: 7, evolved: 9 };
export function openLevel(s) {
  if (s.pendingLevels > 0 && s.status === 'playing') open(s, 'level', levelOffers(s));
}
export function gainXp(s, value) {
  const amount = value * (1 + 0.1 * doc(s, 'learning'));
  s.xp += amount;
  s.counts.xpCollected += value;
  while (s.xp >= xpNeeded(s.level)) {
    s.xp -= xpNeeded(s.level);
    s.level++;
    s.pendingLevels++;
    emit(s, 'level');
  }
  if (s.wrenchAt && s.level >= s.wrenchAt && (s.wrenchRewards || 0) < 6) {
    s.wrenchRewards = (s.wrenchRewards || 0) + 1;
    s.wrenchAt = s.level + Math.max(5, 11 - rank(s, 'growth_wrench'));
    grantRelic(s, relicRoll(s, `wrench:${s.wrenchRewards}`));
  }
}
function heal(s, amount) {
  const actual = Math.min(s.player.maxHp - s.player.hp, amount);
  s.player.hp += actual;
  if (actual > 0) {
    fx(s, 'heal', s.player.x, s.player.y, { value: Math.round(actual) });
    emit(s, 'heal');
    if (rank(s, 'medical_generator') && s.t >= (s.medicalAt || 0)) {
      s.medicalAt = s.t + 4;
      blast(
        s,
        s.player.x,
        s.player.y,
        100,
        actual * 2 * rank(s, 'medical_generator') * bonuses(s).damage,
        'medical',
        false,
      );
    }
  }
  return actual;
}
export function collectDrop(s, d) {
  const n = (id) => rank(s, id);
  switch (d.type) {
    case 'xp':
      gainXp(s, d.value);
      emit(s, 'xp');
      if (n('pickup_drone') && s.t >= (s.pickChargeAt || 0)) {
        s.pickChargeAt = s.t + 0.5;
        s.pickCharges = (s.pickCharges || 0) + 1;
        if (s.pickCharges >= 6 && s.t >= (s.pickPulseAt || 0)) {
          s.pickCharges -= 6;
          s.pickPulseAt = s.t + 2;
          blast(
            s,
            s.player.x,
            s.player.y,
            140,
            stats(s, s.weapons[0]).damage * 0.5 * n('pickup_drone'),
            'pickup',
            false,
          );
        }
      }
      s.recycle = (s.recycle || 0) + d.value;
      if (n('recycling_belt') && s.recycle >= 50) {
        s.recycle -= 50;
        s.gold += 3 * n('recycling_belt');
      }
      break;
    case 'gold':
      s.gold += d.value * (sky(s) === 'night' ? 2 : 1);
      break;
    case 'part':
      if (s.partRewards < 8) s.parts++;
      for (const gem of s.drops)
        if (gem.type === 'xp' && dist(s.player,gem) <= 185) gem.pulled = true;
      fx(s,'salvage-ring',s.player.x,s.player.y,{radius:185,life:0.38,maxLife:0.38});
      s.speedUntil = s.t + 3;
      emit(s, 'part');
      if (s.parts >= 6 && s.partRewards < 8) {
        s.parts -= 6;
        s.partRewards++;
        grantRelic(s, relicRoll(s, `parts:${s.partRewards}`, 0, incompatibleRelics(s)), 'parts');
      } else if (s.partRewards >= 8) s.gold += 5;
      break;
    case 'magnet':
      for (const gem of s.drops) if (gem.type === 'xp') gem.magnetUntil = s.t + 3;
      emit(s, 'magnet');
      break;
    case 'bomb':
      for (const e of [...s.enemies]) damage(s, e, e.elite ? e.maxHp * 0.35 : e.maxHp, 'bomb');
      if (s.boss) damage(s, s.boss, s.boss.maxHp * 0.05, 'bomb');
      fx(s, 'bomb', s.player.x, s.player.y, { radius: 500, life: 0.7, maxLife: 0.7 });
      emit(s, 'burst');
      break;
    case 'heal':
      if (!heal(s, s.player.maxHp * 0.2)) {
        s.player.shield = Math.max(s.player.shield, s.player.maxHp * 0.05);
        s.player.shieldUntil = s.t + 10;
      }
      break;
    case 'shield':
      s.player.shield = Math.max(s.player.shield, s.player.maxHp * 0.25);
      s.player.shieldUntil = s.t + 5;
      emit(s, 'heal');
      break;
  }
}
// Pick one ordinary soldier already approaching the player. The clock is absolute:
// missing a squad or reloading an older save cannot queue a burst of extra marks.
function markPatrol(s) {
  if (s.stage !== 0 || s.phase !== 'field' || s.stageTime < 3) return;
  const wave = Math.floor((s.stageTime - 3) / 5);
  if (wave >= 18 || s.markWave === wave) return;
  const target = s.enemies.find(
    (e) =>
      e.kind === 'infantry' && !e.marked && e.hp > 0 && dist(e, s.player) >= 210 && dist(e, s.player) < 330,
  );
  if (!target) return;
  s.markWave = wave;
  target.marked = true;
  target.markUntil = s.t + 5;
}

// Measure actual travel across the target. Sliding along a wall counts, pushing into it does not.
// A short thumb lift sheds progress gradually instead of resetting the aim on every touchend.
function trackMark(s, e, dx, dy, dt) {
  if (s.phase !== 'field' || s.t >= e.markUntil) {
    e.marked = false;
    return;
  }
  if (s.operator !== 'hajin') return;
  const x = e.x - s.player.x,
    y = e.y - s.player.y;
  const side = Math.abs(x * dy - y * dx) / (Math.hypot(x, y) || 1);
  e.strafe =
    side > 0.65 * Math.hypot(dx, dy)
      ? Math.min(24, (e.strafe || 0) + side)
      : Math.max(0, (e.strafe || 0) - 100 * dt);
  if (e.strafe >= 24) e.openUntil = s.t + 0.5;
}

function creditWeakHit(s) {
  s.weakHits++;
  if (s.weakHits % 3 === 0) s.suppression = true;
}

function partDrop(s, e) {
  if (e.partDropped) return;
  e.partDropped = true;
  drop(s, s.operator === 'daon' ? 'part' : 'gold', e.x, e.y, s.operator === 'daon' ? 1 : 5);
}
function behindHull(s, e) {
  const facing = e.boss && s.stage === 0 ? (e.hullAngle ?? e.dir) : e.dir;
  const bearing = Math.atan2(s.player.y - e.y, s.player.x - e.x);
  return Math.cos(bearing - facing) < Math.cos(Math.PI * 0.6);
}
export function damage(s, e, amount, source, direct = false, depth = 0, impact = null) {
  if (e.hp <= 0 || e.turnUntil > s.t) return;
  if (e.relay && source === 'R') {
    // A split volley can earth both relays, delaying the next marked strike.
    e.chargedUntil = s.t + 2.5;
    e.cooldown = Math.max(e.cooldown, 1.25);
    amount *= 1.65;
  }
  let dealt = amount * (e.dazedUntil > s.t ? RUSH.bonus : 1),
    weak = false;
  if (GUNS[source] && has(s, 'close') && dist(s.player, e) < CLOSE.within + e.r) dealt *= CLOSE.damage;
  const overheated = s.stage === 0 && e.boss && e.recoveringUntil > s.t;
  const openCore = e.boss && s.stage === 2 && e.exposed > s.t;
  if (openCore && direct) {
    const distance = dist(s.player, e);
    if (source === 'R' && distance >= 180) dealt *= 2;
    if (source === 'F' && distance < 165) dealt *= 1.5;
  }
  if (direct && (e.elite || e.boss) && (!e.weakBroken || overheated || openCore)) {
    weak = behindHull(s, e) || (!(e.boss && s.stage === 0) && e.exposed > s.t);
    if (weak) {
      dealt *= (overheated ? 2.1 : 1.5) * (1 + 0.15 * rank(s, 'precision_scope'));
      s.counts.weakHits++;
      if (e.boss && s.stage === 1) s.counts.railWeakHits = (s.counts.railWeakHits || 0) + 1;
      if (!e.weakBroken) e.weakHp -= dealt;
      if (!e.weakBroken && e.weakHp <= 0) {
        e.weakBroken = true;
        e.stun = s.t + 0.5 * (1 + 0.05 * rank(s, 'heavy_weight'));
        if (s.operator === 'hajin') s.weakBreaks = Math.min(12, s.weakBreaks + 1);
        partDrop(s, e);
        fx(s, 'break', e.x, e.y, { radius: e.r * 2 });
        emit(s, 'elite-break');
      }
      if (s.operator === 'hajin' && s.t - e.weakLast >= 0.6) {
        e.weakLast = s.t;
        creditWeakHit(s);
      }
    }
  }
  if (direct && e.marked && s.operator === 'hajin' && e.openUntil > s.t) {
    e.marked = false;
    creditWeakHit(s);
    fx(s,'weak',e.x,e.y-20);
    emit(s,'mark-hit');
  }
  if (direct && random(s) < bonuses(s).crit) {
    dealt *= 2;
    fx(s, 'number', e.x, e.y - 45, { value: Math.round(dealt), color: '#ffe3a8' });
  }
  if (e.boss && !e.turned && e.hp - dealt <= e.maxHp * TURN.at) {
    // A fight saved past the half way mark by an older version just carries on.
    if (e.hp > e.maxHp * TURN.at) {
      dealt = e.hp - e.maxHp * TURN.at;
      turnBoss(s, e);
    } else e.turned = true;
  }
  e.hp -= dealt;
  if (source !== 'burn' && source !== 'embers') e.hit = 0.09;
  e.hitAngle = Math.atan2(e.y - s.player.y, e.x - s.player.x);
  s.counts.damage[source] = (s.counts.damage[source] || 0) + Math.min(dealt, e.hp + dealt);
  if (weak) fx(s, 'weak', e.x, e.y - 20);
  if (e.hp <= 0) {
    kill(s, e, source, depth, impact);
    return;
  }
  if (direct && rank(s, 'conduction_coil') && depth < 1)
    for (let trial = 0; trial < 1 + rank(s, 'resonance_transmitter'); trial++)
      if (
        random(s) <
        ((0.35 * rank(s, 'conduction_coil')) / (rank(s, 'conduction_coil') + 2)) *
          ({ H: 1, F: 0.35, R: 0.7, S: 0.5, D: 0.6, L: 0.3 }[source] || 0)
      ) {
        chain(s, e, amount * 0.6, 3, 'coil', depth + 1);
      }
}
function chain(s, origin, amount, count, source, depth = 1) {
  let from = origin;
  const used = new Set([origin.id]);
  for (let i = 0; i < count; i++) {
    const target = targets(s)
      .filter((e) => !used.has(e.id) && dist(from, e) < 200)
      .sort((a, b) => dist(from, a) - dist(from, b))[0];
    if (!target) break;
    used.add(target.id);
    fx(s, 'chain', from.x, from.y - 15, { tx: target.x, ty: target.y - 15, life: 0.18, maxLife: 0.18 });
    damage(s, target, amount, source, false, depth);
    from = target;
  }
}
function kill(s, e, source, depth, impact) {
  if (e.dead) return;
  e.dead = true;
  if (e.relay) {
    fx(s, 'blast', e.x, e.y, { radius: 100 });
    emit(s, 'turret-impact');
    if (e.relay === 'yard') s.rail.broken++;
    else if (s.boss) {
      const b = s.boss;
      s.counts.railBreaks = (s.counts.railBreaks || 0) + 1;
      b.exposed = b.railStop = s.t + 3;
      fx(s, 'laser', e.x, e.y, { tx: b.x, ty: b.y, life: 0.45, maxLife: 0.45 });
      const charged = e.chargedUntil > s.t;
      if (charged) s.counts.overloads = (s.counts.overloads || 0) + 1;
      damage(s, b, b.maxHp * (charged ? 0.19 : 0.08), 'blackout');
    }
    return;
  }
  s.charge = Math.min(100, s.charge + (e.boss ? 25 : e.elite ? 8 : 0.6) * (sky(s) === 'rain' ? RAIN.charge : 1));
  if (e.elite && has(s, 'hunter')) {
    s.player.dashCooldown = 0;
    s.charge = Math.min(100, s.charge + HUNTER.charge);
  }
  if (s.operator === 'maru') plate(s, e);
  if (source === 'shell') s.counts.shellKills = (s.counts.shellKills || 0) + 1;
  if (e.dazedUntil > s.t) s.counts.dazedKills = (s.counts.dazedKills || 0) + 1;
  if (e.boss) {
    s.counts.bosses.push(s.stage);
    s.counts.bossSeconds = [...(s.counts.bossSeconds || []), +(s.t - (s.bossAt ?? s.t)).toFixed(1)];
    if (s.research.includes('field_dressing')) heal(s, 25);
    if (sky(s)) s.counts.skies = [...(s.counts.skies || []), sky(s)];
    s.counts.score += Math.floor([200, 300, 500][s.stage] * (1 + 0.1 * s.threat));
    s.phase = 'clear';
    s.clearedAt = s.t;
    const exits = [[0,110],[-110,0],[110,0],[0,-110],[-90,-90],[90,90],[-90,90],[90,-90]]
      .map(([dx,dy]) => ({ x:e.x+dx, y:e.y+dy })).filter(o => passable(s,o.x,o.y));
    s.gate = exits[0] || { x:e.x, y:e.y };
    s.wreck = { ...(exits[1] || { x:e.x, y:e.y }), used:false };
    s.forgeToken = !s.forged;
    s.boss = null;
    if (s.stage === 1) {
      for (const relay of s.enemies) if (relay.relay) relay.hp = 0;
    }
    callOff(s);
    for (const d of s.drops) if (d.type === 'xp') d.magnetUntil = s.t + 3;
    s.counts.xpCreated += 60;
    drop(s, 'xp', e.x, e.y, 60);
    drop(s, 'gold', e.x + 30, e.y, REGIONS[s.stage].bossGold);
    emit(s, 'boss-defeated');
    const reward = relicRoll(s, `boss:${s.stage}`, 1, incompatibleRelics(s));
    if (s.stage === 2) {
      s.harborLoot = reward;
      s.player.invincible = Math.max(2, s.player.invincible);
    }
    grantRelic(s, reward);
  } else {
    if (e.marked && s.operator === 'daon') partDrop(s,e);
    if (e.line && s.line) s.line.progress++;
    const arr = e.elite ? 'elites' : 'kills';
    s.counts[arr][s.stage]++;
    if (s.harbor && !s.harbor.secured && s.phase === 'field' && dist(s.player, DOCK) <= DOCK.radius)
      s.harbor.progress = Math.min(DOCK.goal, s.harbor.progress + 1);
    if (source === 'embers') s.counts.emberKills = (s.counts.emberKills || 0) + 1;
    s.counts.score += Math.floor((e.elite ? 25 : 1) * (1 + 0.1 * s.threat));
    const xp = e.elite ? 12 : e.squad ? SQUAD.xp : 1;
    drop(s, 'xp', e.x, e.y, xp);
    s.counts.xpCreated += xp;
    if (e.elite) {
      if (source === 'capture') s.counts.captureElite = (s.counts.captureElite || 0) + 1;
      drop(s, 'gold', e.x + 15, e.y, 8);
      partDrop(s, e);
      if (rank(s, 'combat_bandage')) heal(s, 8 + 3 * (rank(s, 'combat_bandage') - 1));
    } else if (!e.squad && random(s, 'dropRng') < 0.35) drop(s, 'gold', e.x + 8, e.y, 1);
    if (s.t >= s.nextDrop && random(s, 'dropRng') < 0.003) {
      s.nextDrop = s.t + 15;
      const find = pick(s, ['magnet', 'magnet', 'magnet', 'bomb', 'bomb', 'bomb', 'heal', 'heal', 'heal', 'shield']);
      if (find !== 'heal' || !clause(s, 'dry')) drop(s, find, e.x, e.y);
    }
    if (depth < 2 && e.burnUntil > s.t && rank(s, 'carbon_catalyst'))
      blast(
        s,
        e.x,
        e.y,
        50 + 5 * rank(s, 'carbon_catalyst'),
        (e.lastRoot || 10) * (0.6 + 0.25 * (rank(s, 'carbon_catalyst') - 1)),
        'carbon',
        false,
        depth + 1,
      );
    if (source === 'coil' && rank(s, 'storm_relay') && depth < 2)
      chain(s, e, (e.lastRoot || 10) * 0.5, Math.min(5, rank(s, 'storm_relay')), 'relay', 2);
    if (!Object.hasOwn(GUNS, source)) s.counts.procKills++;
  }
  fx(s, 'death', e.x, e.y, {
    source,
    angle: impact && (e.x !== impact.x || e.y !== impact.y)
      ? Math.atan2(e.y - impact.y, e.x - impact.x)
      : e.hitAngle || 0,
    color: ['F', 'burn', 'embers', 'carbon', 'thermo'].includes(source) ? '#ed8b44' : '#c7bd98',
    life: 0.25,
    maxLife: 0.25,
  });
  emit(s, 'kill');
}
function targets(s) {
  return s.boss && s.boss.hp > 0
    ? [...s.enemies.filter((e) => e.hp > 0 && !e.retreatUntil), s.boss]
    : s.enemies.filter((e) => e.hp > 0);
}
function blast(s, x, y, radius, amount, source, direct = false, depth = 0, visual = {}) {
  fx(
    s,
    source === 'carbon' || source === 'thermo' ? 'fireblast' : source === 'pickup' ? 'pulse' : 'blast',
    x,
    y,
    { radius, source, ...visual, life: source === 'support' ? 0.75 : 0.35, maxLife: source === 'support' ? 0.75 : 0.35 },
  );
  const impact = { x, y };
  for (const e of targets(s))
    if (Math.hypot(e.x - x, e.y - y) < radius + e.r) damage(s, e, amount, source, direct, depth, impact);
}
// Leave a continuous path even between volleys. Overlapping coals share a damage tick.
function leaveTrail(s, w) {
  const p = s.player;
  if (!p.moving || (s.emberOrigin && dist(p, s.emberOrigin) < 38)) return;
  const st = stats(s, w);
  s.emberOrigin = { x: p.x, y: p.y };
  s.hazards.push({
    type: 'ember', trail: true, ...s.emberOrigin, radius: 44 * st.area,
    damage: st.damage * FIRE.trail, life: 2.15, tick: 0,
  });
}
function rocketImpact(s, bullet, x, y) {
  blast(s, x, y, bullet.radius, bullet.damage, 'R', true, 0, {
    evolved: bullet.evolved, volley: bullet.volley, fusion: s.fusion,
  });
  if (bullet.evolved) {
    emit(s, 'turret-impact');
    const prev = s.lastImpact;
    if (prev && prev.volley === bullet.volley) {
      if (!prev.split && Math.hypot(x - prev.x, y - prev.y) > bullet.radius * 1.5) {
        s.counts.splitVolleys = (s.counts.splitVolleys || 0) + 1;
        prev.split = true;
      }
    } else s.lastImpact = { x, y, volley: bullet.volley };
  }
}
// Fire down the fullest live lane. The regular attack may already have cleared its original target.
function suppressionShot(s, origin, root) {
  const range = 450;
  const live = targets(s).filter((e) => e.hp > 0 && dist(e, origin) < range);
  if (!live.length) return;
  let angle,
    best = 0;
  for (const enemy of live.slice(0, 32)) {
    const a = Math.atan2(enemy.y - origin.y, enemy.x - origin.x);
    const end = { x: origin.x + range * Math.cos(a), y: origin.y + range * Math.sin(a) };
    let count = 0;
    for (const e of live) if (segmentDistance(origin, end, e) < e.r + 7) count++;
    if (count > best) {
      best = count;
      angle = a;
    }
  }
  s.suppression = false;
  s.counts.suppressions = (s.counts.suppressions || 0) + 1;
  s.suppressionUntil = s.t + 0.85;
  emit(s, 'suppression');
  projectile(s, origin, angle, root * 1.5, 'suppression', { speed: 900, life: range / 900, pierce: 10 });
}

function fire(s, w) {
  const st = stats(s, w),
    all = targets(s).filter((e) => dist(e, s.player) < st.range + e.r),
    near = all.sort((a, b) => dist(a, s.player) - dist(b, s.player));
  if (!near.length) return false;
  let target = near[0];
  // Rank clusters once per volley. Prefer a second distinct group after evolution.
  const clusters =
    w.id === 'R'
      ? near
          .map((e) => ({
            e,
            count: near.reduce((n, t) => n + Number((e.x - t.x) ** 2 + (e.y - t.y) ** 2 < st.radius ** 2), 0),
          }))
          .sort((a, b) => b.count - a.count)
          .map(({ e }) => e)
      : [];
  if (clusters.length) target = clusters[0];
  if (w.id === 'F') {
    const covered = (t) =>
      near.filter(
        (e) =>
          Math.abs(
            Math.atan2(
              Math.sin(
                Math.atan2(e.y - s.player.y, e.x - s.player.x) -
                  Math.atan2(t.y - s.player.y, t.x - s.player.x),
              ),
              Math.cos(
                Math.atan2(e.y - s.player.y, e.x - s.player.x) -
                  Math.atan2(t.y - s.player.y, t.x - s.player.x),
              ),
            ),
          ) <
          st.angle / 2,
      ).length;
    target = near.slice(0, 12).reduce((best, e) => (covered(e) > covered(best) ? e : best), target);
  }
  if (s.operator === 'hajin') {
    const weak = near.find((e) => (e.elite || e.boss) && !e.weakBroken && dist(e, s.player) < 120);
    if (weak) target = weak;
  }
  const boss = s.boss;
  if (s.stage === 2 && boss?.exposed > s.t && near.includes(boss)) target = boss;
  if (s.stage === 0 && boss && near.includes(boss) &&
      (boss.recoveringUntil > s.t || (!boss.weakBroken && behindHull(s, boss)))) target = boss;
  const relays = s.stage === 1 ? near.filter((e) => e.relay) : [];
  if (s.stage === 1 && boss && near.includes(boss)) {
    // The jet keeps the train alight for the vents and spends the rest on whoever is closing in.
    const lit = w.id === 'F' && boss.burnUntil > s.t + 0.25 && near.some((e) => !e.boss && !e.relay);
    if (boss.exposed > s.t || w.id === 'R' || (w.id === 'F' && !lit)) target = boss;
  }
  if (relays.length && (w.id === 'R' || !boss || dist(relays[0], s.player) < 180)) target = relays[0];
  const angle = Math.atan2(target.y - s.player.y, target.x - s.player.x),
    origin = { x: s.player.x, y: s.player.y },
    facing = s.player.dir;
  s.player.dir = angle;
  const root = st.damage;
  if (w.id === 'F') {
    const end = { x: origin.x + Math.cos(angle) * st.range, y: origin.y + Math.sin(angle) * st.range };
    fx(s, 'flame', origin.x, origin.y, {
      angle,
      aimRange: dist(target, origin),
      radius: st.range,
      width: st.angle,
      evolved: w.evolved,
      level: w.level,
      fusion: s.fusion,
      life: Math.min(0.4, 1 / st.frequency + 0.04),
      maxLife: Math.min(0.4, 1 / st.frequency + 0.04),
    });
    for (const e of near) {
      const a = Math.atan2(e.y - origin.y, e.x - origin.x);
      if (
        Math.abs(Math.atan2(Math.sin(a - angle), Math.cos(a - angle))) <
        st.angle / 2 + e.r / (dist(e, origin) || 1)
      ) {
        e.burn = Math.max(e.burn || 0, root * (e.boss || e.elite || e.relay ? FIRE.armour : FIRE.soldier));
        e.burnUntil = s.t + 2;
        e.lastRoot = root;
        damage(s, e, root, 'F', true);
      }
    }
    emit(s, w.evolved ? 'inferno-spread' : 'inferno-jet');
  } else if (w.id === 'L') {
    const beam = (a) => {
      const end = { x: origin.x + Math.cos(a) * st.range, y: origin.y + Math.sin(a) * st.range };
      fx(s, 'laser', origin.x, origin.y, { tx: end.x, ty: end.y, life: 0.2, maxLife: 0.2 });
      for (const e of near)
        if (segmentDistance(origin, end, e) < e.r + 5 * (1 + 0.06 * w.coverage) * st.area)
          damage(s, e, root, 'L', true);
      return end;
    };
    const end = beam(angle);
    if (second(w)) {
      // The other beam looks for someone well off the first line.
      const aside = near.find((e) => Math.cos(Math.atan2(e.y - origin.y, e.x - origin.x) - angle) < 0.8);
      if (aside) beam(Math.atan2(aside.y - origin.y, aside.x - origin.x));
    }
    if (w.evolved && !w.form)
      s.hazards.push({
        type: 'beam',
        x: origin.x,
        y: origin.y,
        tx: end.x,
        ty: end.y,
        width: 10,
        damage: root * 0.25,
        life: 0.6,
        tick: 0,
      });
  } else if (w.id === 'D') {
    // Each drone takes someone of its own, and none spends a round on a man one already in the air
    // will drop. With nobody else in reach they hold fire and leave the operator facing as they were.
    const due = (e) => s.projectiles.reduce((n, p) => n + (p.claim === e.id && p.life > 0 ? p.damage : 0), 0),
      taken = [];
    for (let i = 0; i < st.count; i++) {
      const open = near.filter((e) => e.hp > due(e)),
        e = open.find((e) => !taken.includes(e)) || open[0];
      if (!e) break;
      const from = droneAt(s, w, i, st.count);
      projectile(s, from, Math.atan2(e.y - from.y, e.x - from.x), root, 'D', {
        speed: 600,
        life: 0.6,
        pierce: st.pierce,
        claim: e.id,
      });
      taken.push(e);
    }
    if (!taken.length) {
      s.player.dir = facing;
      return false;
    }
    emit(s, 'rifle-hit');
  } else {
    const volley = ++s.shotSequence;
    const aimed = [];
    for (let i = 0; i < st.count; i++) {
      let e = target;
      if (w.id === 'R') {
        if (i)
          e =
            relays.find(p => !aimed.includes(p)) ||
            clusters.find((p) => aimed.every((a) => dist(a, p) > st.radius * 1.5)) ||
            clusters.find((p) => !aimed.includes(p)) ||
            target;
        aimed.push(e);
      }
      const a =
        w.id === 'S'
          ? angle + ((i - (st.count - 1) / 2) * (0.65 + st.angle * 0.12)) / st.count
          : Math.atan2(e.y - origin.y, e.x - origin.x);
      projectile(s, origin, a, root, w.id, {
        speed: w.id === 'R' ? 310 : 760,
        life: st.range / (w.id === 'R' ? 310 : 760),
        pierce: st.pierce,
        radius: w.id === 'R' ? st.radius : 0,
        target: w.id === 'R' ? { x: e.x, y: e.y } : null,
        ...(w.id === 'R' && w.evolved ? { lockId: e.id, order: i + 1, delay: i * 0.12 } : {}),
        volley,
        fusion: s.fusion,
        evolved: w.evolved,
        level: w.level,
        form: w.form || 0,
      });
    }
    if (second(w) && w.id === 'H')
      projectile(s, origin, angle + Math.PI, root, 'H', {
        speed: 760,
        life: st.range / 760,
        pierce: st.pierce,
        volley,
        evolved: true,
        level: w.level,
      });
    emit(s, w.id === 'R' ? 'turret-volley' : w.id === 'S' ? 'shotgun-shot' : 'rifle-hit');
  }
  s.directCount = (s.directCount || 0) + 1;
  if (rank(s, 'orbital_shards') && s.directCount % 8 === 0 && s.t >= (s.shardAt || 0)) {
    s.shardAt = s.t + 1;
    chain(s, s.player, root * (0.35 + 0.15 * (rank(s, 'orbital_shards') - 1)), 2, 'shards');
  }
  if (rank(s, 'barrage_generator') && s.directCount % 12 === 0 && s.t >= (s.barrageAt || 0)) {
    s.barrageAt = s.t + 6;
    const count = 6 + rank(s, 'barrage_generator') * 2;
    for (let i = 0; i < count; i++)
      projectile(s, origin, angle + (i - (count - 1) / 2) * 0.12, root * 1.5, 'barrage', {
        speed: 600,
        life: 0.6,
        pierce: 1,
      });
    emit(s, 'burst');
  }
  if (s.suppression) suppressionShot(s,origin,root);
  if (s.fusion === 'incendiary' && w.id === 'H')
    s.hazards.push({
      type: 'ember',
      x: target.x,
      y: target.y,
      radius: 35,
      damage:
        stats(
          s,
          s.weapons.find((g) => g.id === 'F'),
        ).damage * 0.25,
      life: 0.8,
      tick: 0,
    });
  return true;
}
function projectile(s, origin, angle, damage, source, extra = {}) {
  s.projectiles.push({
    id: ++s.shotSequence,
    born: s.t,
    x: origin.x,
    y: origin.y,
    angle,
    damage,
    source,
    speed: 600,
    life: 1,
    pierce: 0,
    radius: 0,
    hits: [],
    ...extra,
  });
}
// The recovered gun follows movement. A dash spends its own cooldown to counter
// an incoming rail warning, even when the automatic volley was just fired.
function captureStep(s, p, b, dt) {
  const gun = s.capture;
  gun.cooldown -= dt;
  if (gun.cooldown > 0 && !gun.counter) return;
  const def = CAPTURES.find((x) => x.id === gun.id);
  const range = (def.range || 320) * b.area;
  const near = targets(s).filter((e) => dist(e, p) < range + e.r);
  const counter = !!gun.counter;
  gun.counter = false;
  if (!near.length && !counter) {
    gun.cooldown = 0.1;
    return;
  }
  const power = def.damage * (1 + 0.05 * (s.level - 1)) * b.damage;
  const angle = p.moving ? p.moveAngle : p.dir;
  const volley = ++s.shotSequence;
  if (def.id === 'siege_mortar') {
    const radius = def.radius * b.area;
    let target = near[0],
      best = -1;
    for (const center of near) {
      const count = near.reduce((n, e) => n + (dist(center, e) < radius + e.r), 0);
      if (count > best) {
        best = count;
        target = center;
      }
    }
    s.hazards.push({
      type: 'friendlyMortar',
      x: target.x,
      y: target.y,
      radius,
      damage: power,
      life: def.delay,
      duration: def.delay,
    });
  } else {
    const fan = def.id === 'fan_turret';
    for (let i = 0; i < def.projectiles; i++) {
      const offset = fan
        ? ((i / (def.projectiles - 1) - 0.5) * def.angle * Math.PI) / 180
        : ((i ? 1 : -1) * Math.PI) / 2;
      projectile(s, p, angle + offset, power, 'capture', {
        speed: 500,
        life: range / 500,
        pierce: fan ? 0 : 12,
        delay: !fan && i ? 0.4 : 0,
        volley,
        repeat: fan ? 0.2 : 0,
        counter,
      });
    }
  }
  gun.angle = angle;
  gun.flash = s.t + 0.23;
  if (!counter) gun.cooldown = gun.interval = def.interval / b.speed;
  emit(s, 'turret-volley');
}
// Dodging an aimed attack feeds the support call, once per dash.
function slip(s) {
  const p = s.player;
  if (p.slipped) return;
  p.slipped = true;
  s.charge = Math.min(100, s.charge + 6);
  if (has(s, 'counter')) {
    s.counterUntil = s.t + COUNTER.seconds;
    fx(s, 'pulse', p.x, p.y, { radius: 90, life: 0.4, maxLife: 0.4 });
  }
  s.counts.slips = (s.counts.slips || 0) + 1;
  fx(s, 'slip', p.x, p.y, { life: 0.75, maxLife: 0.75 });
  emit(s, 'slip');
}
// A marked area went off. `inside` says who it would catch: count the dash that just left it.
const dodged = (s, inside) => {
  const from = s.player.dashFrom;
  return !!from && s.t < from.until && inside(from) && (s.player.dash > 0 || !inside(s.player));
};
// `why` names what landed, so the debrief can say what to do about it (WOUNDS in guide.js).
function hitPlayer(s, amount, why) {
  const p = s.player;
  if (s.status !== 'playing') return;
  if (p.invincible > 0) {
    // Brushing past infantry is not a dodge.
    if (amount > 6 && p.dash > 0) slip(s);
    return;
  }
  const b = bonuses(s);
  let hit = amount * grade(s).hurt * (1 - (0.6 * b.armor) / (b.armor + 30)) * (s.risks.includes('glass') ? 1.2 : 1);
  const absorbed = Math.min(hit, p.shield);
  p.shield -= absorbed;
  hit -= absorbed;
  const hurt = (s.counts.hurt ??= {});
  hurt[why] = (hurt[why] || 0) + Math.min(hit, p.hp);
  p.hp = Math.max(0, p.hp - hit);
  p.invincible = 0.45;
  p.running = 0;
  if (s.captureTask) s.captureTask.progress = Math.max(0, s.captureTask.progress - 1);
  emit(s, 'hurt');
  fx(s, 'hurt', p.x, p.y, { life: 0.3, maxLife: 0.3 });
  if (p.hp <= 0) {
    finish(s, false);
    return;
  }
  if (p.hp < p.maxHp * 0.25 && rank(s, 'reversal_beacon') && s.reversalStage !== s.stage) {
    s.reversalStage = s.stage;
    s.slowUntil = s.t + 3;
    p.shield = Math.max(p.shield, p.maxHp * 0.2);
    p.shieldUntil = s.t + 5;
    for (const d of s.drops) if (d.type === 'xp') d.magnetUntil = s.t + 3;
    fx(s, 'pulse', p.x, p.y, { radius: 220, life: 1, maxLife: 1 });
  }
}
// Half way down every boss stops, sheds what it was doing and comes back with a second pattern.
export const TURN = { at: 0.5, seconds: 1.5 };
// Every attack the machine had in the air ends with it, or with its first shape.
function callOff(s) {
  // `done` also stops the ones this very tick is still walking through.
  for (const h of s.hazards) if (!['ember', 'beam', 'friendlyMortar'].includes(h.type) && !h.shell) h.done = true;
  s.hazards = s.hazards.filter((h) => !h.done);
  s.projectiles = s.projectiles.filter((p) => !p.enemy);
}
function turnBoss(s, e) {
  e.turned = true;
  e.turnUntil = s.t + TURN.seconds;
  e.charge = null;
  e.volley = null;
  e.windupUntil = e.recoveringUntil = e.exposed = e.stun = 0;
  e.cycle = 0;
  e.cooldown = TURN.seconds + 0.35;
  callOff(s);
  if (s.stage === 1 && s.rail?.route === 'R' && !s.enemies.some((o) => o.relay && o.hp > 0))
    for (const sign of [-1, 1]) tower(s, e.x + sign * 162, e.y + 45, 'train');
  // The shock clears a ring of infantry, so the new pattern starts on open ground.
  for (const o of s.enemies) {
    const away = Math.atan2(o.y - e.y, o.x - e.x);
    if (!o.elite && !o.relay && dist(o, e) < 260) move(s, o, Math.cos(away) * 70, Math.sin(away) * 70, o.r);
  }
  // Its plating bursts open: something to patch up with, on the player's side of the wreckage.
  const side = Math.atan2(s.player.y - e.y, s.player.x - e.x);
  if (!clause(s, 'dry')) drop(s, 'heal', e.x + Math.cos(side) * 130, e.y + Math.sin(side) * 130);
  fx(s, 'pulse', e.x, e.y, { radius: 280, life: 0.7, maxLife: 0.7 });
  emit(s, 'boss-turn');
}
export function summonBoss(s) {
  if (s.phase !== 'field') return false;
  const hp = REGIONS[s.stage].bossHp * (1 + 0.05 * s.threat) * grade(s).boss * (clause(s, 'hull') ? CLAUSE.hull : 1);
  s.boss = {
    id: `boss${s.stage}`,
    boss: true,
    kind: 'boss',
    x: clamp(s.player.x, 400, 4400),
    y: clamp(s.player.y - 280, 300, 3200),
    hp,
    maxHp: hp,
    weakHp: hp * 0.15,
    weakBroken: false,
    weakLast: -10,
    r: 70,
    dir: Math.PI / 2,
    hullAngle: Math.PI / 2,
    windupUntil: 0,
    recoveringUntil: 0,
    cooldown: 3,
    cycle: 0,
    warmup: 2,
    hit: 0,
  };
  if (s.stage === 1 && s.rail) {
    const b = s.boss;
    if (dist(s.player, { x: 2400, y: 900 }) < 95) {
      b.x = 2400;
      b.y = 620;
    }
    b.homeX = b.x;
    b.travel = 1;
    b.cooldown = 1.4;
    for (const e of s.enemies) if (e.relay) e.hp = 0;
    if (s.rail.route === 'R') for (const sign of [-1, 1]) tower(s, b.x + sign * 162, b.y + 45, 'train');
  }
  if (s.stage === 2) {
    const b = s.boss;
    b.cooldown = 0.6;
    if (dist(s.player, { x: 2400, y: 900 }) < 95) Object.assign(b, { x: 2400, y: 620 });
  }
  if (s.relief === s.stage) s.boss.cooldown += 1.5;
  disperseEscorts(s);
  s.bossAt = s.t;
  s.phase = 'boss';
  emit(s, 'boss-arrival');
  return true;
}
function disperseEscorts(s) {
  // Keep nearby defenders and elites. Excess troops peel away during the intro.
  const soldiers = s.enemies
    .filter((e) => !e.elite && !e.relay)
    .sort((a, b) => dist(a, s.player) - dist(b, s.player));
  const slots = Math.max(0, 24 - (s.enemies.length - soldiers.length));
  for (const e of soldiers.slice(slots)) e.retreatUntil = s.t + 1.2;
  s.surge = null;
}
function bossStep(s, dt) {
  const e = s.boss;
  if (!e) return;
  e.hit = Math.max(0, e.hit - dt);
  const aim = Math.atan2(s.player.y - e.y, s.player.x - e.x);
  e.dir += clamp(Math.atan2(Math.sin(aim - e.dir), Math.cos(aim - e.dir)), -dt * 1.1, dt * 1.1);
  e.hullAngle ??= e.dir;
  if (s.stage === 0 && !e.charge && s.t >= (e.recoveringUntil || 0) && s.t >= (e.windupUntil || 0)) {
    e.hullAngle += clamp(
      Math.atan2(Math.sin(aim - e.hullAngle), Math.cos(aim - e.hullAngle)),
      -dt * 0.8,
      dt * 0.8,
    );
  }
  if (e.turnUntil > s.t) return;
  if (s.stage === 1) {
    railBossStep(s,e,dt);
    if (!s.boss) return;
  }
  if ((e.stun || 0) > s.t) return;
  if (e.warmup > 0) {
    e.warmup -= dt;
    return;
  }
  if (e.charge) {
    move(s, e, Math.cos(e.charge.angle) * 420 * dt, Math.sin(e.charge.angle) * 420 * dt, 60);
    e.hullAngle = e.charge.angle;
    e.charge.left -= dt;
    if (dist(e, s.player) < 75) hitPlayer(s, 24, 'ram');
    if (e.charge.left <= 0) {
      const again = e.charge.again;
      e.charge = null;
      // The second charge locks on from where the first one stopped, then the engine boils over.
      if (again) ramWarning(s, e, aim, 0.75);
      else {
        e.recoverFor = e.turned ? 3.4 : 2.5;
        e.exposed = e.recoveringUntil = s.t + e.recoverFor;
        e.cooldown = Math.max(e.cooldown, e.turned ? 2.2 : 0);
      }
    }
    return;
  }
  if (e.volley && s.t >= e.volley) {
    e.volley = null;
    fan(s, e, 6);
  }
  e.cooldown -= dt;
  if (e.cooldown > 0) return;
  e.cycle++;
  e.cooldown = e.weakBroken ? 3.6 : 2.6;
  if (s.stage === 0) {
    if (e.turned && e.cycle % 3 === 2) shelling(s, e);
    else if (e.cycle % 3 === (e.turned ? 1 : 0)) ramWarning(s, e, e.hullAngle, 1.1, e.turned);
    else {
      fan(s, e, e.weakBroken && !e.turned ? 3 : 5);
      if (e.turned) e.volley = s.t + 0.5;
    }
  }
  if (s.stage === 1 && e.turned && e.cycle % 2) rollingBarrage(s, e);
  else if (s.stage === 1) {
    const vertical = e.cycle % 2 === 0;
    e.railStop = s.t + 1.15;
    const lines = e.weakBroken && !e.turned ? [0] : [-140, 0, 140];
    for (const offset of lines)
      s.hazards.push({
        type: 'line',
        rail: true,
        center: offset === 0,
        triple: lines.length === 3,
        x: vertical ? s.player.x + offset : 180,
        y: vertical ? 120 : s.player.y + offset,
        tx: vertical ? s.player.x + offset : MAP.width - 180,
        ty: vertical ? MAP.height - 120 : s.player.y + offset,
        width: 36,
        life: 1.15,
        damage: 14,
      });
    e.exposed = Math.max(e.exposed || 0, s.t + 2.25);
    emit(s, 'boss-warning');
  }
  if (s.stage === 2) harborSalvo(s, e);
}
// Phase one spreads five rounds. Phase two sends a second row through the gaps of the first.
function fan(s, e, count) {
  for (let i = 0; i < count; i++)
    projectile(s, e, e.dir + (i - (count - 1) / 2) * 0.28, 8, 'enemy', { enemy: true, speed: 150, life: 4, r: 6 });
  emit(s, 'warning');
}
function ramWarning(s, e, angle, windup, again = false) {
  e.windupUntil = s.t + windup;
  e.hullAngle = angle;
  s.hazards.push({
    type: 'charge',
    x: e.x,
    y: e.y,
    tx: e.x + Math.cos(angle) * 450,
    ty: e.y + Math.sin(angle) * 450,
    width: 180,
    life: windup,
    boss: e.id,
    angle,
    again,
  });
  emit(s, 'boss-warning');
}
// Five shells walk around the spot the player stood on. Leaving early is safe in any direction.
function shelling(s, e) {
  const p = s.player,
    start = Math.atan2(p.y - e.y, p.x - e.x);
  for (let i = 0; i < 5; i++) {
    const a = start + (i * Math.PI) / 2,
      r = i ? 118 : 0,
      life = 1.15 + i * 0.16;
    s.hazards.push({ type: 'mortar', x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, radius: 58, life, duration: life, damage: 12 });
  }
  emit(s, 'boss-warning');
}
// The train shells five broad lanes in turn and leaves one of them alone, marked in the friendly colour.
const LANE = { step: 124, width: 96, first: 1.35, beat: 0.18 };
function rollingBarrage(s, e) {
  const p = s.player,
    upright = e.cycle % 4 === 1,
    gap = random(s) < 0.5 ? -1 : 1,
    at = (offset) =>
      upright
        ? { x: p.x + offset, y: 120, tx: p.x + offset, ty: MAP.height - 120 }
        : { x: 180, y: p.y + offset, tx: MAP.width - 180, ty: p.y + offset };
  let turn = 0;
  // From the far side towards the open lane, so running ahead of the fire is the answer.
  for (const n of [-2 * gap, -gap, 0, 2 * gap]) {
    const life = LANE.first + turn++ * LANE.beat;
    s.hazards.push({ type: 'line', rail: true, lane: true, ...at(n * LANE.step), width: LANE.width, life, duration: life, damage: 16 });
  }
  const last = LANE.first + 3 * LANE.beat;
  s.hazards.push({ type: 'open', rail: true, ...at(gap * LANE.step), width: LANE.step - 32, life: last, duration: last, side: gap });
  e.railStop = s.t + last;
  e.exposed = Math.max(e.exposed || 0, s.t + last + 1.6);
  e.cooldown = 3.6;
  emit(s, 'boss-warning');
}
// Tide bands use the player's centre. An identical pair of radii drives the warning and hit test.
export function inWedge(h, o) {
  if (h.gap == null) return false;
  const off = Math.atan2(o.y - h.y, o.x - h.x) - h.gap;
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < h.half;
}
function harborSalvo(s, e) {
  const final = e.turned || e.hp <= e.maxHp / 2;
  e.cooldown = final ? 2.85 : 3.45;
  const life = final ? 1.15 : 1.4;
  if (e.turned && e.cycle % 4 === 0) {
    // The whole basin floods but for one wedge, a step to either side of where the player stands.
    const bearing = Math.atan2(s.player.y - e.y, s.player.x - e.x);
    s.hazards.push({
      type: 'tide',
      harbor: true,
      x: e.x,
      y: e.y,
      inner: 0,
      radius: 440,
      gap: bearing + (random(s) < 0.5 ? -1 : 1) * 0.95,
      half: 0.44,
      life: 1.75,
      duration: 1.75,
      damage: 20,
    });
    e.cooldown = 3.5;
  } else if (e.cycle % 2) {
    const outside = e.cycle % 4 === 3;
    s.hazards.push({
      type: 'tide',
      harbor: true,
      x: e.x,
      y: e.y,
      inner: outside ? 165 : 0,
      radius: outside ? 420 : 178,
      life,
      duration: life,
      damage: 18,
    });
  } else {
    // Lock at warning time. During phase two a second circle closes the retreat path.
    const p = s.player;
    for (const side of final && !e.weakBroken ? [0, -1, 1] : final ? [0, 1] : [0]) {
      const angle = Math.atan2(p.y - e.y, p.x - e.x) + side * 0.85,
        r = dist(p, e);
      s.hazards.push({
        type: 'mortar',
        harbor: true,
        x: e.x + r * Math.cos(angle),
        y: e.y + r * Math.sin(angle),
        radius: 65,
        life,
        duration: life,
        damage: 15,
      });
    }
  }
  emit(s, 'boss-warning');
}
export const RECOVERY = { radius: 80, seconds: 6 };
export function nearby(s) {
  const all = s.sites.filter((o) => !o.used && (o.type !== 'beacon' || s.phase === 'field'));
  if (s.gate) all.push({ type: 'gate', ...s.gate });
  if (s.wreck && !s.captureTask && !s.wreck.used) all.push({ type: 'wreck', ...s.wreck });
  return (
    all.filter((o) => dist(o, s.player) < 95).sort((a, b) => dist(a, s.player) - dist(b, s.player))[0] || null
  );
}
function twoRelics(s, key, min = 0) {
  const first = relicRoll(s, key, min),
    second = relicRoll(s, key + ':2', min, first ? [first] : []);
  return [first, second].filter(Boolean).map((id) => ({ kind: 'relic', id }));
}
export function supplyWeapons(s) {
  if (s.weapons.length >= 3) return [];
  const owns = (id) => s.weapons.some((w) => w.id === id);
  const free = (id) => !owns(id) && !s.excluded.includes(id);
  if (s.kit && s.stage === 0 && free('H')) return ['H', ...['F', 'R'].filter(free)];
  const close = ['F', 'S'].filter(free),
    far = ['R', 'H', 'D'].filter(free);
  const pairs = close.flatMap((a) => far.map((b) => [a, b]));
  const linked = pairs.filter((pair) =>
    LINKS.some(([a, b]) => (owns(a) && pair.includes(b)) || (owns(b) && pair.includes(a))),
  );
  const pool = linked.length ? linked : pairs;
  return pool.length
    ? pool[hash(`${s.seed}:supply:${s.stage}`) % pool.length]
    : [...close, ...far].slice(0, 2);
}
function incompatibleRelics(s) {
  const exclude = [];
  // A choice should work with the current loadout even if the other two cards are skipped.
  const owns = (id) => s.weapons.some((w) => w.id === id);

  if (!owns('F')) exclude.push('carbon_catalyst');
  if (!owns('R')) exclude.push('split_fuse');
  if (!owns('F') || !owns('R')) exclude.push('thermobaric_heart');
  if (!rank(s, 'conduction_coil')) exclude.push('storm_relay', 'resonance_transmitter');
  if (!s.capture) exclude.push('capture_lens');
  return exclude;
}
function rackRelics(s, minimum = 0, blocked = []) {
  const exclude = [...blocked, ...incompatibleRelics(s)];
  const first = relicRoll(s, minimum ? 'dock' : 'first', minimum, exclude);
  const second = relicRoll(s, minimum ? 'dock:2' : 'first:2', minimum, [...exclude, first]);
  return [first, second].filter(Boolean).map((id) => ({ kind: 'relic', id }));
}
export function interact(s) {
  if (s.status !== 'playing') return false;
  const o = nearby(s);
  if (!o) return false;
  switch (o.type) {
    case 'beacon':
      return summonBoss(s);
    case 'gate':
      open(s, 'gate', [
        ...(s.stage < 2 ? [{ kind: 'advance', id: 'advance' }] : []),
        { kind: 'extract', id: 'extract' },
        { kind: 'stay', id: 'stay' },
      ]);
      break;
    case 'wreck':
      open(s, 'wreck', [
        ...(s.capture?.id === CAPTURES[s.stage].id ? [] : [{ kind: 'capture', id: CAPTURES[s.stage].id }]),
        { kind: 'salvage', id: 'salvage' },
      ]);
      break;
    case 'supply': {
      const offers = supplyWeapons(s).map((id) => ({ kind: 'weapon', id }));
      const reserved = s.stage === 0 && !s.reservationUsed && s.reserved && s.research.includes(s.reserved);
      for (const relic of rackRelics(s)) {
        if (offers.length >= (reserved ? 2 : 3)) break;
        offers.push(relic);
      }
      if (offers.length < (reserved ? 2 : 3)) offers.push({ kind: 'heal', id: 'heal' });
      if (reserved) offers.push({ kind: 'capture-supply', id: s.reserved });
      open(s, 'supply', offers, { site: o.id });
      break;
    }
    case 'chest': {
      const price = 20 + 8 * s.opened + 2 * s.opened * s.opened;
      if (s.gold < price) {
        emit(s, 'notice', { text: `군수 상자 · ${price} G 필요` });
        return false;
      }
      s.gold -= price;
      s.counts.goldSpent = (s.counts.goldSpent || 0) + price;
      s.opened++;
      o.used = true;
      const id = relicRoll(s, o.id);
      grantRelic(s, id);
      if (id) open(s, 'loot', [{ kind: 'received', id }]);
      break;
    }
    case 'parts':
      o.used = true;
      partDrop(s, o);
      break;
    case 'forge':
      if (!s.forgeToken || s.forged) {
        emit(s, 'notice', { text: '첫 보스 격파 후 개조권 획득' });
        return false;
      }
      open(s, 'forge', forgeOffers(s));
      break;
    case 'risk': {
      const risk = RISKS.find((x) => x.id === o.risk);
      open(
        s,
        'risk',
        [
          { kind: 'risk', id: risk.id },
          { kind: 'decline', id: 'decline' },
        ],
        { site: o.id },
      );
      break;
    }
    case 'event':
      o.used = true;
      s.threat = Math.min(6, s.threat + 1);
      for (let i = 0; i < 3; i++) spawnEnemy(s, 'elite');
      s.eventGoal = { start: s.counts.elites[s.stage], need: 3, key: o.id };
      emit(s, 'notice', { text: '증원 요청 · 정예 3명 처치 / 희귀 이상 전리품' });
      break;
    case 'vendor': {
      open(
        s,
        'vendor',
        twoRelics(s, o.id).map((x) => ({
          ...x,
          price: [35, 70, 140, 280][
            ['common', 'rare', 'epic', 'legendary'].indexOf(RELICS.find((r) => r.id === x.id).rarity)
          ],
        })),
        { site: o.id },
      );
      break;
    }
  }
  return true;
}
export function forgeOffers(s) {
  const evolved = s.weapons.filter((w) => w.evolved),
    offers = [];
  for (const [a, b, id] of LINKS)
    if (evolved.some((w) => w.id === a) && evolved.some((w) => w.id === b))
      offers.push({ kind: 'fusion', id, pair: [a, b] });
  if (s.coastLink) offers.sort((a,b) => Number(b.id === s.coastLink) - Number(a.id === s.coastLink));
  const pending = coastPlan(s)?.next;
  if (pending && !s.coastTuned && s.forgeToken)
    for (const form of pending.level === 5 ? [0, 1] : [0]) offers.push({ kind: 'tune', id: pending.id, form });
  for (const w of evolved) offers.push({ kind: 'overcharge', id: w.id });
  offers.push({ kind: 'emergency', id: 'emergency' });
  return offers;
}
export function choose(s, index) {
  if (s.status !== 'choice') return false;
  const c = s.offers[index];
  if (!c) return false;
  const overlay = s.overlay;
  if (c.price && s.gold < c.price) return false;
  if (c.price) {
    s.gold -= c.price;
    s.counts.goldSpent = (s.counts.goldSpent || 0) + c.price;
  }
  if (c.kind === 'rank') {
    const w = s.weapons.find((w) => w.id === c.id);
    if (!w || w.level >= 10) return false;
    w.level++;
    for (const axis of c.axes) w[axis] += QUALITY[c.quality].points;
    if (w.level === 6) evolve(s, w, c.form);
  }
  if (c.kind === 'weapon') {
    if (s.weapons.length >= 3 || s.weapons.some((w) => w.id === c.id)) return false;
    s.weapons.push(weapon(c.id));
    if (s.stage === 0 && overlay.type === 'supply' && !s.coastLink) {
      // The pass already committed a lead. The free rack chooses its partner.
      s.coastPick = s.kit || c.id;
      s.coastLink = coastPlan(s)?.pair?.[2];
    }
    if (!s.usedWeapons.includes(c.id)) s.usedWeapons.push(c.id);
    emit(s, 'weapon', { id: c.id });
  }
  if (c.kind === 'tactic') {
    s.tactics = [...(s.tactics || []), c.id];
    emit(s, 'tactic', { id: c.id });
  }
  if (c.kind === 'doctrine') {
    s.doctrines[c.id] = (s.doctrines[c.id] || 0) + 1;
    if (c.id === 'armor') {
      s.player.maxHp += 4;
      s.player.hp += 4;
    }
    emit(s, 'choose');
  }
  if (c.kind === 'heal') {
    s.player.maxHp += 4;
    heal(s, 12);
    if (
      s.weapons.every((w) => w.level >= 10) &&
      Object.values(s.doctrines).length === 3 &&
      Object.values(s.doctrines).every((v) => v === 5)
    )
      s.overgrowth++;
  }
  if (c.kind === 'relic') {
    if (overlay.type === 'dock') {
      if (c.alarm) s.threat = Math.min(6, s.threat + 1);
      else heal(s, 32);
    }
    grantRelic(s, c.id);
  }
  if (c.kind === 'risk') {
    takeRisk(s, c.id);
    emit(s, 'notice', { text: RISKS.find(r => r.id === c.id).name + ' · 위험 거래 적용' });
  }
  if (c.kind === 'tune') {
    const w = coastPlan(s)?.next;
    if (!s.forgeToken || s.coastTuned || overlay.type !== 'forge' || !w || w.id !== c.id) return false;
    s.coastTuned = true;
    w.power++;
    w.tempo++;
    if (++w.level === 6) evolve(s, w, c.form);
    // Keep the voucher and immediately surface the newly available combinations.
    open(s, 'forge', forgeOffers(s));
    return true;
  }
  if (c.kind === 'fusion') {
    s.fusion = c.id;
    s.fusionPair = c.pair;
    s.forged = true;
    s.forgeToken = false;
    if (s.stage === 0 && s.gate) s.surge = { start: s.t, wave: 0, fusion: true };
    emit(s, 'forge-union');
  }
  if (c.kind === 'overcharge') {
    s.weapons.find((w) => w.id === c.id).overcharged = true;
    s.forged = true;
    s.forgeToken = false;
    emit(s, 'forge-evolve');
  }
  if (c.kind === 'emergency') {
    s.forged = true;
    s.forgeToken = false;
    heal(s, s.player.maxHp * 0.3);
    open(s, 'emergency', twoRelics(s, 'emergency', 1));
    return true;
  }
  if (overlay.type === 'wreck' && (!s.wreck || s.wreck.used || s.captureTask)) return false;
  if (c.kind === 'salvage') {
    s.wreck.used = true;
    heal(s, s.player.maxHp * 0.3);
    const w = s.weapons[0];
    if (w.level < 10) {
      w.level++;
      w.power++;
      w.tempo++;
      if (w.level === 6) evolve(s, w);
    } else s.gold += 40;
    emit(s, 'choose');
  }
  if (c.kind === 'capture') {
    if (s.threat >= 6) return false;
    s.captureTask = { id: c.id, x: s.wreck.x, y: s.wreck.y, progress: 0, left: 20 };
    s.surge = null;
    s.threat++;
  }
  if (c.kind === 'capture-supply') {
    equipCapture(s, c.id);
  }
  if (overlay.type === 'supply' && s.stage === 0) s.reservationUsed = true;
  if (c.kind === 'advance') {
    s.stage++;
    buildStage(s);
    heal(s, s.player.maxHp * 0.15);
    emit(s, 'stage');
  }
  if (c.kind === 'extract') {
    finish(s, true);
    return true;
  }
  if (overlay.site && c.kind !== 'decline') s.sites.find((o) => o.id === overlay.site).used = true;
  // A tactic comes on top of the level's own card, so taking one never delays a gun.
  if (overlay.type === 'level' && c.kind !== 'tactic') s.pendingLevels = Math.max(0, s.pendingLevels - 1);
  s.status = 'playing';
  s.overlay = null;
  s.offers = [];
  // Cards that were dealt together are read together. A gun that just changed is played first.
  if (s.pendingLevels && c.form == null) openLevel(s);
  else if (overlay.type === 'level' && s.level >= STOP.from) s.nextStop = s.t + (c.form == null ? STOP.gap : STOP.evolved);
  return true;
}
function equipCapture(s, id) {
  s.capture = { id, cooldown: 0, equippedAt: s.t };
  if (!s.capturesUsed.includes(id)) s.capturesUsed.push(id);
  emit(s, 'capture', { id });
}
export function reroll(s) {
  if (s.overlay?.type !== 'level' || !s.rerolls) return false;
  s.rerolls--;
  s.offers = levelOffers(s);
  return true;
}
export function banish(s, index) {
  if (s.overlay?.type !== 'level' || !s.banishes) return false;
  const c = s.offers[index];
  if (!c || (c.kind !== 'weapon' && c.kind !== 'doctrine') || s.doctrines[c.id]) return false;
  s.banishes--;
  s.excluded.push(c.id);
  s.offers = levelOffers(s);
  return true;
}
export function action(s, id) {
  if (id === 'pause' && s.status === 'playing') {
    s.status = 'paused';
    return true;
  }
  if (id === 'resume' && s.status === 'paused') {
    s.status = 'playing';
    return true;
  }
  if (s.status !== 'playing') return false;
  if (id === 'interact') return interact(s);
  if (id === 'forge' && s.forgeToken && !s.forged) {
    open(s, 'forge', forgeOffers(s));
    return true;
  }
  if (id === 'dash' && s.player.dashCooldown <= 0) {
    s.player.dash = 0.16;
    s.player.slipped = false;
    // Marks stay up for 1.0 to 1.4 seconds, so an early dash out of one still counts.
    s.player.dashFrom = { x: s.player.x, y: s.player.y, until: s.t + 1.2 };
    s.player.invincible = Math.max(0.2, s.player.invincible);
    if (s.capture?.id === 'fan_turret') s.capture.counter = true;
    s.player.dashCooldown = 2;
    if (has(s, 'mine'))
      s.hazards.push({
        type: 'friendlyMortar',
        source: 'mine',
        x: s.player.x,
        y: s.player.y,
        radius: MINE.radius,
        life: MINE.fuse,
        duration: MINE.fuse,
        damage: MINE.damage * bonuses(s).damage,
      });
    emit(s, 'whoosh');
    return true;
  }
  if (id === 'support' && s.charge >= 60) {
    s.charge -= 60;
    const { x, y } = s.player,
      damage = stats(s, s.weapons[0]).damage * 5;
    blast(s, x, y, 330, damage, 'support');
    if (has(s, 'barrage'))
      s.hazards.push({ type: 'friendlyMortar', source: 'support', x, y, radius: 280, life: 0.7, duration: 0.7, damage });
    emit(s, 'burst');
    return true;
  }
  return false;
}
// The coast opens in contact. One squad is already ashore, then another runs in from the edge
// of the screen every few seconds. A squad man falls to one round, hits for half and is worth
// less, and squads replace part of the single walkers: auto-aim would otherwise be busy with a
// squad while soldiers slip in behind it. The level curve stays where it was tuned.
const SQUAD = { every: 2.8, until: 90, early: 40, walkers: [0.4, 0.7], hp: 0.45, hit: 3, xp: 0.4 };
const squadsDue = (time) => Math.max(0, Math.ceil((time - 0.1) / SQUAD.every));
function squadStep(s, dt) {
  if (s.stage || s.phase !== 'field' || s.stageTime > SQUAD.until) return;
  // A run saved before squads existed joins the schedule instead of receiving the backlog.
  s.squads ??= squadsDue(s.stageTime - dt);
  if (s.squads >= squadsDue(s.stageTime)) return;
  const n = s.squads++;
  const late = s.stageTime > SQUAD.early;
  if (s.surge || s.line?.state === 'charge' || s.enemies.length > 260 || (late && n % 2)) return;
  const { width, height } = s.view,
    p = s.player,
    size = Math.min(14, 10 + 2 * Math.floor(n / 3)),
    turn = hash(s.seed + ':flank') + n;
  const place = (side) =>
    Array.from({ length: size }, (_, i) => {
      const file = ((i % 4) - 1.5) * 31,
        depth = 40 + 34 * Math.floor(i / 4) + (i % 2) * 9;
      if (!n) return { x: p.x + 150 + (i % 4) * 34, y: p.y - 265 - 36 * Math.floor(i / 4) - (i % 2) * 9 };
      if (side === 0) return { x: clamp(p.x, width / 2, MAP.width - width / 2) + width / 2 + depth, y: p.y + file };
      const edge = clamp(p.y, height / 2, MAP.height - height / 2);
      return { x: p.x + file, y: edge + (side === 1 ? -1 : 1) * (height / 2 + depth) };
    });
  for (let k = 0; k < 3; k++) {
    const points = place((turn + k) % 3).filter((o) => passable(s, o.x, o.y));
    if (points.length < size - 1) continue;
    for (const at of points) {
      const e = spawnEnemy(s, 'infantry', at);
      e.squad = true;
      // Harder grades toughen soldiers, not squads: one round has to stay enough.
      e.hp = e.maxHp = REGIONS[0].ordinaryHp * SQUAD.hp;
      e.speed = late ? 70 : 84;
      e.dir = Math.atan2(p.y - at.y, p.x - at.x);
    }
    return;
  }
}
function evolve(s, w, form = 0) {
  w.evolved = true;
  w.form = form;
  w.cooldown = 0;
  emit(s, 'evolve', { id: w.id, form });
  fx(s, 'evolve', s.player.x, s.player.y, { life: 0.8, maxLife: 0.8 });
  if (['F', 'R'].includes(w.id) && s.phase === 'field' && !s.surge)
    s.surge = { start: s.t, wave: 0 };
}

// The garrison is already standing at the wire when it scrolls into view. It holds until the
// player comes close, draws blood or lingers, then the whole rank charges with two flank waves.
export const LINE_SHARE = 0.85;
export function lineLeft(s) {
  const line = s.line;
  if (!line || !['hold', 'charge'].includes(line.state)) return 0;
  const total = line.sent + (2 - line.waves) * line.flank;
  return Math.max(0, Math.ceil(total * LINE_SHARE) - line.progress);
}
// Mortar shells land on whoever is under them. Drawing one onto a pack clears the pack.
const SHELL = { radius: 48, fuse: 1.15, every: 3.2, friendly: 70 };
// A shield bearer plants his feet, shows the lane, then runs it. Whoever sidesteps finds him open.
export const RUSH = { near: 90, far: 250, windup: 0.75, speed: 430, length: 250, width: 40, hit: 12, open: 1.3, bonus: 2, rest: 3.4 };
function rush(s, e, reach, angle, dt) {
  if (e.rushing) {
    const r = e.rushing,
      stride = Math.min(r.left, RUSH.speed * dt),
      x = e.x,
      y = e.y;
    move(s, e, Math.cos(r.angle) * stride, Math.sin(r.angle) * stride, 14);
    r.left -= stride;
    if (!r.landed && dist(e, s.player) < e.r + 16) {
      r.landed = true;
      hitPlayer(s, RUSH.hit, 'rush');
    }
    if (r.left <= 0 || Math.hypot(e.x - x, e.y - y) < stride * 0.3) {
      e.rushing = null;
      e.dazedUntil = s.t + RUSH.open;
      e.stun = e.dazedUntil;
      e.cooldown = RUSH.rest;
    }
    return true;
  }
  if (e.rushAt) {
    if (s.t < e.rushAt) return true;
    e.rushing = { angle: e.rushAngle, left: RUSH.length };
    e.rushAt = 0;
    emit(s, 'whoosh');
    return true;
  }
  e.cooldown -= dt;
  if (e.cooldown > 0 || reach < RUSH.near || reach > RUSH.far) return false;
  if (s.enemies.filter((o) => o.rushAt || o.rushing).length >= 2) return false;
  e.rushAt = s.t + RUSH.windup;
  e.rushAngle = e.dir = angle;
  return true;
}
function lineStep(s) {
  const line = s.line,
    p = s.player;
  if (!line || line.state === 'broken' || line.state === 'passed') return;
  if (s.phase !== 'field') {
    line.state = 'passed';
    return;
  }
  const dx = Math.abs(p.x - line.x),
    dy = Math.abs(p.y - line.y),
    reach = Math.hypot(dx, dy);
  const inView = (margin) => dx < s.view.width / 2 + margin && dy < s.view.height / 2 + margin;
  if (line.state === 'ahead') {
    if (!inView(130)) return;
    line.state = 'hold';
    const columns = 12;
    for (let i = 0; i < line.garrison; i++) {
      const row = Math.floor(i / columns),
        column = i % columns;
      const at = {
        x: line.x + (column - (columns - 1) / 2) * 46 + (row % 2 ? 18 : -5),
        y: line.y - 26 - row * 40,
      };
      if (!passable(s, at.x, at.y)) continue;
      const shield = column % 3 === 1 && row * 4 + Math.floor(column / 3) < line.shields;
      const e = spawnEnemy(s, shield ? 'shield' : 'infantry', at);
      e.line = e.hold = true;
      e.dir = Math.atan2(p.y - at.y, p.x - at.x);
      line.sent++;
    }
    return;
  }
  if (line.state === 'hold') {
    const posted = s.enemies.filter((e) => e.hold);
    if (!line.seenAt && inView(-40)) line.seenAt = s.t;
    const waited = line.seenAt && s.t - line.seenAt > 7;
    if (reach > 300 && !waited && posted.every((e) => e.hp >= e.maxHp)) return;
    line.state = 'charge';
    line.chargeAt = s.t;
    for (const e of posted) {
      e.hold = false;
      e.speed = e.kind === 'shield' ? 84 : 98;
    }
    emit(s, 'line-charge');
    return;
  }
  if (line.waves < 2 && s.t - line.chargeAt > 2.6 * (line.waves + 1)) {
    const side = (hash(s.seed + ':line' + s.stage) + line.waves) % 2 ? 1 : -1;
    line.waves++;
    const { width, height } = s.view;
    const upright = width <= height;
    for (let i = 0; i < line.flank; i++) {
      const depth = 40 + i * 19,
        lane = Math.sin(i * 2.4 + line.waves) * 62 - 30;
      const at = upright
        ? { x: p.x + side * (width / 2 + depth), y: p.y + lane }
        : { x: p.x + lane, y: p.y + side * (height / 2 + depth) };
      if (!passable(s, at.x, at.y)) continue;
      spawnEnemy(s, 'runner', at).line = true;
      line.sent++;
    }
  }
  // A few stragglers must not hold the reward back. Losing the crowd for good closes the task.
  if (line.waves === 2 && !lineLeft(s)) {
    line.state = 'broken';
    line.brokenAt = s.t;
    for (const d of s.drops) if (d.type === 'xp') d.magnetUntil = s.t + 2;
    heal(s, 12);
    fx(s, 'pulse', p.x, p.y, { radius: 280, life: 0.7, maxLife: 0.7 });
    s.counts.lines = (s.counts.lines || 0) + 1;
    emit(s, 'line-broken');
  } else if (s.t - line.chargeAt > 45) line.state = 'passed';
}

// Split packs enter from the short axis of the viewport. Never spawn on top of a
// player at the coast or through a solid prop. Fusion adds four optional waves at the open gate.
function surgeStep(s) {
  const surge = s.surge;
  if (!surge) return;
  const elapsed = s.t - surge.start;
  const valid = surge.fusion ? s.phase === 'clear' && s.gate && !s.residual && !s.captureTask :
    s.phase === 'field' && !s.gate;
  if (elapsed >= 15 || !valid || s.boss) {
    s.surge = null;
    return;
  }
  if (elapsed < surge.wave * (surge.fusion ? 2.5 : 2) || surge.wave >= (surge.fusion ? 4 : 7)) return;
  const wave = surge.wave++;
  const { width, height } = s.view;
  const horizontal = width <= height;
  const center = horizontal
    ? clamp(s.player.x, width/2, MAP.width - width/2)
    : clamp(s.player.y, height/2, MAP.height - height/2);
  const flank = (hash(s.seed + ':surge') + wave) % 2 ? 1 : -1;
  for (const sign of [flank, -flank]) {
    const pursue = sign === flank && wave % 3 !== 1;
    const count = pursue ? 9 : 12;
    const lane = (wave % 3 - 1) * 117 * sign;
    for (let i = 0; i < count && s.enemies.length < 280; i++) {
      const depth = 44 + Math.floor(i / 3) * 31;
      const offset = lane + (i % 3 - 1) * (pursue ? 43 : 30) + Math.sin(i + wave) * 10;
      // If the waterline or a wagon blocks a lane, try a parallel row, then
      // the opposite edge. Keep every fallback outside the same camera bounds.
      let pos;
      for (const side of [sign, -sign]) {
        for (const shift of [0, 128, -128, 256, -256]) {
          const gap = depth + (side === sign ? 0 : 124);
          const x = horizontal ? center + side * (width / 2 + gap) : s.player.x + offset + shift;
          const y = horizontal ? s.player.y + offset + shift : center + side * (height / 2 + gap);
          if (passable(s, x, y)) {
            pos = { x, y };
            break;
          }
        }
        if (pos) break;
      }
      if (!pos) continue;
      const e = spawnEnemy(s, pursue ? 'runner' : 'infantry', pos);
      if (!pursue) e.speed = 92;
    }
  }
}
// Soldiers left far behind on a long run hold their places in the crowd without ever being seen. A few
// a second fall in again ahead of the operator, so running is a way past a crowd and not out of the war.
const REJOIN = { every: 0.2, beyond: 480, spread: 1.1 };
const duelling = (s) => s.phase === 'boss';
function rejoin(s) {
  if (s.t < (s.rejoinAt || 0)) return;
  s.rejoinAt = s.t + REJOIN.every;
  const { width, height } = s.view,
    p = s.player,
    lost = s.enemies.find(
      (e) =>
        (Math.abs(e.x - p.x) > width * 0.65 + REJOIN.beyond || Math.abs(e.y - p.y) > height * 0.65 + REJOIN.beyond) &&
        !(e.hold || e.line || e.relay || e.marked || e.retreatUntil || e.hp <= 0 || s.residual?.targets?.includes(e.id)),
    );
  if (!lost) return;
  for (let i = 0; i < 6; i++) {
    const a = p.moving ? p.moveAngle + (random(s, 'spawnRng') * 2 - 1) * REJOIN.spread : random(s, 'spawnRng') * 2 * Math.PI,
      x = p.x + Math.cos(a) * (width * 0.65 + 100),
      y = p.y + Math.sin(a) * (height * 0.65 + 100);
    if (!passable(s, x, y)) continue;
    Object.assign(lost, { x, y, rushAt: 0, rushing: false });
    return;
  }
}
export function step(s, dt, input = {}, onCollected) {
  if (s.status !== 'playing') return;
  dt = clamp(dt, 0, 0.04);
  s.t += dt;
  s.stageTime += dt;
  const p = s.player,
    b = bonuses(s),
    ix = input.x || 0,
    iy = input.y || 0,
    len = Math.hypot(ix, iy),
    speed = b.move * (p.dash > 0 ? 3.5 : 1);
  const startX = p.x, startY = p.y;
  p.moving = len > 0.05;
  if (p.moving) {
    p.moveAngle = Math.atan2(iy, ix);
    move(s, p, (ix / Math.max(1, len)) * speed * dt, (iy / Math.max(1, len)) * speed * dt);
  }
  p.still = p.moving ? 0 : (p.still || 0) + dt;
  p.running = p.moving ? (p.running || 0) + dt : 0;
  if (p.dash > 0 && has(s, 'ram'))
    for (const e of s.enemies) {
      if (e.hp <= 0 || e.ramUntil > s.t || dist(e, p) > e.r + RAM.reach) continue;
      e.ramUntil = s.t + 0.5;
      const away = Math.atan2(e.y - p.y, e.x - p.x);
      if (!e.elite && !e.relay) move(s, e, Math.cos(away) * RAM.shove, Math.sin(away) * RAM.shove, e.r);
      damage(s, e, RAM.damage * b.damage, 'ram');
      fx(s, 'hit', e.x, e.y - 15, { angle: away, source: 'S', life: 0.16, maxLife: 0.16 });
    }
  p.dash = Math.max(0, p.dash - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.invincible = Math.max(0, p.invincible - dt);
  if (s.t > p.shieldUntil) p.shield = 0;
  if (s.stage === 1 && s.rail && s.phase === 'field') railField(s);
  surgeStep(s);
  if (!s.fixedDrill) lineStep(s);
  if (!s.fixedDrill) {
    let rate = REGIONS[s.stage].spawnRates.filter(([t]) => s.stageTime >= t).at(-1)[1] *
      (1 + 0.12 * s.threat) * grade(s).spawn * (sky(s) === 'storm' ? STORM.crowd : 1);
    if (s.phase === 'clear' && s.t - s.clearedAt < 20 && s.stageTime < REGIONS[s.stage].baseSeconds)
      rate *= 1.5;
    if (s.stageTime >= REGIONS[s.stage].baseSeconds)
      rate *= 1 + Math.min(1, (s.stageTime - REGIONS[s.stage].baseSeconds) / 120);
    squadStep(s, dt);
    if (!s.stage && s.phase === 'field' && !s.surge && s.stageTime < SQUAD.until)
      rate *= SQUAD.walkers[+(s.stageTime > SQUAD.early)];
    // Let existing escorts thin out without vanishing on screen or banking a spawn burst.
    const duel = s.phase === 'boss';
    const cap = duel ? 24 : 280;
    s.spawnBudget += (duel ? Math.min(rate, [1.6, 2.6, 2.8][s.stage]) : rate) * dt;
    while (s.spawnBudget >= 1 && s.enemies.length < cap) {
      s.spawnBudget--;
      spawnEnemy(s, nextKind(s));
    }
    if (s.enemies.length >= cap) s.spawnBudget = Math.min(1, s.spawnBudget);
    if (!duel && s.stageTime >= s.nextElite) {
      spawnEnemy(s, 'elite');
      s.nextElite += (120 * (clause(s, 'hunt') ? CLAUSE.hunt : 1)) / grade(s).elite;
    }
  }
  if (!s.fixedDrill && !duelling(s)) rejoin(s);
  if (!s.fixedDrill) markPatrol(s);
  for (const e of s.enemies) if (e.marked) trackMark(s, e, p.x - startX, p.y - startY, dt);
  for (const w of s.weapons) {
    if (w.id === 'F' && w.evolved && !w.form) leaveTrail(s, w);
    if (w.id === 'D' && second(w)) bladeStep(s, w);
    w.cooldown -= dt;
    if (w.cooldown <= 0) {
      if (fire(s, w)) w.cooldown = 1 / stats(s, w).frequency;
      else w.cooldown = 0.06;
    }
  }
  if (s.capture) captureStep(s, p, b, dt);
  const pace = (s.slowUntil > s.t ? 0.4 : 1) * (sky(s) === 'storm' ? STORM.pace : 1);
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    e.hit = Math.max(0, e.hit - dt);
    if (e.relay) {
      if (e.burnUntil > s.t) damage(s, e, e.burn * dt, 'burn');
      if (e.hp <= 0) continue;
      e.cooldown -= dt;
      if (e.cooldown <= 0 && dist(p,e) < 420) {
        s.hazards.push({ type:'mortar', rail:true, x:p.x, y:p.y, radius:46, life:1.2, damage:9 });
        e.cooldown = 4.6;
      }
      continue;
    }
    if (e.retreatUntil) {
      if (s.t >= e.retreatUntil) e.hp = 0;
      const away = Math.atan2(e.y - p.y, e.x - p.x);
      move(s, e, Math.cos(away) * 160 * dt, Math.sin(away) * 160 * dt, e.r);
      continue;
    }
    if (e.burnUntil > s.t) damage(s, e, e.burn * dt, 'burn');
    if (e.hp <= 0) continue;
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    e.dir += clamp(Math.atan2(Math.sin(a - e.dir), Math.cos(a - e.dir)), -dt * 1.7, dt * 1.7);
    if (s.t < (e.stun || 0)) continue;
    const reach = dist(e, p);
    if (e.hold && reach >= e.r + 14) continue;
    if (e.kind === 'ranged' && reach < 300) {
      e.cooldown -= dt;
      if (e.cooldown <= 0) {
        s.hazards.push({ type: 'mortar', shell: true, x: p.x, y: p.y, radius: SHELL.radius, life: SHELL.fuse, damage: 8 });
        e.cooldown = SHELL.every;
      }
    } else if (s.stage === 2 && e.kind === 'shield' && !e.line && rush(s, e, reach, a, dt)) continue;
    else
      move(
        s,
        e,
        Math.cos(a) * e.speed * dt * pace,
        Math.sin(a) * e.speed * dt * pace,
        e.r,
      );
    if (reach < e.r + 14) hitPlayer(s, e.squad ? SQUAD.hit : 6, 'touch');
  }
  if (s.status !== 'playing') return;
  bossStep(s, dt);
  if (s.status !== 'playing') return;
  const hits = targets(s);
  for (const bullet of s.projectiles) {
    if (bullet.life <= 0) continue;
    if (bullet.delay > 0) {
      bullet.delay -= dt;
      if (bullet.delay > 0) continue;
      bullet.born = s.t;
      emit(s, 'turret-sweep');
    }
    // The evolved volley passes the front line and bursts inside its selected pack.
    if (bullet.lockId != null) {
      const lock = hits.find(e => e.id === bullet.lockId && e.hp > 0);
      if (lock) {
        bullet.target.x = lock.x;
        bullet.target.y = lock.y;
        bullet.angle = Math.atan2(lock.y - bullet.y, lock.x - bullet.x);
      }
    }
    const before = { x: bullet.x, y: bullet.y };
    bullet.life -= dt;
    bullet.x += Math.cos(bullet.angle) * bullet.speed * dt;
    bullet.y += Math.sin(bullet.angle) * bullet.speed * dt;
    if (!passable(s, bullet.x, bullet.y, 1)) {
      bullet.life = 0;
      if (bullet.source === 'R') rocketImpact(s, bullet, bullet.x, bullet.y);
      if (bullet.source === 'capture' && rank(s, 'capture_lens')) {
        for (let i = 0; i < 2; i++)
          projectile(s, bullet, bullet.angle + (i ? 1 : -1) * 0.7, bullet.damage * 0.3, 'lens', {
            speed: 300,
            life: 0.4,
          });
      }
      continue;
    }
    if (bullet.enemy) {
      if (segmentDistance(before, bullet, p) < 14 + (bullet.r || 5)) {
        hitPlayer(s, bullet.damage, 'bullet');
        bullet.life = 0;
      }
      continue;
    }
    // A fast piercing round can cross several overlapping targets in one simulation step.
    if (bullet.source === 'suppression') {
      const crossed = hits
        .filter(
          (e) => e.hp > 0 && !bullet.hits.includes(e.id) && segmentDistance(before, bullet, e) < e.r + 7,
        )
        .sort((a, b) => dist(before, a) - dist(before, b));
      for (const e of crossed) {
        if (e.hp <= 0) continue;
        bullet.hits.push(e.id);
        damage(s, e, bullet.damage, 'suppression');
        fx(s, 'weak', e.x, e.y - 15);
        if (bullet.pierce-- <= 0) {
          bullet.life = 0;
          break;
        }
      }
      continue;
    }
    const target = hits.find(
      (e) =>
        e.hp > 0 &&
        (bullet.lockId == null || bullet.lockId === e.id) &&
        !bullet.hits.includes(e.id) &&
        segmentDistance(before, bullet, e) < e.r + (bullet.source === 'R' ? 7 : 3),
    );
    const atTarget = bullet.target && dist(bullet, bullet.target) < bullet.speed * dt + 5;
    if (bullet.source === 'R' && (target || atTarget || bullet.life <= 0)) {
      const x = target?.x || bullet.x,
        y = target?.y || bullet.y;
      rocketImpact(s, bullet, x, y);
      if (s.fusion === 'conduction' && (s.directCount || 0) >= 6 && s.t >= (s.conductionAt || 0)) {
        s.conductionAt = s.t + 1.5;
        chain(s, target || { id: -1, x, y }, bullet.damage * 0.6, 6, 'fusion-conduction');
      }
      if (
        rank(s, 'thermobaric_heart') &&
        hits.some((e) => e.burnUntil > s.t && Math.hypot(e.x - x, e.y - y) < bullet.radius) &&
        s.t >= (s.heartAt || 0)
      ) {
        s.heartAt = s.t + 2;
        blast(s, x, y, bullet.radius, bullet.damage * rank(s, 'thermobaric_heart'), 'heart');
      }
      if (
        s.fusion === 'thermobaric' &&
        hits.some((e) => e.burnUntil > s.t && Math.hypot(e.x - x, e.y - y) < bullet.radius)
      )
        blast(s, x, y, bullet.radius * 1.3, bullet.damage * 0.8, 'thermo');
      if (rank(s, 'split_fuse'))
        for (let i = 0, n = Math.min(6, 2 + Math.floor((rank(s, 'split_fuse') - 1) / 2)); i < n; i++)
          projectile(
            s,
            { x, y },
            (i * Math.PI * 2) / n,
            bullet.damage * 0.25 * rank(s, 'split_fuse'),
            'split',
            { life: 0.25, speed: 430 },
          );
      bullet.life = 0;
    } else if (target) {
      if (bullet.counter && target.boss && s.rail && s.hazards.some((h) => h.rail && h.center)) {
        s.hazards = s.hazards.filter((h) => !(h.rail && h.center));
        s.counts.centerBreaks = (s.counts.centerBreaks || 0) + 1;
        s.rail.counterUntil = s.t + 1;
        fx(s, 'break', target.x, target.y, { radius: 80 });
        emit(s, 'elite-break');
      }
      const shared = bullet.source === 'S' || bullet.repeat != null ? s.pelletHits || (s.pelletHits = {}) : null;
      const key = shared ? `${bullet.volley}:${target.id}` : null;
      const reduction = shared && shared[key] ? (bullet.repeat ?? GUNS.S.repeat) : 1;
      if (!reduction) {
        bullet.hits.push(target.id);
        if (bullet.pierce-- <= 0) bullet.life = 0;
        continue;
      }
      if (shared) shared[key] = true;
      damage(s, target, bullet.damage * reduction, bullet.source, Object.hasOwn(GUNS, bullet.source));
      const slug = bullet.source === 'S' && bullet.evolved && bullet.form === 1;
      if (slug && !target.boss && !target.relay && !target.elite) target.stun = Math.max(target.stun || 0, s.t + ALT.stun);
      const shove = bullet.source === 'S' && reduction === 1 && !target.elite ? (slug ? ALT.shove : GUNS.S.shove) : 0,
        kick = shove + 10 * rank(s, 'heavy_weight');
      if (kick && !target.boss && !target.relay)
        move(s, target, Math.cos(bullet.angle) * kick, Math.sin(bullet.angle) * kick, target.r);
      bullet.hits.push(target.id);
      fx(s, 'hit', target.x, target.y - 15, {
        angle: bullet.angle,
        source: bullet.source,
        life: 0.14,
        maxLife: 0.14,
      });
      if (bullet.pierce-- <= 0) bullet.life = 0;
    }
  }
  for (const h of s.hazards) {
    h.life -= dt;
    if (h.type === 'beam') {
      h.tick -= dt;
      if (h.tick <= 0) {
        h.tick = 0.2;
        for (const e of targets(s))
          if (segmentDistance(h, { x: h.tx, y: h.ty }, e) < e.r + h.width)
            damage(s, e, h.damage, 'residual-beam');
      }
      fx(s, 'laser', h.x, h.y, { tx: h.tx, ty: h.ty, life: 0.1, maxLife: 0.1 });
    } else if (h.type === 'ember') {
      h.tick -= dt;
      if (h.tick <= 0) {
        h.tick = 0.2;
        for (const e of targets(s))
          if (dist(h, e) < h.radius + e.r) {
            if (h.trail) {
              if (e.nextTrailHit > s.t) continue;
              e.nextTrailHit = s.t + 0.19;
            }
            e.burnUntil = Math.max(e.burnUntil, s.t + 0.4);
            damage(s, e, h.damage * 0.2, 'embers');
          }
      }
    } else if (h.life <= 0 && !h.done) {
      h.done = true;
      if (h.harbor) {
        if (!s.boss) continue;
        const d = dist(h, p);
        const inside = (o) =>
          h.type === 'tide'
            ? dist(h, o) >= h.inner && dist(h, o) <= h.radius && !inWedge(h, o)
            : dist(h, o) < h.radius + 14;
        const danger = inside(p);
        if (dodged(s, inside)) slip(s);
        if (danger && p.dash <= 0) {
          s.boss.hitCycle = s.boss.cycle;
          hitPlayer(s, h.damage, h.type === 'tide' ? 'tide' : 'shell');
        }
        else if (h.type === 'tide' && d < 330) {
          p.shield = Math.max(p.shield, 10);
          p.shieldUntil = Math.max(p.shieldUntil, s.t + 3.5);
        }
        // All locked circles belong to one salvo. A later miss must not erase an earlier hit.
        s.boss.exposed = s.t + (s.boss.hitCycle === s.boss.cycle ? 0.35 : 1.45);
        if (h.type === 'mortar') fx(s, 'hostileblast', h.x, h.y, { radius: h.radius });
        else fx(s, 'pulse', h.x, h.y, { radius: h.radius });
      } else if (h.type === 'charge' && s.boss) {
        if (dodged(s, (o) => segmentDistance(h, { x: h.tx, y: h.ty }, o) < h.width / 2)) slip(s);
        s.boss.charge = { angle: h.angle, left: 1, again: h.again };
        s.boss.exposed = s.t + 3;
      } else if (h.type === 'open') continue;
      else if (h.type === 'friendlyMortar') blast(s, h.x, h.y, h.radius, h.damage, h.source || 'capture');
      else {
        const inside = (o) =>
          h.type === 'line'
            ? segmentDistance(h, { x: h.tx, y: h.ty }, o) < h.width / 2 + 14
            : dist(h, o) < h.radius + 14;
        if (dodged(s, inside)) slip(s);
        if (inside(p)) hitPlayer(s, h.damage, h.type === 'line' ? 'track' : 'shell');
        if (h.shell)
          for (const e of targets(s))
            if (!e.boss && !e.relay && !e.elite && dist(h, e) < h.radius + e.r) damage(s, e, SHELL.friendly, 'shell');
        fx(s, 'hostileblast', h.x, h.y, {
          radius: h.radius || h.width,
          tx: h.tx,
          ty: h.ty,
          life: 0.2,
          maxLife: 0.2,
        });
      }
    }
  }
  for (const d of s.drops) {
    if (d.expires < s.t) continue;
    const distance = dist(d, p),
      radius = d.type === 'xp' ? b.pickup : d.type === 'gold' ? 35 : d.type === 'part' ? 46 : 25;
    // Crossing an XP trail commits those gems to the player even through a turn.
    // Only the forward arc gets the reach bonus. Standing still retains normal pickup.
    if (!s.fixedDrill && d.type === 'xp' && p.moving && distance < radius + (s.stage ? 80 : 106) &&
        (d.x - p.x) * ix + (d.y - p.y) * iy > distance * len * 0.55) d.pulled = true;
    if (d.pulled || d.magnetUntil > s.t || distance < radius) {
      const speed = d.magnetUntil > s.t ? Math.max(420, distance / Math.max(0.05, d.magnetUntil - s.t)) : 500;
      const k = Math.min(1, (speed * dt) / (distance || 1));
      d.x += (p.x - d.x) * k;
      d.y += (p.y - d.y) * k;
      if (dist(d, p) < 20) {
        const before = onCollected && [p.hp, p.shield, s.counts.kills[s.stage], s.counts.xpCollected];
        collectDrop(s, d);
        onCollected?.(s, d, before);
        d.expires = 0;
      }
    }
  }
  if (s.drops.length > 650) {
    const groups = new Map();
    for (const d of s.drops)
      if (d.type === 'xp' && d.expires > 0) {
        const key = `${Math.floor(d.x / 90)}:${Math.floor(d.y / 90)}`;
        const old = groups.get(key);
        if (old) {
          old.value += d.value;
          d.expires = 0;
        } else groups.set(key, d);
      }
  }
  // Whoever fell on this very tick collects nothing more.
  if (s.status !== 'playing') return;
  if (s.captureTask) {
    const task = s.captureTask;
    task.left = (task.left ?? 20) - dt;
    if (dist(task, p) <= RECOVERY.radius) task.progress += dt;
    if (task.progress >= RECOVERY.seconds - 1e-8 || task.left <= 1e-8) {
      if (task.progress >= RECOVERY.seconds - 1e-8) equipCapture(s, task.id);
      else emit(s, 'notice', { text: '노획 시간 종료 · 기존 장비 유지' });
      s.wreck.used = true;
      s.captureTask = null;
    }
  }
  if (s.eventGoal && s.counts.elites[s.stage] - s.eventGoal.start >= s.eventGoal.need) {
    grantRelic(s, relicRoll(s, s.eventGoal.key, 1));
    s.eventGoal = null;
  }
  if (s.residual) {
    const r = s.residual;
    r.left -= dt;
    if (s.stage === 0) {
      r.x += r.direction * 65 * dt;
      if (dist(r, p) < 130) r.progress += dt;
    } else if (s.stage === 1) {
      if (dist(r.points[r.index], p) < 75) {
        r.progress += dt;
        if (r.progress >= (r.index + 1) * 5) r.index = Math.min(1, r.index + 1);
      }
    } else {
      r.progress = r.targets.filter((id) => !s.enemies.some((e) => e.id === id && e.hp > 0)).length;
    }
    if (r.progress >= (s.stage === 2 ? 3 : 10)) {
      if (s.stage === 0) s.counts.convoys = (s.counts.convoys || 0) + 1;
      open(s, 'residual', twoRelics(s, 'residual', 1));
      s.residual = null;
      s.residualDone = true;
    } else if (r.left <= 0) {
      s.residual = null;
      s.residualDone = true;
      emit(s, 'notice', { text: '잔류 도전 종료 · 게이트는 열려 있어요' });
    }
  }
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
  dockReward(s);
  s.counts.maxHorde = Math.max(s.counts.maxHorde, s.enemies.length);
  if (s.pendingLevels && s.status === 'playing' && s.t >= (s.nextStop || 0)) openLevel(s);
}
export function startResidual(s) {
  if (s.status !== 'playing' || !s.gate || s.residualDone || s.residual || s.threat >= 6) return false;
  s.threat++;
  const p = s.player;
  s.residual = {
    left: s.stage ? 30 : 20,
    progress: 0,
    x: p.x + 180,
    y: p.y,
    direction: p.x > 2400 ? -1 : 1,
    index: 0,
    points: [
      { x: p.x - 120, y: p.y - 80 },
      { x: p.x + 120, y: p.y - 80 },
    ],
  };
  if (s.stage === 2)
    s.residual.targets = Array.from(
      { length: 3 },
      () => spawnEnemy(s, 'elite', { x: p.x + (random(s) - 0.5) * 350, y: p.y - 200 - random(s) * 150 })?.id,
    ).filter(Boolean);
  emit(s, 'notice', {
    text: [
      '추적 수송차 · 가까이 따라가며 10초 회수',
      '교대 회수 · 두 지점에 각각 5초',
      '릴레이 사냥 · 표적 3기 격파',
    ][s.stage],
  });
  return true;
}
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
