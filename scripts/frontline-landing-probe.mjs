// Compare equal inputs, not autonomous play. The same route is repeated for both guns.
import { createRun, supplyWeapons, step, choose, dist, interact } from '../src/frontline/model.js';
import assert from 'node:assert/strict';

function observe(seed, id, radius) {
  const s = createRun(seed);
  s.view = { width: 580, height: (580 * 844) / 390 };
  const rack = s.sites.find((o) => o.type === 'supply');
  const direction = Math.atan2(rack.y - s.player.y, rack.x - s.player.x);
  let first,
    near = 0,
    hits = 0,
    previous = 100,
    stop = 0,
    pickups = 0,
    xpsum = 0;
  for (let i = 0; i < 5400 && s.status === 'playing'; i++) {
    if (!rack.used && dist(s.player, rack) < 75) {
      assert.ok(interact(s));
      assert.ok(
        choose(
          s,
          s.offers.findIndex((c) => c.id === id),
        ),
      );
    }
    const a = direction + Math.PI + (((i - 32) / 60) * 220) / radius;
    const theta = i < 32 ? direction : a;
    const count = s.counts.xpCollected;
    const old = { x: s.player.x, y: s.player.y };
    const seq = s.shotSequence;
    step(s, 1 / 60, { x: Math.cos(theta), y: Math.sin(theta) });
    if (!first) {
      const shot =
        id === 'R'
          ? s.projectiles.find((p) => p.source === 'R' && p.id > seq)
          : s.effects.find((e) => e.kind === 'flame');
      if (shot) {
        const target = shot.target;
        first = { sec: +s.t.toFixed(2), range: Math.round(target ? dist(target, s.player) : shot.aimRange) };
      }
    }
    if (s.player.hp < previous) hits++;
    previous = s.player.hp;
    if (dist(old, s.player) < 1) stop++;
    if (s.enemies.some((e) => dist(e, s.player) < 125)) near++;
    if (count < s.counts.xpCollected) {
      pickups++;
      xpsum += dist(s.player, s.spawn);
    }
    while (s.status === 'choice') {
      const rank = s.offers.findIndex((c) => c.kind === 'rank' && c.id === id);
      const any = s.offers.findIndex((c) => c.kind === 'rank' || c.kind === 'doctrine');
      assert.ok(choose(s, rank >= 0 ? rank : Math.max(0, any)));
    }
  }
  return {
    seed,
    id,
    radius,
    sec: Math.round(s.t),
    first,
    ko: s.counts.kills[0],
    xp: s.counts.xpCollected,
    meanPickupFromStart: pickups ? Math.round(xpsum / pickups) : null,
    hits,
    nearSec: Math.round(near / 60),
    blockedSec: Math.round(stop / 60),
    level: s.level,
  };
}
const seeds = [16, 27, 109, 101, 102, 103, 104, 105, 106, 107, 108].filter(
  (seed) => supplyWeapons(createRun(seed)).join('') === 'FR',
);
for (const seed of seeds)
  for (const radius of [95, 215])
    for (const id of ['F', 'R']) console.log(JSON.stringify(observe(seed, id, radius)));
