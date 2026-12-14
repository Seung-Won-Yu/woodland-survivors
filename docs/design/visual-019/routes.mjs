import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = await import(pathToFileURL(resolve(process.env.RIFT_PLAYWRIGHT_MODULE)).href);
const executablePath = process.env.RIFT_CHROMIUM_EXECUTABLE;
assert.ok(executablePath.includes('headless'));
const browser = await chromium.launch({ headless: true, executablePath });
const out = 'outputs/review019/',
  mode = process.argv[2] || 'RIFT-01-09',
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
  await page.goto(pathToFileURL(resolve('outputs/' + mode + '.html')).href + '#check');
  await page.waitForFunction(() => window.lab?.s);
  await page.evaluate(() => document.fonts.ready);
  // Fixed 60 Hz inputs, no teleporting, injected XP or auto-support.
  const results = [];
  for (const policy of ['left', 'right', 'idle', 'square', 'collect']) {
    for (const id of ['F', 'R']) {
      const result = await page.evaluate(async ({ policy, id }) => {
        const key = (type, key) => document.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true }));
        lab.scene(8);
        key('keydown', 'e');
        const s = lab.s, p = s.player;
        const pick = () => {
          const index = s.offers.findIndex(o => o.id === id);
          document.querySelectorAll('.offer')[Math.max(index, 0)].click();
          lab.freeze();
        };
        pick();
        if (!s.weapons.some(w => w.id === id)) throw new Error('보급 실패 ' + id);
        let aim, levelAt, keys = '', firstXp;
        const short = ['left', 'right'].includes(policy);
        while (lab.frame < (short ? 120 : 5400) && s.status !== 'result') {
          if (s.status === 'choice') {
            pick();
            if (s.status === 'choice') await new Promise(r => setTimeout(r, 240));
            continue;
          }
          const t = lab.frame;
          if (!(t % 6)) {
            for (const k of 'wasd') key('keyup', k);
            if (short) keys = t >= 36 && t < 78 ? (policy === 'left' ? 'as' : 'dw') : '';
            if (policy === 'square') keys = 'dwsa'[Math.floor(t / 60) % 4];
            if (policy === 'collect') {
              const dist = d => Math.hypot(d.x - p.x, d.y - p.y);
              const xp = s.drops.filter(d => d.type === 'xp' && dist(d) <= 190)
                .sort((a,b) => dist(a) - dist(b))[0];
              keys = '';
              if (xp) {
                if (Math.abs(xp.x - p.x) > 8) keys += xp.x > p.x ? 'd' : 'a';
                if (Math.abs(xp.y - p.y) > 8) keys += xp.y > p.y ? 's' : 'w';
              }
            }
            for (const k of keys) key('keydown', k);
            lab.freeze();
          }
          lab.tick();
          if (!aim) {
            const f = s.effects.find(f => f.kind === 'flame');
            const target = s.projectiles.find(b => b.source === 'R')?.target;
            if (f || target) aim = [lab.frame, Math.round(f ? Math.cos(f.angle)*f.aimRange : target.x-p.x),
              Math.round(f ? Math.sin(f.angle)*f.aimRange : target.y-p.y)];
          }
          if (s.level >= 2) levelAt ??= lab.frame;
          if (s.counts.xpCollected) firstXp ??= lab.frame;
        }
        return { policy, id, aim, firstXp, levelAt, frames:lab.frame, hp:Math.round(p.hp),
          kills:s.counts.kills[s.stage], xp:s.counts.xpCollected, level:s.level,
          evolved:s.weapons.some(w => w.id === id && w.evolved), extracted:!!s.extracted };
      }, { policy, id });
      results.push(result);
      console.log(policy,id,result.aim,result.frames,result.hp,result.kills,result.xp,result.level,result.evolved);
    }
  }
  await writeFile(out + mode + '-routes.json', JSON.stringify(results, null, 2) + '\n');
  if (mode === 'RIFT-01-09') {
    const [leftF, leftR, rightF, rightR] = results;
    assert.ok(leftF.aim[1] < 0 && rightR.aim[1] > 0);
    assert.ok(leftF.hp > rightF.hp && rightR.hp > leftR.hp);
    assert.ok(results.slice(-2).every(r => r.frames === 5400 && r.evolved));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
