// The pictures and letters the campaign ships are packed by hand-run scripts. These say when to run them again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { BOXES, GUN_BOXES, MEASURED, SHEETS } from '../src/frontline/atlas.js';

const picture = (name) => `public/art/mission/${name}.webp`;
async function sources() {
  const names = (await readdir('src/frontline', { recursive: true })).filter((name) => /\.(js|css)$/.test(name));
  return Promise.all(['index.html', 'training.html', ...names.map((name) => `src/frontline/${name}`)].map((path) => readFile(path, 'utf8')));
}

test('every measured picture is the one that ships: python3 scripts/pack-art.py', async () => {
  for (const [name, seal] of Object.entries(MEASURED))
    assert.equal(createHash('sha256').update(await readFile(picture(name))).digest('hex').slice(0, 16), seal, name);
  for (const name of [...Object.keys(SHEETS), ...Object.keys(BOXES)]) assert.ok(MEASURED[name], name);
  assert.deepEqual(Object.keys(GUN_BOXES).sort(), ['F', 'H', 'R']);
  for (const [name, { cell, rows }] of Object.entries(SHEETS))
    for (const { cells } of rows)
      for (const b of cells) assert.ok(b.w > 8 && b.h > 8 && b.left + b.w <= cell && b.top + b.h <= cell, name);
});

test('the cut-down font holds every letter the campaign prints: python3 scripts/pack-fonts.py', async () => {
  const held = new Set(await readFile('scripts/rift-glyphs.txt', 'utf8')),
    missing = new Set();
  for (const text of await sources()) for (const letter of text) if (letter > ' ' && !held.has(letter)) missing.add(letter);
  assert.equal([...missing].join(''), '');
});

test('a first visit stays light enough for a slow phone', async () => {
  const text = (await sources()).join('\n'),
    names = new Set([...text.matchAll(/['/]([a-z0-9-]+-v\d+)(?:\.webp)?['")]/g)].map((m) => m[1]));
  let bytes = 0;
  for (const name of names) bytes += (await stat(picture(name)).catch(() => ({ size: 0 }))).size;
  assert.ok(names.has('field-kit-v215') && names.has('operators-v214'), 'found the pictures');
  assert.ok(bytes < 3_000_000, `${Math.round(bytes / 1000)} KB of pictures`);
  for (const name of ['Galmuri11-rift', 'Galmuri11-Bold-rift']) assert.ok((await stat(`public/fonts/woodland/${name}.woff2`)).size < 30_000, name);
});
