import { fileURLToPath } from 'node:url';
// Build an offline design review against 8865224 from the game root. No runtime files are written.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
// The design PR has a different runtime. Use the exact reviewed snapshot without changing branches.
const base = '886522417beb2f33fc18b4884643d59f52a6ce3c';
const source = (file) => execFileSync('git', ['show', base + ':src/' + file + '.js'], { encoding: 'utf8' });
const text = (f) => readFile(f, 'utf8');
const here = (f) => text(new URL(f, import.meta.url));
const modules = {};
for (const file of [
  'frontline/data',
  'frontline/model',
  'mission/art',
  'reboot/vehicle-art',
  'frontline/presentation',
])
  modules[file] = source(file);
const assets = {};
for (const id of [
  'operators',
  'enemies',
  'environment-v014',
  'front-terrain-v178',
  'field-kit-v018',
  'coast-armor-v192',
]) {
  assets[id] =
    'data:image/webp;base64,' + (await readFile('public/art/mission/' + id + '.webp')).toString('base64');
}
function sub(key, needle, repl) {
  const next = modules[key].replace(needle, () => repl);
  assert.notEqual(next, modules[key], String(needle));
  modules[key] = next;
}
sub(
  'mission/art',
  /export const missionImageUrl=.*?;/,
  'export const missionImageUrl=name=>globalThis.framesArt[name];',
);
sub('mission/art', 'function sheet(', 'export function sheet(');
modules['frontline/visual'] = await here('visual.js');
modules['frontline/render'] = source('frontline/render');
modules['frontline/study'] = await here('study.js');
const render = (a, b) => sub('frontline/render', a, b);
modules['frontline/render'] = "import * as V from './visual.js';\n" + modules['frontline/render'];
render('export function createRenderer(canvas, art)', 'export function createRenderer(canvas, art, opt)');
render('width = innerWidth;', 'width = opt.w;');
render('height = innerHeight;', 'height = opt.h;');
render('width !== innerWidth || height !== innerHeight', 'width !== opt.w || height !== opt.h');
render('Math.min(devicePixelRatio || 1, 2)', '1');
render(
  /canvas.style.width = width[^;]+;\s*canvas.style.height = height[^;]+;/,
  '/* size set by study layout */',
);
render(
  'y: clamp(s.player.y, s.view.height / 2',
  'y: clamp(s.player.y + (opt.w===320 ? s.view.height*.1:0), s.view.height / 2',
);
render('      56,\n      p.dir', '      72,\n      p.dir');
render(
  'actor(\n      c,\n      art.operators,',
  '(opt.pass>=3?V.outlineActor:actor)(\n      c,\n      art.operators,',
);
render(
  '    const row = e.elite',
  '    if(opt.pass>=4 && e.kind==="runner")return V.runner(c,art,e,s.t,reducedFrame);\n    const row = e.elite',
);
render(
  'paintCoastDetails(c, s, left, top, s.view, tiles[3], reduced);',
  'paintCoastDetails(c, s, left, top, s.view, tiles[3], reduced); if(opt.pass>=5)V.shore(c,s,left,top,reduced);',
);
render(
  'c.strokeRect(180, 120, MAP.width - 360, MAP.height - 240);',
  'if(opt.pass<5||s.stage)c.strokeRect(180, 120, MAP.width - 360, MAP.height - 240);',
);
render(
  'environmentProp(c, art, r, n, p.x, p.y, p.w);',
  'environmentProp(c, art, r, n, p.x, p.y, p.w,opt.pass>=5&&!p.solid ? .65 : 1);',
);
render(
  "if (focus || (o.type === 'supply' && dist(o, s.player) < 350)) {",
  `if(opt.pass>=5&&o.type==='supply'){V.flag(c,o,s.t,reducedFrame);return;}
 if (focus || (o.type === 'supply' && dist(o, s.player) < 350)) {`,
);
render('if (caption) {', 'if (caption && opt.pass<5) {');
render(
  'c.translate(p.x, p.y - 15);',
  `const lift=opt.pass>=6&&['H','R','S'].includes(p.source)?18*Math.max(0,1-(s.t-p.born)*p.speed/90):0;
      c.translate(p.x,p.y-15-lift);`,
);
render(
  'paintShot(c, p, s.t, reduced);',
  'if(opt.pass>=6&&p.source==="R")V.rocket(c,p,s.t,reduced);else paintShot(c,p,s.t,reduced);',
);
render(
  'paintFlame(c, f, s.t, reduced, s.player);',
  '(opt.pass>=6?V.flame:paintFlame)(c,f,s.t,reduced,s.player);',
);
render('paintDetonation(c, f, reduced);', '(opt.pass>=6?V.burst:paintDetonation)(c,f,reduced);');
render(
  '    // Hostile warning shapes',
  '    if(opt.pass>=6)V.contacts(c,s,visible,reduced);\n    // Hostile warning shapes',
);
render(
  'const alpha = 0.28 + 0.15 * Math.sin(s.t * 15);',
  'const alpha = opt.pass>=6&&reduced ? .28 : 0.28 + 0.15 * Math.sin(s.t * 15);',
);
render(
  '    const nearbyPowerup = s.drops',
  '    if(opt.pass>=6)V.threats(c,s,visible);\n    const nearbyPowerup = s.drops',
);
render(
  '    if (s.captureTask) {',
  '    if(opt.pass>=6)V.hostileRound(c,s,visible);\n    if (s.captureTask) {',
);
render('if (!p.enemy || !visible(p)) continue;', 'if (opt.pass>=6 || !p.enemy || !visible(p)) continue;');
render(
  "} else if (f.kind === 'hit' || f.kind === 'weak') {",
  "} else if (opt.pass>=6&&f.kind==='hit'){ /* painted after effects */ } else if (f.kind === 'hit' || f.kind === 'weak') {",
);
render(
  "circle(c, f.x, f.y - 20, 32, null, '#ff7467');",
  "if(opt.pass>=6)V.hurt(c,f,reduced);else circle(c, f.x, f.y - 20, 32, null, '#ff7467');",
);
render(
  '      const alpha = opt.pass',
  "      if(opt.pass>=6&&['mortar','circle'].includes(h.type)){c.restore();continue;}\n      const alpha = opt.pass",
);
render(
  "if (f.source === 'thermo' || f.source === 'heart') {",
  "if (opt.pass>=6&&f.source==='thermo'){V.ripple(c,f,reduced);c.restore();return;} if (f.source === 'thermo' || f.source === 'heart') {",
);
render(
  "if (!reduced && f.kind !== 'pulse')",
  "if (!reduced && f.kind !== 'pulse' && !(opt.pass>=6&&f.source==='thermo'))",
);
export function bundle(html) {
  const body = html.replace(
    '/*PAYLOAD*/',
    () =>
      `globalThis.framesArt=${JSON.stringify(assets)};const modules=${JSON.stringify(modules).replaceAll('<', '\\u003c')};`,
  );
  assert.ok(body.length > 3000000);
  return body;
}
export { modules, render, sub };
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const body = bundle(await here('index.html'));
  await mkdir('outputs', { recursive: true });
  await writeFile(resolve('outputs/RIFT-01-06.html'), body);
}
