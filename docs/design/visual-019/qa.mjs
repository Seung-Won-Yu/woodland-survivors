import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = await import(pathToFileURL(resolve(process.env.RIFT_PLAYWRIGHT_MODULE)).href);
const executablePath = process.env.RIFT_CHROMIUM_EXECUTABLE;
assert.ok(executablePath.includes('headless'));
const browser = await chromium.launch({ headless: true, executablePath });
const out = 'outputs/review019/',
  mode = process.argv[2] || 'all',
  errors = [];
await mkdir(out, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.stack?.slice(0, 350));
  });
  page.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push(r.url());
  });
  page.setDefaultTimeout(4500);
  await page.goto(pathToFileURL(resolve('outputs/RIFT-01-09.html')).href + '#check');
  await page.waitForFunction(() => window.lab?.s);
  await page.evaluate(() => document.fonts.ready);
  const shot = async (name) => page.screenshot({ path: out + name + '.png', animations: 'disabled' });
  const screen = (width, height) => page.setViewportSize({ width, height });
  const snap = async (i, n) =>
    page.evaluate(
      ([i, n]) => {
        document.getElementById('route').selectedIndex = i;
        lab.seek(n);
      },
      [i, n],
    );
  if (mode === 'all' || mode === 'home') {
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [1280, 800],
    ]) {
      await screen(w, h);
      await shot('home' + w);
      assert.ok(
        await page.evaluate(() =>
          [...document.querySelectorAll('[data-open]')].every((b) => {
            const r = b.getBoundingClientRect();
            return r.width && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
          }),
        ),
      );
    }
  }
  await screen(390, 844);
  await page.click('[data-open="7"]');
  const select = async (n) => {
    await page.evaluate(() => {
      if (document.querySelector('#home').hidden) lab.scene(7);
    });
    await page.click('[data-n="' + n + '"]');
  };
  if (mode === 'all' || mode === 'loot') {
    await shot('start');
    await page.click('#audio');
    const normal = await page.evaluate(async () => {
      const results = [];
      for (let i = 0; i < 2; i++) {
        document.querySelector('#route').selectedIndex = i;
        lab.init();
        lab.run();
        const intervals = [];
        let start = performance.now(),
          last = start;
        while (lab.active) {
          await new Promise(requestAnimationFrame);
          const t = performance.now();
          intervals.push(t - last);
          last = t;
        }
        intervals.sort((a, b) => a - b);
        results.push({
          i,
          ticks: lab.frame,
          seconds: +((last - start) / 1000).toFixed(2),
          p95: +intervals[Math.floor(intervals.length * 0.95)].toFixed(1),
          kills: lab.s.counts.kills[0],
          xp: lab.s.counts.xpCollected,
        });
      }
      return results;
    });
    console.log(normal);
    assert.ok(normal.every((row) => row.ticks === 240));
    await writeFile(out + 'normal.json', JSON.stringify(normal, null, 2));
    await page.click('#audio');
    const loot = [];
    for (let i = 0; i < 5; i++) {
      await snap(i, i === 1 ? 44 : 39);
      await shot('loot' + i);
      const r = await page.evaluate(() => ({
        gift: lab.f.gift,
        xp: lab.s.counts.xpCollected,
        shield: lab.s.player.shield,
        hp: lab.s.player.hp,
      }));
      assert.equal(r.gift.k, ['magnet', 'bomb', 'heal', 'heal', 'shield'][i]);
      loot.push(r);
      if (i === 2) assert.equal(r.hp, 75);
      if (i >= 3) assert.equal(r.shield, i === 3 ? 5 : 25);
      if (i === 0) {
        await snap(0, 52);
        await shot('stream');
        await snap(0, 90);
        await shot('total');
      }
    }
    const pairs = await page.evaluate(() => {
      let count = 0;
      for (const reduced of [false, true]) {
        if (reduced) document.querySelector('#less').click();
        for (let i = 0; i < 5; i++) {
          document.querySelector('#route').selectedIndex = i;
          function samples() {
            lab.init();
            const set = [];
            for (let n = 1; n <= 240; n++) {
              lab.tick();
              if (n % 6 === 0) {
                lab.draw();
                set.push(JSON.stringify(lab.s));
              }
            }
            document.querySelector('#ab').click();
            return set;
          }
          const a = samples(),
            b = samples();
          for (let j = 0; j < a.length; j++) {
            if (a[j] !== b[j]) throw Error('State mismatch ' + i + ' ' + j);
            count++;
          }
        }
      }
      document.querySelector('#less').click();
      return count;
    });
    console.log('paired states', pairs);
    assert.equal(pairs, 400);
    await screen(320, 568);
    await snap(1, 42);
    await shot('small');
    await page.click('#ab');
    await shot('smallA');
    await writeFile(out + 'loot.json', JSON.stringify(loot, null, 2));
  }
  if (mode === 'all' || mode === 'hud') {
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [1280, 800],
    ]) {
      await screen(w, h);
      await select(8);
      await shot('hud' + w);
      await page.tap('#near');
      await shot('supply' + w);
      await page.tap('#back');
      await page.tap('#near');
      await page.tap('.offer:first-of-type');
      await page.tap('#pause');
      const frozen = await page.evaluate(() => lab.s.t);
      await shot('pause' + w);
      assert.equal(await page.evaluate(() => lab.s.t), frozen);
      await page.tap('#restart');
      await page.waitForSelector('.offer');
      assert.equal(await page.evaluate(() => lab.frame), 0);
      await page.tap('#back');
      await page.evaluate(() => {
        lab.s.xp = 7;
        lab.s.drops.push({ type: 'xp', x: 515, y: 1830, expires: 99, value: 15 });
        lab.tick();
        lab.draw();
      });
      await shot('level' + w);
      assert.ok(
        await page.evaluate(() => {
          const d = document.querySelector('dialog');
          return d.clientHeight >= d.scrollHeight && d.clientWidth >= d.scrollWidth;
        }),
      );
      assert.equal(await page.evaluate(() => lab.s.pendingLevels), 2);
      await page.tap('#ban');
      await page.tap('#ban');
      await page.tap('#roll');
      await page.keyboard.press('1');
      await page.waitForFunction(() => lab.s.pendingLevels === 1);
      await page.waitForTimeout(250);
      await page.tap('.offer:first-of-type');
      await page.waitForFunction(() => lab.active);
      await page.tap('#pause');
      await page.tap('#restart');
      await page.waitForSelector('.offer');
      assert.equal(await page.evaluate(() => lab.frame), 0);
      await page.tap('#back');
      console.log('hud', w);
    }
  }

  if (mode === 'all' || mode === 'live') {
    await screen(390, 844);
    const client = await page.context().newCDPSession(page);
    const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
    const point = async (id) => {
      const r = await page.locator(id).boundingBox();
      return { x: Math.floor(r.x + r.width / 2), y: Math.floor(r.y + r.height / 2), id: 2 };
    };
    await select(8);
    await page.tap('#near');
    for (const [index, x, y] of [[0, 56, 607], [1, 122, 541]]) {
      await page.locator('.offer').nth(index).tap();
      const finger = { x: 89, y: 574, id: 1 };
      await touch('touchStart', finger);
      await touch('touchMove', { x, y, id: 1 });
      await page.waitForFunction(() => lab.frame >= 28);
      await touch('touchEnd');
      await page.tap('#pause');
      const dx = await page.evaluate(() => lab.s.player.x - 515);
      assert.ok(index ? dx > 0 : dx < 0);
      if (!index) await page.tap('#restart');
    }
    assert.match(await page.textContent('#legend'), /실선 로켓.*점선 화염/);
    await shot('route-comparison');
    await page.tap('#resume');
    await select(8);
    await page.keyboard.down('d');
    await page.keyboard.press('Space');
    await page.keyboard.up('d');
    await page.waitForFunction(() => lab.s.player.dashCooldown > 0);
    await select(8);
    const a = { x: 89, y: 574, id: 1 },
      b = { x: 48, y: 574, id: 1 };
    await touch('touchStart', a);
    await touch('touchMove', b);
    await touch('touchStart', b, await point('#support'));
    await touch('touchEnd', await point('#support'));
    await page.waitForTimeout(80);
    const multi = await page.evaluate(() => ({
      x: lab.s.player.x,
      charge: lab.s.charge,
      stick: !document.getElementById('stick').hidden,
    }));
    console.log('two touches', multi);
    assert.ok(multi.x < 515 && multi.charge < 60 && multi.stick);
    await touch('touchStart', b, await point('#dash'));
    await touch('touchEnd', await point('#dash'));
    await page.waitForTimeout(40);
    assert.ok(await page.evaluate(() => lab.s.player.dashCooldown > 0));
    await touch('touchEnd');
    await select(9);
    await shot('fight');
    await page.tap('#near');
    await page.waitForFunction(() => lab.s.hazards.some((h) => h.type === 'charge'));
    await shot('boss');
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1280, 800],
    ]) {
      await screen(w, h);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.evaluate(() => {
        if (document.querySelector('dialog').open) document.querySelector('dialog').close();
        lab.scene(9);
        document.querySelector('#near').click();
        lab.freeze();
        for (let j = 0; j < 51; j++) lab.tick();
        const s = lab.s;
        Object.assign(s.player, { shield: 25, shieldUntil: s.t + 5 });
        Object.assign(lab.f, {
          gift: { text: '자석 · 바닥 XP 회수', k: 'magnet', t: s.t, x: s.player.x, y: s.player.y },
          sum: 17,
          xpAt: s.t,
        });
        lab.draw();
      });
      const overlaps = await page.evaluate(() => {
        const rects = ['vitals', 'timer', 'boss', 'pause', 'guard', 'toast', 'gain', 'actions', 'gear']
          .map((id) => [id, document.getElementById(id).getBoundingClientRect()])
          .filter(([, r]) => r.width);
        const problems = [];
        for (const [a, x] of rects)
          for (const [b, y] of rects)
            if (a < b && x.left < y.right && x.right > y.left && x.bottom > y.top && x.top < y.bottom)
              problems.push([a, b]);
        return problems;
      });
      assert.deepEqual(overlaps, [], String(w) + JSON.stringify(overlaps));
      await shot('stack' + w);
    }
  }
  if (mode === 'all' || mode === 'end') {
    await screen(390, 844);
    await select(9);
    const result = await page.evaluate(async () => {
      const key = (type, key) => document.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true }));
      const tap = (id) => document.getElementById(id).click();
      tap('near');
      lab.freeze();
      const s = lab.s,
        events = [];
      let keys = [];
      for (let i = 0; i < 3600; i++) {
        if (s.status === 'result') break;
        if (s.status === 'choice') {
          events.push([i, s.overlay.type]);
          if (s.overlay.type === 'gate') document.querySelector('[data-i="1"]').click();
          else document.querySelector('.offer:not([disabled])').click();
          lab.freeze();
          if (s.status === 'choice') await new Promise((r) => setTimeout(r, 230));
          continue;
        }
        const p = s.player,
          b = s.boss;
        let next = [];
        if (b) {
          if (s.hazards.some((h) => h.type === 'charge') && Math.abs(p.x - b.x) < 115) next = ['d'];
          else if (Math.abs(p.y - b.y) > 94) next = [p.y > b.y ? 'w' : 's'];
          else if (Math.abs(p.x - b.x) > 110) next = [p.x > b.x ? 'a' : 'd'];
          if (s.charge >= 60 && Math.hypot(p.x - b.x, p.y - b.y) < 240) {
            tap('support');
            lab.freeze();
          }
        } else if (s.gate) {
          const g = s.gate;
          if (Math.hypot(p.x - g.x, p.y - g.y) < 48) {
            tap('near');
            lab.freeze();
            continue;
          }
          if (Math.abs(p.x - g.x) > 12) next.push(p.x > g.x ? 'a' : 'd');
          if (Math.abs(p.y - g.y) > 12) next.push(p.y > g.y ? 'w' : 's');
        }
        keys.forEach((k) => key('keyup', k));
        next.forEach((k) => key('keydown', k));
        keys = next;
        lab.freeze();
        lab.tick();
        if (i % 6 === 0) lab.draw();
      }
      lab.draw();
      return {
        events,
        ticks: lab.frame,
        hp: s.player.hp,
        level: s.level,
        bossHp: s.boss?.hp,
        bosses: s.counts.bosses,
        extracted: s.extracted,
        kills: s.counts.kills[0],
        xp: s.counts.xpCollected,
      };
    });
    console.log(result);
    await shot('result');
    assert.ok(result.extracted);
    await page.tap('#again');
    assert.equal(await page.evaluate(() => lab.s.status === 'playing' && lab.frame === 0), true);
    await writeFile(out + 'journey.json', JSON.stringify(result, null, 2));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
