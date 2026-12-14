// Fork the identical post-fusion save. Coordinates are known, no state edits or invulnerability.
import { sample } from './coast-campaign-probe.mjs';

function play(save, M, id, path) {
  const s = structuredClone(save),
    p = s.player,
    dist = (t) => M.dist(p, t);
  let input = {},
    entry,
    first,
    call,
    bossAt,
    entryDamage,
    orders = 0;
  for (let i = 0; i < 60 * 115 && s.status !== 'result'; i++) {
    if (s.status === 'choice') {
      const kind = { gate: 'advance', wreck: path }[s.overlay.type];
      const n = s.offers.findIndex((o) => (kind ? o.kind === kind : o.kind === 'rank' && o.id === id));
      if (!M.choose(s, Math.max(0, n))) throw Error(s.overlay.type);
      continue;
    }
    if (s.stage === 1) {
      entryDamage ??= s.counts.damage.capture || 0;
      entry ??= [Math.round(s.t - save.t), p.hp, s.level, s.threat, s.capture?.id];
      if (s.stageTime >= 15 && !first)
        first = [s.counts.kills[1], Math.round((s.counts.damage.capture || 0) - (entryDamage ?? 0)), p.hp];
      if (s.phase === 'clear') break;
    }
    if (i % 12 === 0) {
      let t;
      if (!s.stage) t = path === 'skip' || s.wreck.used ? s.gate : s.wreck;
      else if (s.boss) {
        const b = s.boss,
          a = Math.atan2(p.y - b.y, p.x - b.x) + 0.65,
          r = id === 'F' ? 130 : 222;
        t = { x: b.x + r * Math.cos(a), y: b.y + r * Math.sin(a) };
        const line = s.hazards.find((h) => h.rail && h.center);
        if (line && line.life > 0.55 && p.dashCooldown <= 0) {
          t = b;
          if (Math.cos(Math.atan2(t.y - p.y, t.x - p.x) - p.moveAngle) > 0.9) {
            M.action(s, 'dash');
            orders++;
          }
        }
      } else if (s.stageTime < 15) {
        t = { x: 2400 + 260 * Math.cos(s.t), y: 2200 + 200 * Math.sin(s.t) };
      } else t = s.sites.find((o) => o.type === 'beacon');
      const d = dist(t);
      if (!s.boss && d < 44) {
        input = {};
        if (!s.captureTask) {
          if (s.stage === 1) {
            call = Math.round(s.stageTime);
            bossAt = s.t;
          }
          M.interact(s);
        }
      } else input = { x: (t.x - p.x) / (d || 1), y: (t.y - p.y) / (d || 1) };
    }
    M.step(s, 1 / 60, input);
    s.events.length = 0;
  }
  return {
    seed: s.seed,
    id,
    path,
    entry,
    first,
    call,
    orders,
    cancel: s.counts.centerBreaks || 0,
    damage: Math.round((s.counts.damage.capture || 0) - (entryDamage ?? 0)),
    clear: s.stage === 1 && s.phase === 'clear',
    hp: p.hp,
    fight: Math.round(s.t - bossAt),
  };
}
for (const seed of [16, 102, 105])
  for (const id of ['F', 'R']) {
    sample(seed, id, (save, M) => {
      for (const path of ['skip', 'salvage', 'capture']) console.log(JSON.stringify(play(save, M, id, path)));
    });
  }
