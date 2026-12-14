import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const load = (f) => readFile(new URL(f, import.meta.url));
const frames = {};
const data = JSON.parse(await load('metrics.json'));
assert.equal(data.length, 17);
for (const scene of ['rack', 'start']) {
  const group = data.filter((r) => r.scene === scene);
  assert.equal(new Set(group.map((r) => r.fixture)).size, 1);
  for (const r of group) {
    const name = scene + '-' + r.width + '-' + r.mode + '.png',
      buffer = await load(name);
    assert.deepEqual([buffer.readUInt32BE(16), buffer.readUInt32BE(20)], [r.width, r.height]);
    assert.equal(r.visibleEnemies + r.offscreen + r.coveredEnemies, scene === 'rack' ? 37 : 0);
    const base = group.find((x) => x.width === r.width);
    if (r.mode === 'E') {
      const sameCamera = group.find((x) => x.mode === 'C');
      assert.deepEqual(r.feet, sameCamera.feet);
      assert.equal(r.worldWidth, sameCamera.worldWidth);
      assert.deepEqual(
        r.paths.map((p) => p.end),
        sameCamera.paths.map((p) => p.end),
      );
      assert.ok(r.paths.every((p) => p.covered.length === 0));
      const others = (frame) => frame.hud.filter(([id]) => id !== 'interact');
      assert.deepEqual(others(r), others(base));
      const [, x, y, w, h] = r.hud.find(([id]) => id === 'interact');
      assert.ok(others(r).every(([, l, t, a, b]) => x + w <= l || x >= l + a || y + h <= t || y >= t + b));
    } else assert.deepEqual(r.hud, base.hud);
    frames[name] = 'data:image/png;base64,' + buffer.toString('base64');
  }
}
assert.equal(Object.keys(frames).length, 17);
const js = 'const measurements = ' + JSON.stringify(data) + ';';
await writeFile(new URL('measurements.js', import.meta.url), js);
const html = (await load('index.html'))
  .toString()
  .replace(
    '<script src="measurements.js"></script>',
    '<script>' + js + 'window.framesByName=' + JSON.stringify(frames) + '</script>',
  );
assert.ok(html.includes('window.framesByName='));
await writeFile(new URL('../RIFT-camera-01-2.html', import.meta.url), html);
