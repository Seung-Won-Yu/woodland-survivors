import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRun, weapon, spawnEnemy, summonBoss } from '../src/frontline/model.js';
import { emptyProfile, STORAGE_KEY } from '../src/frontline/profile.js';
const { chromium } = await import(pathToFileURL(process.env.RIFT_PLAYWRIGHT_MODULE).href);
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.RIFT_CHROMIUM_EXECUTABLE,
});
const out = process.env.RIFT_QA_OUTPUT || 'output/playwright/frontline-0201';
await mkdir(out, { recursive: true });
const base = process.argv[2] || 'http://127.0.0.1:5200/',
  results = [],
  errors = [];
async function open(run) {
  run.version = process.env.RIFT_QA_VERSION || run.version;
  run.status = 'paused';
  const p = emptyProfile();
  p.active = run;
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: STORAGE_KEY,
    value: JSON.stringify(p, (_k, v) => (v === Infinity ? 1e12 : v)),
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await page.getByRole('button', { name: '전투 계속 ▶', exact: true }).click();
  await page.getByRole('button', { name: '전투 계속', exact: true }).click();
  return { context, page };
}
async function state(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}').active, STORAGE_KEY);
}
async function freeze(page) {
  if ((await page.locator('#ui').isHidden()) && (await page.locator('#pause').isVisible()))
    await page.locator('#pause').click();
  return state(page);
}
try {
  for (const type of ['supply', 'chest', 'parts', 'forge', 'risk']) {
    const s = createRun(16, 'fio');
    const o = s.sites.find((o) => o.type === type);
    Object.assign(s.player, { x: o.x - 65, y: o.y + 10 });
    s.gold = 40;
    s.player.invincible = 3;
    const { page, context } = await open(s);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}/${type}-world.png` });
    if (type === 'supply' || type === 'chest') {
      await page.locator('#interact').click();
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${out}/${type}-choice.png` });
      results.push({ test: type, copy: await page.locator('#ui').innerText() });
    }
    await freeze(page);
    await context.close();
  }
  for (const mode of ['F1', 'F6', 'thermobaric']) {
    const s = createRun(16);
    s.level = 20;
    s.weapons = [
      {
        ...weapon('F'),
        level: mode === 'F1' ? 1 : 6,
        evolved: mode !== 'F1',
        power: mode === 'F1' ? 0 : 4,
        tempo: mode === 'F1' ? 0 : 3,
        coverage: mode === 'F1' ? 0 : 4,
      },
    ];
    if (mode === 'thermobaric') {
      s.weapons.push({ ...weapon('R'), level: 6, evolved: true, power: 4, tempo: 3 });
      s.fusion = 'thermobaric';
      s.fusionPair = ['F', 'R'];
    }
    for (let i = 0; i < 48; i++) {
      const a = -1.05 + (i % 12) * 0.19,
        r = 90 + Math.floor(i / 12) * 44;
      spawnEnemy(s, 'infantry', { x: s.player.x + Math.cos(a) * r, y: s.player.y + Math.sin(a) * r });
    }
    s.player.invincible = 2;
    const { page, context } = await open(s);
    await page.waitForTimeout(80);
    await page.screenshot({ path: `${out}/${mode}-fire.png` });
    await page.waitForTimeout(2500);
    const early = await freeze(page);
    await page.getByRole('button', { name: '전투 계속', exact: true }).click();
    await page.waitForTimeout(12800);
    const after = await freeze(page);
    await page.screenshot({ path: `${out}/${mode}-after15.png` });
    results.push({
      test: mode,
      condition:
        'prepared Lv20 state (to avoid level menu), actual equipped F1/F6/fusion; 15 seconds normal wall time; idle input; no hp inflation',
      early: { t: early?.t, ko: early?.counts.kills[0], hp: early?.player.hp },
      t: after?.t,
      ko: after?.counts.kills[0],
      hp: after?.player.hp,
      effects: after?.effects.length,
      status: after?.status,
    });
    await context.close();
  }
  {
    const s = createRun(16);
    summonBoss(s);
    s.boss.warmup = 0;
    s.boss.cycle = 2;
    s.boss.cooldown = 0.12;
    s.player.invincible = 2;
    const { page, context } = await open(s);
    await page.waitForTimeout(350);
    await page.screenshot({ path: out + '/boss-lock.png' });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: out + '/boss-charge.png' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: out + '/boss-recovery.png' });
    await freeze(page);
    await context.close();
  }
  if (errors.length) throw Error(errors.join('\n'));
  await writeFile(out + '/results.json', JSON.stringify({ base, errors, results }, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
