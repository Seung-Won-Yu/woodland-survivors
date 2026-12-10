import { createRun, step, choose, action, dist, nearby, segmentDistance } from '../src/frontline/model.js';
import { writeFile } from 'node:fs/promises';
// A deterministic, uncalibrated policy. This is not a person's play session.
export function simulate(seed = 16, build = 'F', operator = 'marco', budget = 1500) {
  const s = createRun(seed, operator),
    trace = [];
  let nextMark = 90;
  for (let frame = 0; frame < budget * 60 && s.status !== 'result'; frame++) {
    if (s.status === 'choice') {
      let i = s.offers.findIndex((c) => c.kind === 'fusion');
      if (i < 0) i = s.offers.findIndex((c) => c.kind === 'weapon' && c.id === build);
      if (i < 0) i = s.offers.findIndex((c) => c.kind === 'rank' && c.id === build);
      if (i < 0) i = s.offers.findIndex((c) => c.kind === 'rank');
      if (i < 0) i = s.offers.findIndex((c) => c.kind === 'advance');
      if (i < 0) i = s.offers.findIndex((c) => c.kind === 'extract');
      choose(s, Math.max(0, i));
      continue;
    }
    if (s.t >= nextMark) {
      trace.push({
        t: Math.round(s.t),
        stage: s.stage,
        phase: s.phase,
        hp: Math.round(s.player.hp),
        level: s.level,
        ko: s.counts.kills.reduce((a, b) => a + b, 0),
        weapons: s.weapons.map((w) => ({ id: w.id, level: w.level, evolved: w.evolved })),
        maxHorde: s.counts.maxHorde,
      });
      nextMark += 90;
    }
    let destination;
    if (s.gate) destination = s.gate;
    else if (s.boss) {
      const a = Math.atan2(s.player.y - s.boss.y, s.player.x - s.boss.x) + 0.025;
      destination = { x: s.boss.x + Math.cos(a) * 165, y: s.boss.y + Math.sin(a) * 165 };
    } else if (s.level >= 10 + s.stage * 4) {
      destination = s.sites.find((o) => o.type === 'beacon');
      if (dist(s.player, destination) < 90) action(s, 'interact');
    } else
      destination = s.drops
        .filter((d) => d.type === 'xp')
        .sort((a, b) => dist(a, s.player) - dist(b, s.player))[0] || {
        x: s.spawn.x + Math.cos(s.t * 0.3) * 150,
        y: s.spawn.y - 100 + Math.sin(s.t * 0.3) * 150,
      };
    if (s.gate && nearby(s)?.type === 'gate') action(s, 'interact');
    if (s.forgeToken && !s.forged && s.weapons.filter((w) => w.evolved).length >= 2) action(s, 'forge');
    if (s.charge >= 60) action(s, 'support');
    let x = destination.x - s.player.x,
      y = destination.y - s.player.y,
      len = Math.hypot(x, y) || 1;
    x /= len;
    y /= len;
    for (const e of s.enemies) {
      const d = dist(e, s.player);
      if (d < 80) {
        x += (((s.player.x - e.x) / (d || 1)) * (80 - d)) / 45;
        y += (((s.player.y - e.y) / (d || 1)) * (80 - d)) / 45;
      }
    }
    for (const h of s.hazards) {
      if (h.type === 'ember' || h.type === 'friendlyMortar' || h.type === 'beam') continue;
      if (h.type === 'line' || h.type === 'charge') {
        const end = { x: h.tx, y: h.ty };
        if (segmentDistance(h, end, s.player) < h.width / 2 + 70) {
          if (Math.abs(h.tx - h.x) < Math.abs(h.ty - h.y)) x += (s.player.x >= h.x ? 1 : -1) * 5;
          else y += (s.player.y >= h.y ? 1 : -1) * 5;
        }
      } else if (dist(h, s.player) < h.radius + 90) {
        const d = dist(h, s.player) || 1;
        x += ((s.player.x - h.x) / d) * 5;
        y += ((s.player.y - h.y) / d) * 5;
      }
    }
    len = Math.hypot(x, y) || 1;
    step(s, 1 / 60, { x: x / len, y: y / len });
  }
  return {
    seed,
    build,
    operator,
    executionProfile: 'oracle',
    condition:
      'dt1/60; all-world position reads; uncalibrated pickup/avoid/circle policy; no invulnerability/stat injection; not a difficulty verdict',
    status: s.status,
    seconds: s.t,
    stage: s.stage,
    phase: s.phase,
    hp: s.player.hp,
    level: s.level,
    bosses: s.counts.bosses,
    extracted: s.extracted || false,
    fusion: s.fusion,
    kills: s.counts.kills,
    maxHorde: s.counts.maxHorde,
    xpCreated: s.counts.xpCreated,
    xpCollected: s.counts.xpCollected,
    trace,
  };
}
if (import.meta.url === new URL(process.argv[1], 'file:').href) {
  const rows = [];
  for (const seed of [16, 27]) for (const build of ['F', 'R']) rows.push(simulate(seed, build));
  const out = process.argv[2] || '/private/tmp/rift-frontline-probe.json';
  await writeFile(out, JSON.stringify(rows, null, 2));
  console.log(rows.map(({ trace, ...r }) => r));
}
