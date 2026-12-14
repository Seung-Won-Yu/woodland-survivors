// Reuse the 01-6 art, camera and in-memory renderer. Never edit the pinned game.
import { modules, render, sub, bundle } from '../visual-016/build.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const here = (file) => readFile(new URL(file, import.meta.url), 'utf8');
// Observe actual collections, including multiple items collected on the same tick.
sub(
  'frontline/model',
  '        collectDrop(s, d);',
  `
        const before = [p.hp,p.shield,s.counts.kills[s.stage],s.counts.xpCollected];
        collectDrop(s, d);
        globalThis.onCollected?.(s,d,before);`,
);
const shotgun = (await readFile('public/art/mission/shotgun-v193.webp')).toString('base64');
const start =
  modules['frontline/study'].split('const scenes =')[0] +
  `art.shotgun=new Image();art.shotgun.src='data:image/webp;base64,${shotgun}';await art.shotgun.decode();`;
delete modules['frontline/study'];
const renderer = modules['frontline/render'];
delete modules['frontline/render'];
modules['frontline/shore'] = await here('shore.js');
modules['frontline/loot'] = await here('loot.js');
modules['frontline/render'] =
  "import {shore} from './shore.js';import * as Loot from './loot.js';\n" + renderer;
render('if(opt.pass>=5)V.shore', 'shore(c,s,left,top,reduced); if(opt.pass>=5)V.shore');
render(
  '    // Hostile warning shapes',
  `    if(opt.pass>=7) Loot.paint(c,s,visible,reduced,scale,opt.feedback);
    // Hostile warning shapes`,
);
render('    for (const d of s.drops.filter', '    if(opt.pass<7) for (const d of s.drops.filter');
render(
  '    const k = f.life / f.maxLife;',
  `    if(opt.pass>=7 && (f.kind==='bomb'||f===opt.feedback.heal)) return;
    const k = f.life / f.maxLife;`,
);
render("if (focus || (o.type === 'supply'", "if (opt.pass<8 && (focus || (o.type === 'supply'");
render('dist(o, s.player) < 350)) {', 'dist(o, s.player) < 350))) {');
render("c.strokeStyle = '#ffd7ae';", "c.strokeStyle = '#ba411f';");
render(
  'opt.w===320 ? s.view.height*.1:0',
  'opt.pass===9 ? -s.view.height*(opt.w>opt.h ? .1 : opt.h<660 ? .12 : 0) : opt.w<=360 ? s.view.height*.1:0',
);
render(
  'scale = width / (width < 650 ? 580 : 1100);',
  'scale = width / (width < 650 ? 580 : 1100); if(opt.pass===9 && width>height)scale=Math.min(scale,height/725);',
);
modules['frontline/study'] = start + (await here('play.js'));
const font = (await readFile('public/fonts/woodland/Galmuri11-Bold.woff2')).toString('base64');
const loader = (await readFile(new URL('../visual-016/index.html', import.meta.url), 'utf8')).split(
  '<script type="module">',
)[1];
const hangar = (await readFile('public/art/mission/hangar-v014.webp')).toString('base64');
const html =
  (await here('index.html'))
    .replace('</main>', (await here('hud.html')) + '</main>')
    .replace('</style>', (await here('hud.css')) + '</style>')
    .replace('FONTFILE', font)
    .replace('HANGAR', hangar) +
  '<script type="module">' +
  loader;
await mkdir('outputs', { recursive: true });
await writeFile('outputs/RIFT-01-09.html', bundle(html));
