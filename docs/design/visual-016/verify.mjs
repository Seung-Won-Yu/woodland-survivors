import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = await import(pathToFileURL(resolve(process.env.RIFT_PLAYWRIGHT_MODULE)).href);
const executablePath = process.env.RIFT_CHROMIUM_EXECUTABLE;
assert.ok(executablePath.includes('headless'));
const browser = await chromium.launch({ headless: true, executablePath });
const report = { normal: [], consistency: [], stress: [], viewports: [] },
  errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1320, height: 950 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push('external');
  });
  await page.goto(pathToFileURL(resolve('outputs/RIFT-01-06.html')).href + '#check');
  await page.waitForFunction(() => window.lab?.state);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await page.selectOption('#screen', String(width));
    for (const stage of [3, 4, 5, 6]) {
      await page.click('[data-stage="' + stage + '"]');
      if (width < 760) for (const n of [0, 1]) await page.click('[data-ab="' + n + '"]');
      for (const b of ['gray', 'less', 'zoom', 'zoom', 'gray', 'less']) await page.click('#' + b);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.equal(
        await page.evaluate(
          () =>
            [...document.querySelectorAll('canvas')].filter((c) => c.getBoundingClientRect().width > 0)
              .length,
        ),
        width < 760 ? 1 : 2,
      );
    }
    report.viewports.push(width);
  }
  await page.selectOption('#screen', '390');
  for (const i of [2, 3, 4, 5]) {
    const run = await page.evaluate(async (i) => {
      lab.select(6, i);
      lab.seek(0);
      const durations = [];
      let last = performance.now(),
        start = last;
      document.getElementById('play').click();
      while (lab.playing) {
        await new Promise(requestAnimationFrame);
        const now = performance.now();
        durations.push(now - last);
        last = now;
      }
      durations.sort((a, b) => a - b);
      return {
        i,
        ticks: lab.frame,
        seconds: +((last - start) / 1000).toFixed(2),
        p95: +durations[Math.floor(durations.length * 0.95)].toFixed(1),
        hp: lab.state.player.hp,
        kills: lab.state.counts.kills[0],
        xp: lab.state.counts.xpCollected,
      };
    }, i);
    assert.equal(run.ticks, i === 3 || i === 4 ? 900 : 240);
    report.normal.push(run);
    console.log('normal', run);
  }
  for (const width of [390, 320]) {
    await page.selectOption('#screen', String(width));
    if (width === 320) await page.click('#less');
    for (let i = 0; i < 6; i++) {
      const row = await page.evaluate((i) => {
        const n = [3, 4].includes(i) ? 900 : 240;
        const run = (side) => {
          lab.select(6, i);
          lab.init();
          lab.drawOne(side);
          const checks = [];
          for (let t = 0; t < n; t++) {
            lab.next();
            if (t % 6 === 0 || t === n - 1) {
              lab.drawOne(side);
              checks.push(JSON.stringify(lab.state));
            }
          }
          return checks;
        };
        const a = run(0),
          b = run(1);
        return {
          i,
          ticks: n,
          equal: a.every((x, j) => x === b[j]),
          samples: a.length,
          hp: lab.state.player.hp,
          kills: lab.state.counts.kills[0],
          xp: lab.state.counts.xpCollected,
        };
      }, i);
      assert.equal(row.equal, true);
      report.consistency.push({ width, ...row });
    }
  }
  await page.click('#less');
  await page.selectOption('#screen', '390');
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  for (const side of [0, 1]) {
    const result = await page.evaluate(async (side) => {
      lab.select(6, 2);
      lab.seek(9);
      const s = lab.state;
      const fill = (a, n, make) => {
        const original = a.slice();
        while (a.length < n) a.push(make(original[a.length % original.length], a.length));
      };
      fill(s.enemies, 160, (e, i) => ({
        ...e,
        id: 500 + i,
        x: s.player.x + ((i * 89) % 535) - 260,
        y: s.player.y + ((i * 87) % 650) - 320,
        hit: 0,
      }));
      fill(s.projectiles, 320, (b, i) => ({
        ...b,
        source: 'H',
        enemy: false,
        born: s.t - 0.04,
        speed: 750,
        angle: i,
        x: s.player.x + ((i * 27) % 490) - 245,
        y: s.player.y + ((i * 31) % 650) - 320,
      }));
      fill(s.effects, 180, (_, i) => ({
        kind: 'hit',
        x: s.player.x + ((i * 27) % 480) - 240,
        y: s.player.y + ((i * 31) % 600) - 300,
        angle: i,
        life: 0.06,
        maxLife: 0.14,
      }));
      const times = [];
      let last;
      for (let n = 0; n < 95; n++) {
        await new Promise(requestAnimationFrame);
        const t = performance.now();
        if (n >= 15) times.push(t - last);
        last = t;
        s.t += 1 / 60;
        lab.drawOne(side);
      }
      times.sort((a, b) => a - b);
      return {
        side,
        p95: +times[75].toFixed(2),
        median: +times[39].toFixed(2),
        counts: [s.enemies.length, s.projectiles.length, s.effects.length],
      };
    }, side);
    console.log('stress', result);
    report.stress.push(result);
  }
  await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  assert.deepEqual(errors, []);
  await writeFile(new URL('checks.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
  console.log('passed', report.consistency.length, 'paired runs');
} finally {
  await browser.close();
}
