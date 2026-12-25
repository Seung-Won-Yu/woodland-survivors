// What the player does on the ground: pick up, open, call, dash and take on extra work.
import { CAPTURES, LINKS, RELICS, RISKS } from '../data.js';
import { dist, emit, fx, hash, open, random, rank, sky } from './core.js';
import { bonuses, has, MINE, stats } from './stats.js';
import { DOCK, railPreference, spawnEnemy } from './world.js';
import { gainXp, grantRelic, incompatibleRelics, rackRelics, relicPool, relicRoll, twoRelics } from './relics.js';
import { blast, damage, heal, partDrop } from './combat.js';
import { summonBoss } from './boss.js';
import { equipCapture, forgeOffers } from './choices.js';

export const RECOVERY = { radius: 80, seconds: 6 };

export function nearby(s) {
  const all = s.sites.filter((o) => !o.used && (o.type !== 'beacon' || s.phase === 'field'));
  if (s.gate) all.push({ type: 'gate', ...s.gate });
  if (s.wreck && !s.captureTask && !s.wreck.used) all.push({ type: 'wreck', ...s.wreck });
  return (
    all.filter((o) => dist(o, s.player) < 95).sort((a, b) => dist(a, s.player) - dist(b, s.player))[0] || null
  );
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

export function dropStep(s, dt, input, b, onCollected) {
  const p = s.player,
    ix = input.x || 0,
    iy = input.y || 0,
    len = Math.hypot(ix, iy);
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
  if (s.drops.length > 650) mergeGems(s);
}

// Far more gems than anyone can see: neighbours become one.
function mergeGems(s) {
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

export function dockReward(s) {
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

// Standing by a wreck takes its gun.
function salvageStep(s, dt) {
  const p = s.player;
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

function residualStep(s, dt) {
  const p = s.player;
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

// Whatever the player has taken on besides staying alive.
export function taskStep(s, dt) {
  if (s.captureTask) salvageStep(s, dt);
  if (s.eventGoal && s.counts.elites[s.stage] - s.eventGoal.start >= s.eventGoal.need) {
    grantRelic(s, relicRoll(s, s.eventGoal.key, 1));
    s.eventGoal = null;
  }
  if (s.residual) residualStep(s, dt);
}
