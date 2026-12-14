import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { candidateModel, center } from './candidate.mjs';
const url = pathToFileURL(resolve('src/frontline/model.js'));
const original = await import(url);
const { MAP } = await import(new URL('data.js', url));
const source = candidateModel(await readFile(url, 'utf8')).replace(
  "'./data.js'",
  JSON.stringify(new URL('data.js', url).href),
);
const candidate = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const results = [];
for (const [w, h] of [
  [320, 568],
  [390, 844],
  [1280, 800],
])
  for (const seed of [16, 7, 91]) {
    const width = w < 650 ? 580 : 1100,
      height = (width * h) / w;
    for (const [name, x, y] of [
      ['rack', 451, 2988],
      ['left', 333, 3176],
      ['right', 607, 3144],
      ['corner', 305, 3450],
      ['middle', 2400, 1800],
    ]) {
      const s = original.createRun(seed, 'marco');
      Object.assign(s.player, { x, y });
      s.view = { width, height, highAnchor: w === 320 };
      const cam = center(s, MAP);
      const sample = (api) => {
        const state = structuredClone(s);
        let count = 0,
          inside = 0,
          border = 0;
        for (let i = 0; i < 512; i++) {
          const e = api.spawnEnemy(state);
          if (!e) continue;
          count++;
          if (Math.abs(e.x - cam.x) < width / 2 && Math.abs(e.y - 26 - cam.y) < height / 2) inside++;
          if (Math.abs(e.x - cam.x) < width / 2 + 71.99 && Math.abs(e.y - cam.y) < height / 2 + 71.99)
            border++;
        }
        return { count, inside, border, spawnRng: state.spawnRng };
      };
      const before = sample(original),
        after = sample(candidate);
      assert.equal(before.count, after.count);
      assert.equal(before.spawnRng, after.spawnRng);
      assert.equal(after.border, 0);
      assert.equal(after.inside, 0);
      results.push({ w, seed, name, before, after });
    }
  }
await writeFile(new URL('spawn.json', import.meta.url), JSON.stringify(results, null, 2) + '\n');
for (const w of [320, 390, 1280]) {
  const group = results.filter((x) => x.w === w);
  console.log(
    w,
    group.filter((x) => x.seed === 16).map((x) => [x.name, x.before.inside, x.before.count]),
    group.reduce((a, v) => [a[0] + v.before.inside, a[1] + v.after.inside, a[2] + v.before.count], [0, 0, 0]),
  );
}
