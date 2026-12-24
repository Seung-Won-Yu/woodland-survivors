import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRun } from '../src/frontline/model.js';
import { emptyProfile, STORAGE_KEY } from '../src/frontline/profile.js';
const { chromium } = await import(
  pathToFileURL(
    process.env.RIFT_PLAYWRIGHT_MODULE ||
      (() => {
        throw Error('Set RIFT_PLAYWRIGHT_MODULE to an installed Playwright module');
      })(),
  ).href
);
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.RIFT_CHROMIUM_EXECUTABLE ||
    (() => {
      throw Error('Set RIFT_CHROMIUM_EXECUTABLE to the verified headless shell; do not launch system Chrome');
    })(),
});
const out = 'output/playwright/frontline-0200';
await mkdir(out, { recursive: true });
const p = emptyProfile();
p.active = createRun(16, 'hajin');
p.active.status = 'paused';
const errors = [],
  observations = [];
let evolvedAt = null;
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  });
  await ctx.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: STORAGE_KEY,
    value: JSON.stringify(p),
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.argv[2] || 'http://127.0.0.1:5200/');
  await page.getByRole('button', { name: '전투 계속 ▶', exact: true }).click();
  await page.locator('.primary[data-action=resume]').click();
  const client = await ctx.newCDPSession(page),
    box = await page.locator('#stick').boundingBox(),
    start = Date.now();
  let active = false,
    lastPoint = null,
    lastSec = -1;
  const menus = [];
  while (Date.now() - start < 180000) {
    const menu = await page.locator('.choice-sheet').isVisible();
    if (menu) {
      if (active) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [lastPoint] });
        active = false;
      }
      const cards = page.locator('[data-choice]');
      const labels = await cards.allTextContents();
      let index = labels.findIndex((t) => t.includes('새 무기') && t.includes('화염'));
      if (index < 0) index = labels.findIndex((t) => t.includes('기관총') && t.includes('강화'));
      if (index < 0) index = labels.findIndex((t) => t.includes('화염') && t.includes('강화'));
      if (index < 0) index = 0;
      menus.push(labels[index]);
      await cards.nth(index).click();
      await page.waitForTimeout(120);
      continue;
    }
    if (await page.getByRole('heading', { name: '전투 종료', exact: true }).isVisible()) break;
    const saved = await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) || '{}').active,
        STORAGE_KEY,
      ),
      t = saved?.t || 0;
    if (t >= 90 && lastSec < 90) {
      await page.screenshot({ path: out + '/mobile-normal-90.png' });
      lastSec = 90;
      observations.push({
        at: '90 seconds checkpoint',
        t,
        level: saved.level,
        hp: saved.player.hp,
        kills: saved.counts.kills[0],
        weapons: saved.weapons,
      });
    }
    if (!evolvedAt && saved?.weapons.some((w) => w.evolved)) {
      evolvedAt = t;
      observations.push({
        at: 'first actual evolution checkpoint',
        t,
        level: saved.level,
        weapons: saved.weapons,
      });
    }
    if (evolvedAt !== null && t >= Math.max(90, evolvedAt + 15)) break;
    let dx = 1,
      dy = 0;
    if (saved) {
      const pl = saved.player;
      const target = saved.drops
        .filter((d) => d.type === 'xp')
        .sort((a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y))[0] || {
        x: saved.spawn.x + Math.cos(t * 0.3) * 150,
        y: saved.spawn.y - 100 + Math.sin(t * 0.3) * 150,
      };
      dx = target.x - pl.x;
      dy = target.y - pl.y;
      let l = Math.hypot(dx, dy) || 1;
      dx /= l;
      dy /= l;
      for (const enemy of saved.enemies) {
        const d = Math.hypot(enemy.x - pl.x, enemy.y - pl.y);
        if (d < 95) {
          dx += (((pl.x - enemy.x) / (d || 1)) * (95 - d)) / 50;
          dy += (((pl.y - enemy.y) / (d || 1)) * (95 - d)) / 50;
        }
      }
    }
    const l = Math.hypot(dx, dy) || 1;
    const point = {
      x: box.x + box.width / 2 + (28 * dx) / l,
      y: box.y + box.height / 2 + (28 * dy) / l,
      id: 1,
    };
    await client.send('Input.dispatchTouchEvent', {
      type: active ? 'touchMove' : 'touchStart',
      touchPoints: [point],
    });
    active = true;
    lastPoint = point;
    if (await page.locator('#support').isEnabled())
      await page.locator('#support').tap({ timeout: 700 }).catch(async (error) => {
        // A level can open its menu between the check and the tap.
        if (await page.locator('#ui').isHidden()) throw error;
      });
    await page.waitForTimeout(350);
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [point] });
    active = false;
  }
  if (active) await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [lastPoint] });
  if (await page.locator('#pause').isVisible()) await page.locator('#pause').click();
  const final = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), STORAGE_KEY);
  await page.screenshot({ path: out + '/mobile-normal-end.png' });
  await writeFile(
    out + '/normal-speed.json',
    JSON.stringify(
      {
        condition:
          'real-time dt, seed16 L1 start, ordinary touch event path; checkpoint-reactive pickup/avoid movement (350ms gestures) + visible upgrade choice policy, no hp/level/time injection; uncalibrated automation, not human play',
        elapsedWallSeconds: (Date.now() - start) / 1000,
        errors,
        observations,
        menus,
        final: final.active
          ? {
              t: final.active.t,
              status: final.active.status,
              level: final.active.level,
              hp: final.active.player.hp,
              counts: final.active.counts,
              weapons: final.active.weapons,
            }
          : final.recent[0],
      },
      null,
      2,
    ),
  );
  console.log('Normal-speed touch run finished. See ' + out + '/normal-speed.json');
} finally {
  await browser.close();
}
