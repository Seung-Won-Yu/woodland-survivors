import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { VERSION, REGIONS, RELICS, CAPTURES, enlisted } from '../src/frontline/data.js';
import {
  createRun,
  coastPlan,
  DOCK, redeemHarborPass,
  buildStage, YARD, railVent, railPreference,
  levelOffers,
  xpNeeded,
  step,
  choose,
  gainXp,
  openLevel,
  stats,
  weapon,
  spawnEnemy,
  damage,
  summonBoss,
  interact,
  action,
  grantRelic,
  relicRoll,
  finish,
  segmentDistance,
  collectDrop,
  startResidual,
  lineLeft,
  edge,
  skies,
  tacticLevels,
  TURN,
} from '../src/frontline/model.js';
import { ORDERS, assign, fulfil } from '../src/frontline/orders.js';
import { coast } from './gun-balance-probe.mjs';
import {
  emptyProfile,
  settle,
  saveProfile,
  readProfile,
  STORAGE_KEY,
  RESCUE_KEY,
  buyResearch,
  researchOptions,
  packUp,
  stillMine,
  startGuns,
  nextMark,
} from '../src/frontline/profile.js';
import { golden, readPaint, wear } from '../src/frontline/paint.js';
import { cause } from '../src/frontline/guide.js';
import { dailyPlan, dailyRun } from '../src/frontline/daily.js';
const advance = (s, seconds, input = {}) => {
  for (let i = 0; i < seconds * 60; i++) step(s, 1 / 60, input);
};
const at = (s, type) => {
  const o = s.sites.find((o) => o.type === type && !o.used);
  assert.ok(o, type);
  s.player.x = o.x;
  s.player.y = o.y;
  return o;
};
// A boss stops at half health and turns. Tests about what follows its death skip that.
function fell(s) {
  s.boss.turned = true;
  damage(s, s.boss, 1e6, 'test');
}
// Tactics take two level cards of a run. Tests about the gun cards start with both chosen.
const drilled = (s) => Object.assign(s, { tactics: ['mine', 'ram'] });
const select = (s, kind) => {
  const n = s.offers.findIndex((o) => o.kind === kind);
  assert.notEqual(n, -1, kind);
  assert.ok(choose(s, n));
};
const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) || null, setItem: (k, v) => m.set(k, v) };
};

test('shipping catalog matches the design IDs, rarities, caps and stage supply', async () => {
  const c = JSON.parse(await readFile('docs/design/rift-design-contract-1.1.json', 'utf8'));
  assert.deepEqual(REGIONS, c.regions);
  assert.deepEqual(CAPTURES, c.captures);
  for (const item of [...c.loot.baseItems, ...c.loot.unlockItems]) {
    const r = RELICS.find((r) => r.id === item.id);
    assert.ok(r);
    assert.equal(r.rarity, item.rarity);
    assert.equal(r.stackCap, item.stackCap);
  }
  assert.equal(RELICS.length, 24);
});
test('90 seconds is an observation window, never a run ending', () => {
  const s = createRun(16);
  s.player.invincible = 1000;
  for (let i = 0; i < 5600; i++) {
    if (s.status === 'choice') choose(s, 0);
    step(s, 1 / 60, { x: 1, y: 0 });
  }
  assert.ok(s.t > 90);
  assert.notEqual(s.status, 'result');
  assert.equal(s.stage, 0);
  assert.equal(s.phase, 'field');
});
test('menus freeze combat, buffs and timer; real input resumes only after choice', () => {
  const s = createRun(16);
  gainXp(s, 8);
  openLevel(s);
  const time = s.t,
    expiry = (s.speedUntil = 5);
  advance(s, 5, { x: 1 });
  assert.equal(s.t, time);
  assert.equal(s.speedUntil, expiry);
  assert.equal(s.offers.length, 3);
  assert.ok(s.offers.some((c) => c.kind === 'rank'));
  choose(s, 0);
  assert.equal(s.pendingLevels, 0);
  advance(s, 1);
  assert.ok(s.t > 0.9);
});
test('L6 evolution changes H pierce, F cone/embers and R actual warheads', () => {
  for (const id of ['H', 'F', 'R']) {
    const s = createRun(16),
      w = weapon(id);
    s.weapons = [w];
    const base = stats(s, w);
    w.level = 5;
    s.status = 'choice';
    s.overlay = { type: 'level' };
    s.offers = [{ kind: 'rank', id, axes: ['power', 'tempo'], quality: 1 }];
    s.pendingLevels = 1;
    choose(s, 0);
    const evolved = stats(s, w);
    assert.equal(w.level, 6);
    assert.ok(w.evolved);
    assert.ok(evolved.damage > base.damage);
    if (id === 'H') assert.equal(evolved.pierce, base.pierce + 2);
    if (id === 'F') assert.ok(evolved.angle > base.angle);
    if (id === 'R') assert.equal(evolved.count, 2);
  }
});
test('rounds from the rifle, shotgun and drones pass through one man and stop in the second', () => {
  for (const id of ['H', 'S', 'D']) {
    const s = createRun(16);
    s.fixedDrill = true;
    s.weapons = [weapon(id)];
    s.enemies = [];
    const line = [60, 95, 130].map((d) => spawnEnemy(s, 'infantry', { x: s.player.x + d, y: s.player.y }));
    for (const e of line) Object.assign(e, { hp: 999, maxHp: 999, speed: 0, r: 14 });
    s.projectiles = [];
    step(s, 1 / 60);
    const shot = s.projectiles.find((b) => b.source === id);
    // A drone fires from beside the first man, so its round may already be through him.
    assert.equal(shot.pierce + shot.hits.length, 1, id);
    Object.assign(shot, { x: s.player.x, y: s.player.y, angle: 0, life: 1, pierce: 1, hits: [] });
    for (const e of line) e.hp = 999;
    s.projectiles = [shot];
    s.weapons = [];
    advance(s, 0.4);
    assert.deepEqual(line.map((e) => e.hp < 999), [true, true, false], id);
  }
});
test('a shotgun blast shoves soldiers back once and leaves elites standing', () => {
  const s = createRun(16);
  s.fixedDrill = true;
  s.weapons = [weapon('S')];
  s.enemies = [];
  const man = spawnEnemy(s, 'infantry', { x: s.player.x + 60, y: s.player.y }),
    elite = spawnEnemy(s, 'elite', { x: s.player.x + 60, y: s.player.y + 6 });
  for (const e of [man, elite]) Object.assign(e, { hp: 9999, maxHp: 9999, speed: 0 });
  const before = [man.x, elite.x];
  step(s, 1 / 60);
  s.weapons = [];
  advance(s, 0.3);
  assert.ok(man.hp < 9999 && elite.hp < 9999);
  assert.ok(man.x - before[0] > 10 && man.x - before[0] <= 14.1);
  assert.equal(elite.x, before[1]);
});
test('every gun a player can be handed carries a run off the coast', () => {
  for (const id of ['F', 'R', 'S', 'D', 'L'])
    for (const seed of [16, 33]) assert.ok(coast(seed, id).alive, `${id} ${seed}`);
});
test('same-seed reward identity is independent from combat random consumption', () => {
  const a = createRun(27),
    b = createRun(27);
  for (let i = 0; i < 30; i++) spawnEnemy(b);
  assert.equal(relicRoll(a, 'chest3'), relicRoll(b, 'chest3'));
});
test('Marco weak parts and Fio parts grow through different authoritative events', () => {
  const hajin = createRun(16, 'hajin'),
    daon = createRun(16, 'daon');
  for (const s of [hajin, daon]) {
    const e = spawnEnemy(s, 'elite', { x: 2400, y: 3000 });
    e.dir = -Math.PI / 2;
    s.player.x = 2400;
    s.player.y = 3070;
    damage(s, e, 70, 'H', true);
    assert.ok(e.weakBroken);
    if (s.operator === 'hajin') {
      assert.equal(s.weakBreaks, 1);
      assert.equal(s.drops.find((d) => d.type === 'gold').value, 5);
    } else {
      const d = s.drops.find((d) => d.type === 'part');
      assert.ok(d);
      collectDrop(s, d);
      for (let i = 0; i < 5; i++) collectDrop(s, { type: 'part', value: 1 });
      assert.equal(s.partRewards, 1);
      assert.equal(s.parts, 0);
      assert.equal(Object.keys(s.relics).length, 1);
      assert.ok(s.speedUntil > s.t);
    }
  }
});
test('boss death creates a usable gate; all three stages preserve build and clear old hazards', () => {
  const s = createRun(16);
  s.weapons[0].level = 6;
  s.weapons[0].evolved = true;
  grantRelic(s, 'magnetic_ring');
  for (let i = 0; i < 3; i++) {
    summonBoss(s);
    assert.ok(s.boss);
    fell(s);
    assert.ok(s.gate);
    assert.equal(s.phase, 'clear');
    s.pendingLevels = 0;
    s.status = 'playing';
    s.hazards.push({ type: 'mortar', x: 2400, y: 3050, life: 0.1, damage: 999, radius: 100 });
    Object.assign(s.player, s.gate);
    interact(s);
    if (i < 2) {
      select(s, 'advance');
      assert.equal(s.stage, i + 1);
      assert.equal(s.weapons[0].level, 6);
      assert.equal(s.relics.magnetic_ring, 1);
      assert.equal(s.hazards.length, 0);
    } else {
      select(s, 'extract');
      assert.ok(s.won);
      assert.equal(s.status, 'result');
    }
  }
  const p = emptyProfile();
  assert.ok(settle(p, s));
  const credits = p.credits;
  assert.ok(credits > 0);
  assert.equal(settle(p, s), false);
  assert.equal(p.credits, credits);
  const next = createRun(27, 'daon', p);
  assert.equal(next.level, 1);
  assert.equal(next.stage, 0);
  assert.equal(next.relics.magnetic_ring, undefined);
});
test('capturing does not consume a weapon slot and blueprint research changes next first supply', () => {
  const p = emptyProfile(),
    s = createRun(16, 'daon', p);
  summonBoss(s);
  fell(s);
  s.pendingLevels = 0;
  s.status = 'playing';
  Object.assign(s.player, s.wreck);
  interact(s);
  select(s, 'capture');
  s.player.invincible = 100;
  advance(s, 6.2);
  assert.equal(s.capture.id, 'fan_turret');
  assert.equal(s.weapons.length, 1);
  finish(s, true);
  settle(p, s);
  assert.ok(p.unlocks.includes('fan_turret'));
  p.credits = 100;
  assert.ok(buyResearch(p, 'fan_turret'));
  const next = createRun(27, 'daon', p);
  at(next, 'supply');
  interact(next);
  assert.ok(next.offers.some((c) => c.kind === 'capture-supply' && c.id === 'fan_turret'));
});
test('saved XP does not disappear through JSON Infinity conversion; prior key stays untouched', () => {
  const storage = memory();
  storage.setItem('operation-rift-profile-v2', JSON.stringify({ credits: 45, settings: { sound: false } }));
  const { profile: p } = readProfile(storage);
  assert.equal(p.credits, 45);
  const s = createRun(16);
  s.drops.push({ type: 'xp', x: 200, y: 200, value: 7, expires: Infinity });
  p.active = s;
  assert.ok(saveProfile(p, storage));
  const q = readProfile(storage).profile;
  assert.ok(q.active.drops.find((d) => d.value === 7).expires > 1e9);
  assert.equal(JSON.parse(storage.getItem('operation-rift-profile-v2')).credits, 45);
});
test('poor/cancelled vendor and repeated interactions do not duplicate rewards', () => {
  const s = createRun(16);
  const o = at(s, 'supply');
  interact(s);
  choose(s, 0);
  assert.equal(o.used, true);
  const count = s.weapons.length;
  interact(s);
  assert.equal(s.weapons.length, count);
  s.status = 'playing';
  at(s, 'vendor');
  interact(s);
  s.gold = 0;
  assert.equal(choose(s, 0), false);
  assert.equal(s.status, 'choice');
});
test('full-step line collision sees a projectile crossing a thin target', () => {
  assert.equal(segmentDistance({ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 100, y: 0 }), 0);
  assert.equal(segmentDistance({ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 100, y: 20 }), 20);
});
test('all stage boss warnings and capture weapons advance without invalid state', () => {
  for (let i = 0; i < 3; i++) {
    const s = createRun(27);
    s.stage = i;
    s.player.invincible = 1000;
    s.capture = { id: CAPTURES[i].id, cooldown: 0 };
    summonBoss(s);
    for (let n = 0; n < 1200; n++) {
      step(s, 1 / 60);
      if (s.status === 'choice') choose(s, 0);
      assert.ok(Number.isFinite(s.player.hp));
    }
    assert.ok(s.boss || s.phase === 'clear');
    assert.ok(s.hazards.every((h) => Number.isFinite(h.life)));
  }
});
test('residual trade is optional and consumes risk once, not repeated free rewards', () => {
  const s = createRun(16);
  s.gate = { x: 2400, y: 3050 };
  assert.ok(startResidual(s));
  assert.equal(s.threat, 1);
  assert.equal(startResidual(s), false);
  s.residualDone = true;
  s.residual = null;
  assert.equal(startResidual(s), false);
});

test('ordinary H fire really hits a horizontal target; visual muzzle offsets never displace collision', () => {
  const s = createRun(16);
  s.player.x = 2400;
  s.player.y = 2500;
  const e = spawnEnemy(s, 'infantry', { x: 2500, y: 2500 });
  e.speed = 0;
  advance(s, 0.5);
  assert.ok(e.hp < e.maxHp);
});
test('state reset keeps a coast start on the beach and clears stage-only events', () => {
  const s = createRun(16);
  assert.equal(s.player.x, 500);
  assert.ok(s.props.some((p) => p.type === 'palm'));
  assert.ok(s.sites.find((p) => p.type === 'supply').x - s.player.x < 150);
});

test('a run that cannot be read costs that run alone, and the record keeps a copy', () => {
  for (const spoil of [() => ({ version: VERSION }), () => ({ ...structuredClone(createRun(16)), effects: undefined }), () => { const s = structuredClone(createRun(16)); s.player.hp = null; return s; }]) {
    const storage = memory(),
      p = emptyProfile();
    p.credits = 777;
    p.active = spoil();
    const raw = JSON.stringify(p);
    storage.setItem(STORAGE_KEY, raw);
    const loaded = readProfile(storage);
    assert.match(loaded.warning, /그대로/);
    assert.equal(loaded.profile.active, null);
    assert.equal(loaded.profile.credits, 777);
    assert.equal(storage.getItem(RESCUE_KEY), raw);
    assert.equal(saveProfile(loaded.profile, storage), true);
  }
});

test('paid loot reveal freezes combat without spending twice or regranting the item', () => {
  const s = createRun(16);
  at(s, 'chest');
  s.gold = 30;
  assert.ok(interact(s));
  assert.equal(s.overlay.type, 'loot');
  assert.equal(s.gold, 10);
  const count = s.counts.relics;
  const t = s.t;
  advance(s, 2);
  assert.equal(s.t, t);
  assert.ok(choose(s, 0));
  assert.equal(s.counts.relics, count);
  assert.equal(s.gold, 10);
});
test('coast engine weak point follows the hull and cannot be hit from front during recovery', () => {
  const s = createRun(16);
  summonBoss(s);
  const b = s.boss;
  b.dir = Math.PI;
  b.hullAngle = 0;
  b.exposed = 100;
  b.weakHp = 999;
  s.player.x = b.x + 110;
  s.player.y = b.y;
  damage(s, b, 10, 'H', true);
  assert.equal(b.weakHp, 999);
  s.player.x = b.x - 110;
  damage(s, b, 10, 'H', true);
  assert.ok(b.weakHp < 999);
});
test('coast hull stays locked throughout charge and recovery while turret tracks', () => {
  const s = createRun(16);
  summonBoss(s);
  const b = s.boss;
  b.warmup = 0;
  b.hullAngle = 0.5;
  b.charge = { angle: 0.5, left: 0.05 };
  b.weakBroken = true;
  s.player.invincible = 10;
  advance(s, 0.1);
  assert.equal(b.hullAngle, 0.5);
  assert.ok(b.recoveringUntil > s.t);
  s.player.x = b.x - 200;
  s.player.y = b.y;
  advance(s, 0.3);
  assert.equal(b.hullAngle, 0.5);
  assert.notEqual(b.dir, 0.5);
});
test('0.200 progress migrates without resetting level, currency or current weapons', () => {
  const storage = memory(),
    p = emptyProfile(),
    s = createRun(16);
  s.version = '0.200.0';
  s.level = 8;
  s.gold = 77;
  s.weapons[0].level = 6;
  s.weapons[0].evolved = true;
  p.active = s;
  p.credits = 123;
  saveProfile(p, storage);
  const out = readProfile(storage);
  assert.equal(out.warning, '');
  assert.equal(out.profile.active.version, VERSION);
  assert.equal(out.profile.active.level, 8);
  assert.equal(out.profile.active.gold, 77);
  assert.equal(out.profile.credits, 123);
});

test('supply symbols, prices and role-specific parts are consistent before interaction', async () => {
  const { siteInfo, SITE_STYLE } = await import('../src/frontline/presentation.js');
  const s = createRun(16);
  const state = JSON.stringify(s);
  assert.equal(
    new Set(['supply', 'chest', 'parts', 'forge', 'risk', 'vendor'].map((id) => SITE_STYLE[id].symbol)).size,
    6,
  );
  assert.match(siteInfo(s, { type: 'supply' }).detail, /무료/);
  assert.ok(siteInfo(s, { type: 'chest' }).blocked);
  s.gold = 20;
  assert.equal(siteInfo(s, { type: 'chest' }).blocked, false);
  assert.match(siteInfo(s, { type: 'parts' }).detail, /5 G/);
  s.operator = 'daon';
  assert.match(siteInfo(s, { type: 'parts' }).detail, /부품/);
  assert.equal(s.rng, JSON.parse(state).rng);
});
test('flame plume remains finite, bounded by its attack radius and deterministic', async () => {
  const { plumePieces } = await import('../src/frontline/presentation.js');
  for (const evolved of [false, true])
    for (const reduced of [false, true])
      for (const t of [0, 0.1, 1, 5, 100]) {
        const f = { radius: 180, width: 1.3, evolved };
        const a = plumePieces(f, t, reduced);
        assert.deepEqual(a, plumePieces(f, t, reduced));
        for (const p of a) {
          assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
          assert.ok(Math.hypot(p.x, p.y) + p.size * 1.5 <= f.radius);
        }
      }
});

test('coast landing and offers vary by seed without consuming combat randomness', async () => {
  const { supplyWeapons, dist } = await import('../src/frontline/model.js');
  const layouts = new Set();
  for (const [id, expected] of [
    ['H', ['FD', 'FR', 'SR']],
    ['F', ['SH', 'SR']],
    ['R', ['FD', 'FH', 'SH']],
  ]) {
    const found = new Set();
    for (let seed = 1; seed <= 128; seed++) {
      const s = createRun(seed);
      s.weapons = [weapon(id)];
      const o = s.sites.find((o) => o.type === 'supply');
      const [bomb, magnet] = s.drops;
      layouts.add([o.x, o.y].join());
      assert.ok((o.x - s.spawn.x) * (bomb.x - s.spawn.x) < 0 && magnet.y < o.y);
      assert.ok(o.x > 304 && dist(o, s.spawn) > 95 && dist(o, s.spawn) < 200);
      assert.ok(s.sites.every((p) => p === o || dist(p, o) >= 150));
      const before = s.rng;
      const pair = supplyWeapons(s);
      found.add(pair.join(''));
      at(s, 'supply');
      interact(s);
      assert.equal(s.rng, before);
      assert.deepEqual(
        s.offers.slice(0, 2).map((c) => c.id),
        pair,
      );
      assert.equal(s.offers.length, 3);
      assert.ok(
        !['thermobaric_heart', 'storm_relay', 'resonance_transmitter', 'capture_lens'].includes(
          s.offers[2].id,
        ),
      );
      if (id !== 'F') assert.notEqual(s.offers[2].id, 'carbon_catalyst');
      if (id !== 'R') assert.notEqual(s.offers[2].id, 'split_fuse');
    }
    assert.deepEqual([...found].sort(), expected);
  }
  assert.equal(layouts.size, 4);
  assert.deepEqual(supplyWeapons(createRun(16)), ['F', 'R']);
});

test('full and excluded racks have no duplicate or unselectable rewards', () => {
  for (const slots of [['H'], ['H', 'S', 'D']]) {
    const s = createRun(16);
    s.weapons = slots.map(weapon);
    s.excluded = ['F', 'D'];
    at(s, 'supply');
    interact(s);
    assert.equal(new Set(s.offers.map((c) => c.id)).size, s.offers.length);
    s.offers.forEach((c, i) => {
      assert.ok(!s.excluded.includes(c.id));
      const trial = structuredClone(s);
      assert.equal(choose(trial, i), true);
      assert.ok(trial.sites.find((o) => o.type === 'supply').used);
    });
  }
});
test('near runner vs distant pack: ignition, cluster strike and split volley', () => {
  for (const id of ['F', 'R', 'R6']) {
    const s = createRun(16);
    s.weapons = [{ ...weapon(id[0]), evolved: id === 'R6', level: id === 'R6' ? 6 : 1 }];
    const foes = [
      [75, 0],
      [0, -192],
      [18, -192],
      [-18, -192],
      [0, -222],
    ].map(([x, y]) => {
      const e = spawnEnemy(s, 'infantry', { x: 500 + x, y: 3050 + y });
      e.speed = 0;
      return e;
    });
    step(s, 1 / 60);
    if (id === 'F') {
      assert.ok(foes[0].burnUntil > 0);
      assert.ok(foes.slice(1).every((e) => e.burnUntil === 0));
    } else {
      assert.equal(s.projectiles[0].target.y, 2858);
      if (id === 'R6') assert.equal(s.projectiles[1].target.x, 575);
    }
    advance(s, 0.75);
    assert.equal(s.counts.kills[0], { F: 1, R: 4, R6: 5 }[id]);
  }
});
test('the coast opens in contact and later squads run in from outside the viewport', () => {
  for (const [width, height] of [
    [580, 1255],
    [1100, 620],
  ]) {
    const s = createRun(16);
    s.view = { width, height };
    advance(s, 0.2);
    const first = s.enemies.filter((e) => e.squad);
    assert.ok(first.length >= 9);
    assert.ok(first.some((e) => Math.abs(e.x - s.player.x) < width / 2 && Math.abs(e.y - s.player.y) < height / 2));
    const seen = new Set(first.map((e) => e.id));
    while (s.squads < 2) step(s, 1 / 60);
    const next = s.enemies.filter((e) => e.squad && !seen.has(e.id));
    assert.ok(next.length >= 9);
    const right = Math.max(s.player.x + width / 2, width),
      top = Math.min(s.player.y - height / 2, 3600 - height),
      bottom = Math.max(s.player.y + height / 2, height);
    assert.ok(next.every((e) => e.x > right - 5 || e.y < top + 5 || e.y > Math.min(bottom, 3600) - 5));
  }
});

test('a run in progress survives an update from every release since 0.200, and from none after this one', () => {
  const current = Number(VERSION.split('.')[1]);
  const reload = (version) => {
    const p = emptyProfile(),
      s = createRun(16),
      box = {};
    s.version = version;
    p.active = s;
    p.credits = 77;
    const storage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => (box[k] = v) };
    assert.ok(saveProfile(p, storage));
    return readProfile(storage).profile;
  };
  for (let minor = 200; minor <= current; minor++) {
    const p = reload(`0.${minor}.0`);
    assert.equal(p.active?.version, VERSION, `0.${minor}.0`);
    assert.equal(p.credits, 77);
  }
  for (const version of ['0.199.0', `0.${current + 1}.0`, undefined]) {
    const p = reload(version);
    assert.equal(p.active, null, String(version));
    assert.equal(p.credits, 77);
  }
});
test('a squad man still falls to one rifle round on the hardest grade', () => {
  for (const grade of [0, 1, 2, 3]) {
    const s = createRun(16, 'hajin', {}, grade);
    advance(s, 0.2);
    const e = s.enemies.find((e) => e.squad);
    assert.ok(e.maxHp <= stats(s, weapon('H')).damage, `grade ${grade}`);
  }
});
test('a squad man is worth less, falls to one round and never arrives as a backlog in an older save', () => {
  const s = createRun(16);
  advance(s, 0.2);
  const e = s.enemies.find((e) => e.squad);
  assert.ok(e.hp <= 10);
  const before = s.counts.xpCreated;
  damage(s, e, 999);
  assert.ok(s.counts.xpCreated - before > 0 && s.counts.xpCreated - before < 1);
  const old = createRun(16);
  old.stageTime = 30;
  delete old.squads;
  step(old, 1 / 60);
  assert.equal(old.enemies.filter((e) => e.squad).length, 0);
  // Squads stay on the coast approach.
  const rail = createRun(16);
  rail.stage = 1;
  buildStage(rail);
  advance(rail, 4);
  assert.ok(!rail.enemies.some((e) => e.squad));
});

test('L6 flame draws a damaging trail only while moving, even when no targets are in sight', () => {
  const s = createRun(16);
  s.weapons = [{ ...weapon('F'), level: 6, evolved: true, cooldown: 5 }];
  step(s, 1 / 60);
  assert.equal(s.hazards.length, 0);
  for (let n = 0; n < 32; n++) step(s, 1 / 60, { x: 1 });
  assert.ok(s.hazards.filter(h => h.trail).length >= 2);
  const e = spawnEnemy(s, 'infantry', { x: 520, y: 3050 });
  e.speed = 0;
  advance(s, 0.4);
  assert.ok(s.counts.damage.embers > 0);
  assert.equal(s.counts.damage.F, undefined);
  advance(s, 2.3);
  assert.equal(s.hazards.filter(h => h.trail).length, 0);
});

test('evolved rocket pair hits separate moving packs with distinct timed impacts', () => {
  const s = createRun(16);
  s.weapons = [{ ...weapon('R'), level: 6, evolved: true }];
  for (const sign of [-1, 1])
    for (const dx of [-22, 0, 22])
      spawnEnemy(s, 'infantry', { x: 500 + dx, y: 3050 + 155 * sign });
  advance(s, 0.7);
  const hits = s.effects.filter(f => f.kind === 'blast' && f.evolved);
  assert.equal(hits.length, 2);
  assert.ok(Math.abs(hits[0].life - hits[1].life) >= 0.08);
  assert.ok(Math.abs(hits[0].y - hits[1].y) > 180);
  assert.equal(s.counts.kills[0], 6);
});

test('evolution surge enters beyond the viewport at corners, even with blocked lanes', () => {
  for (const stage of [0, 1, 2]) {
    for (const [width, height] of [[580,1255],[1100,620]]) {
      for (const x of [320, 4580]) for (const y of [160, 3440]) {
        const s = createRun(16);
        s.view = { width, height };
        s.stage = stage;
        Object.assign(s.player, {x,y});
        const cx = Math.max(width/2, Math.min(x, 4800-width/2));
        const cy = Math.max(height/2, Math.min(y, 3600-height/2));
        s.props = [{x:cx+width/2+50,y,solid:true,w:150}];
        s.weapons = [{ ...weapon('F'), level: 5 }];
        s.offers = [{kind:'rank', id:'F', axes:['power'], quality:0}];
        s.status = 'choice';
        s.overlay = {type:'level'};
        choose(s,0);
        step(s,1/60);
        assert.equal(s.enemies.length,21);
        assert.ok(s.enemies.every(e => Math.abs(e.x-cx)>width/2 || Math.abs(e.y-cy)>height/2));
        s.phase = 'clear';
        step(s,1/60);
        assert.equal(s.surge,null);
      }
    }
  }
});

test('15 second drill compares identical formations and counts actual weapon outcomes', async () => {
  const { startDrill, DURATION } = await import('../src/frontline/training/drill.js');
  const model = await import('../src/frontline/model.js');
  for (const seed of [16,27,81]) {
    const runs = ['F','R'].map(id => startDrill(model,seed,id));
    for (const s of runs) {
      s.view = {width:580,height:1255};
      assert.ok(s.events.some(e => e.type === 'evolve'));
      for (let frame = 0; frame < DURATION; frame++) {
        const [x,y] = [[1,0],[0,1],[-1,0],[0,-1]][Math.floor(frame/60)%4];
        step(s,1/60,{x,y});
      }
      assert.equal(s.status,'playing');
      assert.equal(s.enemySequence,243);
      assert.ok(s.counts.kills[0] > 180);
      assert.ok(s.enemies.length < 280);
    }
    assert.ok(runs[0].counts.emberKills > 20);
    assert.ok(runs[1].counts.splitVolleys >= 7);
    assert.equal(runs[1].counts.emberKills,undefined);
    assert.equal(runs[0].counts.splitVolleys,undefined);
  }
});

test('first rack keeps the promised link through a third gun, then free tuning unlocks fusion', () => {
  for (const [id, link] of [['F', 'incendiary'], ['R', 'conduction']]) {
    const s = drilled(createRun(16));
    at(s, 'supply');
    assert.ok(interact(s));
    assert.ok(choose(s, s.offers.findIndex(o => o.id === id)));
    s.weapons.push(weapon(id === 'F' ? 'R' : 'F'));
    assert.equal(coastPlan(s).pair[2], link);
    for (let i = 0; i < 9; i++) {
      gainXp(s, xpNeeded(s.level));
      openLevel(s);
      assert.equal(s.offers[0].id, i < 5 ? id : 'H');
      // The mark is for the last two cards before the new shape, not for every card of the plan.
      const { level } = s.weapons.find(w => w.id === s.offers[0].id);
      assert.equal(!!s.offers[0].focus, level === 3 || level === 4);
      assert.ok(s.offers.some(o => !o.focus));
      assert.ok(choose(s, 0));
    }
    assert.ok(coastPlan(s).lead.evolved);
    summonBoss(s);
    fell(s);
    assert.ok(action(s, 'forge'));
    select(s, 'tune');
    assert.ok(s.forgeToken);
    assert.ok(coastPlan(s).ready);
    assert.ok(!s.offers.some(o => o.kind === 'tune'));
    assert.equal(s.offers[0].id, link);
    select(s, 'fusion');
    assert.equal(s.fusion, link);
    assert.equal(s.forgeToken, false);
    assert.equal(coastPlan(s), null);
  }
});
test('coast focus is optional and ends outside the coast', () => {
  const s = createRun(16);
  assert.equal(coastPlan(s), null);
  at(s, 'supply');
  interact(s);
  select(s, 'weapon');
  const planned = s.weapons[1];
  assert.equal(levelOffers(s)[0].id, planned.id);
  assert.ok(!levelOffers(s)[0].focus);
  planned.level = 4;
  assert.ok(levelOffers(s)[0].focus);
  s.stage = 1;
  assert.ok(!levelOffers(s).some(o => o.focus));
});
test('moving across XP pulls only the forward trail and keeps it after turning', () => {
  const s = createRun(16);
  const gems = [-119, 119].map(dx => ({
    x: s.player.x + dx, y: s.player.y, type: 'xp', value: 1, expires: 10,
  }));
  s.drops.push(...gems);
  advance(s, 0.1);
  assert.ok(gems.every(d => !d.pulled));
  step(s, 1 / 60, { x: 1, y: 0 });
  assert.ok(gems[1].pulled && !gems[0].pulled);
  advance(s, 0.4, { x: 0, y: -1 });
  assert.equal(s.counts.xpCollected, 1);
});
test('coast recovery rewards a rear hit, never a frontal hit, and limits new escorts', () => {
  const s = createRun(16);
  summonBoss(s);
  const b = s.boss;
  b.hullAngle = 0;
  b.recoveringUntil = 2.5;
  s.player.y = b.y;
  s.player.x = b.x + 130;
  const weak = b.weakHp;
  damage(s, b, 10, 'H', true);
  assert.equal(b.weakHp, weak);
  s.player.x = b.x - 130;
  damage(s, b, 10, 'H', true);
  assert.equal(weak - b.weakHp, 21);
  s.weapons = [];
  s.spawnBudget = 40;
  step(s, 1 / 60);
  assert.ok(s.enemies.length <= 24 && s.spawnBudget <= 1);
});
test('coast boss arrival disperses an existing swarm without granting kills', () => {
  const s = createRun(16);
  s.weapons = [];
  for (let i = 0; i < 80; i++) spawnEnemy(s, 'infantry', { x: 1700 + i, y: 2600 });
  summonBoss(s);
  assert.equal(s.enemies.filter(e => e.retreatUntil).length, 56);
  advance(s, 1.5);
  assert.equal(s.enemies.length, 24);
  assert.equal(s.counts.kills[0], 0);
});
test('rear overheat still pays after part break without duplicating its reward', () => {
  const s = createRun(16);
  summonBoss(s);
  const b = s.boss;
  b.hullAngle = 0;
  s.player.x = b.x - 130;
  s.player.y = b.y;
  b.weakHp = 1;
  damage(s, b, 10, 'H', true);
  assert.equal(b.weakBroken, true);
  const hp = b.hp;
  b.recoveringUntil = 2.5;
  damage(s, b, 10, 'H', true);
  assert.ok([21,42].includes(hp - b.hp));
  assert.equal(s.weakBreaks, 1);
  assert.equal(s.events.filter(e => e.type === 'elite-break').length, 1);
});
test('optional fusion waves never lock the gate or follow the player to rail', () => {
  const s = createRun(16);
  s.weapons = ['H','F'].map(id => ({ ...weapon(id), level: 6, evolved: true }));
  summonBoss(s);
  fell(s);
  action(s, 'forge');
  select(s, 'fusion');
  step(s, 1 / 60);
  assert.ok(s.surge.fusion && s.enemies.length >= 18);
  Object.assign(s.player, s.gate);
  interact(s);
  select(s, 'advance');
  assert.equal(s.surge, null);
  assert.equal(s.stage, 1);
  assert.equal(s.fusion, 'incendiary');
});

function railRun(id) {
  const s = createRun(16);
  s.stage = 1;
  buildStage(s);
  s.weapons = ['H', id].map((key) => ({ ...weapon(key), level: 6, evolved: true }));
  return s;
}
test('the service track requires alternating pads and rewards the detour once', () => {
  const s = railRun('F');
  assert.equal(railPreference(s), 'F');
  const pass = (i) => {
    Object.assign(s.player, YARD[i % 2]);
    step(s, 1 / 60, { x: 1 });
  };
  pass(0);
  pass(0);
  assert.equal(s.rail.charge, 2);
  for (let i = 1; i < 5; i++) pass(i);
  assert.equal(s.rail.route, 'F');
  assert.equal(s.relics.carbon_catalyst, 1);
  assert.equal(s.counts.xpCollected, 48);
  const r = railRun('R');
  Object.assign(r.player, YARD[0]);
  step(r, 1 / 60, { x: 1 });
  assert.equal(r.rail.charge, 1);
});
test('rail vents alternate, cancel a marked crossing on ignition and respect cooldown', () => {
  const s = railRun('F');
  s.rail.route = 'F';
  at(s, 'beacon');
  interact(s);
  const b = s.boss;
  Object.assign(s.player, railVent(s));
  s.hazards.push({ type: 'line', rail: true, x: 0, y: 0, tx: 0, ty: 4000, width: 36, life: 1, damage: 14 });
  step(s, 1 / 60, { x: 1 });
  assert.equal(s.counts.ignitions, 1);
  assert.equal(s.player.shield, 8);
  assert.ok(!s.hazards.some((h) => h.type === 'line'));
  assert.ok(b.hp < b.maxHp);
  assert.ok(railVent(s).x > b.x);
  Object.assign(s.player, railVent(s));
  advance(s, 0.25);
  assert.equal(s.counts.ventHits, 1);
});
test('the jet keeps the train alight and turns on whoever closes in behind', () => {
  const duel = () => {
    const s = railRun('F');
    s.weapons = [{ ...weapon('F'), level: 6, evolved: true }];
    at(s, 'beacon');
    interact(s);
    s.enemies = [];
    s.boss.warmup = 9;
    Object.assign(s.player, { x: s.boss.x, y: s.boss.y + 140 });
    return s;
  };
  const aim = (s) => {
    s.weapons[0].cooldown = 0;
    step(s, 1 / 60);
    return Math.sin(s.player.dir);
  };
  const s = duel();
  const e = spawnEnemy(s, 'infantry', { x: s.player.x, y: s.player.y + 70 });
  Object.assign(e, { speed: 0, hp: 9999, maxHp: 9999 });
  assert.ok(aim(s) < -0.9, 'an unlit train comes first');
  assert.ok(s.boss.burnUntil > s.t);
  assert.ok(aim(s) > 0.9, 'then the soldier behind');
  s.boss.burnUntil = s.t + 0.1;
  assert.ok(aim(s) < -0.9, 'and back before the fire dies');
  s.boss.exposed = s.t + 1;
  assert.ok(aim(s) < -0.9, 'an open weak point always wins');
  const alone = duel();
  aim(alone);
  assert.ok(aim(alone) < -0.9, 'nobody else around');
});
test('fire finishes a soldier but only singes armour', () => {
  const burnt = (kind) => {
    const s = createRun(16);
    s.weapons = [weapon('F')];
    s.player.invincible = 99;
    const e = spawnEnemy(s, kind, { x: s.player.x + 90, y: s.player.y });
    Object.assign(e, { speed: 0, hp: 9999, maxHp: 9999 });
    step(s, 1 / 60);
    return e.burn / stats(s, s.weapons[0]).damage;
  };
  assert.ok(Math.abs(burnt('infantry') - 0.7) < 1e-9);
  assert.ok(Math.abs(burnt('elite') - 0.35) < 1e-9);
});
test('one drone round drops a coast soldier on every grade', () => {
  for (const grade of [0, 1, 2, 3]) {
    const s = createRun(16, 'hajin', {}, grade),
      e = spawnEnemy(s, 'infantry', { x: s.player.x + 100, y: s.player.y });
    assert.ok(stats(s, weapon('D')).damage >= e.maxHp, `grade ${grade}`);
  }
});
test('drones share out the men in reach and hold fire once every one of them is as good as down', () => {
  const patrol = (n, hp) => {
    const s = createRun(16);
    s.fixedDrill = true;
    s.weapons = [weapon('D')];
    s.projectiles = [];
    s.enemies = [];
    for (let i = 0; i < n; i++)
      Object.assign(spawnEnemy(s, 'infantry', { x: s.player.x + 170, y: s.player.y + 60 * i }), { hp, maxHp: hp, speed: 0 });
    step(s, 1 / 60);
    return s;
  };
  const aims = (s) => s.projectiles.filter((p) => p.source === 'D').map((p) => s.enemies.findIndex((e) => e.id === p.claim));
  assert.deepEqual(aims(patrol(2, 22)), [0, 1], 'a man each');
  assert.deepEqual(aims(patrol(1, 50)), [0, 0], 'two rounds when he needs two');
  const s = patrol(1, 22);
  assert.deepEqual(aims(s), [0], 'and one when he needs one');
  s.player.dir = 2;
  s.weapons[0].cooldown = 0;
  step(s, 1 / 60);
  assert.equal(aims(s).length, 1, 'nothing more while it is in the air');
  assert.equal(s.player.dir, 2);
  spawnEnemy(s, 'infantry', { x: s.player.x - 170, y: s.player.y });
  advance(s, 0.1);
  assert.ok(s.projectiles.some((p) => p.claim === s.enemies.at(-1).id), 'the held round goes to the next man at once');
});
test('a boss up close does not draw every drone off the men around it', () => {
  const s = railRun('D');
  s.weapons = [weapon('D')];
  at(s, 'beacon');
  interact(s);
  s.enemies = [];
  s.boss.warmup = 9;
  Object.assign(s.player, { x: s.boss.x, y: s.boss.y + 60 });
  const e = spawnEnemy(s, 'infantry', { x: s.player.x, y: s.player.y + 120 });
  s.weapons[0].cooldown = 0;
  step(s, 1 / 60);
  assert.deepEqual(new Set(s.projectiles.filter((p) => p.source === 'D').map((p) => p.claim)), new Set([s.boss.id, e.id]));
});
test('split rockets target both signal towers and a saved pair grants a single signal reward', () => {
  let s = railRun('R');
  Object.assign(s.player, { x: 2800, y: 2260 });
  step(s, 1 / 60);
  const relayIds = s.enemies.filter((e) => e.relay).map((e) => e.id);
  assert.equal(relayIds.length, 2);
  assert.deepEqual(
    new Set(s.projectiles.filter((p) => p.source === 'R').map((p) => p.lockId)),
    new Set(relayIds),
  );
  const storage = memory(),
    profile = emptyProfile();
  profile.active = s;
  saveProfile(profile, storage);
  s = readProfile(storage).profile.active;
  for (const e of s.enemies.filter((e) => e.relay)) damage(s, e, 1e5, 'R', true);
  step(s, 1 / 60);
  assert.equal(s.rail.route, 'R');
  assert.equal(s.relics.split_fuse, 1);
  assert.equal(s.counts.kills[1], 0);
});
test('linked towers discharge once, train death cancels fire, port has no rail state', () => {
  const s = railRun('R');
  s.rail.route = 'R';
  at(s, 'beacon');
  interact(s);
  const b = s.boss;
  const towers = s.enemies.filter((e) => e.relay === 'train');
  assert.equal(towers.length, 2);
  damage(s, towers[0], 10, 'R', true);
  damage(s, towers[0], 1e5, 'H');
  damage(s, towers[0], 1e5, 'R');
  assert.equal(s.counts.railBreaks, 1);
  assert.equal(s.counts.overloads, 1);
  assert.ok(Math.abs(b.hp / b.maxHp - 0.81) < 1e-6);
  s.hazards.push({ type: 'line', rail: true, life: 0.1 });
  fell(s);
  assert.ok(!s.hazards.some((h) => h.rail));
  assert.equal(towers[1].hp, 0);
  Object.assign(s.player, s.gate);
  interact(s);
  select(s, 'advance');
  assert.equal(s.stage, 2);
  assert.equal(s.rail, null);
  assert.equal(s.enemies.length, 0);
});
test('direct approach stays open and broken rail armor removes outer strikes', () => {
  const s = railRun('F');
  at(s, 'beacon');
  interact(s);
  assert.ok(s.boss && !s.rail.route);
  const b = s.boss;
  b.warmup = 0;
  for (const broken of [false, true]) {
    b.cooldown = 0;
    b.weakBroken = broken;
    s.hazards = [];
    step(s, 1 / 60);
    const lines = s.hazards.filter((h) => h.type === 'line');
    assert.equal(lines.length, broken ? 1 : 3);
    assert.ok(lines.some((h) => segmentDistance(h, { x: h.tx, y: h.ty }, s.player) < 2));
  }
});
test('completed siding offers its weapon at L6 through L9 and respects exclusions and level cap', () => {
  for (const id of ['F', 'R']) {
    const s = railRun(id);
    s.rail.route = id;
    for (let i = 6; i < 10; i++) {
      s.weapons[1].level = i;
      const offer = levelOffers(s)[0];
      assert.equal(offer.id, id);
    }
    s.excluded.push(id);
    assert.ok(!levelOffers(s).some((o) => o.id === id));
    s.excluded = [];
    s.weapons[1].level = 10;
    assert.ok(!levelOffers(s).some((o) => o.id === id));
  }
});
test('missing or stale rocket charge only gives a partial relay discharge', () => {
  const s = railRun('F');
  s.rail.route = 'R';
  at(s, 'beacon');
  interact(s);
  const b = s.boss,
    towers = s.enemies.filter((e) => e.relay);
  damage(s, towers[0], 1, 'R', true);
  advance(s, 2.6);
  const hp = b.hp;
  for (const e of towers) damage(s, e, 9999, 'H');
  assert.equal(s.counts.overloads, undefined);
  assert.ok(Math.abs(hp - b.hp - b.maxHp * 0.16) < 1e-5);
});
test('an unlit vent does not give ignition protection or cancel a salvo', () => {
  const s = railRun('R');
  s.rail.route = 'F';
  at(s, 'beacon');
  interact(s);
  Object.assign(s.player, railVent(s));
  s.hazards.push({ type: 'line', rail: true, x: 0, y: 0, tx: 0, ty: 4000, width: 36, life: 1, damage: 14 });
  step(s, 1 / 60);
  assert.equal(s.counts.ventHits, 1);
  assert.ok(!s.counts.ignitions && !s.player.shield);
  assert.ok(s.hazards.some((h) => h.type === 'line'));
});

test('junction framing keeps the train below its HUD at the signal on short and wide screens', async () => {
  const { junctionView } = await import('../src/frontline/rail-art.js');
  for (const [w, h, hudBottom] of [[320, 568, 175], [390, 844, 175], [844, 390, 88], [1366, 768, 98]]) {
    const baseScale = w / (w < 650 ? 580 : 1100);
    const frame = junctionView(w, h, { y: 900 }, baseScale);
    const centerY = Math.max(h / (2 * frame.scale), frame.y);
    const screenY = y => h / 2 + (y - centerY) * frame.scale;
    assert.ok(screenY(620 - 64) > hudBottom, 'train visible at width ' + w);
    assert.ok(screenY(900) < h - 90, 'player above equipment at width ' + w);
    assert.equal(junctionView(w, h, { y: 3050 }, baseScale).y, 3050);
  }
});

function harborRun(id = 'F') {
  const s = createRun(16);
  s.stage = 2;
  s.weapons = ['H', id].map((key) => ({ ...weapon(key), level: 8, evolved: true, cooldown: 90 }));
  s.fusionPair = ['H', id];
  s.level = 15;
  buildStage(s);
  return s;
}
test('dock rewards kills in the circle only, once, with compatible rare gear and a focused rank', () => {
  for (const id of ['F', 'R']) {
    const s = drilled(harborRun(id));
    const ko = () => damage(s, spawnEnemy(s, 'infantry', { x: 2300, y: 1990 }), 100, id);
    s.xp = xpNeeded(s.level) - 48;
    ko();
    assert.equal(s.harbor.progress, 0);
    Object.assign(s.player, { x: DOCK.x, y: DOCK.y, hp: 20 });
    for (let i = 0; i < DOCK.goal; i++) ko();
    step(s, 1 / 60);
    assert.equal(s.player.hp, 20);
    assert.equal(s.overlay.type, 'dock');
    assert.equal(new Set(s.offers.map((o) => o.id)).size, 2);
    for (const o of s.offers) assert.notEqual(RELICS.find((r) => r.id === o.id).rarity, 'common');
    assert.equal(s.offers[0].alarm, true);
    assert.ok(choose(s, id === 'F' ? 0 : 1));
    assert.equal(s.threat, id === 'F' ? 1 : 0);
    assert.equal(s.overlay.type, 'level');
    assert.equal(s.offers[0].id, id);
    select(s, 'rank');
    ko();
    step(s, 1 / 60);
    assert.equal(s.counts.relics, 1);
    assert.equal(s.player.hp, id === 'F' ? 20 : 52);
  }
});
test('final call bypasses dock, disperses the horde and cancels outstanding tides on kill', () => {
  const s = harborRun();
  for (let i = 0; i < 85; i++) spawnEnemy(s);
  at(s, 'beacon');
  interact(s);
  advance(s, 2.8);
  assert.ok(s.enemies.length <= 24);
  assert.ok(s.hazards.some((h) => h.type === 'tide'));
  fell(s);
  assert.ok(!s.hazards.some((h) => h.harbor));
  assert.equal(s.harbor.secured, false);
  assert.ok(s.gate && s.relics[s.harborLoot]);
});
test('harbor ring reverses the safe area, accelerates and exposes a broken core again', () => {
  for (const cycle of [0, 2])
    for (const distance of [110, 220]) {
      const s = harborRun();
      at(s, 'beacon');
      interact(s);
      s.fixedDrill = true;
      s.player.invincible = 0;
      s.player.y = s.boss.y + distance;
      Object.assign(s.boss, { cycle, warmup: 0, cooldown: 0, weakBroken: true, hp: 4100 });
      step(s, 1 / 60);
      assert.equal(s.hazards[0].duration, 1.15);
      advance(s, 1.2);
      const safe = cycle === 0 ? distance === 220 : distance === 110;
      assert.equal(s.player.hp, safe ? 100 : 82);
      assert.equal(s.player.shield, safe ? 10 : 0);
      assert.ok(s.boss.exposed > s.t);
      assert.equal(s.boss.exposed - s.t > 1, safe);
      damage(s, s.boss, 10, distance === 110 ? 'F' : 'R', true);
      assert.ok(4100 - s.boss.hp >= (distance === 110 ? 22.5 : 30));
    }
});
test('only a successful final extraction banks a kit and reload cannot grant it twice', () => {
  for (const id of ['F', 'R']) {
    const s = harborRun(),
      storage = memory(),
      profile = emptyProfile();
    s.counts.bosses = [0, 1, 2];
    finish(s, true);
    assert.ok(settle(profile, s));
    saveProfile(profile, storage);
    const p = readProfile(storage).profile;
    const next = createRun(17, 'daon', p);
    assert.equal(redeemHarborPass(p, next, 'H'), false);
    assert.ok(redeemHarborPass(p, next, id));
    assert.equal(next.level, 1);
    assert.equal(next.weapons[0].id, id);
    assert.equal(next.relics[id === 'F' ? 'carbon_catalyst' : 'split_fuse'], 1);
    at(next, 'supply');
    interact(next);
    assert.ok(next.offers.some((o) => o.id === 'H'));
    assert.equal(settle(p, s), false);
    assert.equal(redeemHarborPass(p, createRun(18), id), false);
  }
  for (const extracted of [false, true]) {
    const s = harborRun(),
      p = emptyProfile();
    s.counts.bosses = extracted ? [0, 1] : [0, 1, 2];
    finish(s, extracted);
    settle(p, s);
    assert.equal(p.harborPass, 0);
  }
});

test('a redeemed kit stays first through the free rack and then promotes the selected partner', () => {
  for (const id of ['F', 'R']) for (const second of ['H', id === 'F' ? 'R' : 'F']) {
    const run = drilled(createRun(17));
    assert.ok(redeemHarborPass({ ...emptyProfile(), harborPass: 1 }, run, id));
    assert.equal(levelOffers(run)[0].id, id);
    at(run, 'supply');
    interact(run);
    assert.ok(choose(run, run.offers.findIndex(o => o.id === second)));
    assert.equal(coastPlan(run).partner.id, second);
    for (let i = 1; i < 6; i++) {
      gainXp(run, xpNeeded(run.level));
      openLevel(run);
      assert.equal(run.offers[0].id, id);
      assert.ok(choose(run, 0));
    }
    assert.ok(run.weapons[0].evolved);
    assert.equal(levelOffers(run)[0].id, second);
  }
});

function wreckRun(stage = 0) {
  const s = createRun(16);
  s.stage = stage;
  buildStage(s);
  s.fixedDrill = true;
  at(s, 'beacon');
  summonBoss(s);
  fell(s);
  s.drops = [];
  Object.assign(s.player, s.wreck);
  interact(s);
  return s;
}

test('wreck recovery pauses outside, costs one threat, survives reload and only equips on completion', () => {
  let s = wreckRun();
  select(s, 'capture');
  assert.equal(interact(s), false);
  assert.equal(s.threat, 1);
  advance(s, 2.1);
  const progress = s.captureTask.progress;
  s.player.y += 260;
  advance(s, 3);
  assert.equal(s.captureTask.progress, progress);
  const storage = memory();
  saveProfile({ ...emptyProfile(), active: s }, storage);
  s = readProfile(storage).profile.active;
  assert.ok(s.captureTask.left < 15);
  Object.assign(s.player, s.wreck);
  s.hazards.push({ type: 'mortar', x: s.player.x, y: s.player.y, radius: 20, life: 0.01, damage: 4 });
  step(s, 1 / 60);
  assert.ok(s.captureTask.progress < progress - 0.9);
  advance(s, 5);
  assert.equal(s.capture.id, 'fan_turret');
  assert.equal(s.captureTask, null);
  assert.equal(s.wreck.used, true);
  assert.equal(s.threat, 1);
});

test('recovery can time out or be left behind without losing the old gun or blocking the exit', () => {
  for (const timeout of [true, false]) {
    const s = wreckRun(1);
    s.capture = { id: 'fan_turret', cooldown: 0 };
    select(s, 'capture');
    Object.assign(s.player, s.gate);
    if (timeout) {
      advance(s, 20.2);
      assert.ok(!s.captureTask && s.wreck.used);
    }
    interact(s);
    select(s, 'advance');
    assert.equal(s.stage, 2);
    assert.equal(s.captureTask, null);
    assert.equal(s.capture.id, 'fan_turret');
    assert.ok(!s.capturesUsed.includes('cross_battery'));
  }
});

test('dash fan needs a real train hit to cancel just the central warning', () => {
  for (const toward of [true, false]) {
    const s = createRun(16);
    s.stage = 1;
    buildStage(s);
    at(s, 'beacon');
    summonBoss(s);
    s.fixedDrill = true;
    s.weapons = [];
    s.capture = { id: 'fan_turret', cooldown: 2 };
    Object.assign(s.boss, { warmup: 0, cooldown: 0 });
    step(s, 1 / 60);
    assert.equal(s.hazards.filter((h) => h.rail).length, 3);
    action(s, 'dash');
    step(s, 1 / 60, { y: toward ? -1 : 1 });
    assert.equal(s.projectiles.filter((b) => b.counter).length, 5);
    assert.ok(s.capture.cooldown < 2, 'counter should not delay the regular salvo');
    advance(s, 0.5);
    assert.equal(s.hazards.filter((h) => h.rail && !h.center).length, 2);
    assert.equal(
      s.hazards.some((h) => h.center),
      !toward,
    );
    assert.equal(s.counts.centerBreaks || 0, Number(toward));
  }
});

test('cross battery staggers its two sides and siege locks the denser pack', () => {
  const s = createRun(16);
  s.fixedDrill = true;
  s.weapons = [];
  const p = s.player;
  spawnEnemy(s, 'infantry', { x: p.x + 80, y: p.y });
  s.capture = { id: 'cross_battery', cooldown: 0 };
  step(s, 1 / 60, { y: -1 });
  assert.equal(s.projectiles.length, 2);
  assert.ok(s.projectiles[1].delay > 0.37);
  assert.ok(Math.abs(s.projectiles[1].angle - s.projectiles[0].angle - Math.PI) < 1e-5);
  s.capture = { id: 'siege_mortar', cooldown: 0 };
  for (let i = 0; i < 4; i++) spawnEnemy(s, 'infantry', { x: p.x + 180, y: p.y - 170 - i });
  step(s, 1 / 60);
  const h = s.hazards.find((h) => h.type === 'friendlyMortar');
  assert.equal(h.x, p.x + 180);
  assert.ok(h.life > 0.65);
});

test('boss spoils exclude weapons the player cannot trigger and remain rare or better', () => {
  for (let i = 0; i < 100; i++)
    for (const id of ['F', 'R']) {
      const s = createRun(i);
      s.weapons.push(weapon(id));
      s.stage = i % 3;
      buildStage(s);
      summonBoss(s);
      fell(s);
      const [drop] = Object.keys(s.relics);
      assert.ok(
        drop &&
          ![id === 'F' ? 'split_fuse' : 'carbon_catalyst', 'thermobaric_heart', 'storm_relay'].includes(drop),
      );
      assert.notEqual(RELICS.find((x) => x.id === drop).rarity, 'common');
    }
});

test('a 0.206 save mid-recovery resumes with its progress and a finite deadline', () => {
  const old = wreckRun(), storage = memory();
  select(old, 'capture');
  old.version = '0.206.0';
  old.captureTask.progress = 3;
  delete old.captureTask.left;
  saveProfile({ ...emptyProfile(), active: old }, storage);
  const s = readProfile(storage).profile.active;
  advance(s, 1);
  assert.ok(s.captureTask.left > 18 && s.captureTask.left < 20);
  advance(s, 2.2);
  assert.equal(s.capture.id, 'fan_turret');
  assert.equal(s.threat, 1);
});

test('a reserved fan is a choice, occupies its own slot and cannot be farmed at the next wreck', () => {
  const p = emptyProfile();
  p.unlocks.push('fan_turret');
  p.credits = 50;
  assert.ok(buyResearch(p, 'fan_turret'));
  assert.equal(p.credits, 0);
  const s = createRun(17, 'hajin', p);
  at(s, 'supply');
  interact(s);
  assert.equal(s.capture, null);
  select(s, 'capture-supply');
  assert.equal(s.weapons.length, 1);
  assert.equal(s.capture.id, 'fan_turret');
  summonBoss(s);
  fell(s);
  Object.assign(s.player, s.wreck);
  interact(s);
  assert.deepEqual(s.offers.map((o) => o.kind), ['salvage']);
  select(s, 'salvage');
  assert.equal(s.threat, 0);
  assert.equal(s.weapons[0].level, 2);
});

test('one coastal patrol mark per wave, preserved on reload, no backlog or boss marks', () => {
  const s = createRun(16),
    storage = memory();
  s.weapons[0].cooldown = 100;
  s.stageTime = 3;
  for (let i = 0; i < 3; i++) spawnEnemy(s, 'infantry', { x: s.player.x + 240, y: s.player.y + i * 10 });
  step(s, 1 / 60);
  assert.equal(s.enemies.filter((e) => e.marked).length, 1);
  saveProfile({ ...emptyProfile(), active: s }, storage);
  const next = readProfile(storage).profile.active;
  step(next, 1 / 60);
  assert.equal(next.enemies.filter((e) => e.marked).length, 1);
  summonBoss(next);
  step(next, 1 / 60);
  assert.ok(!next.enemies.some((e) => e.marked));
  s.stageTime = 94;
  s.enemies.length = 0;
  const late = spawnEnemy(s, 'infantry', { x: s.player.x + 240, y: s.player.y });
  step(s, 1 / 60);
  assert.ok(!late.marked);
});

test('a short sideways swipe exposes the mark once, never from pushing into a wall or splash procs', () => {
  const s = createRun(16);
  s.fixedDrill = true;
  s.props = [];
  s.weapons[0].cooldown = 100;
  s.player.x = 305;
  const e = spawnEnemy(s, 'infantry', { x: 305, y: s.player.y - 170 });
  Object.assign(e, { marked: true, markUntil: 5, speed: 0 });
  advance(s, 0.25, { x: -1 });
  assert.ok(!e.openUntil);
  advance(s, 0.25, { y: -1 });
  assert.ok(!e.openUntil);
  advance(s, 0.14, { x: 1 });
  assert.ok(e.openUntil > s.t);
  s.weakHits = 2;
  damage(s, e, 1, 'coil');
  assert.equal(s.weakHits, 2);
  damage(s, e, 1, 'H', true);
  damage(s, e, 1, 'H', true);
  assert.equal(s.weakHits, 3);
  assert.ok(s.suppression && !e.marked);
  assert.equal(s.weakBreaks, 0);
});

test('suppression finds a line of living targets and crosses overlapping soldiers in one frame', () => {
  const s = createRun(16);
  s.fixedDrill = true;
  s.props = [];
  const p = s.player;
  spawnEnemy(s, 'infantry', { x: p.x, y: p.y - 60 });
  const line = [0, 1, 2].map(() => spawnEnemy(s, 'infantry', { x: p.x + 120, y: p.y }));
  s.suppression = true;
  step(s, 1 / 60);
  const shot = s.projectiles.find((o) => o.source === 'suppression');
  assert.equal(shot.angle, 0);
  advance(s, 0.14);
  assert.equal(shot.hits.length, 3);
  assert.ok(line.every((e) => e.hp < e.maxHp));
  assert.equal(s.weakHits, 0);
  assert.equal(s.counts.suppressions, 1);
});

test('parts pull local XP only, mark the reward source and stop progress at eight rewards', () => {
  const s = createRun(16, 'daon'),
    p = s.player;
  const e = spawnEnemy(s, 'infantry', { x: p.x + 80, y: p.y });
  e.marked = true;
  damage(s, e, 100, 'R', true);
  assert.equal(s.drops.filter((o) => o.type === 'part').length, 1);
  const xp = s.drops.find((o) => o.type === 'xp');
  const far = { ...xp, x: p.x + 210 };
  s.drops.push(far);
  collectDrop(s, { type: 'part' });
  assert.ok(xp.pulled && !far.pulled);
  for (let i = 1; i < 48; i++) collectDrop(s, { type: 'part' });
  assert.equal(s.partRewards, 8);
  assert.ok(s.events.some((o) => o.type === 'relic' && o.origin === 'parts'));
  const gold = s.gold;
  collectDrop(s, { type: 'part' });
  assert.equal(s.gold, gold + 5);
  assert.equal(s.parts, 0);
  assert.equal(s.partRewards, 8);
});

test('each impact pushes fragments away from its own centre, including a split fusion volley', async () => {
  const { defeatPose } = await import('../src/frontline/impact-art.js');
  const s = createRun(16);
  s.weapons = [{ ...weapon('R'), level: 6, evolved: true }];
  s.fusion = 'conduction';
  for (const sign of [-1, 1])
    for (const dx of [-22, 0, 22])
      spawnEnemy(s, 'infantry', { x: 500 + dx, y: 3050 + 155 * sign });
  const seen = new Set();
  for (let i = 0; i < 42; i++) {
    step(s, 1 / 60);
    const blast = s.effects.findLast((f) => f.kind === 'blast' && f.source === 'R');
    if (!blast || seen.has(blast)) continue;
    seen.add(blast);
    assert.equal(blast.fusion, 'conduction');
    const debris = s.effects.filter((f) => f.kind === 'death' && Math.abs(f.y - blast.y) < 30);
    assert.equal(debris.length, 3);
    for (const f of debris) {
      const mid = { ...f, life: f.maxLife / 2 };
      const pose = defeatPose(mid, false);
      assert.ok(Number.isFinite(pose.y));
      if (f.x !== blast.x) assert.ok((pose.x - f.x) * (f.x - blast.x) > 0);
      assert.equal(defeatPose(mid, true).x, f.x);
      assert.equal(defeatPose(mid, true).y, f.y - 20);
    }
  }
  assert.equal(seen.size, 2);
});

test('0.208 effects resume with the same drops, build and RNG, including a blast without a fusion label', async () => {
  const { defeatPose } = await import('../src/frontline/impact-art.js');
  const storage = memory(), p = emptyProfile(), s = createRun(16);
  s.version = '0.208.0';
  s.weapons.push({ ...weapon('F'), level: 6, evolved: true });
  s.effects.push(
    { kind: 'blast', source: 'R', life: 0.21, maxLife: 0.35, radius: 58, x: 510, y: 3010 },
    { kind: 'death', source: 'embers', life: 0.18, maxLife: 0.25, x: 500, y: 3010, angle: 0 },
  );
  p.active = s;
  saveProfile(p, storage);
  const out = readProfile(storage).profile.active;
  assert.equal(out.version, VERSION);
  assert.deepEqual(out.weapons, s.weapons);
  assert.deepEqual(out.drops, s.drops);
  assert.deepEqual(out.effects, s.effects);
  assert.equal(out.rng, s.rng);
  const ember = out.effects.at(-1);
  assert.ok(defeatPose(ember, false).burning);
  assert.ok(defeatPose(ember, false).x < defeatPose({ ...ember, source: 'R' }, false).x);
});

test('all four beach supply placements clear the landscape signal and stay in view', async () => {
  const { landingView } = await import('../src/frontline/landfall.js');
  const layouts = new Set();
  for (const seed of [1, 2, 3, 16]) {
    const s = createRun(seed);
    const o = s.sites.find(site => site.type === 'supply');
    layouts.add(o.x + ',' + o.y);
    for (const [width, height] of [[568, 320], [844, 390], [1280, 800], [320, 568], [390, 844]]) {
      const base = width / (width < 650 ? 580 : 1100);
      const { scale, y } = landingView(width, height, base, s.player, s.spawn);
      const cx = Math.max(s.player.x, width / scale / 2);
      const cy = Math.min(y, 3600 - height / scale / 2);
      const rackX = width / 2 + (o.x - cx) * scale;
      const flagY = height / 2 + (o.y - 120 - cy) * scale;
      assert.ok(rackX - 64 * scale > 0 && rackX + 64 * scale < width);
      assert.ok(flagY > (height < 540 ? 40 : 95), 'flag visible at ' + width);
      if (height > width || width === 1280) assert.equal(scale, base);
      assert.equal(landingView(width, height, base, {x: 1300, y: 2200}, s.spawn).y, 2200);
    }
  }
  assert.equal(layouts.size, 4);
});

test('a defended line waits at the wire, charges when approached and pays once it breaks', () => {
  for (const stage of [0, 1, 2]) {
    const s = createRun(16, 'hajin');
    s.stage = stage;
    buildStage(s);
    s.status = 'playing';
    const { line, player: p } = s;
    p.maxHp = 1e6;
    p.hp = 9e5;
    assert.equal(line.state, 'ahead');
    p.x = line.x;
    p.y = line.y + 440;
    step(s, 1 / 60, {});
    assert.equal(line.state, 'hold', 'stage ' + stage);
    const posted = s.enemies.filter((e) => e.line);
    assert.ok(posted.length >= line.garrison * 0.8);
    assert.equal(posted.filter((e) => e.kind === 'shield').length, [4, 6, 8][stage]);
    const before = posted.map((e) => [e.x, e.y]);
    s.weapons.length = 0;
    advance(s, 0.5);
    assert.deepEqual(posted.map((e) => [e.x, e.y]), before, 'the rank keeps its place');
    p.y = line.y + 220;
    advance(s, 1);
    assert.equal(line.state, 'charge');
    assert.ok(posted.some((e, i) => e.y > before[i][1] + 40));
    advance(s, 5.5);
    assert.equal(line.waves, 2);
    let left = lineLeft(s);
    for (const e of s.enemies.filter((e) => e.line)) {
      if (!lineLeft(s)) break;
      damage(s, e, 1e6, 'H');
      assert.ok(lineLeft(s) <= left);
      left = lineLeft(s);
    }
    const hp = p.hp;
    const loose = s.drops.filter((d) => d.type === 'xp').length;
    assert.ok(loose > 0);
    step(s, 1 / 60, {});
    assert.equal(line.state, 'broken');
    assert.ok(p.hp > hp);
    assert.ok(s.drops.filter((d) => d.type === 'xp').every((d) => d.magnetUntil > s.t));
    assert.equal(s.events.filter((e) => e.type === 'line-broken').length, 1);
    advance(s, 1);
    assert.equal(s.counts.lines, 1);
  }
});

test('walking around the line costs nothing and a boss call dismisses it', () => {
  const s = createRun(16, 'hajin');
  const { line } = s;
  s.player.hp = s.player.maxHp = 1e6;
  s.player.x = line.x;
  s.player.y = line.y + 440;
  step(s, 1 / 60, {});
  assert.equal(line.state, 'hold');
  at(s, 'beacon');
  assert.ok(summonBoss(s) !== false);
  step(s, 1 / 60, {});
  assert.equal(line.state, 'passed');
  assert.equal(lineLeft(s), 0);
});

test('a 0.210 run without a line resumes, and its next front has one', () => {
  const storage = memory();
  const profile = emptyProfile();
  const s = createRun(16, 'hajin', profile);
  advance(s, 12, { x: 1, y: -0.4 });
  delete s.line;
  s.version = '0.210.0';
  s.status = 'paused';
  profile.active = s;
  saveProfile(profile, storage);
  const { profile: loaded, warning } = readProfile(storage);
  assert.ok(!warning);
  const resumed = loaded.active;
  assert.equal(resumed.version, VERSION);
  resumed.status = 'playing';
  advance(resumed, 3, { x: 0, y: -1 });
  assert.equal(resumed.line, undefined);
  resumed.stage = 1;
  buildStage(resumed);
  assert.equal(resumed.line.state, 'ahead');
});

test('impact feedback always comes to rest and stays still with reduced motion', async () => {
  const { createFeel, markPassed } = await import('../src/frontline/feel.js');
  const feel = createFeel();
  feel.offset(1000);
  feel.hit('boss-defeated', 1000);
  assert.ok(feel.frozen(1050));
  feel.hit('hurt', 1030);
  assert.ok(!feel.frozen(1141), 'a second blow does not extend the stop');
  feel.hit('elite-break', 1200);
  assert.ok(!feel.frozen(1201), 'the player moves between beats');
  let farthest = 0;
  for (let t = 1016; t < 2200; t += 16) {
    const { x, y } = feel.offset(t);
    farthest = Math.max(farthest, Math.hypot(x, y));
  }
  assert.ok(farthest > 1 && farthest < 16);
  assert.deepEqual(feel.offset(2300), { x: 0, y: 0 });
  assert.equal(feel.danger(3000, 1), 0);
  assert.ok(feel.danger(3000, 0.2) > 0);
  const calm = createFeel();
  calm.hit('hurt', 500, true);
  assert.ok(!calm.frozen(501));
  assert.deepEqual(calm.offset(510), { x: 0, y: 0 });
  assert.ok(calm.danger(510, 1) > 0.5, 'the wound still reads');
  assert.equal(markPassed(98, 103), 100);
  assert.equal(markPassed(100, 103), 0);
});

test('sharpness drops only for a screen that gets faster with fewer pixels', async () => {
  const { createPace } = await import('../src/frontline/pace.js');
  const play = (frame, seconds = 12) => {
    const pace = createPace(),
      changes = [];
    let relaxed = false;
    for (let t = 0; t < seconds; ) {
      const dt = frame(relaxed, t);
      t += dt;
      const change = pace(dt);
      if (change) {
        changes.push(change);
        relaxed = change === 'relax';
      }
    }
    return changes;
  };
  assert.deepEqual(play(() => 1 / 60), [], 'a steady phone keeps every pixel');
  assert.deepEqual(play((_, t) => (Math.floor(t * 60) % 20 ? 1 / 60 : 1 / 25)), [], 'single hitches are ignored');
  assert.deepEqual(play((relaxed) => (relaxed ? 1 / 60 : 1 / 30)), ['relax'], 'an overloaded phone stays smooth');
  assert.deepEqual(play(() => 1 / 30), ['relax', 'restore'], 'a capped phone gets its picture back');
  assert.deepEqual(play((relaxed) => (relaxed ? 0.042 : 0.083), 24), ['relax'], 'twice as fast is worth keeping, late or not');
  assert.deepEqual(play((relaxed) => (relaxed ? 0.07 : 0.12), 30), ['relax'], 'the slowest phones count too');
});

// 0.211: names, operation grades, the dodge reward and the split screens.
const { GRADES, HEROES, GUNS } = await import('../src/frontline/data.js');
const screens = await import('../src/frontline/screens.js');
const { choiceScreen } = await import('../src/frontline/cards.js');
const { fieldGuide } = await import('../src/frontline/guide.js');
const { josa } = await import('../src/frontline/text.js');
const keep = (value) => ({ getItem: () => JSON.stringify(value), setItem() {} });
const device = { haptics: true, touch: true };

test('a save made with the old operator ids resumes the same run under the new names', () => {
  const p = emptyProfile();
  const s = createRun(16, 'daon');
  advance(s, 2, { x: 1 });
  p.active = { ...structuredClone(s), operator: 'fio' };
  p.recent = [{ operator: 'marco', stage: 0, won: false, extracted: false, seconds: 90, kills: 10, credits: 4 }];
  p.hero = 'fio';
  delete p.gradeOpen;
  delete p.grade;
  const { profile } = readProfile(keep(p));
  assert.equal(profile.active.operator, 'daon');
  assert.equal(profile.recent[0].operator, 'hajin');
  assert.equal(profile.hero, 'daon');
  assert.equal(profile.grade, 0);
  const again = profile.active;
  again.status = s.status = 'playing';
  s.events = [];
  again.events = [];
  advance(s, 5, { x: 1, y: -1 });
  advance(again, 5, { x: 1, y: -1 });
  assert.deepEqual([again.player.x, again.t, again.counts.kills], [s.player.x, s.t, s.counts.kills]);
});

test('the first grade is the tuned campaign, and each win opens exactly one more', () => {
  assert.deepEqual(
    Object.entries(GRADES[0]).filter(([k, v]) => !['name', 'note'].includes(k) && v !== 1),
    [],
  );
  for (const key of ['spawn', 'hp', 'boss', 'elite', 'hurt', 'pay'])
    for (let i = 1; i < GRADES.length; i++) assert.ok(GRADES[i][key] >= GRADES[i - 1][key], `${key} ${i}`);
  const p = emptyProfile();
  let seed = 16;
  const win = (level) => {
    const s = createRun(seed++, 'hajin', p, level);
    s.counts.bosses = [0, 1, 2];
    finish(s, true);
    settle(p, s);
    return s;
  };
  win(0);
  assert.equal(p.gradeOpen, 1);
  win(0);
  assert.equal(p.gradeOpen, 1, 'repeating a grade opens nothing');
  win(3);
  assert.equal(p.gradeOpen, 3);
  assert.equal(p.topGrade, 3);
  const lost = createRun(seed++, 'hajin', p, 2);
  finish(lost, false);
  settle(p, lost);
  assert.equal(p.gradeOpen, 3);
  // A profile that won before grades existed starts with the second one open.
  const old = { ...emptyProfile(), wins: 2 };
  delete old.gradeOpen;
  delete old.topGrade;
  assert.equal(readProfile(keep(old)).profile.gradeOpen, 1);
});

test('a higher grade hits harder, holds longer and pays more', () => {
  const at = (level) => {
    const s = createRun(16, 'hajin', {}, level);
    summonBoss(s);
    return s;
  };
  const [easy, hard] = [at(0), at(3)];
  assert.ok(Math.abs(hard.boss.maxHp / easy.boss.maxHp - GRADES[3].boss) < 0.01);
  const pay = (s) => {
    s.counts.kills[0] = 500;
    finish(s, false);
    return s.payout;
  };
  assert.ok(pay(hard) >= pay(easy) * 1.9);
});

test('dashing through an aimed attack feeds the call once per dash, infantry contact does not', () => {
  const shot = (damage) => {
    const s = createRun(16);
    s.spawnAt = Infinity;
    s.charge = 0;
    s.player.dir = 0;
    action(s, 'dash');
    for (let i = 0; i < 3; i++)
      s.projectiles.push({ x: s.player.x, y: s.player.y, angle: 0, speed: 0, damage, life: 1, r: 14, enemy: true, hit: [] });
    step(s, 1 / 60, {});
    step(s, 1 / 60, {});
    return s;
  };
  const dodged = shot(12);
  assert.equal(dodged.counts.slips, 1);
  assert.equal(dodged.player.hp, 100);
  assert.ok(dodged.charge >= 6 && dodged.charge < 8);
  assert.ok(dodged.effects.some((f) => f.kind === 'slip'));
  assert.equal(shot(5).counts.slips || 0, 0);
});

test('leaving a marked blast with a dash counts, walking out or never being in it does not', () => {
  const run = (offset, dash, life = 0.3) => {
    const s = createRun(16);
    s.nextElite = Infinity;
    s.enemies = [];
    s.charge = 0;
    const p = s.player;
    s.hazards.push({ type: 'circle', x: p.x + offset, y: p.y, radius: 50, life, duration: life, damage: 14 });
    if (dash) action(s, 'dash');
    for (let i = 0; i < 60 * life + 6; i++) step(s, 1 / 60, { x: 0, y: -1 });
    return [s.counts.slips || 0, p.hp];
  };
  assert.deepEqual(run(0, true), [1, 100]);
  // Reacting quickly to a one second mark must not cost the reward.
  assert.deepEqual(run(0, true, 1), [1, 100]);
  assert.deepEqual(run(-300, true), [0, 100]);
  assert.equal(run(0, false)[0], 0);
});

test('every screen renders for a new player, a veteran and a run in progress', () => {
  const fresh = emptyProfile();
  const veteran = {
    ...emptyProfile(),
    credits: 500,
    wins: 3,
    grade: 2,
    gradeOpen: 3,
    topGrade: 2,
    harborPass: 1,
    unlocks: ['fan_turret', 'coast_clear', 'rail_clear', 'harbor_clear', 'supply_control'],
    recent: [{ operator: 'daon', stage: 2, won: true, extracted: true, seconds: 201, kills: 900, credits: 80, grade: 2, fusion: 'conduction' }],
  };
  veteran.stats.weapons = ['H', 'F', 'R'];
  const s = createRun(16, 'daon', veteran, 2);
  summonBoss(s);
  s.capture = { id: 'fan_turret' };
  s.relics = { [RELICS[0].id]: 2 };
  const pages = [fresh, veteran, { ...veteran, active: s }].flatMap((p) => [
    screens.lobby(p, 'daon'),
    screens.loadout(p, 'hajin', null),
    screens.research(p),
    screens.records(p),
    screens.settings(p, device),
    screens.kitScreen(p),
  ]);
  pages.push(screens.pause(s, veteran, device));
  finish(s, false);
  pages.push(screens.report(s, veteran, { hero: 'daon', starter: 'F', record: 10 }));
  s.won = s.extracted = true;
  pages.push(screens.report(s, veteran, { hero: 'daon', starter: 'F', record: 10, opened: 3 }));
  for (const html of pages) {
    assert.doesNotMatch(html, /undefined|NaN|\[object/);
    assert.equal(html.match(/<h1/g)?.length, 1);
    const text = html.replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(text, /마르코|피오/);
  }
  const report = pages.at(-1);
  assert.match(report, new RegExp(GRADES[3].name));
  assert.match(screens.lobby(veteran, 'hajin'), /data-grade="3"/);
  assert.match(screens.lobby({ ...veteran, gradeOpen: 1, grade: 1 }, 'hajin'), /data-grade="2"[^>]*disabled/);
});

test('weapons are named on screen, never shown as single letters', () => {
  const s = createRun(16);
  const texts = [];
  const rack = s.sites.find((o) => o.type === 'supply');
  Object.assign(s.player, { x: rack.x, y: rack.y + 40 });
  interact(s);
  texts.push(choiceScreen(s, false));
  choose(s, 0);
  s.level++;
  s.pendingLevels = 1;
  openLevel(s);
  texts.push(choiceScreen(s, false));
  for (const html of texts) {
    const words = html.replace(/<kbd>.*?<\/kbd>/g, '').replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(words, /(^|\s)[HFRSDL](\s|$)/);
    assert.ok(Object.values(GUNS).some((g) => words.includes(g.name)));
  }
  assert.equal(josa('로켓', '을/를'), '로켓을');
  assert.equal(josa('화염방사기', '을/를'), '화염방사기를');
  assert.deepEqual(Object.keys(HEROES), ['hajin', 'daon', 'maru']);
});

test('the field guide always names one next thing to do', () => {
  const s = createRun(16);
  for (let i = 0; i < 60 * 60 && s.status !== 'result'; i++) {
    if (s.status === 'choice') choose(s, 0);
    step(s, 1 / 60, { x: Math.cos(s.t), y: Math.sin(s.t) });
    if (i % 30) continue;
    const g = fieldGuide(s);
    if (g) assert.ok(g.name && !/undefined|NaN/.test(g.name + g.note));
  }
});

test('a streak grows inside its window, heats up at each step and burns out on the run clock', async () => {
  const { STREAK, createStreak } = await import('../src/frontline/streak.js');
  const streak = createStreak();
  assert.equal(streak.add(0, 1), false);
  assert.equal(streak.add(14, 1), false);
  assert.equal(streak.add(1, 1 + STREAK.window / 2), true, 'the fifteenth kill is the first hot step');
  const hot = streak.read(1 + STREAK.window / 2);
  assert.deepEqual([hot.count, hot.heat, Math.round(hot.left * 100)], [15, 1, 100]);
  assert.equal(streak.read(1 + STREAK.window).count, 15, 'a later kill extends the window');
  assert.equal(streak.read(1 + STREAK.window * 1.5).count, 0);
  assert.equal(streak.add(3, 9), false);
  assert.equal(streak.read(9).count, 3, 'a broken streak starts over');
  streak.reset();
  assert.equal(streak.read(9).count, 0);
});

// A field with nothing else in it: no scheduled spawns, no beacon walk-ins, one gun.
const bare = (stage = 0, id = 'H', form) => {
  const s = createRun(16);
  s.stage = stage;
  buildStage(s);
  s.sites = [];
  s.line = null;
  s.nextElite = Infinity;
  s.spawn = -1e6;
  s.view = { width: 580, height: 900 };
  Object.assign(s.player, { x: 1500, y: 1500, hp: 100, invincible: 0 });
  s.weapons = [{ ...weapon(id), ...(form == null ? {} : { level: 6, evolved: true, form }) }];
  return s;
};
const silent = (s) => (s.weapons[0].cooldown = Infinity);

test('each front sends its own specialist, and never more than its warnings can carry', async () => {
  const { SPECIALIST } = await import('../src/frontline/model.js');
  assert.deepEqual(SPECIALIST.map((k) => k.kind), ['runner', 'ranged', 'shield']);
  for (const [stage, own] of SPECIALIST.entries()) {
    const s = createRun(16);
    s.stage = stage;
    buildStage(s);
    s.line = null;
    s.view = { width: 580, height: 900 };
    let seen = 0,
      most = 0;
    for (let i = 0; i < 60 * 50 && s.status === 'playing'; i++) {
      s.player.hp = 100;
      s.weapons[0].cooldown = 9;
      s.stageTime = Math.max(s.stageTime, own.after + 1);
      step(s, 1 / 60, {});
      const now = s.enemies.filter((e) => e.kind === own.kind && !e.line).length;
      seen += now;
      most = Math.max(most, now);
    }
    assert.ok(seen > 0, `${own.kind} never came to front ${stage}`);
    assert.ok(most <= own.room, `${most} ${own.kind} at once`);
  }
});

test('a mortar shell drawn onto a pack clears the pack', () => {
  const s = bare(1);
  silent(s);
  const crew = spawnEnemy(s, 'ranged', { x: s.player.x + 200, y: s.player.y });
  crew.cooldown = 0.01;
  step(s, 1 / 60, {});
  const shell = s.hazards.find((h) => h.shell);
  assert.ok(shell, 'the crew marks the spot first');
  const pack = [-12, 0, 12].map((dx) => spawnEnemy(s, 'infantry', { x: shell.x + dx, y: shell.y }));
  for (const e of pack) e.stun = s.t + 9;
  Object.assign(s.player, { x: shell.x, y: shell.y + 260 });
  const hp = s.player.hp;
  for (let i = 0; i < 90; i++) step(s, 1 / 60, {});
  assert.ok(pack.every((e) => e.hp <= 0));
  assert.equal(s.player.hp, hp);
});

test('a dock shield shows his lane, then a sidestep leaves him open', async () => {
  const { RUSH } = await import('../src/frontline/model.js');
  const play = (dodge) => {
    const s = bare(2);
    silent(s);
    const e = spawnEnemy(s, 'shield', { x: s.player.x - 200, y: s.player.y });
    e.cooldown = 0;
    step(s, 1 / 60, {});
    assert.ok(e.rushAt > s.t, 'the lane is shown before he moves');
    const from = e.x;
    for (let i = 0; i < 30; i++) step(s, 1 / 60, {});
    assert.ok(Math.abs(e.x - from) < 1, 'and he stands still while it shows');
    if (dodge) s.player.y += RUSH.width + 40;
    const hp = s.player.hp;
    for (let i = 0; i < 60 && !(e.dazedUntil > s.t); i++) step(s, 1 / 60, {});
    assert.ok(e.dazedUntil > s.t);
    return { s, e, lost: hp - s.player.hp };
  };
  assert.ok(play(false).lost > 0);
  const { s, e, lost } = play(true);
  assert.equal(lost, 0);
  const open = e.hp;
  damage(s, e, 10, 'H');
  assert.equal(open - e.hp, 10 * RUSH.bonus);
  // On the other fronts the same shield only walks.
  const other = bare(1);
  silent(other);
  const walker = spawnEnemy(other, 'shield', { x: other.player.x - 200, y: other.player.y });
  walker.cooldown = 0;
  for (let i = 0; i < 60; i++) step(other, 1 / 60, {});
  assert.ok(!walker.rushAt && !walker.rushing);
});

test('the step to L6 offers both forms, and the one taken is the one kept', async () => {
  const { FORMS } = await import('../src/frontline/data.js');
  for (const id of Object.keys(GUNS)) {
    assert.equal(FORMS[id].length, 2);
    for (const form of [0, 1]) {
      const s = drilled(bare(0, id));
      s.weapons[0].level = 5;
      s.level = 9;
      s.pendingLevels = 1;
      openLevel(s);
      const cards = s.offers.filter((o) => o.kind === 'rank' && o.id === id);
      assert.deepEqual(cards.map((o) => o.form), [0, 1], id);
      assert.deepEqual(cards[0].axes, cards[1].axes, 'the forms are the only difference');
      const html = choiceScreen(s, false);
      for (const f of FORMS[id]) assert.ok(html.includes(f.name) && html.includes(f.line));
      assert.ok(choose(s, s.offers.indexOf(cards[form])));
      assert.deepEqual([s.weapons[0].evolved, s.weapons[0].form], [true, form]);
    }
  }
});

test('the second forms fight differently, and a gun evolved before them keeps the first', () => {
  const shots = (id, form, place) => {
    const s = bare(0, id, form);
    const at = place(s);
    for (let i = 0; i < 50; i++) step(s, 1 / 60, {});
    return { s, at };
  };
  const still = (s, x, y) => {
    const e = spawnEnemy(s, 'infantry', { x: s.player.x + x, y: s.player.y + y });
    e.hp = e.maxHp = 9999;
    e.stun = 1e9;
    return e;
  };
  const both = (s) => [still(s, 90, 0), still(s, -120, 0)];
  const hurt = (e) => e.hp < e.maxHp;
  assert.deepEqual(shots('H', 0, both).at.map(hurt), [true, false]);
  assert.deepEqual(shots('H', 1, both).at.map(hurt), [true, true]);
  assert.deepEqual(shots('L', 1, both).at.map(hurt), [true, true]);
  // Blades reach a body that sits on the drones' path, with the drones' own shots held.
  const orbit = shots('D', 1, (s) => {
    silent(s);
    return [still(s, 80, 0)];
  });
  assert.ok(orbit.at.every(hurt));
  const old = bare(0, 'S', 0),
    now = bare(0, 'S', 0);
  delete old.weapons[0].form;
  assert.deepEqual(stats(old, old.weapons[0]), stats(now, now.weapons[0]));
  const r = [0, 1].map((form) => stats(bare(0, 'R', form), bare(0, 'R', form).weapons[0]));
  assert.ok(r[1].radius > r[0].radius && r[1].count < r[0].count);
  const f = [0, 1].map((form) => stats(bare(0, 'F', form), bare(0, 'F', form).weapons[0]));
  assert.ok(f[1].range > f[0].range && f[1].angle < f[0].angle);
});

test('records from before the forms count as the first form', async () => {
  const { STORAGE_KEY, emptyProfile, readProfile } = await import('../src/frontline/profile.js');
  const old = emptyProfile();
  old.stats.evolutions = ['F', 'R'];
  delete old.stats.forms;
  const store = { getItem: (key) => (key === STORAGE_KEY ? JSON.stringify(old) : null), setItem() {}, removeItem() {} };
  assert.deepEqual(readProfile(store).profile.stats.forms, ['F0', 'R0']);
});

test('the first page of a manual counts twice, later pages once', () => {
  const s = bare();
  const at = (n) => ((s.doctrines = n ? { power: n } : {}), stats(s, s.weapons[0]).damage / GUNS.H.damage);
  assert.deepEqual([0, 1, 2, 5].map((n) => +at(n).toFixed(2)), [1, 1.16, 1.24, 1.48]);
});

test('the score keeps time: every bar is full, and strong beats sit on the chord', async () => {
  const { SONGS } = await import('../src/frontline/music.js');
  for (const [name, s] of Object.entries(SONGS)) {
    assert.equal(s.lead.length, s.chords.length, name);
    for (const row of ['bass', 'kick', 'snare', 'hat']) assert.equal(s[row].length, 16, `${name} ${row}`);
    let strong = 0,
      home = 0;
    s.lead.forEach((bar, i) => {
      for (const note of bar) {
        assert.ok(note.step + note.steps <= 16);
        if (note.step % 8) continue;
        strong++;
        if (s.chords[i].some((c) => (note.midi - c) % 12 === 0)) home++;
      }
    });
    assert.ok(home / strong >= 0.9, `${name} ${home}/${strong}`);
  }
});

test('the score follows the field and does not flicker around a threshold', async () => {
  const { mood } = await import('../src/frontline/music.js');
  assert.equal(mood(null).scene, 'lobby');
  const s = bare(1);
  const crowd = (n) => ((s.enemies = Array.from({ length: n }, () => ({}))), s);
  assert.deepEqual([mood(crowd(4)).scene, mood(crowd(4)).level], ['rail', 0]);
  assert.equal(mood(crowd(20)).level, 1);
  assert.equal(mood(crowd(14), 1).level, 1, 'a level holds until the crowd really thins');
  assert.equal(mood(crowd(14), 0).level, 0);
  assert.equal(mood(crowd(70)).level, 2);
  s.boss = {};
  assert.equal(mood(s).scene, 'boss');
});

test('a tactic comes at levels 5 and 14 on top of the level cards, and never reshuffles them', () => {
  const plain = drilled(createRun(16)),
    s = createRun(16);
  for (const run of [plain, s]) {
    run.level = 5;
    run.pendingLevels = 1;
    openLevel(run);
  }
  assert.deepEqual(s.offers.map((o) => o.kind), ['tactic', 'tactic', 'tactic']);
  assert.equal(new Set(s.offers.map((o) => o.id)).size, 3);
  assert.ok(choose(s, 0));
  assert.equal(s.tactics.length, 1);
  assert.equal(s.pendingLevels, 1, 'the level itself is still to be spent');
  assert.deepEqual(s.offers.map((o) => o.kind + o.id), plain.offers.map((o) => o.kind + o.id));
  s.level = 13;
  assert.notEqual(levelOffers(s)[0].kind, 'tactic');
  s.level = 14;
  assert.equal(levelOffers(s)[0].kind, 'tactic');
  const early = createRun(16, 'hajin', { research: ['early_tactic', 'third_tactic'] });
  assert.deepEqual(tacticLevels(early), [3, 14, 17]);
});

test('each tactic is on only while the player is doing the thing it asks for', () => {
  const s = bare(0),
    at = (id, set) => ((s.tactics = [id]), Object.assign(s.player, set), edge(s, id));
  assert.deepEqual([at('dig', { still: 0.5 }), at('dig', { still: 1.2 })], [false, true]);
  assert.deepEqual([at('run', { running: 2 }), at('run', { running: 3 })], [false, true]);
  s.player.running = 9;
  s.hazards.push({ type: 'mortar', x: s.player.x, y: s.player.y, radius: 90, life: 0.01, duration: 1, damage: 10 });
  step(s, 1 / 60, { x: 1, y: 0 });
  assert.ok(s.player.hp < 100 && s.player.running < 1, 'a hit breaks the run');
  assert.deepEqual([at('last', { hp: 90 }), at('last', { hp: 20 })], [false, true]);
  s.tactics = [];
  assert.equal(edge(s, 'last'), false);
  delete s.tactics;
  assert.equal(edge(s, 'last'), false, 'a run saved before tactics existed still plays');
});

test('the first sortie is clear and every later one has weather somewhere', () => {
  assert.deepEqual(skies(1), [null, null, null]);
  const seen = new Set();
  for (let n = 2; n < 60; n++) {
    assert.ok(skies(n).some(Boolean), `sortie ${n}`);
    assert.deepEqual(skies(n), skies(n), 'the lobby and the run show the same weather');
    skies(n).forEach((x) => x && seen.add(x));
  }
  assert.deepEqual([...seen].sort(), ['night', 'rain', 'storm']);
});

test('a boss turns once at half health: warnings are called off, it cannot be hurt, help drops', () => {
  for (const stage of [0, 1, 2]) {
    const s = createRun(16);
    s.stage = stage;
    buildStage(s);
    summonBoss(s);
    const e = s.boss;
    e.warmup = 0;
    s.hazards.push({ type: 'mortar', x: 0, y: 0, radius: 50, life: 1, damage: 10 });
    s.drops = [];
    s.events = [];
    damage(s, e, 1e6, 'test');
    assert.ok(e.hp >= e.maxHp * TURN.at - 1, 'one great hit cannot skip the turn');
    assert.ok(e.turned && s.events.some((x) => x.type === 'boss-turn'));
    assert.equal(s.hazards.filter((h) => h.type === 'mortar').length, 0);
    assert.equal(s.drops.filter((d) => d.type === 'heal').length, 1);
    const hp = e.hp;
    damage(s, e, 500, 'test');
    assert.equal(e.hp, hp);
    s.t = e.turnUntil + 0.01;
    damage(s, e, 1e6, 'test');
    assert.ok(e.hp <= 0, 'and it turns only once');
  }
});

test('Maru builds a plate from kills within reach, and the next one takes time', () => {
  const s = createRun(16, 'maru');
  s.enemies = [];
  assert.equal(s.weapons[0].id, 'S');
  const kill = (away) => {
    const e = spawnEnemy(s, 'infantry', { x: s.player.x + away, y: s.player.y });
    damage(s, e, 1e5, 'test');
  };
  for (let i = 0; i < 12; i++) kill(400);
  assert.equal(s.player.shield, 0);
  for (let i = 0; i < 12; i++) kill(60);
  assert.equal(s.player.shield, 6);
  for (let i = 0; i < 48; i++) kill(60);
  assert.equal(s.player.shield, 6, 'a crowd does not turn into armour all at once');
  s.t += 10;
  kill(60);
  assert.equal(s.player.shield, 12, 'the kills made meanwhile still count');
  s.t += 10;
  for (let i = 0; i < 12; i++) kill(60);
  assert.equal(s.player.shield, 12);
});

test('orders: three are open, a met one pays once, and five medals bring the third operator in', () => {
  const p = emptyProfile();
  assign(p);
  assert.deepEqual(p.orders.open, ['evolve', 'line', 'coast']);
  const s = createRun(16);
  s.weapons[0].evolved = true;
  const credits = p.credits;
  assert.deepEqual(fulfil(p, s).map((o) => o.id), ['evolve']);
  assert.equal(p.credits, credits + 10);
  assert.equal(p.orders.open.length, 3);
  assert.ok(!p.orders.open.includes('evolve'));
  assert.deepEqual(fulfil(p, s), []);
  assert.deepEqual([4, 5].map((n) => enlisted('maru', n)), [false, true]);
  assert.ok(enlisted('hajin', 0) && enlisted('daon', 0));
  // Going through the whole list starts a new round instead of leaving the board empty.
  p.gradeOpen = 3;
  for (let i = 0; i < ORDERS.length * 2; i++) {
    p.orders.done.push(p.orders.open.shift());
    assign(p);
    assert.equal(new Set(p.orders.open).size, 3);
  }
  assert.ok(p.orders.rounds > 0);
});

test('a save from before orders gets them, and a damaged list is repaired', () => {
  const load = (orders) => {
    const old = { ...emptyProfile(), orders };
    if (!orders) delete old.orders;
    return readProfile({ getItem: (k) => (k === STORAGE_KEY ? JSON.stringify(old) : null), setItem() {}, removeItem() {} }).profile;
  };
  assert.equal(load().orders.medals, 0);
  assert.equal(load().orders.open.length, 3);
  const bad = load({ open: ['gone', 'ko', 'ko'], done: 'x', medals: -4, rounds: null }).orders;
  assert.equal(bad.medals, 0);
  assert.equal(new Set(bad.open).size, 3);
  assert.ok(bad.open.every((id) => ORDERS.some((o) => o.id === id)));
});

test('grades only get harder, and training research opens with orders done', () => {
  for (const key of ['spawn', 'hp', 'boss', 'hurt', 'pay']) {
    const row = GRADES.map((g) => g[key]);
    assert.deepEqual(row, [...row].sort((a, b) => a - b), key);
  }
  const p = emptyProfile(),
    ready = () => researchOptions(p).filter((r) => ['early_tactic', 'field_dressing', 'third_tactic'].includes(r.id) && r.eligible).length;
  assert.deepEqual([0, 3, 6, 10].map((n) => ((p.orders.medals = n), ready())), [0, 1, 2, 3]);
  const healed = (research) => {
    const s = createRun(16, 'hajin', { research });
    summonBoss(s);
    s.player.hp = 40;
    fell(s);
    return s.player.hp;
  };
  assert.equal(healed(['field_dressing']) - healed([]), 25);
});

// 0.215: what the deep review could reproduce.
test('a long run in circles never empties the screen', () => {
  for (const stage of [0, 1, 2]) {
    const s = drilled(createRun(3));
    s.stage = stage;
    buildStage(s);
    s.view = { width: 580, height: 1255 };
    Object.assign(s.player, { x: 2400, y: 1900 });
    let seen = 0;
    for (let i = 0; i < 4 * 3600; i++) {
      s.player.hp = s.player.maxHp = 1e9;
      if (s.status !== 'playing') Object.assign(s, { status: 'playing', overlay: null, offers: [], pendingLevels: 0 });
      step(s, 1 / 60, { x: Math.cos(i / 420), y: Math.sin(i / 420) });
      s.events.length = 0;
      if (i > 3 * 3600 && i % 30 === 0)
        seen += s.enemies.filter((e) => Math.abs(e.x - s.player.x) < 290 && Math.abs(e.y - s.player.y) < 627).length / 120;
    }
    assert.ok(seen > 8, `front ${stage + 1}: ${seen.toFixed(1)} on screen`);
  }
});
test('soldiers of a line, relays and the marked stay where they were put', () => {
  const s = drilled(createRun(3)),
    far = { x: s.player.x + 2500, y: s.player.y - 900 },
    held = ['hold', 'line', 'relay', 'marked'].map((key) => Object.assign(spawnEnemy(s, 'infantry', far), { [key]: true })),
    lost = spawnEnemy(s, 'infantry', far);
  advance(s, 0.5, { x: 1 });
  assert.ok(Math.abs(lost.x - s.player.x) < 600);
  for (const e of held) assert.ok(e.x - s.player.x > 1500);
});
test('falling on the tick that ends a residual stays a defeat', () => {
  const s = drilled(createRun(16));
  s.phase = 'clear';
  s.clearedAt = s.t;
  s.residual = { x: s.player.x, y: s.player.y, direction: 1, progress: 9.999, left: 20 };
  Object.assign(s.player, { hp: 1, invincible: 0, shield: 0 });
  s.hazards.push({ type: 'mortar', x: s.player.x, y: s.player.y, radius: 90, life: 0.001, damage: 60 });
  step(s, 1 / 60, {});
  assert.equal(s.status, 'result');
  assert.equal(s.overlay, null);
});
test('a bargain is offered once in a run, and a call for elites ends with its front', () => {
  for (let seed = 0; seed < 60; seed++) {
    const s = createRun(seed);
    for (const stage of [0, 1, 2]) {
      s.stage = stage;
      buildStage(s);
      const o = s.sites.find((x) => x.type === 'risk');
      assert.ok(!s.risks.includes(o.risk));
      s.risks.push(o.risk);
      s.eventGoal = { start: 4, need: 3, key: 'x' };
    }
    s.stage = 0;
    buildStage(s);
    assert.equal(s.eventGoal, null);
    assert.ok(!s.sites.some((x) => x.type === 'risk'), 'nothing left to trade');
  }
});
test('a plate never shortens a shield that is already up', () => {
  const s = drilled(createRun(16, 'maru'));
  Object.assign(s.player, { shield: 12, shieldUntil: s.t + 10 });
  for (let i = 0; i < 12; i++) damage(s, spawnEnemy(s, 'infantry', { x: s.player.x + 30, y: s.player.y }), 1e6, 'S');
  assert.ok(s.player.shieldUntil >= s.t + 10);
});
test('after the opening levels the cards keep a distance and arrive together', () => {
  const s = drilled(createRun(16));
  s.level = 6;
  gainXp(s, xpNeeded(6));
  step(s, 1 / 60);
  assert.equal(s.overlay.type, 'level');
  choose(s, 0);
  const shut = s.t;
  gainXp(s, xpNeeded(7) + xpNeeded(8));
  advance(s, 3);
  assert.equal(s.status, 'playing', 'the fight goes on');
  s.player.hp = s.player.maxHp = 1e6;
  for (let i = 0; i < 600 && s.status === 'playing'; i++) step(s, 1 / 60);
  assert.ok(s.t - shut > 6.5);
  choose(s, 0);
  assert.equal(s.overlay?.type, 'level', 'the second waiting level follows at once');
});
// A sortie brought all the way home on a grade, with these guns in their L6 shape.
const homeward = (p, grade, ...guns) => {
  const s = createRun(16 + p.settled.length, 'hajin', p, grade);
  s.weapons = guns.map((id) => ({ ...weapon(id), level: 6, evolved: true }));
  s.counts.bosses = [0, 1, 2];
  s.stage = 2;
  finish(s, true);
  settle(p, s);
  return s;
};
test('a gun earns every medal up to the grade it came home from, and only evolved', () => {
  const p = emptyProfile();
  p.gradeOpen = 3;
  assert.deepEqual(homeward(p, 2, 'H', 'F').newMarks, ['H', 'F']);
  assert.equal(p.stats.marks.H, 3);
  assert.deepEqual(homeward(p, 1, 'H', 'R').newMarks, ['R'], 'a lower grade adds nothing to a gun that has it');
  assert.equal(p.stats.marks.H, 3);
  const lost = createRun(99, 'hajin', p, 3);
  lost.weapons[0].evolved = true;
  lost.player.hp = 0;
  finish(lost, false);
  settle(p, lost);
  assert.equal(p.stats.marks.H, 3);
  assert.equal(nextMark(p, { weapons: [{ id: 'R' }] }).id, 'R', 'the gun in hand comes first');
  assert.ok(!golden(p));
  homeward(p, 3, 'H');
  assert.ok(golden(p));
});
test('a pack is paid for once, at the start, and never on credit', () => {
  const p = emptyProfile();
  p.pack = 'reroll';
  p.credits = 14;
  const poor = createRun(16, 'hajin', p);
  assert.equal(packUp(p, poor), false);
  assert.equal(p.credits, 14);
  p.credits = 40;
  const s = createRun(16, 'hajin', p),
    before = s.rerolls;
  assert.ok(packUp(p, s));
  assert.equal(packUp(p, s), false);
  assert.deepEqual([p.credits, s.rerolls], [25, before + 1]);
  p.credits = 100;
  p.pack = 'charge';
  const full = createRun(16, 'hajin', p);
  packUp(p, full);
  assert.equal(full.charge, 100);
  p.pack = 'relic';
  const kit = createRun(16, 'hajin', p);
  packUp(p, kit);
  assert.equal(Object.values(kit.relics).reduce((n, v) => n + v, 0), 1);
});
test('a pack is for one sortie, fits the gun that goes out and is not sold where it does nothing', () => {
  const p = emptyProfile();
  p.credits = 100;
  p.pack = 'relic';
  assert.ok(packUp(p, createRun(16, 'hajin', p)));
  assert.equal(p.pack, null);
  assert.equal(packUp(p, createRun(17, 'hajin', p)), false);
  assert.equal(p.credits, 70);
  for (let seed = 1; seed <= 1500; seed++) {
    const q = { ...emptyProfile(), credits: 30, pack: 'relic' },
      s = createRun(seed, 'hajin', q);
    packUp(q, s);
    const [id] = Object.keys(s.relics);
    assert.ok(!['carbon_catalyst', 'split_fuse', 'thermobaric_heart', 'storm_relay', 'resonance_transmitter', 'capture_lens'].includes(id), `${seed}: ${id}`);
  }
  Object.assign(p, { credits: 100, pack: 'reroll', gradeOpen: 3, grade: 3, clauses: ['fixed'] });
  const fixed = createRun(18, 'hajin', p, 3);
  assert.equal(packUp(p, fixed), false);
  assert.deepEqual([p.credits, fixed.rerolls], [100, 0]);
  p.grade = 2;
  assert.ok(packUp(p, createRun(18, 'hajin', p, 2)));
});
test('the bargain of the day is never offered again on its own coast', () => {
  const p = emptyProfile();
  for (let i = 0; i < 366; i++) {
    const key = new Date(Date.UTC(2026, 11, 25 + i)).toISOString().slice(0, 10),
      plan = dailyPlan(key),
      s = dailyRun(plan, p);
    assert.deepEqual(s.risks, [plan.risk]);
    assert.ok(s.sites.every((o) => o.type !== 'risk' || o.risk !== plan.risk), key);
    assert.equal(s.player.maxHp, plan.risk === 'pressure' ? 85 : 100);
    assert.ok(s.player.hp <= s.player.maxHp);
  }
});
test('a run goes on only in the tab that is furthest into it', () => {
  const p = emptyProfile(),
    run = createRun(9, 'hajin', p),
    later = structuredClone(run);
  run.t = 40;
  assert.ok(stillMine(run, { ...p, active: { ...later, t: 40 } }));
  assert.ok(stillMine(run, { ...p, active: { ...later, t: 12 } }));
  assert.equal(stillMine(run, { ...p, active: { ...later, t: 41 } }), false);
  assert.equal(stillMine(run, { ...p, active: null }), false);
  assert.equal(stillMine(run, { ...p, active: { ...later, id: 'other' } }), false);
  assert.equal(stillMine(run, { ...p, active: later, settled: [run.id] }), false);
});
test('numbers in the record are numbers by the time a screen prints them', () => {
  const p = emptyProfile(),
    day = { score: 9, stripes: 1, tries: 1, kills: 3, seconds: 20 };
  p.daily.days = { '2026-12-25': day, '2026-12-24': { ...day, kills: '<b>' }, '2026-12-23': { score: 9, stripes: 1, tries: 1 } };
  p.recent = [{ id: 'a', operator: 'hajin', kills: '<b>', clauses: '<b>', credits: 4, seconds: 30, grade: 1, stage: 0 }];
  const storage = memory();
  storage.setItem(STORAGE_KEY, JSON.stringify(p));
  const read = readProfile(storage).profile;
  assert.deepEqual(Object.keys(read.daily.days), ['2026-12-25']);
  assert.deepEqual([read.recent[0].kills, read.recent[0].clauses, read.recent[0].credits], [0, 0, 4]);
});
test('clauses bite on the last grade alone, pay for themselves and stay out of the order of the day', () => {
  const p = emptyProfile();
  p.gradeOpen = 3;
  p.clauses = ['dry', 'hunt', 'hull', 'sky', 'fixed'];
  assert.deepEqual(createRun(16, 'hajin', p, 2).clauses, []);
  const s = createRun(16, 'hajin', p, 3),
    plain = createRun(16, 'hajin', emptyProfile(), 3);
  assert.equal(s.rerolls, 0);
  assert.ok(s.skies.every(Boolean));
  for (const run of [s, plain]) summonBoss(run);
  assert.ok(Math.abs(s.boss.maxHp / plain.boss.maxHp - 1.35) < 1e-9);
  for (const run of [s, plain]) {
    run.boss = null;
    run.counts.bosses = [0, 1, 2];
    run.firstClear = false;
    finish(run, true);
  }
  assert.ok(Math.abs(s.payout / plain.payout - 1.75) < 0.03);
  settle(p, s);
  assert.equal(p.topClauses, 5);
  const day = dailyRun(dailyPlan('2026-12-25'), p);
  assert.deepEqual([day.clauses, day.relief], [[], null]);
});
test('two losses on one front bring a crate beside its beacon, on the early grades only', () => {
  const lost = { stage: 1, grade: 0, extracted: false },
    run = (recent, grade = 0) => createRun(16, 'hajin', { ...emptyProfile(), recent }, grade).relief;
  assert.equal(run([lost, lost]), 1);
  assert.equal(run([lost, { ...lost, stage: 0 }]), null);
  assert.equal(run([lost, { ...lost, extracted: true }]), null);
  assert.equal(run([lost, { ...lost, daily: '2026-12-25' }, lost]), 1);
  const hard = { ...lost, grade: 2 };
  assert.equal(run([hard, hard], 2), null);
  const s = createRun(16, 'hajin', { ...emptyProfile(), recent: [{ ...lost, stage: 0 }, { ...lost, stage: 0 }] });
  assert.ok(s.drops.some((d) => d.type === 'heal' && d.expires === Infinity));
  assert.deepEqual([s.sites[0].type, s.sites[0].x, s.sites[0].y], ['beacon', 2400, 900], 'the crate moves nothing');
});
test('a permit puts a gun on the rack, a coat is bought once, and an old save gets both empty', () => {
  const p = emptyProfile();
  p.credits = 300;
  assert.deepEqual(startGuns(p, 'H'), ['H', 'F', 'R']);
  assert.equal(buyResearch(p, 'start_S'), false, 'a gun never evolved has no permit to buy');
  p.stats.evolutions = ['S'];
  assert.ok(buyResearch(p, 'start_S'));
  assert.deepEqual(startGuns(p, 'H'), ['H', 'F', 'R', 'S']);
  assert.ok(wear(p, 'hajin', 'crimson'));
  assert.equal(p.credits, 120);
  wear(p, 'hajin', '');
  assert.ok(wear(p, 'hajin', 'crimson'));
  assert.equal(p.credits, 120);
  assert.equal(wear(p, 'hajin', 'gold'), false);
  assert.equal(wear(p, 'maru', 'crimson'), false, 'not in that wardrobe');
  assert.deepEqual(readPaint({ worn: { hajin: 'night', daon: 'x' }, owned: ['hajin:gold', 'no:such', 3] }), { worn: {}, owned: ['hajin:gold'] });
  const old = emptyProfile();
  for (const key of ['paint', 'clauses', 'topClauses', 'pack']) delete old[key];
  delete old.stats.marks;
  const text = JSON.stringify(old),
    back = readProfile({ getItem: (k) => (k === STORAGE_KEY ? text : null), setItem() {} });
  assert.deepEqual(back.profile.paint, { worn: {}, owned: [] });
  assert.deepEqual(back.profile.clauses, []);
  assert.equal(back.profile.stats.marks.H, 0);
});
test('the debrief names what hurt the most', () => {
  const s = drilled(createRun(16));
  Object.assign(s.player, { hp: 100, invincible: 0 });
  s.hazards.push({ type: 'mortar', x: s.player.x, y: s.player.y, radius: 90, life: 0.001, damage: 20 });
  step(s, 1 / 60, {});
  assert.ok(s.counts.hurt.shell > 0);
  assert.match(cause(s).advice, /붉은 원/);
  assert.equal(cause({ counts: {} }), null, 'a run saved before this has nothing to say');
});
test('whoever still carries two guns at level 8 is offered a third', () => {
  let sure = 0;
  for (let seed = 0; seed < 40; seed++) {
    const s = drilled(createRun(seed));
    s.sites.find((o) => o.type === 'supply').used = true;
    s.weapons.push(weapon('F'));
    s.level = 8;
    s.pendingLevels = 1;
    sure += levelOffers(s).some((o) => o.kind === 'weapon');
    s.weapons.push(weapon('R'));
    assert.ok(!levelOffers(s).some((o) => o.kind === 'weapon'));
  }
  assert.equal(sure, 40);
});
