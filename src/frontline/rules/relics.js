// Relics and experience: what can turn up, what it is worth and who gets it.
import { QUALITY, RELICS } from '../data.js';
import { doc, emit, fx, pick, random, rank, stream, weapon, xpNeeded } from './core.js';
import { bonuses } from './stats.js';

export function quality(s, r) {
  const luck = bonuses(s).luck;
  let n = random(r) * QUALITY.reduce((a, q, i) => a + q.weight * (1 + luck / 100) ** i, 0);
  return QUALITY.findIndex((q, i) => (n -= q.weight * (1 + luck / 100) ** i) < 0);
}

export function relicPool(s) {
  return RELICS.filter(
    (x) =>
      (!x.unlock || s.research.includes(x.id)) &&
      !s.excluded.includes(x.id) &&
      (x.stackCap === null || rank(s, x.id) < x.stackCap),
  );
}

export function relicRoll(s, key, minimum = 0, exclude = []) {
  const r = stream(`${s.seed}:loot:${s.stage}:${key}`),
    pool = relicPool(s).filter((x) => !exclude.includes(x.id)),
    weights = minimum ? [0, 70, 27, 3] : [75, 20, 4, 1],
    luck = bonuses(s).luck;
  const groups = QUALITY.map((q, i) =>
    pool.filter((x) => x.rarity === ['common', 'rare', 'epic', 'legendary'][i]),
  );
  let total = weights.reduce((n, w, i) => n + (groups[i].length ? w * (1 + luck / 100) ** i : 0), 0);
  if (!total) return null;
  let v = random(r) * total,
    i = 0;
  for (; i < 4; i++) if ((v -= groups[i].length ? weights[i] * (1 + luck / 100) ** i : 0) < 0) break;
  return pick(r, groups[Math.min(i, 3)])?.id;
}

export function grantRelic(s, id, origin) {
  if (!id) {
    s.gold += 50;
    return;
  }
  const def = RELICS.find((r) => r.id === id);
  if (!def || (def.stackCap !== null && rank(s, id) >= def.stackCap)) return;
  s.relics[id] = rank(s, id) + 1;
  s.counts.relics++;
  if (id === 'growth_wrench') s.wrenchAt = s.level + Math.max(5, 11 - rank(s, id));
  emit(s, 'relic', { id, origin });
  fx(s, 'reward', s.player.x, s.player.y, { life: 0.7, maxLife: 0.7, id });
}

export function twoRelics(s, key, min = 0) {
  const first = relicRoll(s, key, min),
    second = relicRoll(s, key + ':2', min, first ? [first] : []);
  return [first, second].filter(Boolean).map((id) => ({ kind: 'relic', id }));
}

export function incompatibleRelics(s) {
  const exclude = [];
  // A choice should work with the current loadout even if the other two cards are skipped.
  const owns = (id) => s.weapons.some((w) => w.id === id);

  if (!owns('F')) exclude.push('carbon_catalyst');
  if (!owns('R')) exclude.push('split_fuse');
  if (!owns('F') || !owns('R')) exclude.push('thermobaric_heart');
  if (!rank(s, 'conduction_coil')) exclude.push('storm_relay', 'resonance_transmitter');
  if (!s.capture) exclude.push('capture_lens');
  return exclude;
}

export function rackRelics(s, minimum = 0, blocked = []) {
  const exclude = [...blocked, ...incompatibleRelics(s)];
  const first = relicRoll(s, minimum ? 'dock' : 'first', minimum, exclude);
  const second = relicRoll(s, minimum ? 'dock:2' : 'first:2', minimum, [...exclude, first]);
  return [first, second].filter(Boolean).map((id) => ({ kind: 'relic', id }));
}

export function gainXp(s, value) {
  const amount = value * (1 + 0.1 * doc(s, 'learning'));
  s.xp += amount;
  s.counts.xpCollected += value;
  while (s.xp >= xpNeeded(s.level)) {
    s.xp -= xpNeeded(s.level);
    s.level++;
    s.pendingLevels++;
    emit(s, 'level');
  }
  if (s.wrenchAt && s.level >= s.wrenchAt && (s.wrenchRewards || 0) < 6) {
    s.wrenchRewards = (s.wrenchRewards || 0) + 1;
    s.wrenchAt = s.level + Math.max(5, 11 - rank(s, 'growth_wrench'));
    grantRelic(s, relicRoll(s, `wrench:${s.wrenchRewards}`));
  }
}

// Consume only after a new run has loaded. Continuing or training never calls this.
export function redeemHarborPass(profile, s, id) {
  if (!(profile.harborPass > 0) || profile.active || s.t || s.stage || s.kit || !['F', 'R'].includes(id))
    return false;
  s.kit = id;
  s.coastPick = id;
  s.weapons = [weapon(id)];
  s.usedWeapons = [id];
  grantRelic(s, id === 'F' ? 'carbon_catalyst' : 'split_fuse');
  profile.harborPass--;
  return true;
}

// Something small packed before a sortie, paid for from the credits. One at a time, never needed.
export function unpack(s, id) {
  s.pack = id;
  if (id === 'reroll') s.rerolls++;
  if (id === 'charge') s.charge = 100;
  if (id === 'relic') grantRelic(s, relicRoll(s, 'pack', 0, incompatibleRelics(s)));
}
