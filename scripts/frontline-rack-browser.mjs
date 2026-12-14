// Run against the local dev server. Use the dedicated headless shell, never system Chrome.
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createRun, supplyWeapons, spawnEnemy, summonBoss, weapon } from '../src/frontline/model.js';
import { emptyProfile, STORAGE_KEY } from '../src/frontline/profile.js';
const { chromium } = await import(pathToFileURL(process.env.RIFT_PLAYWRIGHT_MODULE).href);
const executablePath = process.env.RIFT_CHROMIUM_EXECUTABLE;
assert.ok(executablePath?.includes('headless'));
const out = process.env.RIFT_QA_OUTPUT || 'output/playwright/frontline-0202';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath });
const errors = [];
try {
  for (const [width, height, seed, choice] of [
    [390, 844, 16, 0],
    [320, 568, 16, 1],
    [568, 320, 3, 0],
    [844, 390, 1, 1],
    [1280, 800, 16, 1],
  ]) {
    const mobile = width < 1000;
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
      deviceScaleFactor: 1,
      reducedMotion: width === 320 ? 'reduce' : 'no-preference',
    });
    const s = createRun(seed);
    const o = s.sites.find((p) => p.type === 'supply');
    const pair = supplyWeapons(s);
    if (!mobile || height < width) Object.assign(s.player, { x: o.x + 55, y: o.y + 15 });
    s.status = 'paused';
    const profile = emptyProfile();
    profile.active = s;
    await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: STORAGE_KEY,
      value: JSON.stringify(profile, (_k, v) => (v === Infinity ? 1e12 : v)),
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(process.argv[2] || 'http://127.0.0.1:5200/');
    const hit = async (locator) => (mobile ? locator.tap() : locator.click());
    for (const name of ['전투 계속 ▶', '전투 계속'])
      await hit(page.getByRole('button', { name, exact: true }));
    await page.locator('#hud').waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (mobile && height > width) {
      await page.screenshot({ path: out + '/start-' + width + '.png' });
      const client = await context.newCDPSession(page);
      const stick = await page.locator('#stick').boundingBox();
      const finger = { x: stick.x + stick.width / 2 - 32, y: stick.y + stick.height / 2 - 30, id: 1 };
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
      await page.locator('#interact').waitFor({ timeout: 2000 });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    const interact = page.locator('#interact');
    await hit(interact);
    const rack = page.locator('.field-kit');
    await rack.waitFor();
    const read = () => rack.locator('[data-gear]').evaluateAll((cards) => cards.map((el) => el.dataset.gear));
    assert.deepEqual(await read(), [...pair, 'item']);
    await page.locator('#choice-title:focus').waitFor();
    await page.screenshot({ path: out + '/rack-' + width + '.png' });
    const overflow = await rack.evaluate((e) => [
      e.scrollWidth - e.clientWidth,
      e.scrollHeight - e.clientHeight,
    ]);
    console.log(width, height, await read(), overflow);
    assert.deepEqual(overflow, [0, 0]);
    const before = await rack.innerText();
    await hit(rack.getByRole('button', { name: '나중에 받기' }));
    await hit(interact);
    assert.equal(await rack.innerText(), before);
    if (!mobile) {
      await page.locator('#choice-title:focus').waitFor();
      await page.keyboard.press('Tab');
      assert.equal(await page.locator(':focus').getAttribute('data-gear'), pair[0]);
      await page.keyboard.press(String(choice + 1));
    } else await rack.locator('[data-choice]').nth(choice).tap();
    await rack.waitFor({ state: 'hidden' });
    const state = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).active, STORAGE_KEY);
    assert.deepEqual(
      state.weapons.map((w) => w.id),
      ['H', pair[choice]],
    );
    assert.ok(state.sites.find((site) => site.type === 'supply').used);
    await context.close();
  }
  // Isolate flight and impact on two packs, then overlap with an actual charge tell.
  for (const boss of [false, true]) {
    const profile = emptyProfile();
    const s = createRun(16);
    s.status = 'paused';
    s.level = 20;
    s.weapons = (boss ? ['R', 'F', 'H'] : ['R']).map((id) => ({ ...weapon(id), level: 6, evolved: true }));
    s.player.x = 1220;
    s.player.y = 1740;
    if (boss) {
      summonBoss(s);
      Object.assign(s.boss, { warmup: 0, cycle: 2, cooldown: 0.12, x: 1430, y: 1670 });
      s.fusion = 'thermobaric';
      s.fusionPair = ['F', 'R'];
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 12; i++) {
        spawnEnemy(s, 'infantry', {
          x: s.player.x + (boss ? 125 : 188) + (i % 3) * 17,
          y: s.player.y + side * (90 + Math.floor(i / 3) * 18),
        });
      }
    profile.active = s;
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
    });
    await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: STORAGE_KEY,
      value: JSON.stringify(profile, (_k, v) => (v === Infinity ? 1e12 : v)),
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.goto(process.argv[2] || 'http://127.0.0.1:5200/');
    for (const name of ['전투 계속 ▶', '전투 계속'])
      await page.getByRole('button', { name, exact: true }).tap();
    await page.waitForTimeout(280);
    await page.screenshot({ path: out + (boss ? '/overlap.png' : '/flight.png') });
    await page.waitForTimeout(boss ? 120 : 245);
    await page.screenshot({ path: out + (boss ? '/warning.png' : '/impact.png') });
    await page.waitForTimeout(900);
    await page.locator('#pause').tap();
    const state = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).active, STORAGE_KEY);
    console.log(boss ? 'charge' : 'rockets', state.t, state.counts.kills[0], state.counts.damage);
    assert.ok(state.counts.damage.R > 0);
    await context.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
