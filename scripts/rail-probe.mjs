// Coast setup uses exact coordinates. Fork the same gate save for each rail route.
import { sample } from './coast-campaign-probe.mjs';
import { pathToFileURL } from 'node:url';
export function rail(save, M, id, route, delay, onClear) {
  const s = structuredClone(save),
    p = s.player;
  const distance = (t) => M.dist(p, t);
  // Once on rail, follow memorized map landmarks and visible cues with touch delays.
  // Use a separate seeded stream so the steering noise never consumes combat rolls.
  const limited = delay === 24;
  let noise = save.seed + 31,
    next = 0,
    queued = null,
    escapes = 0,
    aimed = 0;
  const rand = () => (noise = (Math.imul(1664525, noise) + 1013904223) >>> 0) / 4294967296;

  let input = {},
    entry,
    call,
    hp,
    award,
    count = 0,
    near = 0,
    far = 0,
    left = 0,
    right = 0,
    hits = 0;
  const choose = (kind) =>
    M.choose(
      s,
      s.offers.findIndex((o) => o.kind === kind),
    );
  let last = p.hp;
  for (let i = 0; i < 60 * 175 && s.status !== 'result'; i++) {
    if (s.status === 'choice') {
      if (s.overlay.type === 'gate') choose('advance');
      else {
        const n = s.offers.findIndex((o) => o.id === id && o.kind === 'rank');
        M.choose(s, Math.max(0, n));
      }
      continue;
    }
    if (s.stage === 1) {
      if (!entry) {
        entry = [p.hp, s.level];
        input = {};
        queued = null;
        next = i + 24;
      }
      if (s.rail?.route && !award) award = [s.rail.route, Math.round(s.stageTime), s.level];
      if (s.phase === 'clear') {
        if (onClear) return onClear(s, M);
        break;
      }
      if (p.hp < last) hits++;
      if (s.boss) {
        count++;
        near += distance(s.boss) < 180;
        far += distance(s.boss) > 215;
      } else {
        left += p.x < 2100;
        right += p.x > 2600;
      }
    }
    last = p.hp;
    if (queued && i >= queued.at) {
      input = queued.input;
      if (queued.support && s.status === 'playing') M.action(s, 'support');
      queued = null;
    }
    if (i >= next) {
      next = i + (limited && s.stage ? 22 + Math.floor(6 * rand()) : 12);
      let support = false;
      let t;
      if (!s.stage) {
        t = s.gate;
        if (distance(t) < 70 && M.nearby(s)?.type === 'gate') {
          M.interact(s);
          continue;
        }
      } else if (s.boss) {
        const b = s.boss,
          r = route === 'R' ? 242 : 132;
        if (route === 'F' && s.rail?.route === 'F') {
          const port = M.railVent(s);
          t = s.t >= s.rail.cooldown ? port : { x: b.x + (port.x - b.x) * 0.25, y: b.y + 132 };
        } else if (route === 'R')
          t = { x: b.x + Math.sin(s.t * 1.9) * 105, y: b.y + r + Math.sin(s.t * 2) * 58 };
        else {
          const a = Math.atan2(p.y - b.y, p.x - b.x) + 0.72;
          t = { x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r };
        }
        support = s.charge >= 60 && distance(b) < 280 && (!limited || rand() > 0.27);
        const line = s.hazards.find(
          (h) => h.type === 'line' && Math.abs(h.x === h.tx ? p.x - h.x : p.y - h.y) < 57,
        );
        // A rolling barrage leaves one lane alone.
        const open = s.hazards.find((h) => h.type === 'open');
        if (open && (!limited || rand() > 0.27)) t = open.x === open.tx ? { x: open.x, y: p.y } : { x: p.x, y: open.y };
        else if (line && (!limited || rand() > 0.27)) {
          t =
            line.x === line.tx
              ? { x: p.x + (p.x > line.x ? 75 : -75), y: p.y }
              : { x: p.x, y: p.y + (p.y > line.y ? 75 : -75) };
          escapes++;
        } else aimed++;
      } else if (route !== 'mid' && !award && s.stageTime < 24) {
        if (route === 'F') {
          const n = s.rail?.passes ?? Math.floor(Math.max(0, s.stageTime - 4) / 2);
          t = n % 2 ? { x: 1950, y: 1980 } : { x: 1850, y: 2320 };
        } else t = { x: 2800 + Math.sin(s.t * 1.8) * 100, y: 2260 + Math.cos(s.t * 1.5) * 66 };
      } else {
        t = { x: 2400, y: 900 };
        if (distance(t) < 75 && M.nearby(s)?.type === 'beacon') {
          call = Math.round(s.stageTime);
          hp = [p.hp, s.level];
          M.interact(s);
          input = {};
          queued = null;
          continue;
        }
      }
      const jitter = () => (limited && s.stage ? 24 * rand() - 12 : 0);
      const dx = t.x - p.x + jitter(),
        dy = t.y - p.y + jitter(),
        d = Math.hypot(dx, dy) || 1;
      const dir = { x: dx / d, y: dy / d };
      if (s.stage && limited) queued = { at: i + 12 + Math.floor(7 * rand()), input: dir, support };
      else {
        input = dir;
        if (support) M.action(s, 'support');
      }
    }
    M.step(s, 1 / 60, input);
    s.events.length = 0;
  }
  return {
    seed: s.seed,
    id,
    route,
    delay,
    profile: limited ? 'limited' : 'precise',
    escapes,
    aimed,
    entry,
    award,
    call,
    hp,
    clear: s.stage === 1 && s.phase === 'clear',
    time: Math.round(s.stageTime),
    end: [Math.round(p.hp), s.level],
    hits,
    ko: s.counts.kills[1],
    near: Math.round((near * 100) / count),
    far: Math.round((far * 100) / count),
    left: Math.round(left / 60),
    right: Math.round(right / 60),
    ignite: s.counts.ignitions,
    vent: s.counts.ventHits,
    relay: s.counts.railBreaks,
    overloads: s.counts.overloads,
  };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  for (const seed of [16, 102, 105])
    for (const id of ['F', 'R']) {
      sample(seed, id, (save, M) => {
        for (const route of ['mid', 'F', 'R'])
          for (const delay of [12, 24]) console.log(JSON.stringify(rail(save, M, id, route, delay)));
      });
    }
