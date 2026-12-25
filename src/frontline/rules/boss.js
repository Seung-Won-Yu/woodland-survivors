// The three machines: arrival, attack order and what each one telegraphs.
import { MAP, REGIONS } from '../data.js';
import { clamp, CLAUSE, clause, dist, emit, grade, random } from './core.js';
import { move, tower } from './world.js';
import { hitPlayer } from './combat.js';
import { fan } from './guns.js';
import { railBossStep } from './rail.js';

function disperseEscorts(s) {
  // Keep nearby defenders and elites. Excess troops peel away during the intro.
  const soldiers = s.enemies
    .filter((e) => !e.elite && !e.relay)
    .sort((a, b) => dist(a, s.player) - dist(b, s.player));
  const slots = Math.max(0, 24 - (s.enemies.length - soldiers.length));
  for (const e of soldiers.slice(slots)) e.retreatUntil = s.t + 1.2;
  s.surge = null;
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

export function bossStep(s, dt) {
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
