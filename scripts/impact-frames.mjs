// Controlled campaign frames, captured without the HUD. Does not replace a real-time touch run.
import { sample } from './coast-campaign-probe.mjs';
import { createPreviewServer } from './preview-server.mjs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = await import(pathToFileURL(resolve(process.env.RIFT_PLAYWRIGHT_MODULE)).href);
const executablePath = process.env.RIFT_CHROMIUM_EXECUTABLE;
assert.ok(executablePath?.includes('headless'));
const dir = process.argv[2] || 'outputs/impact/frames';
await mkdir(dir, { recursive: true });
const frames = new Map();
for (const id of ['F', 'R']) {
  let fusionAt;
  sample(16, id, null, (s) => {
    if (s.fusion) fusionAt ??= s.t;
    if (s.fusion && s.t - fusionAt < 2) return;
    const key =
      id +
      (s.fusion
        ? '-fusion'
        : s.boss
          ? '-boss'
          : s.weapons.find((w) => w.id === id)?.evolved
            ? '-evolved'
            : '-base');
    if (frames.has(key) || s.t < 9) return;
    const active = s.effects.find((f) =>
      id === 'F'
        ? f.kind === 'flame' && f.life > 0.1
        : f.source === 'R' && f.kind === 'blast' && f.life > 0.21 && f.life < 0.26,
    );
    if (!active || Math.abs(active.x - s.player.x) > 215) return;
    if (key.endsWith('boss') && !s.hazards.some((h) => h.type === 'charge')) return;
    if (
      (key.endsWith('evolved') || key.endsWith('fusion')) &&
      s.effects.filter((f) => f.kind === 'death').length < 3
    )
      return;
    frames.set(key, structuredClone(s));
  });
  for (const stage of ['base', 'evolved', 'fusion', 'boss'])
    assert.ok(frames.has(id + '-' + stage), id + '-' + stage);
}
const server = createPreviewServer();
const browser = await chromium.launch({ headless: true, executablePath });
try {
  await new Promise((done, fail) => server.once('error', fail).listen(0, '127.0.0.1', done));
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto('http://127.0.0.1:' + server.address().port + '/woodland-survivors/');
  await page.evaluate(async () => {
    const { loadArt, createRenderer } = await import('./src/frontline/render.js');
    const canvas = document.createElement('canvas');
    const renderer = createRenderer(canvas, await loadArt());
    document.body.replaceChildren(canvas);
    window.paintFrame = renderer.draw;
  });
  for (const [key, s] of frames) {
    console.log(key, s.t.toFixed(3));
    for (const reduced of [false, true]) {
      await page.evaluate(([state, reduced]) => window.paintFrame(state, { reduced }), [s, reduced]);
      await page.screenshot({ path: dir + '/' + key + (reduced ? '-reduced' : '') + '.png' });
    }
  }
} finally {
  await browser.close();
  server.close();
}
