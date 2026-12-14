import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const read = (name) => readFile(new URL(name, import.meta.url));
const frames = {};
async function frame(name, w, h) {
  const png = await read(name + '.png');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [w, h]);
  frames[name] = 'data:image/png;base64,' + png.toString('base64');
}
for (const { w, h, list, scene } of JSON.parse(await read('sizes.json'))) {
  for (const { height } of list)
    await frame('size-' + scene + '-' + w + '-' + height, w === 1280 ? 480 : w, w === 1280 ? 420 : h);
  assert.equal(new Set(list.map(({ height }) => frames['size-' + scene + '-' + w + '-' + height])).size, 3);
}
for (const n of [24, 25, 60])
  for (const k of ['current', 'candidate']) await frame('390-' + k + '-edge-' + n, 390, 844);
for (const k of ['current-start', 'candidate-start', 'candidate-left']) await frame('320-' + k, 320, 568);
assert.equal(Object.keys(frames).length, 27);
const html = (await read('index.html'))
  .toString()
  .replace(/const assets\s*=\s*\{\};/, () => 'const assets=' + JSON.stringify(frames) + ';');
assert.ok(html.includes('data:image/png;base64,'));
await writeFile(new URL('../RIFT-coast-review.html', import.meta.url), html);
