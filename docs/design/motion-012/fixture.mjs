import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { createRun, spawnEnemy, segmentDistance } = await import(
  pathToFileURL(resolve('src/frontline/model.js')).href
);
export function prepare(scene) {
  const s = createRun(16, 'marco');
  s.status = 'paused';
  s.player.invincible = 0;
  if (scene === 'rack') {
    Object.assign(s.player, { x: 451, y: 2988, hp: 88, dir: 0 });
    s.t = s.stageTime = 12;
    s.counts.kills[0] = 12;
    s.xp = 5;
    const pack = (x, y, n, cols) => {
      for (let i = 0; i < n; i++) {
        const e = spawnEnemy(s, 'infantry', {
          x: x + 37 * (i % cols) + Math.round(6 * Math.sin(i * 4)),
          y: y + 35 * Math.floor(i / cols) + Math.round(8 * Math.cos(i * 3)),
        });
        e.dir = Math.atan2(s.player.y - e.y, s.player.x - e.x);
      }
    };
    pack(366, 2760, 12, 4);
    pack(559, 2855, 8, 4);
    pack(666, 2960, 8, 4);
    pack(482, 3155, 5, 2);
    pack(318, 3008, 4, 2);
    for (const [x, y] of [
      [411, 3080],
      [395, 3094],
      [408, 3108],
      [553, 3016],
      [569, 3030],
      [586, 3025],
      [466, 2906],
    ]) {
      s.drops.push({ x, y, id: 'gem' + x, type: 'xp', value: 1, born: 11, expires: 1e12 });
    }
  }
  const exits =
    scene === 'rack'
      ? [
          { x: 333, y: 3176 },
          { x: 607, y: 3144 },
        ]
      : [];
  for (const point of exits) {
    assert.ok(s.enemies.every((e) => segmentDistance(s.player, point, e) > e.r + 14));
    assert.ok(point.x > 304);
  }
  return { s, exits };
}
