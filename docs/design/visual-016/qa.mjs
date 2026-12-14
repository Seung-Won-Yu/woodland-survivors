import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = await import(pathToFileURL(resolve(process.env.RIFT_PLAYWRIGHT_MODULE)).href);
const executablePath = process.env.RIFT_CHROMIUM_EXECUTABLE;
assert.ok(executablePath.includes('headless'));
const browser = await chromium.launch({ headless: true, executablePath });
const out = 'outputs/visual-016/';
await mkdir(out,{recursive:true});
const visit = async (p) => {
  p.setDefaultTimeout(4000);
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 150));
  });
  p.on('pageerror', (e) => {
    console.error(e.message.slice(0, 200), e.stack?.slice(0, 360));
    errors.push(e.message);
  });
  p.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push('external');
  });
  await p.goto(pathToFileURL(resolve('outputs/RIFT-01-06.html')).href);
  await p.waitForFunction(() => !document.getElementById('play').disabled);
};
const errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 1400, height: 1220 } });
  await visit(p);
  const stage = async (n) => p.click('[data-stage="' + n + '"]');
  const pick = async (n) => p.click('[data-choice="' + n + '"]');
  const screen = async (w) => p.selectOption('#screen', String(w));
  const go = async (f) =>
    p.locator('#timeline').evaluate((el, v) => {
      el.value = v;
      el.dispatchEvent(new Event('input'));
    }, f);
  const save = async (name) =>
    (async () => {
      const rect = await p.locator('#views').evaluate((el) => {
        const a = el.firstElementChild.getBoundingClientRect(),
          b = el.lastElementChild.getBoundingClientRect();
        return {
          x: Math.floor(a.x),
          y: Math.floor(a.y),
          width: Math.ceil(b.right - a.x),
          height: Math.ceil(a.height),
        };
      });
      await p.screenshot({ clip: rect, path: out + name + '.png' });
    })();
  const mode = process.argv[2] || 'all';
  if (mode === 'all' || mode === 'art') {
    await screen(320);
    await p.click('#gray');
    for (let i = 0; i < 4; i++) {
      await pick(i);
      await go(14);
      await save('actor-' + i);
    }
    await pick(4);
    await go(6);
    await save('actor-hurt');
    await pick(3);
    await p.click('#gray');
    await go(36);
    await save('actor-color');
    await stage(4);
    await save('squad');
    await pick(1);
    await go(22);
    await save('runner');
    await p.click('#gray');
    await save('runner-gray');
    await p.click('#gray');
  }
  if (mode === 'all' || mode === 'field') {
    await stage(5);
    for (const w of [320, 390, 1280]) {
      await screen(w);
      for (let i = 0; i < 3; i++) {
        await pick(i);
        await save('coast-' + w + '-' + i);
      }
    }
  }
  if (mode === 'all' || mode === 'fx') {
    await stage(6);
    await screen(390);
    for (const [v, t] of [
      [0, 9],
      [1, 8],
      [1, 16],
      [1, 21],
      [2, 20],
      [2, 27],
      [3, 9],
      [4, 16],
      [4, 22],
      [5, 32],
      [5, 96],
    ]) {
      await pick(v);
      await go(t);
      await save('fx-' + v + '-' + t);
    }
    await screen(320);
    await p.click('#less');
    await pick(2);
    await go(23);
    await save('fx-less');
  }
  assert.deepEqual(errors, []);
  console.log('ok', mode);
} finally {
  await browser.close();
}
