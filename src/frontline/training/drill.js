// A fixed encounter. Rank up through the same choice and combat code as the campaign.
export const DURATION = 15 * 60;
export function startDrill(model, seed, id, evolved = true) {
  const s = model.createRun(seed);
  s.t = s.stageTime = 90;
  s.nextElite = 120;
  s.landingGroups = 4;
  s.props = [];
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
        x: s.player.x + x + (i % cols) * 29 + 4 * Math.cos(seed + i),
        y: s.player.y + y + Math.floor(i / cols) * 28 + 4 * Math.sin(seed + i),
      });
  }
  if (evolved) {
    s.status = 'choice';
    s.overlay = { type: 'level' };
    s.pendingLevels = 1;
    s.offers = [{ kind: 'rank', id, axes: ['coverage'], quality: 0 }];
    model.choose(s, 0);
  }
  return s;
}
