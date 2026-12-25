// The player's weapons and every bullet in the air, whoever fired it.
import { CAPTURES, GUNS } from '../data.js';
import { dist, emit, fx, rank, segmentDistance } from './core.js';
import { ALT, droneAt, FIRE, second, stats } from './stats.js';
import { move, passable } from './world.js';
import { behindHull, blast, chain, damage, hitPlayer, targets } from './combat.js';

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

// Phase one spreads five rounds. Phase two sends a second row through the gaps of the first.
export function fan(s, e, count) {
  for (let i = 0; i < count; i++)
    projectile(s, e, e.dir + (i - (count - 1) / 2) * 0.28, 8, 'enemy', { enemy: true, speed: 150, life: 4, r: 6 });
  emit(s, 'warning');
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

export function gunStep(s, dt) {
  for (const w of s.weapons) {
    if (w.id === 'F' && w.evolved && !w.form) leaveTrail(s, w);
    if (w.id === 'D' && second(w)) bladeStep(s, w);
    w.cooldown -= dt;
    if (w.cooldown <= 0) {
      if (fire(s, w)) w.cooldown = 1 / stats(s, w).frequency;
      else w.cooldown = 0.06;
    }
  }
}

// The recovered gun follows movement. A dash spends its own cooldown to counter
// an incoming rail warning, even when the automatic volley was just fired.
export function captureStep(s, p, b, dt) {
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

// One heavy round, every body on its path.
function crossfire(s, bullet, before, hits) {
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
}

// A rocket has arrived, with everything the relics hang on it.
function burst(s, bullet, target, hits) {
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
}

// One bullet meets one body.
function strike(s, bullet, target) {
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
    return;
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

export function bulletStep(s, dt) {
  const p = s.player;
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
      crossfire(s, bullet, before, hits);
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
      burst(s, bullet, target, hits);
      bullet.life = 0;
    } else if (target) {
      strike(s, bullet, target);
    }
  }
}
