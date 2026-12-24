import { pathToFileURL } from 'node:url';
const { chromium } = await import(
  pathToFileURL(
    process.env.RIFT_PLAYWRIGHT_MODULE ||
      (() => {
        throw Error('Set RIFT_PLAYWRIGHT_MODULE to an installed Playwright module');
      })(),
  ).href
);
import { mkdir, writeFile } from 'node:fs/promises';
import { createRun, weapon, buildStage, summonBoss, damage } from '../src/frontline/model.js';
import { emptyProfile, STORAGE_KEY } from '../src/frontline/profile.js';
const out = process.env.RIFT_QA_OUTPUT || 'output/playwright/frontline-0201-smoke';
await mkdir(out, { recursive: true });
const executablePath =
  process.env.RIFT_CHROMIUM_EXECUTABLE ||
  (() => {
    throw Error('Set RIFT_CHROMIUM_EXECUTABLE to the verified headless shell; do not launch system Chrome');
  })();
const browser = await chromium.launch({ headless: true, executablePath });
const errors = [],
  results = [];
const base = process.argv[2] || 'http://127.0.0.1:5200/';
async function context(profile, options = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
    ...options,
  });
  if (profile)
    await ctx.addInitScript(
      ({ key, value }) => !localStorage.getItem(key) && localStorage.setItem(key, value),
      { key: STORAGE_KEY, value: JSON.stringify(profile, (_k, v) => (v === Infinity ? 1e12 : v)) },
    );
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await page.getByRole('heading', { name: '하진', exact: true }).waitFor();
  return { ctx, page };
}
async function start(page, continued = false) {
  await page.getByRole('button', { name: continued ? '전투 계속 ▶' : '출격 ▶', exact: true }).click();
  if (continued) await page.locator('.primary[data-action=resume]').click();
  await page.locator('#hud').waitFor({ state: 'visible' });
}
try {
  const { ctx, page } = await context(null, { viewport: { width: 320, height: 568 } });
  await page.screenshot({ animations: 'disabled', path: out + '/mobile-lobby.png' });
  const bounds = await page.locator('[data-action=launch]').boundingBox();
  if (bounds.y + bounds.height > 568) throw Error('launch offscreen');
  results.push({
    test: '320x568 lobby',
    launchBounds: bounds,
    scroll: await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  });
  await page.getByRole('button', { name: '다온', exact: true }).click();
  await page.getByRole('heading', { name: '다온', exact: true }).waitFor();
  await start(page);
  await page.waitForTimeout(500);
  await page.screenshot({ animations: 'disabled', path: out + '/mobile-coast-start.png' });
  const client = await ctx.newCDPSession(page);
  const box = await page.locator('#stick').boundingBox(),
    dash = await page.locator('#dash').boundingBox();
  const finger = { x: box.x + box.width / 2 + 25, y: box.y + box.height / 2 - 25, id: 1 };
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
  await page.waitForTimeout(200);
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [finger, { x: dash.x + dash.width / 2, y: dash.y + dash.height / 2, id: 2 }],
  });
  await page.waitForTimeout(130);
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [{ x: dash.x + dash.width / 2, y: dash.y + dash.height / 2, id: 2 }],
  });
  const stickStillActive = await page.locator('#stick').evaluate((e) => e.classList.contains('active'));
  if (!stickStillActive) throw Error('right finger released movement');
  await page.waitForTimeout(300);
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [finger] });
  if (await page.locator('#stick').evaluate((e) => e.classList.contains('active')))
    throw Error('stick stuck');
  await page.locator('#pause').click();
  results.push({ test: 'mobile actual touch path', stickStillActive, finalStickReset: true });
  await page.screenshot({ animations: 'disabled', path: out + '/mobile-paused.png' });
  await ctx.close();
  // Prepared loadouts exercise real rendering, input and transitions. They are not natural runs.
  for (const kind of ['F', 'R']) {
    const p = emptyProfile(),
      s = createRun(16);
    s.weapons = [
      { ...weapon('H'), level: 6, evolved: true, power: 5, tempo: 3 },
      { ...weapon(kind), level: 5, power: 4, tempo: 3 },
    ];
    s.level = 12;
    s.pendingLevels = 1;
    s.status = 'choice';
    s.overlay = { type: 'level' };
    s.offers = [
      { kind: 'rank', id: kind, axes: ['power', 'coverage'], quality: 2 },
      { kind: 'doctrine', id: 'pickup' },
      { kind: 'doctrine', id: 'armor' },
    ];
    p.active = s;
    const { ctx, page } = await context(p);
    await page.getByRole('button', { name: '전투 계속 ▶', exact: true }).click();
    await page.getByRole('heading', { name: '레벨 업', exact: true }).waitFor();
    await page.screenshot({ animations: 'disabled', path: out + `/mobile-${kind}-upgrade.png` });
    await page.locator('[data-choice="0"]').click();
    await page.waitForTimeout(1000);
    await page.locator('#pause').click();
    await page.screenshot({ animations: 'disabled', path: out + `/mobile-${kind}-evolved.png` });
    results.push({
      test: 'actual choice evolves',
      weapon: kind,
      slots: await page.locator('#weapons').innerText(),
    });
    await ctx.close();
  }
  for (let stage = 0; stage < 3; stage++) {
    const p = emptyProfile(),
      s = createRun(27);
    s.stage = stage;
    buildStage(s);
    summonBoss(s);
    // A boss stops once at half health; this fixture starts after that.
    s.boss.turned = true;
    damage(s, s.boss, 1e6, 'fixture');
    s.pendingLevels = 0;
    s.status = 'paused';
    Object.assign(s.player, s.gate);
    s.player.invincible = 10;
    if (stage === 2) s.capturesUsed = ['fan_turret'];
    p.active = s;
    const { ctx, page } = await context(p);
    await start(page, true);
    await page.locator('#interact').waitFor({ state: 'visible' });
    await page.locator('#interact').click();
    await page.getByRole('heading', { name: '다음은 어디로', exact: true }).waitFor();
    await page.screenshot({ animations: 'disabled', path: out + `/mobile-stage${stage + 1}-gate.png` });
    await page.locator(`[data-choice="${stage < 2 ? 0 : 0}"]`).click();
    if (stage < 2) {
      await page.waitForTimeout(250);
      const label = await page.locator('#stage-clock').innerText();
      if (!label.startsWith(['해안', '철도', '항구'][stage + 1])) throw Error('stage did not advance');
      await page.locator('#pause').click();
      results.push({ test: 'gate transition', from: stage + 1, to: stage + 2, label });
    } else {
      await page.getByRole('heading', { name: '작전 완수', exact: true }).waitFor();
      await page.screenshot({ animations: 'disabled', path: out + '/mobile-final-result.png' });
      await page.getByRole('button', { name: '연구', exact: true }).click();
      await page.locator('[data-research=fan_turret]').click();
      await page.locator('[data-reserve=fan_turret][aria-pressed=true]').waitFor();
      await page.getByRole('button', { name: '닫기', exact: true }).click();
      await page.getByRole('heading', { name: '하진', exact: true }).waitFor();
      // The finished campaign left a rare kit; launch without spending it.
      await page.locator('.primary[data-action=launch]').click();
      await page.locator('[data-action=keep-kit]').click();
      await page.locator('#hud').waitFor({ state: 'visible' });
      results.push({
        test: 'final result to new stage1',
        clock: await page.locator('#stage-clock').innerText(),
        slots: await page.locator('#weapons').innerText(),
      });
    }
    await ctx.close();
  }
  const { ctx: desktop, page: large } = await context(null, {
    viewport: { width: 1280, height: 800 },
    isMobile: false,
    hasTouch: false,
  });
  await large.screenshot({ animations: 'disabled', path: out + '/desktop-lobby.png' });
  await desktop.close();
  if (errors.length) throw Error(errors.join('\n'));
  await writeFile(out + '/results.json', JSON.stringify({ base, executablePath, errors, results }, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
