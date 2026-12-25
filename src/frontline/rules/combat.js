// Damage in both directions. `damage` and `hitPlayer` are the only ways to hurt anyone.
import { GUNS, HEROES, REGIONS } from '../data.js';
import { clause, dist, emit, finish, fx, grade, pick, random, rank, sky } from './core.js';
import { bonuses, CLOSE, COUNTER, has, HUNTER, RAIN } from './stats.js';
import { DOCK, drop, move, passable, SQUAD, tower } from './world.js';
import { grantRelic, incompatibleRelics, relicRoll } from './relics.js';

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

export function targets(s) {
  return s.boss && s.boss.hp > 0
    ? [...s.enemies.filter((e) => e.hp > 0 && !e.retreatUntil), s.boss]
    : s.enemies.filter((e) => e.hp > 0);
}

export function blast(s, x, y, radius, amount, source, direct = false, depth = 0, visual = {}) {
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

export function heal(s, amount) {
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

export function partDrop(s, e) {
  if (e.partDropped) return;
  e.partDropped = true;
  drop(s, s.operator === 'daon' ? 'part' : 'gold', e.x, e.y, s.operator === 'daon' ? 1 : 5);
}

export function behindHull(s, e) {
  const facing = e.boss && s.stage === 0 ? (e.hullAngle ?? e.dir) : e.dir;
  const bearing = Math.atan2(s.player.y - e.y, s.player.x - e.x);
  return Math.cos(bearing - facing) < Math.cos(Math.PI * 0.6);
}

function creditWeakHit(s) {
  s.weakHits++;
  if (s.weakHits % 3 === 0) s.suppression = true;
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

// A shield bearer plants his feet, shows the lane, then runs it. Whoever sidesteps finds him open.
export const RUSH = { near: 90, far: 250, windup: 0.75, speed: 430, length: 250, width: 40, hit: 12, open: 1.3, bonus: 2, rest: 3.4 };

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

export function chain(s, origin, amount, count, source, depth = 1) {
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

// Dodging an aimed attack feeds the support call, once per dash.
export function slip(s) {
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
export const dodged = (s, inside) => {
  const from = s.player.dashFrom;
  return !!from && s.t < from.until && inside(from) && (s.player.dash > 0 || !inside(s.player));
};

// `why` names what landed, so the debrief can say what to do about it (WOUNDS in guide.js).
export function hitPlayer(s, amount, why) {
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
