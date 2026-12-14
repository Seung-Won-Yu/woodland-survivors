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
const out = 'outputs/step05/' + (process.argv[4] ? 'live-' : '') + id + seed + '/';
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
        bytes[0] = seed;
        return bytes;
      }
      return random(bytes);
    };
  }, seed);
  await page.goto(process.argv[4] || 'http://127.0.0.1:' + server.address().port + '/woodland-survivors/');
  const shots = new Set();
  const shot = async (key) => {
    if (!shots.has(key)) {
      shots.add(key);
      await page.screenshot({ path: out + key + '.png' });
    }
  };
  const read = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}').active, STORAGE_KEY);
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
    fusionAt,
    fusionKills;
  while (Date.now() - start < 230000) {
    const s = await read();
    if (!s) throw Error('Run ended');
    const p = s.player;
    assert.equal(s.seed, seed);
    assert.equal(s.version, VERSION);
    const dist = (o) => Math.hypot(o.x - p.x, o.y - p.y);
    const gear = s.weapons.map((w) => w.id + w.level).join('/');
    if (s.t >= seen || (s.phase === 'clear' && !cleared)) {
      log.push([Math.round(s.t), s.phase, gear, p.hp, s.counts.kills[0], s.counts.xpCollected, s.boss?.hp]);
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
      const desired = s.weapons.find((w) => w.id === id)?.evolved ? 'H' : id;
      let index = labels.findIndex((t) => t.includes(' ' + desired + ' · L') && t.includes('→'));
      if (title.includes('무장 보급'))
        index = labels.findIndex((t) => t.includes(id === 'F' ? '화염방사기' : '로켓'));
      if (title.includes('개조'))
        index = labels.findIndex((t) => t.includes('무기 합체') || t.includes('현장 보정'));
      if (index < 0) index = labels.findIndex((t) => t.includes('강화'));
      if (index < 0) index = 0;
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
      continue;
    }
    const rack = s.sites.find((o) => o.type === 'supply'),
      beacon = s.sites.find((o) => o.type === 'beacon');
    let target,
      interact = false;
    if (s.phase === 'clear') {
      if (!cleared) {
        cleared = true;
        await shot('victory');
      }
      if (s.forgeToken && !s.forged && (await page.locator('#forge').isVisible())) {
        await page.tap('#forge');
        continue;
      }
      if (s.forged) {
        assert.equal(s.fusion, id === 'R' ? 'conduction' : 'incendiary');
        if (!fusionAt) {
          await shot('linked');
          fusionAt = s.t;
          fusionKills = s.counts.kills[0];
          log.push(['boss defeated', s.fusion, Math.round(s.t), fusionKills, s.counts.xpCollected, p.hp]);
        }
        if (s.t - fusionAt > 6) await shot('counter');
        if (s.t - fusionAt >= 15) {
          closed = true;
          log.push(['fusion 15s', s.counts.kills[0] - fusionKills, p.hp]);
          break;
        }
      }
    }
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
    } else if ((s.t > 75 && evolved && s.t - evolved >= 15) || s.t > 110) {
      target = beacon;
      interact = dist(beacon) < 76;
    } else {
      if (!evolved && s.weapons.find((w) => w.id === id)?.evolved) {
        evolved = s.t;
        log.push(['evolved', id, Math.round(evolved), s.counts.kills[0]]);
      }
      if (evolved && s.t >= evolved + 2) await shot('surge');
      if (s.t > 10) await shot('field');
      target = s.drops.filter((d) => d.type === 'xp' && dist(d) < 260).sort((a, b) => dist(a) - dist(b))[0];
      if (!target) target = { x: 800 + 170 * Math.cos(s.t), y: 2600 + 170 * Math.sin(s.t) };
    }
    if (interact && (await page.locator('#interact').isVisible())) {
      await shot(rack.used ? 'beacon' : 'rack-near');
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
