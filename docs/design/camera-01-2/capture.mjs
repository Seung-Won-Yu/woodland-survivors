// Run from RIFT 8865224 root with its dev server on 5200. This is a static layout study.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const fromRoot = (path) => import(pathToFileURL(resolve(path)).href);
const { createRun, spawnEnemy, segmentDistance } = await fromRoot('src/frontline/model.js');
const { emptyProfile, STORAGE_KEY } = await fromRoot('src/frontline/profile.js');
const { chromium } = await fromRoot(process.env.RIFT_PLAYWRIGHT_MODULE);
const executablePath = process.env.RIFT_CHROMIUM_EXECUTABLE;
assert.ok(executablePath.includes('headless'));
const out = process.env.RIFT_QA_OUTPUT || 'outputs/camera-012';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath });
const errors = [],
  rows = [];
function prepare(scene) {
  const s = createRun(16, 'marco');
  s.status = 'paused';
  s.player.invincible = 0;
  if (scene === 'rack') {
    Object.assign(s.player, { x: 451, y: 2988, hp: 88, dir: 0 });
    s.t = s.stageTime = 12;
    s.counts.kills[0] = 12;
    s.xp = 5;
    const pack = (x, y, n, cols) => {
      for (let i = 0; i < n; i++) {
        const e = spawnEnemy(s, 'infantry', {
          x: x + 37 * (i % cols) + Math.round(6 * Math.sin(i * 4)),
          y: y + 35 * Math.floor(i / cols) + Math.round(8 * Math.cos(i * 3)),
        });
        e.dir = Math.atan2(s.player.y - e.y, s.player.x - e.x);
      }
    };
    pack(366, 2760, 12, 4);
    pack(559, 2855, 8, 4);
    pack(666, 2960, 8, 4);
    pack(482, 3155, 5, 2);
    pack(318, 3008, 4, 2);
    for (const [x, y] of [
      [411, 3080],
      [395, 3094],
      [408, 3108],
      [553, 3016],
      [569, 3030],
      [586, 3025],
      [466, 2906],
    ]) {
      s.drops.push({ x, y, id: 'gem' + x, type: 'xp', value: 1, born: 11, expires: 1e12 });
    }
  }
  const exits =
    scene === 'rack'
      ? [
          { x: 333, y: 3176 },
          { x: 607, y: 3144 },
        ]
      : [];
  for (const point of exits) {
    assert.ok(s.enemies.every((e) => segmentDistance(s.player, point, e) > e.r + 14));
    assert.ok(point.x > 304);
  }
  return { s, exits };
}
function analyze(s, exits, { camera, scale, hud }, width, height) {
  const project = (p) => [width / 2 + (p.x - camera.x) * scale, height / 2 + (p.y - camera.y) * scale];
  function mask([x, y]) {
    if (x < 0 || x >= width || y < 0 || y >= height) return 'edge';
    return (
      hud.find(([name, l, t, w, h]) =>
        name === 'stick'
          ? Math.hypot(x - l - w / 2, y - t - h / 2) <= w / 2
          : x >= l && x < l + w && y >= t && y < t + h,
      )?.[0] || null
    );
  }
  const feet = project(s.player);
  const paths = exits.map((p) => {
    const end = project(p);
    const covered = new Set();
    for (let i = 0; i <= 100; i++) {
      const id = mask(feet.map((v, k) => v + ((end[k] - v) * i) / 100));
      if (id) covered.add(id);
    }
    return { end: end.map(Math.round), covered: [...covered] };
  });
  const enemy = s.enemies.map((e) => mask(project({ ...e, y: e.y - 26 })));
  const check = (p) => mask(project(p)) || 'visible';
  return {
    width,
    height,
    worldWidth: Math.round(width / scale),
    actorHeight: +(scale * 56).toFixed(1),
    feet: feet.map(Math.round),
    player: check({ ...s.player, y: s.player.y - 28 }),
    supply: check(s.sites.find((o) => o.type === 'supply')),
    magnet: check(s.drops.find((o) => o.type === 'magnet')),
    visibleEnemies: enemy.filter((v) => !v).length,
    offscreen: enemy.filter((v) => v === 'edge').length,
    coveredEnemies: enemy.filter((v) => v && v !== 'edge').length,
    paths,
    hud,
  };
}
try {
  for (const scene of ['start', 'rack']) {
    const { s, exits } = prepare(scene);
    const profile = emptyProfile();
    profile.active = s;
    const value = JSON.stringify(profile, (_k, v) => (v === Infinity ? 1e12 : v));
    const fixture = createHash('sha256').update(value).digest('hex').slice(0, 12);
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [1280, 800],
    ])
      for (const mode of width === 320
        ? ['A', 'B', 'C', 'D', ...(scene === 'rack' ? ['E'] : [])]
        : ['A', 'B']) {
        const mobile = width < 650;
        const context = await browser.newContext({
          viewport: { width, height },
          hasTouch: mobile,
          isMobile: mobile,
          deviceScaleFactor: 1,
        });
        await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
          key: STORAGE_KEY,
          value,
        });
        const page = await context.newPage();
        page.setDefaultTimeout(5000);
        page.on('pageerror', (e) => errors.push(e.message));
        // Only in this browser context. No changes to files, controls or game state between A and B.
        await page.route('**/src/frontline/main.js', async (route) => {
          const response = await route.fetch();
          const source = await response.text();
          const tick = 'step(run, 1 / 60, { x, y });';
          assert.ok(source.includes(tick));
          await route.fulfill({ response, body: source.replace(tick, '/* fixed time */') });
        });
        await page.route('**/src/frontline/render.js', async (route) => {
          const response = await route.fetch();
          let source = await response.text();
          const scale = 'scale = width / (width < 650 ? 580 : 1100);';
          const ret = 'return { camera: cam, scale, view: s.view };';
          assert.ok(source.includes(scale) && source.includes(ret));
          if (mode === 'B' || mode === 'D')
            source = source.replace(scale, 'scale = width / (width < 650 ? 464 : 880);');
          if (mode === 'C' || mode === 'D' || mode === 'E') {
            const anchor = 'y: clamp(s.player.y, s.view.height / 2, MAP.height - s.view.height / 2)';
            assert.ok(source.includes(anchor));
            source = source.replace(
              anchor,
              'y: clamp(s.player.y + s.view.height * ' +
                (mode === 'D' ? '.2' : '.1') +
                ', s.view.height / 2, MAP.height - s.view.height / 2)',
            );
          }
          source = source.replace(
            ret,
            'window.study = {camera:cam,scale,playing:s.status==="playing",t:s.t};' + ret,
          );
          await route.fulfill({ response, body: source });
        });
        await page.goto('http://127.0.0.1:5200/');
        if (mode === 'E')
          await page.addStyleTag({
            content: `
        #controls #interact {position:fixed;right:82px;bottom:112px;width:108px;min-width:0;}
      `,
          });
        for (const name of ['전투 계속 ▶', '전투 계속']) {
          const btn = page.getByRole('button', { name, exact: true });
          if (mobile) await btn.tap();
          else await btn.click();
        }
        await page.waitForFunction(() => window.study?.playing);
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise(requestAnimationFrame);
        });
        assert.equal(await page.locator('#interact').isVisible(), scene === 'rack');
        const metrics = await page.evaluate(() => ({
          ...window.study,
          hud: [
            ...document.querySelectorAll(
              '#stick,#interact,#dash,#support,.equipment,.vitals,.score,.xp-strip',
            ),
          ]
            .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
            .map((e) => {
              const { x, y, width, height } = e.getBoundingClientRect();
              return [e.id || e.className, x, y, width, height];
            }),
        }));
        assert.equal(metrics.t, s.t);
        const row = { scene, mode, fixture, ...analyze(s, exits, metrics, width, height) };
        rows.push(row);
        const name = scene + '-' + width + '-' + mode;
        await page.screenshot({ path: out + '/' + name + '.png' });
        console.log(
          name,
          row.feet,
          row.actorHeight,
          row.visibleEnemies,
          row.magnet,
          row.paths.map((e) => e.covered.join('+') || 'ok'),
        );
        await context.close();
      }
  }
  assert.deepEqual(errors, []);
  await writeFile(out + '/metrics.json', JSON.stringify(rows, null, 2));
} finally {
  await browser.close();
}
