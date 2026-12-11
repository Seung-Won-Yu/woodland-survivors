import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRun, dist, nearby, segmentDistance } from '../src/frontline/model.js';
import { emptyProfile, STORAGE_KEY } from '../src/frontline/profile.js';
const { chromium } = await import(pathToFileURL(process.env.RIFT_PLAYWRIGHT_MODULE).href);
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.RIFT_CHROMIUM_EXECUTABLE,
});
const out = process.env.RIFT_QA_OUTPUT || 'output/playwright/frontline-0201-play';
await mkdir(out, { recursive: true });
const profile = emptyProfile();
profile.active = createRun(16, 'marco');
profile.active.status = 'paused';
const observations = [],
  errors = [];
let fusionAt = null,
  crossed = false;
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: STORAGE_KEY,
    value: JSON.stringify(profile),
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.argv[2] || 'http://127.0.0.1:5200/');
  await page.getByRole('button', { name: '전투 계속 ▶', exact: true }).click();
  await page.getByRole('button', { name: '전투 계속', exact: true }).click();
  async function tapPlayable(selector) {
    try {
      if (!(await page.locator('#ui').isHidden())) return false;
      await page.locator(selector).tap({ timeout: 650 });
      return true;
    } catch (error) {
      if (!(await page.locator('#ui').isHidden()) || !(await page.locator(selector).isVisible()))
        return false;
      throw error;
    }
  }
  const cdp = await context.newCDPSession(page),
    box = await page.locator('#stick').boundingBox(),
    started = Date.now();
  let lastPhase = '',
    lastKo = 0,
    checkpoint90 = false;
  while (Date.now() - started < 540000) {
    if (await page.locator('.choice-sheet').isVisible()) {
      const cards = page.locator('[data-choice]'),
        labels = await cards.allTextContents();
      let index;
      if (
        labels.some((x) => x.includes('전리품 확보')) ||
        (await page.getByRole('heading', { name: '전리품 확보', exact: true }).isVisible())
      )
        index = 0;
      else if (labels.some((x) => x.includes('열압 소각')))
        index = labels.findIndex((x) => x.includes('열압 소각'));
      else if (labels.some((x) => x.includes('소이 기관포')))
        index = labels.findIndex((x) => x.includes('소이 기관포'));
      else if (labels.some((x) => x.includes('전도 연쇄탄')))
        index = labels.findIndex((x) => x.includes('전도 연쇄탄'));
      else if (await page.getByRole('heading', { name: '전선 돌파', exact: true }).isVisible())
        index = labels.findIndex((x) => x.includes('스테이지 2'));
      else if (await page.getByRole('heading', { name: '현장 무장 보급', exact: true }).isVisible())
        index = labels.findIndex((x) => x.includes('화염방사기'));
      else {
        const saved = await page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key) || '{}').active,
          STORAGE_KEY,
        );
        index = labels.findIndex((x) => x.includes('새 무기') && x.includes('로켓'));
        const needed = ['F', 'R'].filter((id) => (saved?.weapons.find((w) => w.id === id)?.level || 0) < 6);
        if (index < 0)
          for (const id of needed) {
            const name = id === 'F' ? '화염방사기' : '로켓';
            index = labels.findIndex((x) => x.includes(name) && x.includes('강화'));
            if (index >= 0) break;
          }
        if (index < 0) index = labels.findIndex((x) => x.includes('강화'));
      }
      index = Math.max(0, index ?? 0);
      observations.push({ action: 'choose', label: labels[index] });
      await cards.nth(index).click();
      continue;
    }
    const p = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), STORAGE_KEY),
      s = p.active;
    if (!s || s.status === 'result') break;
    if (s.stage > 0) {
      crossed = true;
      await page.screenshot({ path: out + '/rail-arrival.png' });
      break;
    }
    if (s.fusion && !fusionAt) {
      fusionAt = s.t;
      lastKo = s.counts.kills[0];
      observations.push({ event: 'fusion equipped', t: s.t, kind: s.fusion, level: s.level });
    }
    if (s.t >= 90 && !checkpoint90) {
      checkpoint90 = true;
      await page.screenshot({ path: out + '/coast-90.png' });
      observations.push({
        event: 'first90',
        t: s.t,
        hp: s.player.hp,
        level: s.level,
        kills: s.counts.kills[0],
      });
    }
    const phase = s.boss
      ? 'boss'
      : s.gate
        ? 'cleared'
        : s.weapons.filter((w) => w.evolved).length >= 2
          ? 'boss-approach'
          : 'growth';
    if (phase !== lastPhase) {
      console.log(JSON.stringify({ phase, t: s.t, level: s.level, hp: s.player.hp }));
      observations.push({ event: phase, t: s.t, hp: s.player.hp, level: s.level });
      lastPhase = phase;
    }
    const local = nearby(s);
    if (s.forgeToken && !s.forged && s.weapons.filter((w) => w.evolved).length >= 2) {
      await tapPlayable('#forge');
      continue;
    }
    let target;
    const free = s.sites.find((o) => o.type === 'supply' && !o.used);
    if (free) target = free;
    else if (s.gate && fusionAt !== null && s.t - fusionAt >= 15) target = s.gate;
    else if (s.boss) {
      const a = Math.atan2(s.player.y - s.boss.y, s.player.x - s.boss.x) + 0.18;
      target = { x: s.boss.x + Math.cos(a) * 170, y: s.boss.y + Math.sin(a) * 170 };
    } else if (phase === 'boss-approach') target = s.sites.find((o) => o.type === 'beacon');
    else if (s.opened < 1 && s.gold >= 20)
      target = s.sites
        .filter((o) => o.type === 'chest' && !o.used)
        .sort((a, b) => dist(a, s.player) - dist(b, s.player))[0];
    else
      target = s.drops
        .filter((d) => d.type === 'xp' || (d.type === 'heal' && s.player.hp < 60))
        .sort((a, b) => dist(a, s.player) - dist(b, s.player))[0] || {
        x: s.spawn.x + Math.cos(s.t * 0.3) * 150,
        y: s.spawn.y - 100 + Math.sin(s.t * 0.3) * 150,
      };
    if (
      local &&
      target &&
      local.type === (target.type || (target === s.gate ? 'gate' : null)) &&
      (await page.locator('#interact').isEnabled())
    ) {
      if (
        ['supply', 'chest'].includes(local.type) ||
        (local.type === 'beacon' && phase === 'boss-approach') ||
        (local.type === 'gate' && s.gate && fusionAt !== null && s.t - fusionAt >= 15)
      ) {
        await tapPlayable('#interact');
        continue;
      }
    }
    let dx = target.x - s.player.x,
      dy = target.y - s.player.y,
      l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    for (const e of s.enemies) {
      const d = dist(e, s.player);
      if (d < 90) {
        dx += (((s.player.x - e.x) / (d || 1)) * (90 - d)) / 45;
        dy += (((s.player.y - e.y) / (d || 1)) * (90 - d)) / 45;
      }
    }
    for (const h of s.hazards) {
      if (['ember', 'beam', 'friendlyMortar'].includes(h.type)) continue;
      if (h.type === 'charge' || h.type === 'line') {
        if (segmentDistance(h, { x: h.tx, y: h.ty }, s.player) < h.width / 2 + 65) {
          if (Math.abs(h.tx - h.x) < Math.abs(h.ty - h.y)) dx += (s.player.x >= h.x ? 1 : -1) * 5;
          else dy += (s.player.y >= h.y ? 1 : -1) * 5;
        }
      } else if (dist(h, s.player) < h.radius + 70) {
        const d = dist(h, s.player) || 1;
        dx += ((s.player.x - h.x) / d) * 5;
        dy += ((s.player.y - h.y) / d) * 5;
      }
    }
    l = Math.hypot(dx, dy) || 1;
    const finger = {
      x: box.x + box.width / 2 + (28 * dx) / l,
      y: box.y + box.height / 2 + (28 * dy) / l,
      id: 1,
    };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
    await page.waitForTimeout(350);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [finger] });
    if (await page.locator('#support').isEnabled()) await tapPlayable('#support');
    if (fusionAt !== null && s.t - fusionAt >= 15 && !observations.some((x) => x.event === 'fusion15')) {
      await page.screenshot({ path: out + '/fusion-after15.png' });
      observations.push({
        event: 'fusion15',
        t: s.t,
        killDelta: s.counts.kills[0] - lastKo,
        hp: s.player.hp,
      });
    }
    if (!fusionAt) lastKo = s.counts.kills[0];
  }
  if ((await page.locator('#ui').isHidden()) && (await page.locator('#pause').isVisible()))
    await page.locator('#pause').click();
  const final = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), STORAGE_KEY);
  await page.screenshot({ path: out + '/end.png' });
  await writeFile(
    out + '/results.json',
    JSON.stringify(
      {
        condition:
          'seed16 L1 start, 390x844 real-time touch gestures350ms, reads serialized checkpoint to select visible UI/steer; oracle automation, no hp/level/time injection, not human or physical phone',
        wallSeconds: (Date.now() - started) / 1000,
        errors,
        crossed,
        observations,
        final: final.active
          ? {
              t: final.active.t,
              stage: final.active.stage,
              level: final.active.level,
              hp: final.active.player.hp,
              weapons: final.active.weapons,
              relics: final.active.relics,
              fusion: final.active.fusion,
              counts: final.active.counts,
            }
          : final.recent[0],
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify(
      {
        crossed,
        errors,
        seconds: final.active?.t,
        stage: final.active?.stage,
        observations: observations.filter((x) => x.event),
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
