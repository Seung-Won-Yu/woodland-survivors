// Seeded 90-second follow-up after a final settlement fixture. No player damage overrides.
import { pathToFileURL } from 'node:url';
const M = await import(process.argv[2] ? pathToFileURL(process.argv[2]) : '../src/frontline/model.js');
import { emptyProfile, settle } from '../src/frontline/profile.js';
import assert from 'node:assert/strict';
for (const id of ['F', 'R'])
  for (const seed of [17, 103, 106]) {
    const p = emptyProfile(),
      won = M.createRun(seed - 1);
    won.counts.bosses = [0, 1, 2];
    M.finish(won, true);
    settle(p, won);
    const s = M.createRun(seed, 'marco', p);
    s.view = { width: 580, height: (580 * 844) / 390 };
    M.redeemHarborPass(p, s, id);
    const rack = s.sites.find((o) => o.type === 'supply'),
      hero = s.player;
    const dist = (o) => M.dist(hero, o);
    let input = {},
      firstHit = null,
      firstEvo = null;
    const src = id === 'F' ? 'carbon' : 'split';
    for (let tick = 0; tick < 5400 && s.status !== 'result'; tick++) {
      while (s.status === 'choice') {
        const wanted =
          s.overlay.type === 'supply' ? 'H' : s.weapons.find((w) => w.id === id).evolved ? 'H' : id;
        const index = s.offers.findIndex((o) => o.id === wanted);
        assert.ok(M.choose(s, Math.max(0, index)));
      }
      if (tick % 9 === 0) {
        let target = rack;
        if (!rack.used && dist(rack) < 70) {
          M.interact(s);
          continue;
        }
        if (rack.used)
          target = s.drops
            .filter((d) => d.type === 'xp' && dist(d) < 260)
            .sort((a, b) => dist(a) - dist(b))[0] || {
            x: 800 + 170 * Math.cos(s.t),
            y: 2600 + 170 * Math.sin(s.t),
          };
        const a = Math.atan2(target.y - hero.y, target.x - hero.x);
        input = { x: Math.cos(a), y: Math.sin(a) };
      }
      M.step(s, 1 / 60, input);
      s.events.length = 0;
      if (s.counts.damage[src] > 0) firstHit ??= Math.round(s.t);
      if (s.weapons[0].evolved) firstEvo ??= Math.round(s.t);
    }
    console.log(
      JSON.stringify({
        id,
        seed,
        firstHit,
        extraDamage: Math.round(s.counts.damage[src] || 0),
        firstEvo,
        hp: hero.hp,
        kills: s.counts.kills[0],
        pair: M.coastPlan(s)?.pair?.[2],
      }),
    );
  }
