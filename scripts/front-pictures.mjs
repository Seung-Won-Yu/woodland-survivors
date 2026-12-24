// Draws the three front pictures used by the lobby and the gate card, from the game's own renderer.
// node scripts/front-pictures.mjs <playwright-core index.mjs> <chromium headless shell> <game url> <out dir>
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [playwright, executablePath, url, out] = process.argv.slice(2);
const { chromium } = await import(playwright);
const browser = await chromium.launch({ headless: true, executablePath });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 760 }, deviceScaleFactor: 2 })).newPage();
await page.goto(url, { waitUntil: 'networkidle' });
const pictures = await page.evaluate(async () => {
  const M = await import('/src/frontline/model.js');
  const { createRenderer, loadArt } = await import('/src/frontline/render.js');
  const world = document.getElementById('world');
  const renderer = createRenderer(world, await loadArt());
  const shots = [];
  for (const stage of [0, 1, 2]) {
    const s = M.createRun([7, 33, 16][stage]);
    s.stage = stage;
    M.buildStage(s);
    s.player.maxHp = s.player.hp = 9999;
    Object.assign(s.player, [{ x: 1900, y: 2700 }, { x: 2400, y: 1060 }, { x: 2400, y: 1060 }][stage]);
    s.sites = [];
    s.line = null;
    M.summonBoss(s);
    Object.assign(s.boss, { x: s.player.x + 40, y: s.player.y - 130, warmup: 0, cooldown: 9 });
    // A squad on each flank, clear of the machine.
    for (const [x, y] of [[-190, -150], [-150, -95], [-215, -80], [215, -120], [190, -60], [245, -70], [-110, -30], [150, -5]])
      M.spawnEnemy(s, 'infantry', { x: s.player.x + x, y: s.player.y + y });
    if (stage) for (const x of [-170, 205]) M.spawnEnemy(s, stage === 1 ? 'ranged' : 'shield', { x: s.player.x + x, y: s.player.y - 35 });
    s.weapons[0].cooldown = 99;
    for (let i = 0; i < 14; i++) M.step(s, 1 / 60, { x: 0, y: 0 });
    s.effects = [];
    s.projectiles = [];
    s.hazards = [];
    s.drops = [];
    const { camera, scale } = renderer.draw(s, { reduced: true, shake: { x: 0, y: 0 } });
    // 420 x 236 world units around the machine and the operator facing it.
    const dpr = world.width / innerWidth,
      left = ((s.player.x + 5 - 210 - camera.x) * scale + innerWidth / 2) * dpr,
      top = ((s.player.y - 208 - camera.y) * scale + innerHeight / 2) * dpr,
      at = document.createElement('canvas');
    at.width = 480;
    at.height = 270;
    const c = at.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(world, Math.round(left), Math.round(top), Math.round(420 * scale * dpr), Math.round(236 * scale * dpr), 0, 0, 480, 270);
    shots.push(at.toDataURL('image/png').split(',')[1]);
  }
  return shots;
});
pictures.forEach((data, i) => writeFileSync(join(out, `front-${i}.png`), Buffer.from(data, 'base64')));
await browser.close();
