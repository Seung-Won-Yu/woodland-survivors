// Compare role activation with the same H starter and coastal pickup.
// Reads exact positions, so these are scripted comparisons, not player difficulty estimates.
import { pathToFileURL } from 'node:url';
const M = await import(process.argv[2] ? pathToFileURL(process.argv[2]) : '../src/frontline/model.js');
function play(seed, operator, policy) {
  const s = M.createRun(seed, operator),
    p = s.player;
  s.weapons = [M.weapon('H')];
  s.usedWeapons = ['H'];
  s.view = { width: 580, height: (580 * 844) / 390 };
  const rack = s.sites.find((o) => o.type === 'supply');
  let input = {},
    evolution,
    first,
    activations = 0,
    previous = 0,
    longest = 0,
    moves = 0;
  const distance = (o) => M.dist(p, o);
  const history = [];
  for (let frame = 0; frame < 90 * 60 && s.status !== 'result'; frame++) {
    while (s.status === 'choice') {
      const id = s.weapons.find((w) => w.id === 'F')?.evolved ? 'H' : 'F';
      const i = s.offers.findIndex((o) => ['weapon', 'rank'].includes(o.kind) && o.id === id);
      if (!M.choose(s, Math.max(i, 0))) throw Error('choice');
    }
    if (frame % 10 === 0 && policy !== 'idle') {
      let t;
      if (!rack.used) {
        if (distance(rack) < 76) {
          M.interact(s);
          continue;
        }
        t = rack;
      } else if (policy === 'role') {
        if (operator === 'daon')
          t = s.drops
            .filter((d) => d.type === 'part' && distance(d) < 360)
            .sort((a, b) => distance(a) - distance(b))[0];
        else {
          const mark = s.enemies.find((e) => e.marked && distance(e) < 335);
          if (mark) {
            const a = Math.atan2(p.y - mark.y, p.x - mark.x) + 0.52;
            t = {
              x: mark.x + Math.min(154, distance(mark)) * Math.cos(a),
              y: mark.y + Math.min(154, distance(mark)) * Math.sin(a),
            };
          }
        }
        if (t) moves++;
      }
      t ??= s.drops
        .filter((d) => d.type === 'xp' && distance(d) < 260)
        .sort((a, b) => distance(a) - distance(b))[0];
      t ??= { x: 800 + 170 * Math.cos(s.t), y: 2600 + 170 * Math.sin(s.t) };
      const d = distance(t) || 1;
      input = { x: (t.x - p.x) / d, y: (t.y - p.y) / d };
    }
    M.step(s, 1 / 60, input);
    const count = operator === 'daon' ? s.partRewards * 6 + s.parts : s.weakHits;
    if (count > activations) {
      first ??= s.t;
      longest = Math.max(longest, s.t - previous);
      previous = s.t;
      activations = count;
    }
    history.push(s.counts.kills[0]);
    if (s.weapons.some((w) => w.id === 'F' && w.evolved)) evolution ??= history.length - 1;
    s.events.length = 0;
  }
  const e = evolution;
  return {
    seed,
    operator,
    policy,
    first: first ? Math.round(first) : null,
    longest: Math.round(Math.max(longest, s.t - previous)),
    activations,
    payoff:
      operator === 'daon' ? s.partRewards : s.counts.suppressions || Number(!!s.counts.damage.suppression),
    moves,
    pierceDamage: Math.round(s.counts.damage.suppression || 0),
    spawned: s.enemySequence,
    ko: history.at(-1),
    xp: s.counts.xpCollected,
    score: s.counts.score,
    hp: p.hp,
    time: Math.round(s.t),
    evolved: e ? Math.round(e / 60) : null,
    before: e ? history[e] - history[e - 900] : null,
    after: e ? history[e + 900] - history[e] : null,
  };
}
for (const seed of [16, 102, 105])
  for (const op of ['hajin', 'daon'])
    for (const policy of ['idle', 'xp', 'role']) console.log(JSON.stringify(play(seed, op, policy)));
