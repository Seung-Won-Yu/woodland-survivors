// A fixed encounter. Rank up through the same choice and combat code as the campaign.
export const DURATION = 15 * 60;
export function startDrill(model, seed, id, evolved = true) {
  const s = model.createRun(seed);
  s.t = s.stageTime = 90;
  s.nextElite = 120;
  s.landingGroups = 4;
  s.fixedDrill = true;
  s.nextDrop = s.t + DURATION / 60 + 1; // Avoid incidental magnets or bombs deciding the comparison.
  s.props = [
    ['palm', -218, -254, 92], ['bunker', 235, 295, 127], ['crate', 168, 309, 55],
    ['rock', -205, 224, 64], ['barrel', 209, -330, 34], ['palm', -26, 554, 99],
  ].map(([type, x, y, w]) => ({type, x: 930 + x, y: 1830 + y, w, solid:false}));
  s.sites = [];
  s.enemies = [];
  s.drops = [];
  s.charge = 0;
  s.player.x = 930;
  s.player.y = 1830;
  s.player.invincible = 0;
  // Isolate the loadout from further upgrades while still collecting actual XP.
  s.level = 40;
  s.weapons = [{ ...model.weapon(id), level: 5, power: 3, tempo: 2, coverage: 2 }];
  s.usedWeapons = [id];
  for (const [x, y, cols, rows] of [
    [-165, -70, 3, 5], [144, -144, 4, 4], [-80, 176, 5, 3],
    [-162, -365, 6, 4], [60, 360, 5, 4],
  ]) {
    for (let i = 0; i < cols * rows; i++)
      model.spawnEnemy(s, 'infantry', {
        x: s.player.x + x + (i % cols) * 29 + 13 * Math.cos(seed + i),
        y: s.player.y + y + Math.floor(i / cols) * 28 + 11 * Math.sin(seed + i),
      });
  }
  // The control (L5) receives the exact same formations as L6.
  s.surge = { start: s.t, wave: 0 };
  if (evolved) {
    s.status = 'choice';
    s.overlay = { type: 'level' };
    s.pendingLevels = 1;
    s.offers = [{ kind: 'rank', id, axes: ['coverage'], quality: 0 }];
    model.choose(s, 0);
  }
  return s;
}
