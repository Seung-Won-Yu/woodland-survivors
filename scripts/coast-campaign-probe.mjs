// Model-only controlled route. Uses exact positions of drops, sites and the boss (oracle).
import { pathToFileURL } from 'node:url';
import { landingView } from '../src/frontline/landfall.js';
const direct = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
const M = await import(direct && process.argv[2] ? pathToFileURL(process.argv[2]) : '../src/frontline/model.js');
export function sample(seed, id, onFusion, observe) {
  // RIFT_GRADE=0..3 measures an operation grade; the default is the standard one.
  const s = M.createRun(seed, 'hajin', {}, Number(process.env.RIFT_GRADE || 0)),
    p = s.player;
  // Optional browser dimensions for the CLI. Imports by other stage probes retain portrait framing.
  const viewport = direct && process.env.RIFT_VIEWPORT;
  if (viewport && !/^[1-9]\d*x[1-9]\d*$/.test(viewport)) throw Error('Expected RIFT_VIEWPORT=WIDTHxHEIGHT');
  const [width, height] = (viewport || '390x844').split('x').map(Number);
  const base = width / (width < 650 ? 580 : 1100);
  const { scale } = landingView(width, height, base, p, s.spawn);
  s.view = { width: width / scale, height: height / scale };
  const rack = s.sites.find((o) => o.type === 'supply'),
    beacon = s.sites.find((o) => o.type === 'beacon');
  const dist = (o) => M.dist(p, o);
  let input = {},
    evolved,
    called,
    clear,
    first90,
    after,
    fused,
    evolutionKO,
    firstPick,
    ko15,
    fusionKO,
    fusion15;
  const history = [];
  const killsBefore = (at) => {
    if (at == null) return null;
    const count = (t) => history.findLast(([time]) => time <= t + 1e-6)?.[1] ?? 0;
    return count(at) - count(at - 15);
  };
  const snapshot = () => [
    s.counts.kills[0],
    s.counts.xpCollected,
    Math.round(p.hp),
    s.weapons.map((w) => w.id + w.level).join('/'),
  ];
  for (let i = 0; i < 60 * 205 && s.status !== 'result'; i++) {
    if (s.status === 'choice') {
      const rank = (key) => s.offers.findIndex((o) => o.id === key && ['weapon', 'rank'].includes(o.kind));
      const key = !s.weapons.find((w) => w.id === id)?.evolved ? id : 'H';
      let n = rank(key);
      if (n < 0) n = rank(key === 'H' ? id : 'H');
      if (n < 0) n = s.offers.findIndex((o) => o.kind === 'doctrine');
      if (!M.choose(s, Math.max(n, 0))) throw Error('choice');
    }
    if (s.status === 'choice') continue;
    history.push([s.t, s.counts.kills[0]]);
    if (s.weapons.some((w) => w.evolved && w.id === id) && evolved == null) {
      evolved = s.t;
      evolutionKO = s.counts.kills[0];
    }
    if (s.t >= 90 && !first90) first90 = snapshot();
    if (s.t >= evolved + 15 && !after) {
      after = snapshot();
      ko15 = after[0] - evolutionKO;
    }
    if (s.phase === 'clear' && clear == null) {
      clear = s.t;
      if (s.forgeToken && M.action(s, 'forge')) {
        const ix = s.offers.findIndex((o) => o.kind === 'fusion');
        if (ix >= 0) M.choose(s, ix);
      }
      fused = s.fusion;
      if (!fused) break;
      if (onFusion) return onFusion(s, M);
      fusionKO = s.counts.kills[0];
    }
    if (fused && s.t - clear >= 15) {
      fusion15 = s.counts.kills[0] - fusionKO;
      break;
    }
    if (i % 9 === 0) {
      let target;
      if (fused) {
        target = { x: p.x + Math.cos(s.t * 1.5), y: p.y + Math.sin(s.t * 1.5) };
      } else if (!rack.used) {
        target = rack;
        if (dist(rack) < 79) {
          M.interact(s);
          firstPick = s.t;
          continue;
        }
      } else if (s.boss) {
        const a = Math.atan2(p.y - s.boss.y, p.x - s.boss.x) + 0.36;
        target = { x: s.boss.x + 125 * Math.cos(a), y: s.boss.y + 125 * Math.sin(a) };
        if (s.boss.windupUntil > s.t && s.boss.windupUntil - s.t < 0.6) M.action(s, 'dash');
        if (s.charge >= 60 && dist(s.boss) < 280) M.action(s, 'support');
      } else if ((after && s.t >= 75) || s.t >= 105) {
        target = beacon;
        if (dist(beacon) < 68 && M.nearby(s)?.type === 'beacon') {
          M.interact(s);
          called = s.t;
        }
      } else {
        target = s.drops.filter((d) => d.type === 'xp' && dist(d) < 260).sort((a, b) => dist(a) - dist(b))[0];
        if (!target) target = { x: 800 + 170 * Math.cos(s.t), y: 2600 + 170 * Math.sin(s.t) };
      }
      const d = dist(target) || 1;
      input = { x: (target.x - p.x) / d, y: (target.y - p.y) / d };
    }
    M.step(s, 1 / 60, input);
    observe?.(s);
    s.events.length = 0;
  }
  return {
    seed,
    id,
    firstPick: Math.round(firstPick),
    evolved: Math.round(evolved),
    beforeEvolution: killsBefore(evolved),
    ko15,
    first90,
    called: Math.round(called),
    clear: Math.round(clear),
    fused,
    beforeFusion: fused ? killsBefore(clear) : null,
    fusion15,
    final: snapshot(),
    t: Math.round(s.t),
    score: s.counts.score,
  };
}
if (direct) {
  for (const seed of [16, 102, 103, 104, 105, 106, 107, 108, 109, 27, 81]
    .filter((seed) => M.supplyWeapons(M.createRun(seed)).join('') === 'FR')
    .slice(0, 3))
    for (const id of ['F', 'R']) console.log(JSON.stringify(sample(seed, id)));
}
