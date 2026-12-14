import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { prepare } from './fixture.mjs';
import { candidateModel, candidateRenderer, controls } from './candidate.mjs';
const fromRoot = (path) => import(pathToFileURL(resolve(path)).href);
const { createRun } = await fromRoot('src/frontline/model.js');
const { emptyProfile, STORAGE_KEY } = await fromRoot('src/frontline/profile.js');
const { chromium } = await fromRoot(process.env.RIFT_PLAYWRIGHT_MODULE);
const executablePath = process.env.RIFT_CHROMIUM_EXECUTABLE;
assert.ok(executablePath.includes('headless'));
const browser = await chromium.launch({ headless: true, executablePath });
const study = process.argv.includes('--size');
const rows = [],
  errors = [];
const save = (page, name) =>
  page.screenshot({ path: fileURLToPath(new URL(name + '.png', import.meta.url)) });
const tick = 'step(run, 1 / 60, { x, y });';
// Use the normal clock while the stick (or keyboard) is held. Stop at the same simulation tick.
const measure = `if((x||y)&&window.testRoute.n<window.testRoute.limit){
 const q=window.testRoute;
 const prior=run.enemySequence;
 ${tick}
 q.n++;
 for(const e of run.enemies) if(e.id>prior) q.births.push({n:q.n,x:e.x,y:e.y});
 if(run.overlay?.type)q.menus.push(run.overlay.type);
}`;
async function test(w, h, side, fixed) {
  const mobile = w < 650;
  const edge = side === 'edge';
  const left = side.startsWith('left');
  const { s, exits } = edge ? { s: createRun(91, 'marco'), exits: [] } : prepare('rack');
  if (edge) {
    s.t = s.stageTime = 12;
    s.status = 'paused';
    s.player.invincible = 0;
    Object.assign(s.player, { x: 305, y: 3450 });
  }
  // Skip the three already elapsed formation waves. Keep the previous study's XP and enemies.
  s.landingGroups = 3;
  if (side === 'open') Object.assign(s.player, { x: 395, y: 2955 });
  const end = edge ? { x: 525, y: 3450 } : exits[left ? 0 : 1];
  const profile = emptyProfile();
  profile.active = s;
  const value = JSON.stringify(profile, (_k, v) => (v === Infinity ? 1e12 : v));
  const context = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: 1,
  });
  await context.addInitScript(
    ({ key, value }) => {
      localStorage.setItem(key, value);
      window.testRoute = { n: 0, limit: 60, actions: [], menus: [], births: [], inside: [], seen: 0 };
    },
    { key: STORAGE_KEY, value },
  );
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  page.on('pageerror', (e) => errors.push(e.message));
  const patch = async (name, transform) =>
    page.route('**/src/frontline/' + name + '.js', async (r) => {
      const response = await r.fetch();
      const src = await response.text();
      const body = transform(src);
      assert.notEqual(body, src);
      await r.fulfill({ response, body });
    });
  await patch('main', (src) =>
    src
      .replace(tick, measure)
      .replace('action(run, id);', 'window.testRoute.actions.push(id); action(run, id);'),
  );
  if (fixed) await patch('model', candidateModel);
  await patch('render', (src) =>
    (fixed ? candidateRenderer(src) : src)
      .replace('      56,\n      p.dir', '      window.testRoute.actor||56,\n      p.dir')
      .replace(
        'return { camera: cam, scale, view: s.view };',
        `
 const q=window.testRoute;
 q.drawnHeight=q.actor||56;
 q.scale=scale;
 q.hash=JSON.stringify([s.t,s.player,s.enemies,s.drops,s.projectiles,cam,scale]);
 for(const e of q.births.slice(q.seen)){
 if(Math.abs(e.x-cam.x)<s.view.width/2&&Math.abs(e.y-26-cam.y)<s.view.height/2)q.inside.push(e.n);
 }
 q.seen=q.births.length;
 q.state={status:s.status,menu:s.overlay?.type,feet:[s.player.x,s.player.y],hp:s.player.hp,level:s.level,xp:s.counts.xpCollected,camera:[cam.x,cam.y]};
 return {camera:cam,scale,view:s.view};`,
      ),
  );
  if (w === 320 && fixed)
    await patch('presentation', (src) => src.replace('무료 · 무기 / 장비 하나 선택', '무료 · 하나 선택'));
  await page.goto('http://127.0.0.1:5200/');
  if (w === 320 && fixed) await page.addStyleTag({ content: controls });
  for (const name of ['전투 계속 ▶', '전투 계속']) {
    const btn = page.getByRole('button', { name, exact: true });
    if (mobile) await btn.tap();
    else await btn.click();
  }
  await page.waitForFunction(() => window.testRoute.state?.status === 'playing');
  const interact = page.locator('#interact');
  await interact.waitFor({ state: edge ? 'hidden' : 'visible' });
  if (w === 320 && fixed)
    await page.evaluate(() => {
      const text = document.querySelector('#interact .interact-why');
      if (text.scrollWidth > text.clientWidth || text.clientHeight > 18)
        throw new Error('wrapped ' + text.clientHeight);
    });
  await page.evaluate(() => document.fonts.ready);
  const mark = w + '-' + (fixed ? 'candidate' : 'current');
  if (!study && side === 'left' && w === 320) await save(page, mark + '-start');
  const sizes = async (scene) => {
    const baseline = await page.evaluate(() => window.testRoute.hash);
    const list = [];
    for (const height of [56, 72, 88]) {
      await page.evaluate((height) => (window.testRoute.actor = height), height);
      await page.waitForFunction((height) => window.testRoute.drawnHeight === height, height);
      const { hash, state, scale } = await page.evaluate(() => window.testRoute);
      assert.equal(hash, baseline);
      const name = 'size-' + scene + '-' + w + '-' + height;
      if (w > 700) {
        const [x, y] = state.feet.map((v, i) =>
          Math.round((v - state.camera[i]) * scale + [w / 2, h / 2][i]),
        );
        await page.screenshot({
          path: fileURLToPath(new URL(name + '.png', import.meta.url)),
          clip: { x: x - 240, y: y - 260, width: 480, height: 420 },
        });
      } else await save(page, name);
      list.push({
        height,
        pixels: Math.round(height * scale * 10) / 10,
        percent: Math.round((height * scale * 1000) / h) / 10,
      });
    }
    await page.evaluate(() => (window.testRoute.actor = 56));
    rows.push({ scene, w, h, list });
  };
  if (study) await sizes('rack');
  const client = await context.newCDPSession(page);
  const send = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  const box = await page.locator('#stick').boundingBox();
  const x = end.x - s.player.x,
    y = end.y - s.player.y,
    d = Math.hypot(x, y);
  const key = left ? 'ArrowLeft' : 'ArrowRight';
  const stick = mobile ? { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 } : null;
  const drag = async () => {
    if (mobile) {
      await send('touchStart', [stick]);
      await send('touchMove', [{ x: stick.x + (x / d) * 47, y: stick.y + (y / d) * 47, id: 1 }]);
    } else {
      await page.keyboard.down('ArrowDown');
      await page.keyboard.down(key);
    }
  };
  const release = async () => {
    if (mobile) await send('touchEnd', []);
    else {
      await page.keyboard.up('ArrowDown');
      await page.keyboard.up(key);
    }
  };
  if (side === 'left-turn') {
    await page.evaluate(() => (window.testRoute.limit = 15));
    await page.keyboard.down('ArrowDown');
    await page.waitForFunction(() => window.testRoute.n === 15);
    await page.keyboard.down('ArrowLeft');
    await page.evaluate(() => (window.testRoute.limit = 60));
  }
  if (edge) {
    for (const n of [24, 25, 60]) {
      await page.evaluate((n) => (window.testRoute.limit = n), n);
      await drag();
      await page.waitForFunction((n) => window.testRoute.n === n, n);
      await release();
      await save(page, mark + '-edge-' + n);
    }
    const q = await page.evaluate(() => window.testRoute);
    console.log(mark, side, q.inside, q.births);
    assert.equal(q.births.length, 2);
    assert.deepEqual(q.inside, fixed ? [] : [25]);
    delete q.hash;
    rows.push({ mark, side, ...q });
  } else if (side === 'open') {
    // Move a captured stick pointer into the button, release. Then tap it deliberately.
    const b = await interact.boundingBox();
    await send('touchStart', [stick]);
    await send('touchMove', [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }]);
    await release();
    assert.deepEqual(await page.evaluate(() => window.testRoute.actions), []);
    await send('touchStart', [stick]);
    await send('touchStart', [stick, { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 2 }]);
    await send('touchEnd', []);
    await page.waitForFunction(() => window.testRoute.state?.menu === 'supply');
    const acts = await page.evaluate(() => window.testRoute.actions);
    assert.deepEqual(acts, ['interact']);
    rows.push({ mark, side, acts });
  } else {
    for (let i = 0; i < 4; i++) {
      await drag();
      await page.waitForFunction(
        () => window.testRoute.n >= 60 || window.testRoute.state?.status === 'choice',
      );
      await release();
      const q = await page.evaluate(() => window.testRoute);
      if (q.state.status === 'choice') {
        assert.equal(q.state.menu, 'level');
        const first = page.locator('[data-choice="0"]');
        if (mobile) await first.tap();
        else await first.click();
        await page.waitForFunction(() => window.testRoute.state.status === 'playing');
      }
      if (q.n >= 60) break;
    }
    await page.waitForFunction(() => document.getElementById('interact').hidden);
    const q = await page.evaluate(() => window.testRoute);
    const [fx, fy] = q.state.feet;
    console.log(
      mark,
      side,
      q.n,
      Math.round(fx),
      Math.round(fy),
      q.state.hp,
      q.state.xp,
      q.menus,
      q.actions,
      q.inside,
    );
    assert.equal(q.n, 60);
    assert.deepEqual(q.actions, []);
    assert.ok(q.menus.every((m) => m === 'level'));
    assert.ok(fy > 3115 && (left ? fx < 360 : fx > 585));
    if (side === 'left-turn') {
      assert.equal(q.state.hp, 88);
      assert.equal(q.state.xp, 3);
    }
    if (fixed) assert.deepEqual(q.inside, []);
    if (!study && fixed && mobile) await save(page, mark + '-' + side);
    delete q.hash;
    if (study) await sizes('exit');
    else rows.push({ mark, side, ...q });
  }
  await context.close();
}
try {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [1280, 800],
  ])
    for (const fixed of [false, true])
      for (const side of [
        'left',
        'right',
        ...(w < 650 ? ['open'] : []),
        ...(w === 390 ? ['edge'] : []),
        ...(w === 1280 ? ['left-turn'] : []),
      ]) {
        if (!study || (fixed && side === 'right')) await test(w, h, side, fixed);
      }
  assert.deepEqual(errors, []);
  await writeFile(
    new URL(study ? 'sizes.json' : 'routes.json', import.meta.url),
    JSON.stringify(rows, null, 2) + '\n',
  );
} finally {
  await browser.close();
}
