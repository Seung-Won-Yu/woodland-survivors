import { sample } from './coast-campaign-probe.mjs';
import { rail } from './rail-probe.mjs';
import { steer } from './harbor-steering.mjs';

function port(save, M, id, delay, detour) {
  const s = structuredClone(save),
    p = s.player,
    limited = delay === 24;
  let noise = s.seed + 17,
    input = {},
    queue,
    next = 0,
    entry,
    call,
    low = 100,
    peak = 0,
    attacks = 0;
  const rand = () => (noise = (Math.imul(1664525, noise) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 60 * 130 && s.status !== 'result'; i++) {
    if (s.status === 'choice') {
      const n =
        s.overlay.type === 'dock' && p.hp < 70
          ? 1
          : s.offers.findIndex((o) =>
              s.overlay.type === 'gate'
                ? o.kind === (s.stage === 1 ? 'advance' : 'extract')
                : o.kind === 'rank' && o.id === id,
            );
      M.choose(s, Math.max(0, n));
      continue;
    }
    if (s.stage === 2) {
      entry ??= [p.hp, s.level];
      low = Math.min(low, p.hp);
      if (s.boss) {
        call ??= [Math.round(s.stageTime), p.hp, s.level];
        attacks = s.boss.cycle;
        if (s.boss.warmup <= 0) peak = Math.max(peak, s.enemies.length);
      }
    }
    if (queue && i >= queue.at) {
      input = queue.dir;
      if (queue.support) M.action(s, 'support');
      queue = null;
    }
    if (i >= next) {
      next = i + (limited ? 22 + Math.floor(6 * rand()) : 12);
      const t = steer(s, id, detour, !limited || rand() > 0.27);
      if (!s.boss && M.dist(p, t) < 70 && M.nearby(s)?.type === (s.gate ? 'gate' : 'beacon')) {
        M.interact(s);
        queue = null;
        input = {};
        continue;
      }
      const jitter = () => (limited ? rand() * 24 - 12 : 0);
      const a = Math.atan2(t.y - p.y + jitter(), t.x - p.x + jitter());
      queue = {
        at: i + (limited ? 12 + Math.floor(7 * rand()) : 1),
        dir: { x: Math.cos(a), y: Math.sin(a) },
        support: s.boss && s.charge >= 60 && M.dist(p, s.boss) < 280 && (!limited || rand() > 0.27),
      };
    }
    M.step(s, 1 / 60, input);
    s.events.length = 0;
  }
  return {
    seed: s.seed,
    id,
    delay,
    detour,
    entry,
    call,
    peak,
    attacks,
    low,
    rare: !!s.harbor?.secured,
    won: !!(s.extracted && s.won),
    fusion: s.fusion,
    stage: s.stage,
    time: Math.round(s.stageTime),
    total: Math.round(s.t),
    hp: p.hp,
    level: s.level,
    lead: s.weapons.find((w) => w.id === id)?.level,
    ko: s.counts.kills[2],
  };
}
for (const seed of [16, 102, 105])
  for (const id of ['F', 'R']) {
    let ready = false;
    sample(seed, id, (save, M) => {
      ready = true;
      for (const delay of [12, 24]) {
        const results = rail(save, M, id, id, delay, (s, m) =>
          [false, true].map((d) => port(s, m, id, delay, d)),
        );
        for (const row of Array.isArray(results) ? results : [results]) console.log(JSON.stringify(row));
      }
    });
    if (!ready) console.log(JSON.stringify({ seed, id, failed: 'coast' }));
  }
