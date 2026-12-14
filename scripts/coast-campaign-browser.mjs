import { steer } from './harbor-steering.mjs';
// Fresh mobile context. Pin only the launch seed. Read actual saves to steer, never write one.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createPreviewServer } from './preview-server.mjs';
import { VERSION } from '../src/frontline/data.js';
import { STORAGE_KEY } from '../src/frontline/profile.js';
const { chromium } = await import(pathToFileURL(resolve(process.env.RIFT_PLAYWRIGHT_MODULE)).href);
const executablePath = process.env.RIFT_CHROMIUM_EXECUTABLE;
assert.ok(executablePath.includes('headless'));
const browser = await chromium.launch({ headless: true, executablePath });
const server = createPreviewServer();
const id = process.argv[2] || 'F',
  seed = Number(process.argv[3] || 16);
const role = process.env.RIFT_COAST_ROLE;
if (role) assert.ok(['marco', 'fio'].includes(role) && id === 'F');
const harbor = process.env.RIFT_HARBOR === '1';
const wreck = process.env.RIFT_WRECK;
if (wreck) assert.ok(['capture', 'salvage'].includes(wreck));
const rail = wreck || harbor || process.env.RIFT_RAIL === '1';
const out =
  (role
    ? 'outputs/roles/' + role + '-'
    : wreck
      ? 'outputs/capture/' + wreck + '-'
      : harbor
        ? 'outputs/step11/'
        : rail
          ? 'outputs/step10/'
          : 'outputs/step05/') +
  (process.argv[4] ? 'live-' : '') +
  id +
  seed +
  '/';
const log = [],
  errors = [];
try {
  await mkdir(out, { recursive: true });
  await new Promise((done, fail) => server.once('error', fail).listen(0, '127.0.0.1', done));
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  page.setDefaultTimeout(4000);
  await page.addInitScript((seed) => {
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (bytes) => {
      if (bytes instanceof Uint32Array && bytes.length === 1) {
        bytes[0] = seed++;
        return bytes;
      }
      return random(bytes);
    };
  }, seed);
  await page.goto(process.argv[4] || 'http://127.0.0.1:' + server.address().port + '/woodland-survivors/');
  log.push(['release', await page.locator('script[type=module]').first().getAttribute('src')]);
  const shots = new Set();
  const shot = async (key) => {
    if (!shots.has(key)) {
      shots.add(key);
      await page.screenshot({ path: out + key + '.png' });
    }
  };
  const read = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}').active, STORAGE_KEY);
  if (role) {
    await page.tap('[data-hero=' + role + ']');
    await page.waitForTimeout(350);
    await shot('lobby');
  }
  await page.tap('[data-action=launch]');
  await page.waitForSelector('#stick');
  await shot('start');
  const cdp = await page.context().newCDPSession(page);
  const stick = await page.locator('#stick').boundingBox();
  const center = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2, id: 1 };
  const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const start = Date.now();
  let seen = 0,
    cleared = false,
    closed = false,
    evolved = 0,
    railEntry,
    fusionAt,
    fusionKills;
  while (Date.now() - start < 385000) {
    const s = await read();
    if (!s) {
      await shot('end');
      throw Error('Run ended');
    }
    const p = s.player;
    assert.equal(s.seed, seed);
    assert.equal(s.version, VERSION);
    const dist = (o) => Math.hypot(o.x - p.x, o.y - p.y);
    const gear = s.weapons.map((w) => w.id + w.level).join('/');
    if (s.t >= seen || (s.phase === 'clear' && !cleared)) {
      log.push([
        Math.round(s.t),
        s.phase,
        gear,
        p.hp,
        s.counts.kills[s.stage],
        s.counts.xpCollected,
        s.boss?.hp,
      ]);
      seen = s.t + 10;
    }
    if (await page.locator('#ui').isVisible()) {
      const cards = page.locator('[data-choice]');
      if (!(await cards.count())) {
        await shot('blocked');
        throw Error('unexpected menu');
      }
      const labels = await cards.allTextContents();
      const title = await page.locator('#choice-title').innerText();
      const desired =
        !s.stage && s.weapons.find((w) => w.id === id)?.evolved ? (role === 'fio' ? 'R' : 'H') : id;
      let index = labels.findIndex((t) => t.includes(' ' + desired + ' · L') && t.includes('→'));
      if (title.includes('무장 보급'))
        index = labels.findIndex((t) => t.includes(id === 'F' ? '화염방사기' : '로켓'));
      if (title.includes('잔해 회수')) {
        await shot('wreck-menu');
        index = labels.findIndex((t) => t.includes(wreck === 'capture' ? '광각 포탑' : '분해'));
        assert.ok(index >= 0);
      }
      if (title.includes('개조'))
        index = labels.findIndex((t) => t.includes('무기 합체') || t.includes('현장 보정'));
      if (title.includes('전선 돌파')) {
        await shot(s.stage === 2 ? 'port-gate' : s.stage ? 'rail-gate' : 'gate');
        index = labels.findIndex((t) =>
          t.includes(s.stage === 1 && harbor ? '항구 지휘부' : s.stage ? '귀환' : '철도 차단'),
        );
        assert.ok(index >= 0, labels.join(' '));
      }
      if (index < 0) index = labels.findIndex((t) => t.includes('강화'));
      if (index < 0) index = 0;
      if (title.includes('부두')) {
        await shot('cache');
        index = p.hp < 70 ? labels.findIndex((t) => t.includes('정비')) : 0;
        if (index < 0) index = 0;
      }
      const label = labels[index];
      await shot(
        title.includes('무장 보급')
          ? 'rack'
          : title.includes('개조')
            ? 'forge'
            : label.includes('L5 → L6')
              ? 'rank6'
              : 'upgrade',
      );
      await cards.nth(index).tap();
      if (s.stage === (harbor ? 2 : 1) && title.includes('전선 돌파')) {
        await page.waitForSelector('.result-sheet');
        await shot('extract');
        const report = await page.locator('.result-sheet').innerText();
        if (harbor) {
          assert.ok(report.includes('작전 완수'));
          const kit = id === 'F' ? 'R' : 'F';
          await page.tap('[data-kit="' + kit + '"]');
          await page.waitForSelector('#stick');
          const next = await read();
          assert.equal(next.seed, seed + 1);
          assert.equal(next.level, 1);
          assert.equal(
            await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).harborPass, STORAGE_KEY),
            0,
          );
          assert.ok(s.harbor?.secured, 'Missed the dock cache');
          assert.equal(next.weapons[0].id, kit);
          assert.equal(next.relics[kit === 'F' ? 'carbon_catalyst' : 'split_fuse'], 1);
          log.push(['redeploy', report, next.seed, next.kit, next.level, next.relics]);
          await shot('again');
        } else {
          assert.ok(report.includes('귀환 성공'));
          if (wreck) {
            const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
            assert.equal(saved.unlocks.includes('fan_turret'), wreck === 'capture');
            log.push([
              'returned',
              wreck,
              saved.credits,
              s.counts.centerBreaks || 0,
              s.counts.damage.capture || 0,
            ]);
            if (wreck === 'capture') {
              assert.ok(s.counts.centerBreaks > 0);
              await page.tap('[data-action=research]');
              const cost = Number.parseInt(await page.innerText('[data-research=fan_turret]'));
              await page.tap('[data-research=fan_turret]');
              await page.waitForSelector('[data-reserve=fan_turret][aria-pressed=true]');
              await shot('blueprint');
              await page.tap('[data-action=home]');
              await page.tap('[data-action=launch]');
              await page.waitForSelector('#stick');
              const next = await read();
              assert.equal(next.seed, seed + 1);
              assert.equal(next.level, 1);
              assert.equal(next.capture, null);
              const rack = next.sites.find((o) => o.type === 'supply'),
                p = next.player;
              const angle = Math.atan2(rack.y - p.y, rack.x - p.x);
              await touch('touchStart', center);
              await touch('touchMove', {
                ...center,
                x: center.x + 42 * Math.cos(angle),
                y: center.y + 42 * Math.sin(angle),
              });
              await page.waitForSelector('#interact', { timeout: 2600 });
              await touch('touchEnd');
              await page.tap('#interact');
              const reserved = page.locator('[data-choice]').filter({ hasText: '광각 포탑' });
              await reserved.waitFor();
              await shot('reserved');
              await reserved.tap();
              await page.waitForSelector('.weapon-slot.captured');
              const active = await read();
              assert.equal(active.capture.id, 'fan_turret');
              assert.equal(active.weapons.length, 1);
              assert.equal(
                await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).credits, STORAGE_KEY),
                saved.credits - cost,
              );
              await shot('deployed');
              log.push(['researched', cost, active.seed, active.capture.id]);
            }
          }
        }
        closed = true;
        break;
      }
      continue;
    }
    const rack = s.sites.find((o) => o.type === 'supply'),
      beacon = s.sites.find((o) => o.type === 'beacon');
    let target,
      interact = false;
    if (s.stage === 2) {
      if (!log.some((r) => r[0] === 'port')) log.push(['port', Math.round(s.t), p.hp, s.level]);
      target = steer(s, id, true);
      interact = !s.boss && dist(target) < 62 && (!!s.gate || target.y === 900);
      if (s.stageTime > 2) await shot('port');
      if (s.harbor?.progress > 0) await shot('dock');
      if (s.boss) {
        if (s.hazards.some((h) => h.type === 'tide')) await shot('tide');
        if (s.boss.exposed > s.t) await shot('core');
        if (s.boss.hp < s.boss.maxHp / 2 && s.hazards.some((h) => h.harbor)) await shot('final');
        if (s.charge >= 60 && dist(s.boss) < 280 && (await page.locator('#support').isEnabled()))
          await page.tap('#support');
      } else if (s.gate && !log.some((r) => r[0] === 'victory')) {
        log.push(['victory', s.harbor, s.harborLoot, Math.round(s.t), p.hp, s.level, s.counts.kills]);
        await shot('port-win');
      }
    } else if (s.stage === 1) {
      if (!railEntry) {
        railEntry = s.t;
        if (wreck) assert.equal(s.capture?.id === 'fan_turret', wreck === 'capture');
        log.push(['rail entry', s.fusion, p.hp, s.level]);
      }
      if (s.stageTime > 0.8) await shot('rail');
      if (s.phase === 'clear') {
        await shot('rail-win');
        if (!log.some((row) => row[0] === 'train')) {
          log.push([
            'train',
            s.rail.route,
            Math.round(s.stageTime),
            p.hp,
            s.level,
            s.counts.kills[1],
            s.counts.ventHits,
            s.counts.railBreaks,
            s.counts.ignitions,
            s.counts.overloads,
          ]);
          assert.equal(s.rail.route, id);
          assert.ok(id === 'F' ? s.counts.ignitions >= 1 : s.counts.overloads === 2);
        }
        target = s.gate;
        interact = dist(target) < 62;
      } else if (s.boss) {
        const b = s.boss;
        await shot('train');
        if (s.counts.centerBreaks) await shot('countered');
        if (
          s.capture &&
          s.hazards.some((h) => h.rail && h.center && h.life > 0.55) &&
          (await page.locator('#dash').isEnabled())
        ) {
          await shot('aim');
          const a = Math.atan2(b.y - p.y, b.x - p.x);
          await touch('touchStart', center);
          const pad = { x: center.x + 41 * Math.cos(a), y: center.y + 41 * Math.sin(a), id: 1 };
          await touch('touchMove', pad);
          await page.waitForTimeout(65);
          const button = await page.locator('#dash').boundingBox();
          await touch('touchStart', pad, {
            x: button.x + button.width / 2,
            y: button.y + button.height / 2,
            id: 2,
          });
          await page.waitForTimeout(110);
          await touch('touchEnd');
          await shot('counter-fire');
          continue;
        }
        if (s.hazards.some((h) => h.type === 'line')) await shot('crossing');
        if (s.counts.ventHits || s.counts.railBreaks) await shot('break');
        if (id === 'F') {
          target =
            s.t >= s.rail.cooldown
              ? { x: b.x + s.rail.side * 125, y: b.y + 45 }
              : { x: b.x + s.rail.side * 35, y: b.y + 137 };
        } else target = { x: b.x + Math.sin(s.t * 1.9) * 105, y: b.y + 242 + 58 * Math.sin(s.t * 2) };
        const line = s.hazards.find(
          (h) => h.type === 'line' && h.life < 0.38 && Math.abs(h.x === h.tx ? p.x - h.x : p.y - h.y) < 60,
        );
        if (line)
          target =
            line.x === line.tx
              ? { x: p.x + (p.x > line.x ? 85 : -85), y: p.y }
              : { x: p.x, y: p.y + (p.y > line.y ? 85 : -85) };
        if (s.charge >= 60 && dist(b) < 280 && (await page.locator('#support').isEnabled()))
          await page.tap('#support');
      } else if (!s.rail.route) {
        if (s.stageTime > 4.6) await shot('siding');
        if (id === 'F') target = s.rail.passes % 2 ? { x: 1950, y: 1980 } : { x: 1850, y: 2320 };
        else target = { x: 2800 + 100 * Math.sin(s.t * 1.8), y: 2260 + 66 * Math.cos(s.t * 1.5) };
      } else {
        await shot('reward');
        target = beacon;
        interact = dist(target) < 70;
      }
    } else if (s.phase === 'clear') {
      if (!cleared) {
        cleared = true;
        await shot('victory');
      }
      if (s.forgeToken && !s.forged && (await page.locator('#forge').isVisible())) {
        await page.tap('#forge');
        continue;
      }
      if (s.forged) {
        assert.equal(s.fusion, role === 'fio' ? 'thermobaric' : id === 'R' ? 'conduction' : 'incendiary');
        if (!fusionAt) {
          await shot('linked');
          fusionAt = s.t;
          fusionKills = s.counts.kills[0];
          log.push(['boss defeated', s.fusion, Math.round(s.t), fusionKills, s.counts.xpCollected, p.hp]);
        }
        if (s.t - fusionAt > 6) await shot('counter');
        if (s.t - fusionAt >= 15) {
          if (!log.some((row) => row[0] === 'fusion 15s'))
            log.push(['fusion 15s', s.counts.kills[0] - fusionKills, p.hp]);
          if (!rail) {
            closed = true;
            break;
          }
          if (wreck && !s.wreck.used) {
            target = s.wreck;
            if (s.captureTask && dist(target) < 48) {
              if (s.captureTask.progress > 2) await shot('recovering');
              await page.waitForTimeout(110);
              continue;
            }
            interact = !s.captureTask && dist(target) < 58;
          } else {
            if (wreck) await shot('recovered');
            target = s.gate;
            interact = dist(target) < 62;
          }
        }
      }
    }
    if (!target) {
      if (fusionAt) target = { x: p.x + 100 * Math.cos(s.t * 1.5), y: p.y + 100 * Math.sin(s.t * 1.5) };
      else if (!rack.used) {
        target = rack;
        interact = dist(rack) < 80;
      } else if (s.boss) {
        await shot('boss');
        if (s.boss.windupUntil > s.t) await shot('charge');
        if (s.boss.recoveringUntil > s.t) await shot('recovery');
        const a = Math.atan2(p.y - s.boss.y, p.x - s.boss.x) + 0.59;
        target = { x: s.boss.x + 125 * Math.cos(a), y: s.boss.y + 125 * Math.sin(a) };
        if (s.charge >= 60 && dist(s.boss) < 285 && (await page.locator('#support').isEnabled()))
          await page.tap('#support');
      } else if ((s.t > (role ? 90 : 75) && evolved && s.t - evolved >= 15) || s.t > 110) {
        if (role && !log.some((row) => row[0] === 'role90')) {
          const reward = role === 'fio' ? s.partRewards : s.counts.suppressions;
          log.push(['role90', s.operator, s.t, s.weakHits, s.parts, reward, p.hp, s.counts.kills[0]]);
          assert.equal(s.operator, role);
          assert.ok(reward > 0);
        }
        target = beacon;
        interact = dist(beacon) < 76;
      } else {
        if (!evolved && s.weapons.find((w) => w.id === id)?.evolved) {
          evolved = s.t;
          log.push(['evolved', id, Math.round(evolved), s.counts.kills[0]]);
        }
        if (evolved && s.t >= evolved + 2) await shot('surge');
        if (s.t > 10) await shot('field');
        if (role && s.t < 90) {
          const mark = s.enemies.find((e) => e.marked && dist(e) < 330);
          if (mark) await shot('mark');
          if (role === 'marco') {
            if (mark) {
              const a = Math.atan2(p.y - mark.y, p.x - mark.x) + 0.52,
                radius = Math.min(154, dist(mark));
              target = { x: mark.x + radius * Math.cos(a), y: mark.y + radius * Math.sin(a) };
            }
            if (s.suppressionUntil > s.t) await shot('pierce');
          } else {
            target = s.drops
              .filter((d) => d.type === 'part' && dist(d) < 360)
              .sort((a, b) => dist(a) - dist(b))[0];
            if (target) await shot('part');
            if (s.speedUntil > s.t) await shot('boost');
            if (s.partRewards) await shot('bonus');
          }
        }
        target ??= s.drops
          .filter((d) => d.type === 'xp' && dist(d) < 260)
          .sort((a, b) => dist(a) - dist(b))[0];
        if (!target) target = { x: 800 + 170 * Math.cos(s.t), y: 2600 + 170 * Math.sin(s.t) };
      }
    }
    if (interact && (await page.locator('#interact').isVisible())) {
      await shot(s.stage ? 'rail-contact' : rack.used ? 'beacon' : 'rack-near');
      await page
        .locator('#interact')
        .tap({ timeout: 600 })
        .catch(() => {});
      await page.waitForTimeout(80);
      continue;
    }
    const a = Math.atan2(target.y - p.y, target.x - p.x);
    await touch('touchStart', center);
    await touch('touchMove', { x: center.x + 41 * Math.cos(a), y: center.y + 41 * Math.sin(a), id: 1 });
    await page.waitForTimeout(155);
    await touch('touchEnd');
  }
  assert.deepEqual(errors, []);
  assert.ok(closed && cleared && evolved);
} finally {
  console.log(log.slice(-3), errors);
  await writeFile(out + 'result.json', JSON.stringify({ log, errors }, null, 2));
  await browser.close();
  server.close();
}
