// Optional real-time smoke test. Run after npm run build, with the dedicated headless shell.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createPreviewServer } from './preview-server.mjs';
const { chromium } = await import(pathToFileURL(resolve(process.env.RIFT_PLAYWRIGHT_MODULE)).href);
const executablePath = process.env.RIFT_CHROMIUM_EXECUTABLE;
assert.ok(executablePath.includes('headless'));
const browser = await chromium.launch({ headless: true, executablePath });
const out = 'outputs/step04/';
const server = createPreviewServer();
try {
  await mkdir(out, { recursive:true });
  await new Promise((done, fail) => server.once('error', fail).listen(0,'127.0.0.1',done));
  const base = process.argv[2] || 'http://127.0.0.1:' + server.address().port + '/woodland-survivors/';
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => {errors.push(e.message); console.error(e.stack?.slice(0,300));});
  page.on('response', r => { if(r.status() >= 400) errors.push(r.url()); });
  const shot = name => page.screenshot({ path: out + name + '.png' });
  page.setDefaultTimeout(6000);
  await page.goto(base);
  await page.locator('.lobby-nav a').tap();
  await page.waitForSelector('#home:not([hidden])');
  await page.waitForFunction(() => document.querySelector('#home button:disabled') === null);
  await page.evaluate(() => document.fonts.ready);
  await shot('home');
  await page.locator('[data-open="10"]').tap();
  await page.waitForSelector('[data-drill="F"]');
  await shot('choice');
  const client = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  for (const id of ['F', 'R']) {
    const begin = Date.now();
    await page.tap(id === 'F' ? '[data-drill="F"]' : '#swap');
    const finger = { x: 106, y: 612, id: 1 };
    await touch('touchStart',finger);
    const directions = [[1,0],[0,1],[-1,0],[0,-1]];
    for (let i=0; i<15; i++) {
      const [x,y] = directions[i%4];
      await touch('touchMove', { x: finger.x+x*43, y: finger.y+y*43, id:1 });
      if (i === 0 || i === 5 || i === 11) {
        await page.waitForTimeout(i ? 480 : 575);
        await shot(id+i);
      }
      await page.waitForTimeout(Math.max(0, begin + 1000*(i+1) - Date.now()));
      if (await page.locator('#swap').isVisible()) break;
    }
    await touch('touchEnd');
    await page.waitForSelector('#swap');
    console.log(id, Date.now()-begin, (await page.innerText('#panel')).replaceAll('\n',' '));
    assert.match(await page.innerText('#panel'), /돌파 완료/);
  }
  await shot('result');
  await page.tap('#back');
  await page.setViewportSize({width:320,height:568});
  await shot('compact');
  await page.tap('[data-open="8"]');
  await page.tap('#near');
  await page.locator('.offer').first().tap();
  await page.tap('#pause');
  await page.tap('#leave');
  await page.tap('[data-open="9"]');
  await page.tap('#near');
  await page.waitForSelector('#boss');
  await shot('boss');
  await page.tap('#pause');
  await page.tap('#leave');
  await page.tap('#lobby');
  await page.waitForSelector('.lobby-nav');
  await shot('lobby');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
