// Everyone on foot: how many come, in what shape, and what they do when they arrive.
import { MAP, REGIONS } from '../data.js';
import { clamp, CLAUSE, clause, dist, emit, fx, grade, hash, random, sky } from './core.js';
import { STORM } from './stats.js';
import { move, nextKind, passable, spawnEnemy, SQUAD } from './world.js';
import { damage, heal, hitPlayer, RUSH } from './combat.js';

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

// Foot soldiers and elites arrive on a budget that follows the clock.
export function crowdStep(s, dt) {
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

// The garrison is already standing at the wire when it scrolls into view. It holds until the
// player comes close, draws blood or lingers, then the whole rank charges with two flank waves.
const LINE_SHARE = 0.85;

export function lineLeft(s) {
  const line = s.line;
  if (!line || !['hold', 'charge'].includes(line.state)) return 0;
  const total = line.sent + (2 - line.waves) * line.flank;
  return Math.max(0, Math.ceil(total * LINE_SHARE) - line.progress);
}

export function lineStep(s) {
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
export function surgeStep(s) {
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

export const duelling = (s) => s.phase === 'boss';

export function rejoin(s) {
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

// Pick one ordinary soldier already approaching the player. The clock is absolute:
// missing a squad or reloading an older save cannot queue a burst of extra marks.
export function markPatrol(s) {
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
export function trackMark(s, e, dx, dy, dt) {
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

// Mortar shells land on whoever is under them. Drawing one onto a pack clears the pack.
export const SHELL = { radius: 48, fuse: 1.15, every: 3.2, friendly: 70 };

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

// Towers and trailers stand still and shell whoever comes close.
function relayStep(s, e, dt) {
  const p = s.player;
  if (e.burnUntil > s.t) damage(s, e, e.burn * dt, 'burn');
  if (e.hp <= 0) return;
  e.cooldown -= dt;
  if (e.cooldown <= 0 && dist(p,e) < 420) {
    s.hazards.push({ type:'mortar', rail:true, x:p.x, y:p.y, radius:46, life:1.2, damage:9 });
    e.cooldown = 4.6;
  }
}

export function enemyStep(s, dt) {
  const p = s.player;
  const pace = (s.slowUntil > s.t ? 0.4 : 1) * (sky(s) === 'storm' ? STORM.pace : 1);
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    e.hit = Math.max(0, e.hit - dt);
    if (e.relay) {
      relayStep(s, e, dt);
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
}
