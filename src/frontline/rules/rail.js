// The rail yard: two sidings to choose between, and the gun train that comes of it.
import { clamp, dist, emit, fx, xpNeeded } from './core.js';
import { drop, passable, railVent, spawnEnemy, tower, TOWERS, YARD } from './world.js';
import { grantRelic } from './relics.js';
import { damage, heal } from './combat.js';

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

export function railField(s) {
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

export function railBossStep(s,e,dt) {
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
