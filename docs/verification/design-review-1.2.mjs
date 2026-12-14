// Reproduce the 0.201 design review in memory. Run on e49a205's gameplay files.
// No browser, user storage, time-to-win, or player difficulty measurements.
import { createRun, interact, step, choose, spawnEnemy, weapon, summonBoss, damage, finish } from '../../src/frontline/model.js';
import { emptyProfile, settle, buyResearch } from '../../src/frontline/profile.js';
import { VERSION, RELICS } from '../../src/frontline/data.js';

const at = (s, o) => {
  Object.assign(s.player, { x: o.x, y: o.y });
  if (!interact(s)) throw Error('Interaction failed: ' + o.type);
};
const position = ({ x, y }) => [x, y];
const distinct = (rows) => new Set(rows.map((v) => JSON.stringify(v))).size;
function openings(operator) {
  const rows = Array.from({ length: 128 }, (_, i) => {
    const s = createRun(i + 1, operator);
    const site = (type) => s.sites.find((o) => o.type === type);
    at(s, site('supply'));
    if (s.overlay.type !== 'supply') throw Error('Unexpected nearby object');
    return {
      anchors: ['supply', 'beacon', 'vendor', 'event', 'risk', 'forge'].map((t) => position(site(t))),
      aids: s.drops.map((d) => [d.type, ...position(d)]),
      guns: s.offers.filter((o) => o.kind === 'weapon').map((o) => o.id),
      relic: s.offers.find((o) => o.kind === 'relic')?.id,
      risk: site('risk').risk,
      firstChest: position(site('chest')),
      firstParts: position(site('parts')),
    };
  });
  return {
    variants: Object.fromEntries(Object.keys(rows[0]).map((k) => [k, distinct(rows.map((r) => r[k]))])),
    defaultPair: rows[0].guns,
  };
}
const q = createRun(27), p = emptyProfile();
summonBoss(q);
damage(q, q.boss, 1e6, 'fixture');
at(q, q.wreck);
choose(q, 0);
q.player.invincible = 12;
for (let frame = 0; frame < 370; frame++) {
  if (q.status === 'choice') choose(q, 0);
  step(q, 1 / 60);
}
if (!q.capture) throw Error('Capture not equipped');
// Deliberately saturate both capped credit categories. This is a bound, not an ordinary run.
q.counts.kills[0] = 600;
q.counts.elites[0] = 5;
finish(q, true);
settle(p, q);
const upperBound = { credits: p.credits, qualified: p.unlocks.includes('fan_turret'), bought: buyResearch(p, 'fan_turret') };

const rocket = createRun(16, 'fio');
for (const [dx, dy] of [[65, 0], [0, -175], [10, -175], [-10, -175], [0, -185]])
  spawnEnemy(rocket, 'infantry', { x: rocket.player.x + dx, y: rocket.player.y + dy });
step(rocket, 1 / 60);
const full = createRun(16);
full.weapons = ['H', 'S', 'D'].map(weapon);
at(full, full.sites.find((o) => o.type === 'supply'));
const weaponOffered = full.offers.findIndex((o) => o.kind === 'weapon');
const risk = createRun(16);
at(risk, risk.sites.find((o) => o.type === 'risk'));
risk.events = [];
choose(risk, 0);
const reward = risk.events.find((e) => e.type === 'relic');
console.log(JSON.stringify({
  version: VERSION, seeds: '1..128', marco: openings('marco'), fio: openings('fio'),
  coastOnlyFirstReturn: upperBound,
  rocket: { origin: position(rocket.player), firstTarget: rocket.projectiles.find((b) => b.source === 'R')?.target },
  fullRack: { offered: full.offers[weaponOffered]?.id, accepted: weaponOffered >= 0 && choose(full, weaponOffered) },
  risk: { applied: risk.risks, reward, resolvesToRelic: !!reward && RELICS.some((r) => r.id === reward.id) },
}, null, 2));
