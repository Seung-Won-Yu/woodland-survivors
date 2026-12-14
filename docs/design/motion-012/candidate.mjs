// Transform 0.202 in the test process only. Keep ordinary spawn RNG and passability checks intact.
import assert from 'node:assert/strict';
function change(source, from, to) {
  assert.ok(source.includes(from), from);
  return source.replace(from, () => to);
}
export function center(s, map = MAP) {
  const { width, height } = s.view;
  const bias = s.view.highAnchor ? height * 0.1 : 0;
  return {
    x: Math.max(width / 2, Math.min(map.width - width / 2, s.player.x)),
    y: Math.max(height / 2, Math.min(map.height - height / 2, s.player.y + bias)),
  };
}
function relocate(s, x, y, a) {
  const cam = center(s),
    halfW = s.view.width / 2 + 72,
    halfH = s.view.height / 2 + 72;
  if (Math.abs(x - cam.x) >= halfW || Math.abs(y - cam.y) >= halfH) return { x, y };
  // Keep the original angle if possible. Try adjacent directions only at blocked edges.
  for (let i = 0; i < 16; i++) {
    const angle = a + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 8;
    const dx = Math.cos(angle) * (s.view.width * 0.65 + 100),
      dy = Math.sin(angle) * (s.view.height * 0.65 + 100);
    const factor = Math.max(1, 1 / Math.max(Math.abs(dx) / halfW, Math.abs(dy) / halfH));
    const nx = cam.x + dx * factor,
      ny = cam.y + dy * factor;
    if (passable(s, nx, ny)) return { x: nx, y: ny };
  }
  return null;
}
export function candidateModel(source) {
  source = change(
    source,
    'if (passable(s, x, y)) p = { x, y };',
    'if (passable(s, x, y)) p = relocate(s,x,y,a);',
  );
  source = change(
    source,
    `const cx = clamp(s.player.x, width / 2, MAP.width - width / 2);
  const cy = clamp(s.player.y, height / 2, MAP.height - height / 2);`,
    'const {x:cx,y:cy}=center(s);',
  );
  source = change(source, 'const depth = 46 +', 'const depth = 72 +');
  return source + '\nexport ' + center.toString() + '\n' + relocate.toString();
}
export function candidateRenderer(source) {
  const old = `cam = {
      x: clamp(s.player.x, s.view.width / 2, MAP.width - s.view.width / 2),
      y: clamp(s.player.y, s.view.height / 2, MAP.height - s.view.height / 2),
    };`;
  return (
    "import { center } from './model.js';\n" +
    change(source, old, 's.view.highAnchor=width===320 && height===568; cam=center(s);')
  );
}
export const controls = `
 #controls #interact {position:fixed;right:82px;bottom:112px;width:108px;padding-inline:3px;min-width:0;word-break:keep-all;text-align:center}
 #controls #interact small{display:none}
`;
